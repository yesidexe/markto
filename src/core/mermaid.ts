import mermaid from 'mermaid';

export interface MermaidSvgOptions {
  theme?: 'default' | 'neutral';
  htmlLabels?: boolean;
}

export interface MermaidPngResult {
  base64: string;
  width: number;
  height: number;
}

let currentConfigKey: string | null = null;
// Serializa llamadas a mermaid.render() porque Mermaid comparte configuración global
let renderQueue: Promise<unknown> = Promise.resolve();

export function initMermaid(theme: 'default' | 'neutral' = 'default', htmlLabels = true) {
  const key = `${theme}:${htmlLabels}`;
  if (currentConfigKey === key) return;

  mermaid.initialize({
    startOnLoad: false,
    theme,
    securityLevel: 'loose',
    htmlLabels,
    fontFamily: 'Arial, sans-serif',
    flowchart: {
      useMaxWidth: true,
      htmlLabels,
    },
    themeVariables: {
      darkMode: false,
      fontFamily: 'Arial, sans-serif',
      background: '#ffffff',
      mainBkg: '#ffffff',
      nodeBorder: '#333333',
      lineColor: '#333333',
      textColor: '#111827',
      edgeLabelBackground: '#ffffff',
    },
  });
  currentConfigKey = key;
}

// Normaliza un SVG de Mermaid a XML estricto para poder rasterizarlo en <img> / Canvas
function sanitizeSvgForXml(rawSvg: string, widthPx: number, heightPx: number): string {
  let svg = rawSvg.trim();

  if (!svg.includes('xmlns=')) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!svg.includes('xmlns:xlink=')) {
    svg = svg.replace('<svg', '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  svg = svg
    .replace(/<(br|hr)([^>]*?)(?<!\/)>/gi, '<$1$2/>')
    .replace(/<img([^>]*?)(?<!\/)>/gi, '<img$1/>')
    .replace(/&nbsp;/gi, '&#160;');

  svg = svg.replace(
    /(<foreignObject[^>]*>\s*<(?:div|span|p)\b(?![^>]*xmlns=))/gi,
    '$1 xmlns="http://www.w3.org/1999/xhtml"'
  );

  // Dimensiones explícitas en px para evitar que width="100%" rasterice a 300x150
  svg = svg.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleanAttrs = attrs
      .replace(/\swidth\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\sheight\s*=\s*["'][^"']*["']/gi, '')
      .replace(/max-width\s*:\s*[^;"']+;?/gi, '');
    return `<svg${cleanAttrs} width="${Math.round(widthPx)}" height="${Math.round(heightPx)}">`;
  });

  return svg;
}

function extractSvgDimensions(svg: string): { width: number; height: number } {
  let width = 0;
  let height = 0;

  const viewBoxMatch = svg.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (viewBoxMatch) {
    const parts = viewBoxMatch[1].trim().split(/[\s,]+/).map(parseFloat);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      width = parts[2];
      height = parts[3];
    }
  }

  if (width <= 0 || height <= 0) {
    const wMatch = svg.match(/<svg[^>]*\swidth\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);
    const hMatch = svg.match(/<svg[^>]*\sheight\s*=\s*["'](\d+(?:\.\d+)?)(?:px)?["']/i);
    if (wMatch) width = parseFloat(wMatch[1]);
    if (hMatch) height = parseFloat(hMatch[1]);
  }

  if (!Number.isFinite(width) || width <= 0) width = 800;
  if (!Number.isFinite(height) || height <= 0) height = 600;

  return { width, height };
}

function svgToDataUri(xmlSvg: string): string {
  const bytes = new TextEncoder().encode(xmlSvg);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function renderMermaidToSvg(
  id: string,
  code: string,
  opts: MermaidSvgOptions = {}
): Promise<string> {
  const task = renderQueue.then(async () => {
    const theme = opts.theme ?? 'default';
    const htmlLabels = opts.htmlLabels ?? true;
    initMermaid(theme, htmlLabels);

    const uniqueId = `mermaid_${id.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Math.random().toString(36).slice(2, 9)}`;
    const renderPromise = mermaid.render(uniqueId, code.trim());
    const timeoutPromise = new Promise<{ svg: string }>((_, reject) =>
      setTimeout(
        () => reject(new Error('Tiempo de espera agotado al compilar diagrama Mermaid (6s)')),
        6000
      )
    );

    try {
      const { svg } = await Promise.race([renderPromise, timeoutPromise]);
      return svg.includes('xmlns=')
        ? svg
        : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    } catch (error) {
      const errorEl = document.getElementById(uniqueId) || document.getElementById(`d${uniqueId}`);
      errorEl?.remove();

      const errorStr = String(error);
      if (
        errorStr.includes('dynamically imported module') ||
        errorStr.includes('Failed to fetch dynamically imported module')
      ) {
        throw new Error(
          'El módulo de diagramas no se pudo cargar tras una actualización. Recarga la página (Ctrl+F5).'
        );
      }
      throw error;
    }
  });

  renderQueue = task.catch(() => undefined);
  return task;
}

export async function svgToPngBase64(svg: string, scale = 2.0): Promise<MermaidPngResult> {
  if (typeof window === 'undefined') {
    throw new Error('La conversión de SVG a PNG requiere entorno de navegador');
  }

  const { width, height } = extractSvgDimensions(svg);
  const xmlSvg = sanitizeSvgForXml(svg, width, height);

  const maxDim = 4096;
  const effectiveScale = Math.min(scale, maxDim / width, maxDim / height);

  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(Math.round(width * effectiveScale), 200);
    canvas.height = Math.max(Math.round(height * effectiveScale), 150);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return reject(new Error('No se pudo inicializar el contexto 2D del Canvas'));
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const img = new Image();
    const timer = setTimeout(() => {
      reject(new Error('Tiempo de espera agotado al convertir SVG a PNG (8s)'));
    }, 8000);

    img.onload = () => {
      clearTimeout(timer);
      try {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
        if (!base64) {
          return reject(new Error('El PNG generado está vacío'));
        }
        resolve({ base64, width, height });
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = (err) => {
      clearTimeout(timer);
      reject(err instanceof Error ? err : new Error('No se pudo cargar el SVG como imagen'));
    };

    img.src = svgToDataUri(xmlSvg);
  });
}

// Compila SVG para vista previa y PNG 2x para Word/PDF.
// Si el SVG contiene <foreignObject> (bloqueado en Canvas en Chromium), rasteriza en modo SVG puro.
export async function renderMermaidToPng(
  id: string,
  code: string,
  theme: 'default' | 'neutral' = 'default',
  scale = 2.0
): Promise<{ svg: string; png: MermaidPngResult }> {
  const svg = await renderMermaidToSvg(id, code, { theme, htmlLabels: true });

  if (!/<foreignObject\b/i.test(svg)) {
    const png = await svgToPngBase64(svg, scale);
    return { svg, png };
  }

  try {
    const png = await svgToPngBase64(svg, scale);
    return { svg, png };
  } catch {
    const pureSvg = await renderMermaidToSvg(`${id}_svg`, code, { theme, htmlLabels: false });
    const png = await svgToPngBase64(pureSvg, scale);
    return { svg, png };
  }
}
