import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export interface PdfExportOptions {
  filename?: string;
  fontFamily?: string;
  fontSizePt?: number;
  mermaidImages?: Record<string, { base64: string; width: number; height: number }>;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

const PRINTABLE_WIDTH_MM = 180;
const PRINTABLE_HEIGHT_MM = 267;
const MARGIN_MM = 15;
// 180 mm x 267 mm a 96 DPI (~680 x 1009 px)
const CONTAINER_WIDTH_PX = 680;
const MAX_PAGE_HEIGHT_PX = Math.floor(CONTAINER_WIDTH_PX * (PRINTABLE_HEIGHT_MM / PRINTABLE_WIDTH_MM));
const SAFE_PAGE_HEIGHT_PX = MAX_PAGE_HEIGHT_PX - 12;

function replaceMermaidBlocksWithPng(
  clone: HTMLElement,
  mermaidImages?: Record<string, { base64: string; width: number; height: number }>
) {
  if (!mermaidImages) return;

  const containers = clone.querySelectorAll<HTMLElement>('[data-mermaid-id]');
  containers.forEach((container) => {
    const id = container.getAttribute('data-mermaid-id');
    if (!id) return;
    const pngData = mermaidImages[id];
    if (!pngData?.base64) return;

    const maxDisplayWidth = CONTAINER_WIDTH_PX - 34;
    const displayWidth = Math.min(pngData.width, maxDisplayWidth);
    const ratio = pngData.width > 0 ? pngData.height / pngData.width : 0.6;
    const displayHeight = Math.max(Math.round(displayWidth * ratio), 60);

    const img = document.createElement('img');
    img.src = `data:image/png;base64,${pngData.base64}`;
    img.alt = 'Diagrama Mermaid';
    img.width = Math.round(displayWidth);
    img.height = displayHeight;
    img.style.width = `${Math.round(displayWidth)}px`;
    img.style.height = `${displayHeight}px`;
    img.style.maxWidth = '100%';
    img.style.display = 'block';
    img.style.margin = '0 auto';

    container.className =
      'my-5 flex flex-col items-center justify-center p-4 bg-white border border-slate-200 rounded-lg';
    container.innerHTML = '';
    container.appendChild(img);
  });
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            if (typeof img.decode === 'function') {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              resolve();
            }
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 3000);
        })
    )
  );
}

function normalizeCloneForHtml2Canvas(clone: HTMLElement) {
  // Evitar duplicación o desplazamientos de MathML oculto en KaTeX al rasterizar
  clone.querySelectorAll('.katex-mathml').forEach((el) => el.remove());

  // Quitar scrollbars horizontales en tablas, código y fórmulas
  clone.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((el) => {
    el.style.overflow = 'visible';
  });

  clone.querySelectorAll<HTMLElement>('table').forEach((table) => {
    table.style.width = '100%';
    table.style.maxWidth = '100%';
    table.style.tableLayout = 'auto';
    table.style.borderCollapse = 'collapse';
  });

  clone.querySelectorAll<HTMLElement>('td, th').forEach((cell) => {
    cell.style.overflowWrap = 'break-word';
    cell.style.wordBreak = 'break-word';
  });

  clone.querySelectorAll<HTMLElement>('pre').forEach((pre) => {
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.overflowWrap = 'anywhere';
    pre.style.wordBreak = 'break-word';
  });

  // Ajustar baseline de código inline para que html2canvas no desplace el recuadro hacia arriba
  const inlineCodeSelector = 'p code, li code, td code, th code, blockquote code, .pdf-heading code';
  clone.querySelectorAll<HTMLElement>(inlineCodeSelector).forEach((code) => {
    code.style.lineHeight = 'inherit';
    code.style.padding = '1px 4px';
    code.style.verticalAlign = 'baseline';
    code.style.borderRadius = '3px';
  });
}

// Divide nodos <code> inline que abarcan más de un renglón para evitar que html2canvas pinte un bloque completo
function splitWrappedInlineCode(root: HTMLElement) {
  const selector = 'p code, li code, td code, th code, blockquote code, .pdf-heading code';

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    const codeNodes = Array.from(root.querySelectorAll<HTMLElement>(selector));

    for (const codeEl of codeNodes) {
      const rects = codeEl.getClientRects();
      if (rects.length <= 1) continue;

      const textNode = codeEl.firstChild;
      if (!textNode || textNode.nodeType !== Node.TEXT_NODE || codeEl.childNodes.length !== 1) {
        continue;
      }

      const text = textNode.textContent || '';
      if (text.length <= 1) continue;

      const doc = codeEl.ownerDocument;
      const range = doc.createRange();
      const chunks: string[] = [];
      let startIdx = 0;

      for (let i = 1; i <= text.length; i++) {
        range.setStart(textNode, startIdx);
        range.setEnd(textNode, i);
        if (range.getClientRects().length > 1) {
          const splitAt = Math.max(startIdx + 1, i - 1);
          chunks.push(text.slice(startIdx, splitAt));
          startIdx = splitAt;
        }
      }
      if (startIdx < text.length) {
        chunks.push(text.slice(startIdx));
      }

      if (chunks.length <= 1) continue;

      const frag = doc.createDocumentFragment();
      chunks.forEach((rawChunk, idx) => {
        const hasTrailingSpace = idx < chunks.length - 1 && rawChunk.endsWith(' ');
        const visibleText = hasTrailingSpace ? rawChunk.slice(0, -1) : rawChunk;

        if (visibleText) {
          const piece = codeEl.cloneNode(false) as HTMLElement;
          piece.textContent = visibleText;
          frag.appendChild(piece);
        }

        if (hasTrailingSpace) {
          frag.appendChild(doc.createTextNode(' '));
        } else if (idx < chunks.length - 1) {
          frag.appendChild(doc.createElement('wbr'));
        }
      });

      codeEl.replaceWith(frag);
      changed = true;
    }

    if (!changed) break;
  }

  const remaining = Array.from(root.querySelectorAll<HTMLElement>(selector));
  for (const el of remaining) {
    if (el.getClientRects().length > 1) {
      el.style.background = 'transparent';
      el.style.border = 'none';
      el.style.padding = '0';
    }
  }
}

function createPageContainer(fontFamily?: string): HTMLElement {
  const page = document.createElement('div');
  page.className = 'word-page';
  page.style.boxSizing = 'border-box';
  page.style.width = `${CONTAINER_WIDTH_PX}px`;
  page.style.maxWidth = `${CONTAINER_WIDTH_PX}px`;
  page.style.minWidth = `${CONTAINER_WIDTH_PX}px`;
  page.style.minHeight = '0px';
  page.style.padding = '0px';
  page.style.margin = '0px';
  page.style.boxShadow = 'none';
  page.style.borderRadius = '0px';
  page.style.background = '#ffffff';
  page.style.color = '#1e293b';
  page.style.display = 'flow-root';
  if (fontFamily) {
    page.style.fontFamily = fontFamily;
  }
  return page;
}

function isHeadingEl(el: Element | null): el is HTMLElement {
  return Boolean(el && el.matches('h1, h2, h3, h4, h5, h6, .pdf-heading'));
}

function findTableElement(node: HTMLElement): HTMLTableElement | null {
  if (node.tagName === 'TABLE') return node as HTMLTableElement;
  if (node.children.length === 1 && node.children[0].tagName === 'TABLE') {
    return node.children[0] as HTMLTableElement;
  }
  return null;
}

function paginateBlocks(
  topNodes: HTMLElement[],
  stage: HTMLElement,
  fontFamily?: string
): HTMLElement[] {
  const pages: HTMLElement[] = [];
  let currentPage = createPageContainer(fontFamily);
  pages.push(currentPage);
  stage.appendChild(currentPage);

  const fits = () => currentPage.scrollHeight <= SAFE_PAGE_HEIGHT_PX;

  const isLeadInParagraph = (el: Element | null): el is HTMLElement =>
    Boolean(
      el &&
        el.tagName === 'P' &&
        (el.textContent?.trim().endsWith(':') ?? false) &&
        (el.textContent?.trim().length ?? 0) <= 180
    );

  const pullTrailingHeadings = (includeLeadIn = false): HTMLElement[] => {
    const pulled: HTMLElement[] = [];
    const children = Array.from(currentPage.children);
    const hasNonHeadingBefore = children.some((c) => !isHeadingEl(c));
    if (!hasNonHeadingBefore) return pulled;

    if (includeLeadIn && currentPage.children.length > 1 && isLeadInParagraph(currentPage.lastElementChild)) {
      const lead = currentPage.lastElementChild as HTMLElement;
      const beforeLead = Array.from(currentPage.children).slice(0, -1);
      if (beforeLead.some((c) => !isHeadingEl(c))) {
        lead.remove();
        pulled.unshift(lead);
      }
    }

    while (currentPage.children.length > 1) {
      const last = currentPage.lastElementChild;
      if (!isHeadingEl(last)) break;
      last.remove();
      pulled.unshift(last);
    }
    return pulled;
  };

  const startNewPage = (carryOverHeadings: HTMLElement[] = []) => {
    currentPage.remove();
    currentPage = createPageContainer(fontFamily);
    pages.push(currentPage);
    stage.appendChild(currentPage);
    for (const h of carryOverHeadings) {
      currentPage.appendChild(h);
    }
  };

  const appendListAcrossPages = (listEl: HTMLElement) => {
    const items = Array.from(listEl.children).filter((c) => c.tagName === 'LI') as HTMLElement[];
    if (items.length === 0) return;

    let remaining = [...items];
    let currentStart = parseInt(listEl.getAttribute('start') || '1', 10) || 1;
    const isOrdered = listEl.tagName === 'OL';

    while (remaining.length > 0) {
      const partialList = listEl.cloneNode(false) as HTMLElement;
      if (isOrdered) {
        partialList.setAttribute('start', String(currentStart));
      }
      currentPage.appendChild(partialList);

      let placedCount = 0;
      for (const item of remaining) {
        partialList.appendChild(item);
        if (fits()) {
          placedCount++;
        } else {
          item.remove();
          if (placedCount === 0 && currentPage.children.length === 1) {
            partialList.appendChild(item);
            placedCount = 1;
          }
          break;
        }
      }

      if (placedCount === 0) {
        partialList.remove();
        const headings = pullTrailingHeadings();
        startNewPage(headings);
      } else {
        remaining = remaining.slice(placedCount);
        currentStart += placedCount;
        if (remaining.length > 0) {
          startNewPage();
        }
      }
    }
  };

  const appendTableAcrossPages = (wrapperEl: HTMLElement, tableEl: HTMLTableElement) => {
    const tbody = tableEl.querySelector('tbody');
    if (!tbody) {
      const headings = pullTrailingHeadings();
      startNewPage(headings);
      currentPage.appendChild(wrapperEl);
      return;
    }

    const rows = Array.from(tbody.children).filter((c) => c.tagName === 'TR') as HTMLElement[];
    if (rows.length < 2) {
      const headings = pullTrailingHeadings();
      startNewPage(headings);
      currentPage.appendChild(wrapperEl);
      return;
    }

    const headerRow = rows[0];
    let bodyRemaining = rows.slice(1);
    const isDirectTable = wrapperEl === tableEl;

    while (bodyRemaining.length > 0) {
      const tableClone = tableEl.cloneNode(false) as HTMLTableElement;
      const tbodyClone = tbody.cloneNode(false) as HTMLElement;
      tbodyClone.appendChild(headerRow.cloneNode(true));
      tableClone.appendChild(tbodyClone);

      const hostWrapper = isDirectTable
        ? tableClone
        : (wrapperEl.cloneNode(false) as HTMLElement);
      if (!isDirectTable) {
        hostWrapper.appendChild(tableClone);
      }
      currentPage.appendChild(hostWrapper);

      let rowsPlaced = 0;
      for (const row of bodyRemaining) {
        tbodyClone.appendChild(row);
        if (fits()) {
          rowsPlaced++;
        } else {
          row.remove();
          if (rowsPlaced === 0 && currentPage.children.length === 1) {
            tbodyClone.appendChild(row);
            rowsPlaced = 1;
          }
          break;
        }
      }

      if (rowsPlaced === 0) {
        hostWrapper.remove();
        const headings = pullTrailingHeadings();
        startNewPage(headings);
      } else {
        bodyRemaining = bodyRemaining.slice(rowsPlaced);
        if (bodyRemaining.length > 0) {
          startNewPage();
        }
      }
    }
  };

  const appendBlock = (node: HTMLElement) => {
    currentPage.appendChild(node);
    if (fits()) return;

    node.remove();

    if (node.tagName === 'UL' || node.tagName === 'OL') {
      appendListAcrossPages(node);
      return;
    }

    const tableEl = findTableElement(node);
    if (tableEl) {
      appendTableAcrossPages(node, tableEl);
      return;
    }

    if (node.tagName === 'BLOCKQUOTE' && node.children.length > 1) {
      const innerNodes = Array.from(node.children) as HTMLElement[];
      let remaining = [...innerNodes];

      while (remaining.length > 0) {
        const bqClone = node.cloneNode(false) as HTMLElement;
        currentPage.appendChild(bqClone);

        let placed = 0;
        for (const child of remaining) {
          bqClone.appendChild(child);
          if (fits()) {
            placed++;
          } else {
            child.remove();
            if (placed === 0 && currentPage.children.length === 1) {
              bqClone.appendChild(child);
              placed = 1;
            }
            break;
          }
        }

        if (placed === 0) {
          bqClone.remove();
          const headings = pullTrailingHeadings();
          startNewPage(headings);
        } else {
          remaining = remaining.slice(placed);
          if (remaining.length > 0) {
            startNewPage();
          }
        }
      }
      return;
    }

    if (currentPage.children.length > 0) {
      const isAtomicBlock = node.hasAttribute('data-pdf-block');
      const headings = pullTrailingHeadings(isAtomicBlock);
      startNewPage(headings);
    }
    currentPage.appendChild(node);
  };

  for (const node of topNodes) {
    appendBlock(node);
  }

  currentPage.remove();
  return pages.filter((p) => p.children.length > 0);
}

export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions = {}
): Promise<void> {
  const filename = options.filename || 'documento.pdf';

  const stage = document.createElement('div');
  stage.style.cssText = `
    position: absolute;
    left: 0px;
    top: 0px;
    width: ${CONTAINER_WIDTH_PX}px;
    background: #ffffff;
    z-index: -9999;
    pointer-events: none;
    isolation: isolate;
  `;

  const clone = element.cloneNode(true) as HTMLElement;
  clone.id = 'word-page-pdf-export-clone';
  clone.classList.remove('show-page-guides');
  clone.style.boxSizing = 'border-box';
  clone.style.width = `${CONTAINER_WIDTH_PX}px`;
  clone.style.maxWidth = `${CONTAINER_WIDTH_PX}px`;
  clone.style.minWidth = `${CONTAINER_WIDTH_PX}px`;
  clone.style.minHeight = '0px';
  clone.style.padding = '0px';
  clone.style.margin = '0px';
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0px';
  clone.style.background = '#ffffff';
  clone.style.color = '#1e293b';
  clone.style.display = 'flow-root';
  if (options.fontFamily) {
    clone.style.fontFamily = options.fontFamily;
  }

  // Guarda temporal para que FontMetrics de html2canvas mida baselines sin display:block en <img>
  const imgResetStyle = document.createElement('style');
  imgResetStyle.textContent =
    'body > div > img[width="1"][height="1"] { display: inline !important; }';
  document.head.appendChild(imgResetStyle);

  replaceMermaidBlocksWithPng(clone, options.mermaidImages);
  normalizeCloneForHtml2Canvas(clone);

  stage.appendChild(clone);
  document.body.appendChild(stage);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await waitForImages(clone);
    await new Promise((resolve) => setTimeout(resolve, 40));

    splitWrappedInlineCode(clone);

    const topNodes = Array.from(clone.children) as HTMLElement[];
    clone.remove();

    const pages = paginateBlocks(topNodes, stage, options.fontFamily);
    if (pages.length === 0) {
      throw new Error('El documento no contiene contenido renderizable.');
    }

    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
    });

    let addedFirstPdfPage = false;

    for (let i = 0; i < pages.length; i++) {
      options.onProgress?.(i + 1, pages.length);

      const pageDiv = pages[i];
      stage.innerHTML = '';
      stage.appendChild(pageDiv);

      await new Promise((resolve) => setTimeout(resolve, 0));

      const pageHeight = Math.max(pageDiv.scrollHeight, pageDiv.offsetHeight, 1);

      if (pageHeight <= MAX_PAGE_HEIGHT_PX) {
        const canvas = await html2canvas(pageDiv, {
          scale: 2,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          x: 0,
          y: 0,
          width: CONTAINER_WIDTH_PX,
          height: pageHeight,
          windowWidth: CONTAINER_WIDTH_PX,
          windowHeight: pageHeight,
          scrollX: 0,
          scrollY: 0,
        });

        if (addedFirstPdfPage) {
          pdf.addPage('a4', 'portrait');
        }
        addedFirstPdfPage = true;

        const sliceHeightMm = (pageHeight / MAX_PAGE_HEIGHT_PX) * PRINTABLE_HEIGHT_MM;
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(
          imgData,
          'PNG',
          MARGIN_MM,
          MARGIN_MM,
          PRINTABLE_WIDTH_MM,
          Math.min(sliceHeightMm, PRINTABLE_HEIGHT_MM),
          undefined,
          'FAST'
        );
      } else {
        let offsetY = 0;
        while (offsetY < pageHeight) {
          const chunkHeight = Math.min(MAX_PAGE_HEIGHT_PX, pageHeight - offsetY);
          const canvas = await html2canvas(pageDiv, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff',
            x: 0,
            y: offsetY,
            width: CONTAINER_WIDTH_PX,
            height: chunkHeight,
            windowWidth: CONTAINER_WIDTH_PX,
            windowHeight: pageHeight,
            scrollX: 0,
            scrollY: 0,
          });

          if (addedFirstPdfPage) {
            pdf.addPage('a4', 'portrait');
          }
          addedFirstPdfPage = true;

          const chunkHeightMm = (chunkHeight / MAX_PAGE_HEIGHT_PX) * PRINTABLE_HEIGHT_MM;
          const imgData = canvas.toDataURL('image/png');
          pdf.addImage(
            imgData,
            'PNG',
            MARGIN_MM,
            MARGIN_MM,
            PRINTABLE_WIDTH_MM,
            Math.min(chunkHeightMm, PRINTABLE_HEIGHT_MM),
            undefined,
            'FAST'
          );
          offsetY += chunkHeight;
        }
      }
    }

    pdf.save(filename);
  } finally {
    stage.remove();
    imgResetStyle.remove();
  }
}
