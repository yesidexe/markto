import React, { useEffect, useState, useMemo, useRef } from 'react';
import { parseMarkdown } from '../core/parser';
import { sanitizeAst } from '../core/sanitizer';
import { renderMermaidToPng, MermaidPngResult } from '../core/mermaid';
import { FormattingOptions } from '../core/types';
import { ZoomIn, ZoomOut, Scissors } from 'lucide-react';
import katex from 'katex';
import type {
  Root,
  RootContent,
  Heading,
  Paragraph,
  List,
  ListItem,
  Table,
  TableRow,
  TableCell,
  Code,
  Blockquote,
  PhrasingContent,
} from 'mdast';

interface PreviewProps {
  markdown: string;
  options: FormattingOptions;
  onMermaidImagesUpdated: (images: Record<string, MermaidPngResult>) => void;
}

const A4_PAGE_CONTENT_HEIGHT_PX = 1009;

export const Preview: React.FC<PreviewProps> = ({
  markdown,
  options,
  onMermaidImagesUpdated,
}) => {
  const [mermaidSvgs, setMermaidSvgs] = useState<Record<string, string>>({});
  const [mermaidErrors, setMermaidErrors] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState<number>(1);
  const [showPageGuides, setShowPageGuides] = useState<boolean>(false);
  const [estimatedPages, setEstimatedPages] = useState<number>(1);

  const pageRef = useRef<HTMLDivElement>(null);
  // Caché por código+tema+escala para no recompilar diagramas intactos al editar otro texto
  const svgCacheRef = useRef<Map<string, string>>(new Map());
  const pngCacheRef = useRef<Map<string, MermaidPngResult>>(new Map());

  const { sanitizedAst, mermaidBlocks } = useMemo(() => {
    try {
      const raw = parseMarkdown(markdown);
      const res = sanitizeAst(raw, options);
      return { sanitizedAst: res.ast, mermaidBlocks: res.mermaidBlocks };
    } catch (err) {
      console.error('Error al parsear Markdown:', err);
      return { sanitizedAst: null, mermaidBlocks: [] };
    }
  }, [markdown, options]);

  const mermaidSignature = useMemo(() => {
    const blocksSig = mermaidBlocks.map((b) => `${b.id}:${b.code}`).join('\n---MERMAID---\n');
    return `${options.mermaidTheme}::${options.mermaidDpiScale}::${blocksSig}`;
  }, [mermaidBlocks, options.mermaidTheme, options.mermaidDpiScale]);

  // Compila bloques Mermaid a SVG (vista previa) y PNG (exportación Word/PDF) sin condiciones de carrera
  useEffect(() => {
    let isCancelled = false;

    async function processMermaids() {
      const nextSvgs: Record<string, string> = {};
      const nextErrors: Record<string, string> = {};
      const nextPngs: Record<string, MermaidPngResult> = {};

      // Poblar inmediatamente lo que ya esté en caché
      for (const block of mermaidBlocks) {
        const cacheKey = `${options.mermaidTheme}:${options.mermaidDpiScale}:${block.code.trim()}`;
        const cachedSvg = svgCacheRef.current.get(cacheKey);
        const cachedPng = pngCacheRef.current.get(cacheKey);
        if (cachedSvg) nextSvgs[block.id] = cachedSvg;
        if (cachedPng) nextPngs[block.id] = cachedPng;
      }

      if (Object.keys(nextSvgs).length > 0) {
        setMermaidSvgs({ ...nextSvgs });
        onMermaidImagesUpdated({ ...nextPngs });
      }

      for (const block of mermaidBlocks) {
        if (isCancelled) return;
        const cacheKey = `${options.mermaidTheme}:${options.mermaidDpiScale}:${block.code.trim()}`;
        if (svgCacheRef.current.has(cacheKey) && pngCacheRef.current.has(cacheKey)) {
          continue;
        }

        try {
          const { svg, png } = await renderMermaidToPng(
            block.id,
            block.code,
            options.mermaidTheme,
            options.mermaidDpiScale || 2.0
          );
          if (isCancelled) return;

          svgCacheRef.current.set(cacheKey, svg);
          pngCacheRef.current.set(cacheKey, png);

          nextSvgs[block.id] = svg;
          nextPngs[block.id] = png;
          setMermaidSvgs({ ...nextSvgs });
          onMermaidImagesUpdated({ ...nextPngs });
        } catch (err) {
          if (!isCancelled) {
            const errorMsg = err instanceof Error ? err.message : 'Error de sintaxis en diagrama Mermaid';
            nextErrors[block.id] = errorMsg;
            setMermaidErrors({ ...nextErrors });
          }
        }
      }

      if (!isCancelled) {
        setMermaidErrors(nextErrors);
        onMermaidImagesUpdated({ ...nextPngs });
      }
    }

    if (mermaidBlocks.length > 0) {
      processMermaids();
    } else {
      setMermaidSvgs({});
      setMermaidErrors({});
      onMermaidImagesUpdated({});
    }

    return () => {
      isCancelled = true;
    };
  }, [mermaidSignature]);

  // Calcular estimación de páginas A4 al cambiar altura de la hoja
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;

    const updatePageEstimate = () => {
      const contentHeight = Math.max(el.scrollHeight - 96, 1);
      setEstimatedPages(Math.max(1, Math.ceil(contentHeight / A4_PAGE_CONTENT_HEIGHT_PX)));
    };

    updatePageEstimate();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updatePageEstimate);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [sanitizedAst, mermaidSvgs, options]);

  const renderPhrasing = (children: PhrasingContent[]): React.ReactNode => {
    return children.map((child, idx) => {
      if (child.type === 'text') {
        return <span key={idx}>{child.value}</span>;
      }
      if (child.type === 'strong') {
        return (
          <strong key={idx} className="font-bold">
            {renderPhrasing(child.children)}
          </strong>
        );
      }
      if (child.type === 'emphasis') {
        return (
          <em key={idx} className="italic">
            {renderPhrasing(child.children)}
          </em>
        );
      }
      if (child.type === 'delete') {
        return (
          <del key={idx} className="line-through text-slate-500">
            {renderPhrasing(child.children)}
          </del>
        );
      }
      if (child.type === 'break') {
        return <br key={idx} />;
      }
      if (child.type === 'html') {
        if (/^<br\s*\/?>$/i.test(child.value.trim())) {
          return <br key={idx} />;
        }
        return null;
      }
      if (child.type === 'inlineCode') {
        const keepTogether = child.value.length <= 24;
        return (
          <code
            key={idx}
            className={`px-1 py-0.5 rounded text-[0.86em] bg-slate-100 text-slate-800 border border-slate-200/90 font-mono align-baseline ${
              keepTogether ? 'whitespace-nowrap' : ''
            }`}
            style={{ fontFamily: `"${options.codeFontFamily}", "JetBrains Mono", monospace` }}
          >
            {child.value}
          </code>
        );
      }
      if (child.type === 'image') {
        return (
          <img
            key={idx}
            src={child.url}
            alt={child.alt || ''}
            className="max-w-full h-auto my-2 rounded border border-slate-200 inline-block"
          />
        );
      }
      if (child.type === 'link') {
        return (
          <a
            key={idx}
            href={child.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 underline hover:text-blue-800"
          >
            {renderPhrasing(child.children as PhrasingContent[])}
          </a>
        );
      }
      if ((child as { type: string }).type === 'inlineMath') {
        const mathVal = (child as { value?: string }).value || '';
        try {
          const html = katex.renderToString(mathVal, { displayMode: false, throwOnError: false });
          return (
            <span
              key={idx}
              className="katex-inline mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={idx} className="text-red-500 font-mono">
              ${mathVal}$
            </code>
          );
        }
      }
      return null;
    });
  };

  const renderNodes = (ast: Root | null): React.ReactNode => {
    if (!ast) return null;

    const renderList = (list: List, key?: number | string): React.ReactNode => {
      const ListTag = list.ordered ? 'ol' : 'ul';
      return (
        <ListTag
          key={key}
          start={list.ordered && typeof list.start === 'number' ? list.start : undefined}
          className={`my-1.5 pl-6 ${list.ordered ? 'list-decimal' : 'list-disc'}`}
          style={{
            fontSize: `${options.bodyFontSizePt}pt`,
            lineHeight: options.lineSpacing,
            fontFamily: options.fontFamily,
          }}
        >
          {list.children.map((item: ListItem, itemIdx: number) => (
            <li key={itemIdx} className="mb-1.5">
              {item.children.map((child, cIdx) => {
                if (child.type === 'paragraph') {
                  return (
                    <span key={cIdx} className={cIdx > 0 ? 'block mt-1' : undefined}>
                      {renderPhrasing((child as Paragraph).children)}
                    </span>
                  );
                }
                if (child.type === 'list') {
                  return renderList(child as List, cIdx);
                }
                if (child.type === 'code' || (child as { type: string }).type === 'math' || child.type === 'blockquote') {
                  return (
                    <div key={cIdx} className="my-1.5">
                      {renderNodes({ type: 'root', children: [child as RootContent] })}
                    </div>
                  );
                }
                return null;
              })}
            </li>
          ))}
        </ListTag>
      );
    };

    return ast.children.map((node, index) => {
      if (node.type === 'heading') {
        const h = node as Heading;
        let fontSize = '12pt';

        if (options.headingMode === 'hierarchical' || options.headingMode === 'native-word') {
          if (h.depth === 1) fontSize = '14pt';
          else if (h.depth === 2) fontSize = '13pt';
          else fontSize = '12pt';
        }

        return (
          <div
            key={index}
            className="pdf-heading"
            style={{
              fontSize,
              fontWeight: 700,
              fontFamily: options.fontFamily,
              marginTop: h.depth === 1 ? '18px' : '14px',
              marginBottom: '6px',
              color: '#0f172a',
            }}
          >
            {renderPhrasing(h.children)}
          </div>
        );
      }

      if (node.type === 'paragraph') {
        const p = node as Paragraph;
        return (
          <p
            key={index}
            style={{
              fontSize: `${options.bodyFontSizePt}pt`,
              lineHeight: options.lineSpacing,
              marginBottom: `${options.paragraphSpacingAfterPt}pt`,
              fontFamily: options.fontFamily,
              color: '#1e293b',
            }}
          >
            {renderPhrasing(p.children)}
          </p>
        );
      }

      if (node.type === 'list') {
        return renderList(node as List, index);
      }

      if (node.type === 'code') {
        const codeNode = node as Code;
        const mermaidId = (codeNode as { data?: { mermaidId?: string } }).data?.mermaidId;

        if (mermaidId) {
          if (mermaidErrors[mermaidId]) {
            return (
              <div
                key={index}
                data-pdf-block
                className="my-3 p-3 bg-rose-50 border border-rose-300 rounded text-rose-700 text-xs font-mono"
              >
                <strong>Error al compilar diagrama Mermaid:</strong> {mermaidErrors[mermaidId]}
              </div>
            );
          }

          if (mermaidSvgs[mermaidId]) {
            return (
              <div
                key={index}
                data-pdf-block
                data-mermaid-id={mermaidId}
                className="my-5 flex flex-col items-center justify-center p-4 bg-white border border-slate-200 rounded-lg"
              >
                <div
                  className="w-full flex justify-center overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: mermaidSvgs[mermaidId] }}
                />
              </div>
            );
          }

          return (
            <div
              key={index}
              data-pdf-block
              data-mermaid-id={mermaidId}
              className="my-3 p-4 bg-slate-50 border border-slate-200 rounded text-center text-xs text-slate-500 animate-pulse"
            >
              Compilando diagrama Mermaid...
            </div>
          );
        }

        return (
          <div
            key={index}
            data-pdf-block
            className="my-3 p-3.5 bg-slate-50 border border-slate-200 border-l-4 border-l-slate-400 rounded text-slate-800 overflow-x-auto shadow-sm"
            style={{
              fontFamily: `"${options.codeFontFamily}", "JetBrains Mono", monospace`,
              fontSize: `${options.codeFontSizePt}pt`,
            }}
          >
            <pre className="m-0 leading-relaxed font-mono whitespace-pre">{codeNode.value}</pre>
          </div>
        );
      }

      if (node.type === 'table') {
        const table = node as Table;
        return (
          <div key={index} className="my-4 overflow-x-auto">
            <table
              className="w-full border-collapse"
              style={{
                fontFamily: options.fontFamily,
                fontSize: `${options.tableFontSizePt}pt`,
              }}
            >
              <tbody>
                {table.children.map((row: TableRow, rIdx: number) => {
                  const isHeader = rIdx === 0;
                  return (
                    <tr
                      key={rIdx}
                      style={{
                        backgroundColor: isHeader
                          ? `#${options.tableHeaderShading}`
                          : rIdx % 2 === 0
                          ? '#ffffff'
                          : '#fafafa',
                      }}
                    >
                      {row.children.map((cell: TableCell, cIdx: number) => {
                        const Tag = isHeader ? 'th' : 'td';
                        const align = table.align?.[cIdx];
                        const alignClass =
                          align === 'center'
                            ? 'text-center'
                            : align === 'right'
                            ? 'text-right'
                            : isHeader
                            ? 'text-center'
                            : 'text-left';

                        return (
                          <Tag
                            key={cIdx}
                            className={`p-2 border border-slate-300 ${alignClass} ${
                              isHeader ? 'font-bold text-slate-900' : 'text-slate-800'
                            }`}
                          >
                            {renderPhrasing(cell.children)}
                          </Tag>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }

      if ((node as { type: string }).type === 'math') {
        const mathVal = (node as { value?: string }).value || '';
        try {
          const html = katex.renderToString(mathVal, { displayMode: true, throwOnError: false });
          return (
            <div
              key={index}
              data-pdf-block
              className="my-4 py-2 flex justify-center overflow-x-auto text-slate-900"
              style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <div key={index} className="my-3 p-3 bg-red-50 text-red-600 font-mono text-sm rounded">
              $${mathVal}$$
            </div>
          );
        }
      }

      if (node.type === 'blockquote') {
        const bq = node as Blockquote;
        return (
          <blockquote
            key={index}
            data-pdf-block
            className="my-3 pl-4 border-l-4 border-slate-300 italic text-slate-700"
            style={{
              fontFamily: options.fontFamily,
              fontSize: `${options.bodyFontSizePt}pt`,
              lineHeight: options.lineSpacing,
            }}
          >
            {renderNodes({ type: 'root', children: bq.children })}
          </blockquote>
        );
      }

      if (node.type === 'thematicBreak') {
        return <hr key={index} className="my-4 border-slate-300" />;
      }

      return null;
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      {/* Barra superior del previsualizador */}
      <div className="px-3 sm:px-4 py-2 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400 no-print">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-slate-200 truncate">Vista Previa</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 text-[11px] font-medium border border-slate-700/70 whitespace-nowrap">
            ~{estimatedPages} {estimatedPages === 1 ? 'pág. A4' : 'págs. A4'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowPageGuides((v) => !v)}
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
              showPageGuides
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-slate-800/80 border-slate-700/80 text-slate-400 hover:text-slate-200'
            }`}
            title="Mostrar líneas guía aproximadas de salto de página A4"
          >
            <Scissors className="w-3 h-3" />
            <span>Guías A4</span>
          </button>

          <div className="flex items-center bg-slate-800/80 border border-slate-700/80 rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
              className="p-1 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              title="Alejar zoom"
              aria-label="Alejar zoom"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-[11px] font-mono text-slate-300 hover:text-white"
              title="Restablecer zoom al 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
              className="p-1 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              title="Acercar zoom"
              aria-label="Acercar zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Lienzo de hoja virtual */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950/75 block">
        <div style={{ zoom }}>
          <div
            ref={pageRef}
            id="word-page-container"
            className={`word-page mx-auto mb-16 ${showPageGuides ? 'show-page-guides' : ''}`}
          >
            {renderNodes(sanitizedAst)}
          </div>
        </div>
      </div>
    </div>
  );
};
