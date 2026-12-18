import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Header, AppMode } from './components/Header';
import { Editor } from './components/Editor';
import { Preview } from './components/Preview';
import { SettingsModal } from './components/SettingsModal';
import { ExportConfirmModal } from './components/ExportConfirmModal';
import { ToastContainer, ToastItem, ToastType } from './components/Toast';
import { PRESETS, DEFAULT_OPTIONS } from './core/presets';
import { FormattingOptions } from './core/types';
import { parseMarkdown } from './core/parser';
import { sanitizeAst } from './core/sanitizer';
import { renderMermaidToPng, MermaidPngResult } from './core/mermaid';
import { Columns2, FileEdit, Eye } from 'lucide-react';

const ReverseConverter = lazy(() =>
  import('./components/ReverseConverter').then((m) => ({ default: m.ReverseConverter }))
);

type DesktopViewMode = 'editor' | 'split' | 'preview';

const DESKTOP_VIEWS: { id: DesktopViewMode; label: string; icon: typeof FileEdit }[] = [
  { id: 'editor', label: 'Editor', icon: FileEdit },
  { id: 'split', label: 'Dividido', icon: Columns2 },
  { id: 'preview', label: 'Vista Previa', icon: Eye },
];

const STORAGE_KEY = 'markto_workspace_v1';

const SAMPLE_MARKDOWN = `# Informe Técnico de Arquitectura y Desarrollo

Este proyecto demuestra la conversión de Markdown a Word (.docx) y PDF manteniendo formato limpio para entregas académicas o técnicas.

---

## 1. Alcance del Documento

Al exportar documentación técnica a formatos editables como Microsoft Word (.docx), es común encontrar fuentes desproporcionadas, estilos vinculados incompatibles o líneas horizontales mal ajustadas.

Con **markto**, el documento se compila aplicando tipografía uniforme: cuerpo en Arial 11 pt, tablas en 10 pt y títulos planos en Arial 12 pt negrita.

> [!NOTE]
> Los avisos de estilo GitHub/Obsidian se transforman automáticamente en párrafos formales con prefijo en negrita sin romper la estructura de Word.

---

## 2. Parámetros de Formato

| Componente | Configuración | Propósito |
| :--- | :--- | :--- |
| **Texto del Cuerpo** | Arial 11 pt | Lectura clara y uniforme en entregas formales. |
| **Encabezados** | Arial 12 pt Negrita | Títulos planos que evitan conflictos de estilos en Word. |
| **Tablas** | Arial 10 pt con bordes | Mejor densidad visual respetando los márgenes A4. |
| **Separadores** | Opcionales (\`---\`) | Suprimidos por defecto para evitar cortes de página. |

---

## 3. Diagrama de Flujo

Los diagramas definidos en Mermaid se compilan localmente en el navegador sobre fondo claro:

\`\`\`mermaid
flowchart TD
    MD["Markdown (.md)"] --> PARSER["Parser AST (remark-gfm)"]
    PARSER --> SANITIZE["Sanitizador"]
    SANITIZE --> MERMAID["Mermaid (SVG / PNG)"]
    MERMAID --> BUILDER["Generador DOCX / PDF"]
    BUILDER --> OUT["Documento Final"]
\`\`\`

---

## 4. Código, Fórmulas y Listas

\`\`\`typescript
async function exportarDocumento(markdown: string): Promise<Blob> {
  const ast = parseMarkdown(markdown);
  const { ast: cleanAst } = sanitizeAst(ast, DEFAULT_OPTIONS);
  const doc = await buildDocxDocument(cleanAst, { options: DEFAULT_OPTIONS });
  return Packer.toBlob(doc);
}
\`\`\`

Soporte para fórmulas matemáticas en línea ($E = mc^2$, $\\alpha + \\beta = \\theta$) y en bloque:

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

Resumen de capacidades:
* Exportación directa:
  * Formato editable \`.docx\` con anchos de tabla explícitos en DXA.
  * Formato \`.pdf\` paginado automáticamente sin diálogo de impresión.
* Extractor inverso:
  1. Lectura local de \`.docx\` y \`.pdf\` hacia Markdown GFM.
  2. Estimación básica de tokens y detección de páginas con imágenes.
`;

function slugifyTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractFirstH1(md: string): string | null {
  const match = md.match(/^#\s+(.+)$/m);
  if (match && match[1].trim()) {
    return slugifyTitle(match[1]);
  }
  return null;
}

interface StoredWorkspace {
  markdown?: string;
  documentTitle?: string;
  isTitleManual?: boolean;
  loadedFileName?: string | null;
  currentPresetId?: string;
  options?: Partial<FormattingOptions>;
}

function loadSavedWorkspace(): StoredWorkspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredWorkspace;
  } catch {
    return {};
  }
}

export function App() {
  const saved = useState<StoredWorkspace>(() => loadSavedWorkspace())[0];

  const [markdown, setMarkdown] = useState<string>(saved.markdown ?? SAMPLE_MARKDOWN);
  const [appMode, setAppMode] = useState<AppMode>('export');
  const [hasVisitedReverse, setHasVisitedReverse] = useState<boolean>(false);
  const [desktopView, setDesktopView] = useState<DesktopViewMode>('split');
  const [documentTitle, setDocumentTitle] = useState<string>(saved.documentTitle ?? 'informe-tecnico');
  const [isTitleManual, setIsTitleManual] = useState<boolean>(saved.isTitleManual ?? false);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(saved.loadedFileName ?? null);
  const [currentPresetId, setCurrentPresetId] = useState<string>(saved.currentPresetId ?? 'profesor-exigente');
  const [options, setOptions] = useState<FormattingOptions>({
    ...DEFAULT_OPTIONS,
    ...(saved.options || {}),
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [mermaidImages, setMermaidImages] = useState<Record<string, MermaidPngResult>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    format: 'docx' | 'pdf';
  }>({
    isOpen: false,
    format: 'docx',
  });

  const [reverseKey, setReverseKey] = useState<number>(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastType, title: string, message?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const payload: StoredWorkspace = {
          markdown,
          documentTitle,
          isTitleManual,
          loadedFileName,
          currentPresetId,
          options,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignorar si el navegador restringe cuota de almacenamiento
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [markdown, documentTitle, isTitleManual, loadedFileName, currentPresetId, options]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              markdown,
              documentTitle,
              isTitleManual,
              loadedFileName,
              currentPresetId,
              options,
            })
          );
          notify('success', 'Borrador guardado', 'Tus cambios están respaldados en el navegador.');
        } catch {
          notify('warning', 'No se pudo guardar localmente');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [markdown, documentTitle, isTitleManual, loadedFileName, currentPresetId, options, notify]);

  const handleResetHome = () => {
    setAppMode('export');
    setDesktopView('split');
    setMarkdown(SAMPLE_MARKDOWN);
    setDocumentTitle('informe-tecnico');
    setIsTitleManual(false);
    setLoadedFileName(null);
    handleSelectPreset('profesor-exigente');
    setReverseKey((prev) => prev + 1);
    setIsSettingsOpen(false);
    setConfirmModal({ isOpen: false, format: 'docx' });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // No-op
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isTitleManual) {
      const detected = extractFirstH1(markdown);
      if (detected) {
        setDocumentTitle(detected);
      }
    }
  }, [markdown, isTitleManual]);

  const handleTitleChange = (newTitle: string) => {
    setIsTitleManual(true);
    setDocumentTitle(newTitle);
  };

  const handleSelectPreset = (presetId: string) => {
    setCurrentPresetId(presetId);
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setOptions({ ...preset.options });
    }
  };

  const handleDownloadMd = () => {
    const cleanName = (documentTitle || 'documento').replace(/\.md$/i, '');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${cleanName}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('success', `Descargado ${cleanName}.md`);
  };

  const resolveMermaidImages = async (mermaidBlocks: { id: string; code: string }[]) => {
    const resolvedImages: Record<string, MermaidPngResult> = { ...mermaidImages };
    const failedDiagramIds: string[] = [];

    for (const block of mermaidBlocks) {
      if (!resolvedImages[block.id]?.base64) {
        try {
          const { png } = await renderMermaidToPng(
            block.id,
            block.code,
            options.mermaidTheme,
            options.mermaidDpiScale || 2.0
          );
          resolvedImages[block.id] = png;
        } catch {
          failedDiagramIds.push(block.id);
        }
      }
    }

    return { resolvedImages, failedDiagramIds };
  };

  const handleConfirmExport = async (finalFilename: string) => {
    const rawAst = parseMarkdown(markdown);
    const { ast: cleanAst, mermaidBlocks } = sanitizeAst(rawAst, options);

    if (confirmModal.format === 'docx') {
      try {
        setIsExportingDocx(true);
        const [{ resolvedImages, failedDiagramIds }, { buildDocxDocument }, { Packer }] =
          await Promise.all([
            resolveMermaidImages(mermaidBlocks),
            import('./core/docx-builder'),
            import('docx'),
          ]);

        const doc = await buildDocxDocument(cleanAst, {
          options,
          mermaidImages: resolvedImages,
        });

        const blob = await Packer.toBlob(doc);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = finalFilename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));

        if (failedDiagramIds.length > 0) {
          notify(
            'warning',
            `Archivo ${finalFilename} descargado con advertencias`,
            `${failedDiagramIds.length} diagrama(s) Mermaid tenían errores y se insertaron como texto.`
          );
        } else {
          notify('success', `Documento ${finalFilename} descargado`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Error inesperado';
        notify('error', 'No se pudo generar el archivo .docx', msg);
      } finally {
        setIsExportingDocx(false);
      }
    } else {
      const pageEl = document.getElementById('word-page-container');
      if (!pageEl) {
        notify('error', 'No se encontró la vista previa del documento');
        return;
      }

      try {
        setIsExportingPdf(true);
        setPdfProgress(null);
        const [{ resolvedImages }, { exportElementToPdf }] = await Promise.all([
          resolveMermaidImages(mermaidBlocks),
          import('./core/pdf-exporter'),
        ]);

        await exportElementToPdf(pageEl, {
          filename: finalFilename,
          fontFamily: options.fontFamily,
          fontSizePt: options.bodyFontSizePt,
          mermaidImages: resolvedImages,
          onProgress: (current, total) => setPdfProgress({ current, total }),
        });
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        notify('success', `PDF ${finalFilename} descargado`);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Error al renderizar PDF.';
        notify('error', 'Error al generar el PDF directo', errorMsg);
      } finally {
        setIsExportingPdf(false);
        setPdfProgress(null);
      }
    }
  };

  const currentPreset = PRESETS.find((p) => p.id === currentPresetId) || PRESETS[0];
  const activeViewIndex = DESKTOP_VIEWS.findIndex((v) => v.id === desktopView);

  const handleModeChange = (mode: AppMode) => {
    if (mode === 'reverse') {
      setHasVisitedReverse(true);
    }
    setAppMode(mode);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Header
        currentMode={appMode}
        onChangeMode={handleModeChange}
        documentTitle={documentTitle}
        onTitleChange={handleTitleChange}
        currentPresetId={currentPresetId}
        onSelectPreset={handleSelectPreset}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onExportDocx={() => setConfirmModal({ isOpen: true, format: 'docx' })}
        onExportPdf={() => setConfirmModal({ isOpen: true, format: 'pdf' })}
        onDownloadMd={handleDownloadMd}
        isExportingDocx={isExportingDocx}
        isExportingPdf={isExportingPdf}
        options={options}
        onResetHome={handleResetHome}
      />

      <div className={appMode === 'export' ? 'block animate-fade-in' : 'hidden'}>
        <div className="hidden lg:flex max-w-7xl w-full mx-auto px-6 pt-3 items-center justify-between text-xs text-slate-400">
          <span className="truncate">{currentPreset.description}</span>

          <div
            className="relative inline-grid grid-cols-3 bg-slate-900 border border-slate-800 rounded-lg p-0.5 flex-shrink-0 ml-4 shadow-inner"
            role="tablist"
            aria-label="Distribución de paneles"
          >
            <div
              className="absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-md bg-slate-800 border border-slate-700/70 shadow-sm transition-transform duration-300 ease-out pointer-events-none"
              style={{ transform: `translateX(${activeViewIndex * 100}%)` }}
            />
            {DESKTOP_VIEWS.map(({ id, label, icon: Icon }) => {
              const isActive = desktopView === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setDesktopView(id)}
                  className={`relative z-10 flex items-center justify-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-medium transition-colors duration-200 whitespace-nowrap ${
                    isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <main
          className={`flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:pt-3 flex flex-col lg:flex-row items-stretch gap-4 sm:gap-6 transition-[gap] duration-300 ease-out ${
            desktopView === 'split' ? 'lg:gap-6' : 'lg:gap-0'
          }`}
        >
          <div
            className={`h-[460px] sm:h-[580px] lg:h-[calc(100vh-128px)] min-w-0 no-print transition-[width,opacity] duration-300 ease-out ${
              desktopView === 'editor'
                ? 'w-full lg:w-full opacity-100'
                : desktopView === 'split'
                  ? 'w-full lg:w-1/2 opacity-100'
                  : 'w-full lg:w-0 lg:opacity-0 lg:overflow-hidden lg:pointer-events-none'
            }`}
          >
            <Editor
              value={markdown}
              onChange={(newMd) => setMarkdown(newMd)}
              onFileLoaded={(newMd, fileName) => {
                setMarkdown(newMd);
                setDocumentTitle(fileName);
                setLoadedFileName(fileName);
                setIsTitleManual(true);
                notify('info', `Archivo ${fileName}.md cargado`);
              }}
              onClear={() => {
                setMarkdown('');
                setDocumentTitle('documento');
                setLoadedFileName(null);
                setIsTitleManual(false);
              }}
              onLoadSample={() => {
                setMarkdown(SAMPLE_MARKDOWN);
                setDocumentTitle('informe-tecnico');
                setLoadedFileName(null);
                setIsTitleManual(false);
              }}
              loadedFileName={loadedFileName}
              onCopied={() => notify('success', 'Markdown copiado al portapapeles')}
            />
          </div>

          <div
            className={`h-[460px] sm:h-[580px] lg:h-[calc(100vh-128px)] min-w-0 preview-container transition-[width,opacity] duration-300 ease-out ${
              desktopView === 'preview'
                ? 'w-full lg:w-full opacity-100'
                : desktopView === 'split'
                  ? 'w-full lg:w-1/2 opacity-100'
                  : 'w-full lg:w-0 lg:opacity-0 lg:overflow-hidden lg:pointer-events-none'
            }`}
          >
            <Preview
              markdown={markdown}
              options={options}
              onMermaidImagesUpdated={setMermaidImages}
            />
          </div>
        </main>
      </div>

      {hasVisitedReverse && (
        <div className={appMode === 'reverse' ? 'block animate-fade-in' : 'hidden'}>
          <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6">
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-24 text-xs text-slate-400">
                  Cargando extractor...
                </div>
              }
            >
              <ReverseConverter
                key={reverseKey}
                onOpenInEditor={(extractedMd, suggestedTitle) => {
                  setMarkdown(extractedMd);
                  setDocumentTitle(suggestedTitle);
                  setLoadedFileName(suggestedTitle);
                  setIsTitleManual(true);
                  setAppMode('export');
                  notify('info', 'Markdown enviado al editor');
                }}
              />
            </Suspense>
          </main>
        </div>
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        options={options}
        onChangeOptions={setOptions}
      />

      <ExportConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmExport}
        format={confirmModal.format}
        defaultFilename={documentTitle || 'documento'}
        presetName={currentPreset.name}
        options={options}
        isExporting={isExportingDocx || isExportingPdf}
        pdfProgress={pdfProgress}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
