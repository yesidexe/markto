import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  }
}

export interface PdfConversionResult {
  markdown: string;
  pageCount: number;
  imageCount: number;
  pagesWithImages: number[];
}

interface TextItemInfo {
  str: string;
  x: number;
  y: number;
  fontSize: number;
  fontName: string;
}

interface TextLine {
  y: number;
  fontSize: number;
  fontName: string;
  text: string;
}

function isNoiseLine(line: string, totalPages: number): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;

  if (/^[-—–]?\s*\d+\s*[-—–]?$/.test(trimmed)) return true;
  if (new RegExp(`^(?:p[áa]gina|page)\\s+\\d+(?:\\s+(?:de|of)\\s+\\d+)?$`, 'i').test(trimmed)) {
    return true;
  }
  if (new RegExp(`^\\d+\\s*\\/\\s*${totalPages}$`, 'i').test(trimmed)) return true;

  return false;
}

export async function convertPdfToMarkdown(input: ArrayBuffer): Promise<PdfConversionResult> {
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(input),
      useSystemFonts: true,
    });

    const pdfDoc = await loadingTask.promise;
    const pageCount = pdfDoc.numPages;

    const allPagesLines: TextLine[][] = [];
    const fontSizes: number[] = [];
    const pageImagesMap = new Map<number, number>();

    const imageOpCodes = new Set([
      pdfjsLib.OPS.paintImageXObject,
      pdfjsLib.OPS.paintInlineImageXObject,
      pdfjsLib.OPS.paintImageMaskXObject,
      pdfjsLib.OPS.beginInlineImage,
    ]);

    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);

      let pageImageCount = 0;
      try {
        const operatorList = await page.getOperatorList();
        for (let i = 0; i < operatorList.fnArray.length; i++) {
          if (imageOpCodes.has(operatorList.fnArray[i])) {
            pageImageCount++;
          }
        }
      } catch {
        // Continuar solo con texto si la página tiene streams protegidos
      }

      if (pageImageCount > 0) {
        pageImagesMap.set(pageNum, pageImageCount);
      }

      const textContent = await page.getTextContent();
      const items: TextItemInfo[] = [];

      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;

        const transform = item.transform;
        const x = transform[4];
        const y = transform[5];
        const fontSize = Math.abs(transform[0]) || Math.abs(transform[3]) || 12;

        items.push({
          str: item.str,
          x,
          y,
          fontSize,
          fontName: item.fontName || '',
        });

        fontSizes.push(fontSize);
      }

      // Agrupar fragmentos en líneas por proximidad vertical (origen PDF en esquina inferior izquierda)
      const linesMap: { y: number; items: TextItemInfo[] }[] = [];

      for (const item of items) {
        let foundLine = linesMap.find((line) => Math.abs(line.y - item.y) <= 3.5);
        if (!foundLine) {
          foundLine = { y: item.y, items: [] };
          linesMap.push(foundLine);
        }
        foundLine.items.push(item);
      }

      linesMap.sort((a, b) => b.y - a.y);

      const pageLines: TextLine[] = [];
      for (const lineGroup of linesMap) {
        lineGroup.items.sort((a, b) => a.x - b.x);

        let lineText = '';
        let maxFontSize = 0;
        let lastX = -1;

        for (const item of lineGroup.items) {
          if (
            lastX >= 0 &&
            item.x - lastX > 3 &&
            !lineText.endsWith(' ') &&
            !item.str.startsWith(' ')
          ) {
            lineText += ' ';
          }
          lineText += item.str;
          lastX = item.x + item.str.length * (item.fontSize * 0.5);
          if (item.fontSize > maxFontSize) {
            maxFontSize = item.fontSize;
          }
        }

        const trimmed = lineText.trim();
        if (trimmed && !isNoiseLine(trimmed, pageCount)) {
          pageLines.push({
            y: lineGroup.y,
            fontSize: maxFontSize,
            fontName: lineGroup.items[0]?.fontName || '',
            text: trimmed,
          });
        }
      }

      allPagesLines.push(pageLines);
    }

    fontSizes.sort((a, b) => a - b);
    const medianFontSize =
      fontSizes.length > 0 ? fontSizes[Math.floor(fontSizes.length / 2)] : 11;

    const markdownBlocks: string[] = [];

    for (let p = 0; p < allPagesLines.length; p++) {
      const pageNum = p + 1;
      const pageLines = allPagesLines[p];
      let currentParagraph = '';

      const flushParagraph = () => {
        if (currentParagraph.trim()) {
          markdownBlocks.push(currentParagraph.trim());
          currentParagraph = '';
        }
      };

      const imagesInThisPage = pageImagesMap.get(pageNum);
      if (imagesInThisPage && imagesInThisPage > 0) {
        flushParagraph();
        markdownBlocks.push(
          `> ⚠️ *[Imagen o diagrama técnico presente en la página ${pageNum} del documento original - No convertible a texto plano]*`
        );
      }

      for (let i = 0; i < pageLines.length; i++) {
        const line = pageLines[i];
        const text = line.text;

        if (line.fontSize >= medianFontSize * 1.6) {
          flushParagraph();
          markdownBlocks.push(`\n# ${text.replace(/^#+\s*/, '')}\n`);
          continue;
        }
        if (line.fontSize >= medianFontSize * 1.3) {
          flushParagraph();
          markdownBlocks.push(`\n## ${text.replace(/^#+\s*/, '')}\n`);
          continue;
        }
        if (line.fontSize >= medianFontSize * 1.15 && (text.length < 90 || /^\d+\.\d+/.test(text))) {
          flushParagraph();
          markdownBlocks.push(`\n### ${text.replace(/^#+\s*/, '')}\n`);
          continue;
        }

        const bulletMatch = text.match(/^[•○■▪*-]\s*(.+)$/);
        if (bulletMatch) {
          flushParagraph();
          markdownBlocks.push(`- ${bulletMatch[1]}`);
          continue;
        }

        const numberMatch = text.match(/^(\d+[.)])\s*(.+)$/);
        if (numberMatch) {
          flushParagraph();
          markdownBlocks.push(`${numberMatch[1]} ${numberMatch[2]}`);
          continue;
        }

        const isMono = /courier|consolas|monaco|menlo|monospace|fira/i.test(line.fontName);
        if (
          isMono &&
          (text.includes(';') ||
            text.includes('{') ||
            text.includes('}') ||
            text.includes('def ') ||
            text.includes('function'))
        ) {
          flushParagraph();
          markdownBlocks.push(`\`\`\`\n${text}\n\`\`\``);
          continue;
        }

        if (!currentParagraph) {
          currentParagraph = text;
        } else if (currentParagraph.endsWith('-') && /^[a-záéíóúñ]/i.test(text)) {
          currentParagraph = currentParagraph.slice(0, -1) + text;
        } else if (/[.:!?]$/.test(currentParagraph.trim())) {
          flushParagraph();
          currentParagraph = text;
        } else {
          currentParagraph += ' ' + text;
        }
      }

      flushParagraph();
    }

    const finalMarkdown = markdownBlocks
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .normalize('NFC');

    let totalImages = 0;
    const pagesWithImages: number[] = [];
    pageImagesMap.forEach((count, page) => {
      totalImages += count;
      pagesWithImages.push(page);
    });
    pagesWithImages.sort((a, b) => a - b);

    return {
      markdown: finalMarkdown,
      pageCount,
      imageCount: totalImages,
      pagesWithImages,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    throw new Error(`Error al procesar el archivo PDF: ${errorMsg}`);
  }
}
