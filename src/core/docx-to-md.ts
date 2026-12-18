import mammoth from 'mammoth';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

export interface DocxConversionResult {
  markdown: string;
  messages: string[];
  imageCount: number;
}

function sanitizeMammothHtml(rawHtml: string): { html: string; imageCount: number } {
  let html = rawHtml;
  let imageCount = 0;

  // Reemplazar imágenes base64 incrustadas por un marcador textual
  html = html.replace(/<img[^>]*>/gi, () => {
    imageCount++;
    return '\n\n<p><strong>[Imagen o diagrama técnico presente en el documento original - No convertible a texto plano]</strong></p>\n\n';
  });

  // Extraer bloques de código o Mermaid cuando Word los envuelve en una tabla de 1x1
  html = html.replace(
    /<table>(?:<tbody>)?<tr><td>([\s\S]*?)<\/td><\/tr>(?:<\/tbody>)?<\/table>/gi,
    (match, innerContent) => {
      const withNewlines = innerContent.replace(/<\/p>/gi, '\n').replace(/<p[^>]*>/gi, '');
      const textOnly = withNewlines.replace(/<[^>]+>/g, '').trim();

      if (
        /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|gitGraph)\b/m.test(
          textOnly
        )
      ) {
        return `<pre><code class="language-mermaid">\n${textOnly}\n</code></pre>`;
      }

      if (
        /(function|const|let|var|def |class |import |from |export |return |console\.log)/m.test(
          textOnly
        )
      ) {
        return `<pre><code>\n${textOnly}\n</code></pre>`;
      }

      return match;
    }
  );

  // Evitar <p> dentro de celdas para que Turndown no rompa las tablas Markdown con saltos de línea
  html = html.replace(/<t([dh])[^>]*>([\s\S]*?)<\/t\1>/gi, (_match, tag, content) => {
    const cleanContent = content
      .replace(/<p[^>]*>/gi, '')
      .replace(/<\/p>/gi, ' ')
      .trim();
    return `<t${tag}>${cleanContent}</t${tag}>`;
  });

  // Normalizar tablas donde Mammoth coloca todas las filas dentro de <thead>
  html = html.replace(/<table>(?:<thead>)?([\s\S]*?)(?:<\/thead>)?<\/table>/gi, (match, inner) => {
    if (inner.includes('<tbody>')) return match;
    const trMatches = inner.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi);
    if (trMatches && trMatches.length > 1) {
      const headerRow = trMatches[0];
      const bodyRows = trMatches
        .slice(1)
        .join('')
        .replace(/<th\b/gi, '<td')
        .replace(/<\/th>/gi, '</td>');
      return `<table><thead>${headerRow}</thead><tbody>${bodyRows}</tbody></table>`;
    }
    return match;
  });

  html = html.replace(/<p><strong>(\d+\.\s+[^<]+)<\/strong><\/p>/gi, '<h2>$1</h2>');
  html = html.replace(/<p><strong>(\d+\.\d+\s+[^<]+)<\/strong><\/p>/gi, '<h3>$1</h3>');

  return { html, imageCount };
}

function cleanMarkdownOutput(md: string): string {
  return md
    .replace(/\\([.()[\]_`*-])/g, '$1')
    .replace(/```language-mermaid/g, '```mermaid')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .normalize('NFC');
}

export async function convertDocxToMarkdown(input: ArrayBuffer): Promise<DocxConversionResult> {
  try {
    const options: mammoth.Options = { arrayBuffer: input };
    if (typeof Buffer !== 'undefined') {
      options.buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
    }

    const mammothResult = await mammoth.convertToHtml(options);
    const messages = mammothResult.messages.map((m) => m.message);
    const { html: sanitizedHtml, imageCount } = sanitizeMammothHtml(mammothResult.value);

    const turndown = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-',
      hr: '---',
    });

    turndown.use(gfm);

    turndown.addRule('preCode', {
      filter: ['pre'],
      replacement: (_content, node) => {
        const codeElement = (node as HTMLElement).querySelector('code');
        const className = codeElement ? codeElement.className : '';
        const langMatch = className.match(/language-(\w+)/);
        const lang = langMatch ? langMatch[1] : '';
        const codeText = node.textContent || '';
        return `\n\`\`\`${lang}\n${codeText.trim()}\n\`\`\`\n`;
      },
    });

    const markdown = cleanMarkdownOutput(turndown.turndown(sanitizedHtml));
    return { markdown, messages, imageCount };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    throw new Error(`Error al procesar el archivo Word (.docx): ${errorMsg}`);
  }
}
