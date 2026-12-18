import React, { useState, useRef, useMemo } from 'react';
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Copy,
  Check,
  Download,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Zap,
  ShieldCheck,
  Table as TableIcon,
  AlertCircle,
  AlertTriangle,
  Eye,
  Code as CodeIcon,
} from 'lucide-react';
import { convertDocxToMarkdown } from '../core/docx-to-md';
import { convertPdfToMarkdown } from '../core/pdf-to-md';
import { estimateTokenMetrics, TokenMetrics } from '../core/token-counter';
import { parseMarkdown } from '../core/parser';
import type { Heading, Paragraph, List, Table, Code, Blockquote, PhrasingContent } from 'mdast';

interface ReverseConverterProps {
  onOpenInEditor: (markdown: string, suggestedTitle: string) => void;
}

function renderExtractedPhrasing(nodes: PhrasingContent[]): React.ReactNode {
  return nodes.map((node, idx) => {
    if (node.type === 'text') return <span key={idx}>{node.value}</span>;
    if (node.type === 'strong') return <strong key={idx} className="font-semibold text-white">{renderExtractedPhrasing(node.children)}</strong>;
    if (node.type === 'emphasis') return <em key={idx} className="italic">{renderExtractedPhrasing(node.children)}</em>;
    if (node.type === 'inlineCode') return <code key={idx} className="px-1 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono text-xs">{node.value}</code>;
    if (node.type === 'link') return <a key={idx} href={node.url} target="_blank" rel="noreferrer" className="text-blue-400 underline">{renderExtractedPhrasing(node.children as PhrasingContent[])}</a>;
    return null;
  });
}

export const ReverseConverter: React.FC<ReverseConverterProps> = ({ onOpenInEditor }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [markdownOutput, setMarkdownOutput] = useState<string>('');
  const [tokenMetrics, setTokenMetrics] = useState<TokenMetrics | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [visualContentInfo, setVisualContentInfo] = useState<{
    count: number;
    pages?: number[];
    fileType: 'docx' | 'pdf';
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedPreview = useMemo(() => {
    if (activeTab !== 'preview' || !markdownOutput) return null;
    try {
      return parseMarkdown(markdownOutput);
    } catch {
      return null;
    }
  }, [activeTab, markdownOutput]);

  const processFile = async (selectedFile: File) => {
    const ext = selectedFile.name.split('.').pop()?.toLowerCase();
    if (ext !== 'docx' && ext !== 'pdf') {
      setError('Formato no compatible. Por favor sube un archivo Word (.docx) o PDF (.pdf).');
      return;
    }

    const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setError('El archivo excede el límite de 25 MB para procesamiento en cliente.');
      return;
    }

    setError(null);
    setFile(selectedFile);
    setIsProcessing(true);
    setStatusMessage(`Cargando ${selectedFile.name}...`);

    try {
      const buffer = await selectedFile.arrayBuffer();
      let extractedMd = '';
      let pagesCount: number | undefined = undefined;

      if (ext === 'docx') {
        setStatusMessage('Extrayendo estructura OpenXML, títulos y tablas...');
        const result = await convertDocxToMarkdown(buffer);
        extractedMd = result.markdown;
        setVisualContentInfo(
          result.imageCount > 0 ? { count: result.imageCount, fileType: 'docx' } : null
        );
      } else {
        setStatusMessage('Analizando coordenadas y tipografía con PDF.js...');
        const result = await convertPdfToMarkdown(buffer);
        extractedMd = result.markdown;
        pagesCount = result.pageCount;
        setVisualContentInfo(
          result.imageCount > 0
            ? { count: result.imageCount, pages: result.pagesWithImages, fileType: 'pdf' }
            : null
        );
      }

      setMarkdownOutput(extractedMd);
      setTokenMetrics(estimateTokenMetrics(extractedMd, pagesCount));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido al procesar el archivo.');
    } finally {
      setIsProcessing(false);
      setStatusMessage('');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const handleCopy = async () => {
    if (!markdownOutput) return;
    try {
      await navigator.clipboard.writeText(markdownOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignorar fallo de portapapeles
    }
  };

  const handleDownloadMd = () => {
    if (!markdownOutput || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const blob = new Blob([markdownOutput], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseName}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSendToEditor = () => {
    if (!markdownOutput || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    onOpenInEditor(markdownOutput, baseName);
  };

  const handleReset = () => {
    setFile(null);
    setMarkdownOutput('');
    setTokenMetrics(null);
    setVisualContentInfo(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 flex flex-col gap-5">
      {/* Encabezado */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/35 to-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                Extractor de Contexto
              </span>
              <span className="text-xs text-slate-400">Procesamiento 100% local en navegador</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Convierte Word (.docx) y PDF a Markdown
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Extrae texto limpio y tablas GFM para reutilizar documentación o reducir tokens al consultar modelos de lenguaje.
            </p>
          </div>

          {file && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors self-start md:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cargar otro documento
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/50 border border-rose-800/80 rounded-xl p-4 flex items-start gap-3 text-rose-200 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">No se pudo procesar el archivo:</p>
            <p className="text-rose-300/90 text-xs mt-1">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-white text-xs underline">
            Cerrar
          </button>
        </div>
      )}

      {/* Zona de carga */}
      {!file && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 sm:p-12 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-4 ${
            isDragging
              ? 'border-indigo-400 bg-indigo-950/20 scale-[1.01]'
              : 'border-slate-800 bg-slate-900/50 hover:bg-slate-900/80 hover:border-slate-700'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.pdf"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shadow-inner">
            <UploadCloud className="w-8 h-8" />
          </div>

          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">
              Arrastra aquí tu archivo <span className="text-blue-400">Word (.docx)</span> o{' '}
              <span className="text-rose-400">PDF (.pdf)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              O haz clic para seleccionarlo desde tu equipo (máximo 25 MB)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 max-w-3xl w-full text-left pointer-events-none">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3">
              <Zap className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-slate-200">Menor Consumo de Tokens</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Extrae texto plano estructurado en lugar de enviar capturas pesadas por página.
                </p>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3">
              <TableIcon className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-slate-200">Tablas GFM</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Conserva tablas estructuradas de Word en formato Markdown estándar.
                </p>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-slate-200">Ejecución Local</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Los documentos se procesan en la memoria del navegador sin enviarse a servidores.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <h3 className="text-base font-semibold text-white">Procesando documento</h3>
          <p className="text-xs text-slate-400 animate-pulse">{statusMessage}</p>
        </div>
      )}

      {!isProcessing && markdownOutput && tokenMetrics && (
        <div className="flex flex-col gap-5">
          {/* Métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-indigo-400" />
                Tokens Estimados
              </span>
              <div className="mt-2">
                <span className="text-2xl font-bold text-white tracking-tight">
                  ~{tokenMetrics.markdownTokens.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  {tokenMetrics.wordCount.toLocaleString()} palabras
                </span>
              </div>
            </div>

            <div className="bg-emerald-950/30 border border-emerald-800/60 rounded-xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Reducción Estimada
              </span>
              <div className="mt-2">
                <span className="text-2xl font-bold text-emerald-300 tracking-tight">
                  -{tokenMetrics.savingsPercent}%
                </span>
                <span className="text-[11px] text-emerald-400/80 block mt-0.5">
                  vs ~{tokenMetrics.rawEstimatedTokens.toLocaleString()} en bruto
                </span>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Lectura Estimada
              </span>
              <div className="mt-2">
                <span className="text-2xl font-bold text-slate-200 tracking-tight">
                  &lt; {tokenMetrics.estimatedReadingTimeSeconds}s
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Contexto compacto
                </span>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                {file?.name.endsWith('.docx') ? (
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-rose-400" />
                )}
                Archivo Origen
              </span>
              <div className="mt-2 truncate">
                <span className="text-sm font-semibold text-slate-200 truncate block" title={file?.name}>
                  {file?.name}
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  {file ? (file.size / 1024).toFixed(1) : 0} KB
                </span>
              </div>
            </div>
          </div>

          {visualContentInfo && visualContentInfo.count > 0 && (
            <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-3.5 flex items-start gap-3 text-amber-200 text-xs shadow-sm animate-fade-in">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">
                <strong className="text-amber-300 font-semibold">Contenido visual detectado:</strong>{' '}
                Se encontraron <strong>{visualContentInfo.count} imagen(es) o gráfico(s)</strong>
                {visualContentInfo.pages && visualContentInfo.pages.length > 0 && (
                  <span>
                    {' '}
                    (página{visualContentInfo.pages.length === 1 ? '' : 's'}{' '}
                    {visualContentInfo.pages.join(', ')})
                  </span>
                )}
                . Los gráficos no se convierten a texto; se insertaron marcadores en el Markdown indicando su ubicación.
              </div>
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="relative inline-grid grid-cols-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
              <div
                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-md bg-indigo-600 shadow-sm transition-transform duration-200 ease-out pointer-events-none ${
                  activeTab === 'editor' ? 'translate-x-1' : 'translate-x-[calc(100%+4px)]'
                }`}
              />
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`relative z-10 flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === 'editor' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <CodeIcon className="w-3.5 h-3.5" />
                Markdown Fuente
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`relative z-10 flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === 'preview' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Vista Previa
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleCopy}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold whitespace-nowrap rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/20 transition-all active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-white" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar Markdown</span>
                  </>
                )}
              </button>

              <button
                onClick={handleDownloadMd}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Descargar</span> .md
              </button>

              <button
                onClick={handleSendToEditor}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20 transition-all"
              >
                <span>Abrir en Editor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Editor o Vista Previa AST */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-[440px] sm:h-[560px]">
            {activeTab === 'editor' ? (
              <textarea
                value={markdownOutput}
                onChange={(e) => {
                  const newText = e.target.value;
                  setMarkdownOutput(newText);
                  setTokenMetrics(estimateTokenMetrics(newText));
                }}
                className="w-full flex-1 p-5 bg-slate-950 text-slate-200 font-mono text-xs sm:text-sm leading-relaxed resize-none outline-none focus:ring-1 focus:ring-indigo-500/50"
                spellCheck={false}
                placeholder="El contenido Markdown extraído aparecerá aquí..."
              />
            ) : (
              <div className="flex-1 p-5 sm:p-6 overflow-y-auto bg-slate-950 text-slate-300 text-sm space-y-3">
                {parsedPreview?.children.map((node, idx) => {
                  if (node.type === 'heading') {
                    const h = node as Heading;
                    return (
                      <h3 key={idx} className="font-bold text-white text-base pt-2">
                        {renderExtractedPhrasing(h.children)}
                      </h3>
                    );
                  }
                  if (node.type === 'paragraph') {
                    return (
                      <p key={idx} className="leading-relaxed">
                        {renderExtractedPhrasing((node as Paragraph).children)}
                      </p>
                    );
                  }
                  if (node.type === 'list') {
                    const list = node as List;
                    const Tag = list.ordered ? 'ol' : 'ul';
                    return (
                      <Tag key={idx} className={`pl-6 space-y-1 ${list.ordered ? 'list-decimal' : 'list-disc'}`}>
                        {list.children.map((li, i) => (
                          <li key={i}>
                            {li.children.map((c, j) =>
                              c.type === 'paragraph' ? (
                                <span key={j}>{renderExtractedPhrasing((c as Paragraph).children)}</span>
                              ) : null
                            )}
                          </li>
                        ))}
                      </Tag>
                    );
                  }
                  if (node.type === 'code') {
                    return (
                      <pre key={idx} className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono overflow-x-auto text-slate-200">
                        {(node as Code).value}
                      </pre>
                    );
                  }
                  if (node.type === 'blockquote') {
                    return (
                      <blockquote key={idx} className="pl-3 border-l-2 border-amber-500/60 text-amber-200/90 italic text-xs">
                        {(node as Blockquote).children.map((c, j) =>
                          c.type === 'paragraph' ? (
                            <p key={j}>{renderExtractedPhrasing((c as Paragraph).children)}</p>
                          ) : null
                        )}
                      </blockquote>
                    );
                  }
                  if (node.type === 'table') {
                    const t = node as Table;
                    return (
                      <div key={idx} className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs border border-slate-800">
                          <tbody>
                            {t.children.map((r, rIdx) => (
                              <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-900 font-semibold text-white' : 'border-t border-slate-800'}>
                                {r.children.map((c, cIdx) => (
                                  <td key={cIdx} className="p-2 border border-slate-800">
                                    {renderExtractedPhrasing(c.children)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
