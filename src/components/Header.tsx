import React from 'react';
import {
  FileDown,
  Download,
  SlidersHorizontal,
  FileText,
  Pencil,
  Sparkles,
  PenTool,
  ShieldCheck,
  FileCode2,
} from 'lucide-react';
import { PRESETS } from '../core/presets';
import { FormattingOptions } from '../core/types';

export type AppMode = 'export' | 'reverse';

interface HeaderProps {
  currentMode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  documentTitle: string;
  onTitleChange: (newTitle: string) => void;
  currentPresetId: string;
  onSelectPreset: (presetId: string) => void;
  onOpenSettings: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onDownloadMd?: () => void;
  isExportingDocx: boolean;
  isExportingPdf: boolean;
  options: FormattingOptions;
  onResetHome?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentMode,
  onChangeMode,
  documentTitle,
  onTitleChange,
  currentPresetId,
  onSelectPreset,
  onOpenSettings,
  onExportDocx,
  onExportPdf,
  onDownloadMd,
  isExportingDocx,
  isExportingPdf,
  options,
  onResetHome,
}) => {
  const currentPreset = PRESETS.find((p) => p.id === currentPresetId) || PRESETS[0];

  return (
    <header className="bg-slate-900/95 backdrop-blur-md border-b border-slate-800/90 sticky top-0 z-30 px-3.5 sm:px-6 py-2.5 shadow-md no-print">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        {/* Marca y título editable */}
        <div className="flex items-center gap-2.5 min-w-0">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onResetHome?.();
            }}
            title="Volver al inicio / Reiniciar espacio de trabajo"
            className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0 hover:shadow-blue-500/40 hover:scale-105 active:scale-95 transition-all cursor-pointer group"
            aria-label="Ir al inicio de markto"
          >
            <FileText className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white group-hover:-rotate-6 transition-transform" />
          </a>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <a
                href="/"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onResetHome?.();
                }}
                title="Volver al inicio"
                className="font-bold text-base sm:text-lg tracking-tight text-white flex-shrink-0 hover:text-blue-400 transition-colors cursor-pointer"
              >
                markto
              </a>
              {currentMode === 'export' && (
                <>
                  <span className="text-slate-600 text-xs flex-shrink-0">/</span>
                  <div className="relative group flex items-center min-w-0">
                    <input
                      type="text"
                      value={documentTitle}
                      onChange={(e) => onTitleChange(e.target.value)}
                      placeholder="sin-titulo"
                      className="bg-transparent hover:bg-slate-800/80 focus:bg-slate-800 border border-transparent hover:border-slate-700 focus:border-blue-500/80 rounded-md px-1.5 sm:px-2 py-0.5 pr-6 text-xs sm:text-sm font-semibold text-slate-200 outline-none transition-all w-32 sm:w-52 truncate"
                      title="Haz clic para editar el nombre del archivo al exportar"
                    />
                    <Pencil className="w-3 h-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity absolute right-1.5 pointer-events-none hidden sm:block" />
                  </div>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">
              {currentMode === 'export'
                ? `${options.fontFamily} ${options.bodyFontSizePt} pt • Interlineado ${options.lineSpacing}`
                : 'Extractor Word/PDF a Markdown'}
            </p>
          </div>
        </div>

        {/* Selector de modo */}
        <div className="relative inline-grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-800 shadow-inner w-full sm:w-auto order-3 sm:order-2">
          <div
            className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg transition-all duration-300 ease-out pointer-events-none shadow-md ${
              currentMode === 'export'
                ? 'left-1 bg-gradient-to-r from-blue-600 to-indigo-600 shadow-blue-500/25'
                : 'left-[calc(50%+2px)] bg-gradient-to-r from-indigo-600 to-violet-600 shadow-violet-500/25'
            }`}
          />
          <button
            onClick={() => onChangeMode('export')}
            className={`relative z-10 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors duration-200 ${
              currentMode === 'export' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5 flex-shrink-0" />
            <span>MD ➔ Word/PDF</span>
          </button>
          <button
            onClick={() => onChangeMode('reverse')}
            className={`relative z-10 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors duration-200 ${
              currentMode === 'reverse' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            <span>Word/PDF ➔ MD</span>
          </button>
        </div>

        {/* Controles y exportación */}
        {currentMode === 'export' ? (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end order-2 sm:order-3">
            <div className="flex items-center gap-1.5 w-full sm:w-auto min-w-0">
              <div
                className="flex items-center gap-1.5 bg-slate-800/80 border border-slate-700/80 px-2.5 py-1.5 rounded-lg flex-1 sm:flex-initial min-w-0"
                title={currentPreset.description}
              >
                <span className="text-[11px] font-medium text-slate-400 hidden xs:inline flex-shrink-0">
                  Preset:
                </span>
                <select
                  value={currentPresetId}
                  onChange={(e) => onSelectPreset(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-200 outline-none cursor-pointer pr-1 w-full truncate"
                  aria-label="Seleccionar preset de formato"
                >
                  {PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id} className="bg-slate-800 text-slate-200">
                      {preset.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors flex-shrink-0 whitespace-nowrap"
                title="Ajustes avanzados de tipografía y sanitización"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-400" />
                <span>Ajustes</span>
              </button>

              {onDownloadMd && (
                <button
                  onClick={onDownloadMd}
                  className="hidden md:flex items-center justify-center p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors flex-shrink-0"
                  title="Descargar fuente Markdown (.md)"
                  aria-label="Descargar fuente Markdown"
                >
                  <FileCode2 className="w-4 h-4 text-slate-300" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={onExportPdf}
                disabled={isExportingPdf || isExportingDocx}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap rounded-lg bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Exportar directamente a PDF"
              >
                {isExportingPdf ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span className="hidden sm:inline">Generando...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>.pdf</span>
                  </>
                )}
              </button>

              <button
                onClick={onExportDocx}
                disabled={isExportingDocx || isExportingPdf}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 text-xs font-semibold whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-500/25 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Exportar a Microsoft Word (.docx)"
              >
                {isExportingDocx ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span className="hidden sm:inline">Generando...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-3.5 h-3.5" />
                    <span>.docx</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end order-2 sm:order-3">
            <div className="flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-800/60 px-3 py-1.5 rounded-xl text-emerald-300 text-xs font-semibold shadow-sm w-full sm:w-auto justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="truncate">Procesamiento local en navegador</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
