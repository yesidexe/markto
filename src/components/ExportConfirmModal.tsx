import React, { useState, useEffect, useRef } from 'react';
import { X, FileDown, Download, Check, Sliders } from 'lucide-react';
import { FormattingOptions } from '../core/types';

interface ExportConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (finalFilename: string) => void;
  format: 'docx' | 'pdf';
  defaultFilename: string;
  presetName: string;
  options: FormattingOptions;
  isExporting: boolean;
  pdfProgress?: { current: number; total: number } | null;
}

const HEADING_LABELS: Record<FormattingOptions['headingMode'], string> = {
  'academic-flat': '12 pt Negrita Planos',
  hierarchical: 'Jerárquicos (14/13/12 pt)',
  'native-word': 'Nativos Word (Heading)',
};

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export const ExportConfirmModal: React.FC<ExportConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  format,
  defaultFilename,
  presetName,
  options,
  isExporting,
  pdfProgress,
}) => {
  const [filename, setFilename] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const cleanName = defaultFilename.replace(/\.(docx|pdf)$/i, '');
      setFilename(cleanName || 'documento');
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 80);
    }
  }, [isOpen, defaultFilename]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const finalClean = sanitizeFilename(filename) || 'documento';
    onConfirm(`${finalClean}.${format}`);
  };

  const isDocx = format === 'docx';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden animate-modal-in"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-md ${
                isDocx
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                  : 'bg-rose-600/20 text-rose-400 border border-rose-500/30'
              }`}
            >
              {isDocx ? <FileDown className="w-5 h-5" /> : <Download className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Exportar a {format.toUpperCase()}
              </h3>
              <p className="text-xs text-slate-400">Confirma el nombre del archivo de salida</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isExporting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-40"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nombre del archivo
            </label>
            <div className="flex items-center rounded-xl bg-slate-950 border border-slate-700 focus-within:border-blue-500 transition-all overflow-hidden shadow-inner">
              <input
                ref={inputRef}
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="nombre-del-documento"
                disabled={isExporting}
                className="flex-1 bg-transparent px-3.5 py-2.5 text-sm text-slate-100 font-mono outline-none"
              />
              <span className="px-3 py-2.5 bg-slate-800/80 text-xs font-mono font-bold text-slate-400 border-l border-slate-700">
                .{format}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Caracteres como <code className="text-slate-400">/ \ : * ? &quot; &lt; &gt; |</code> se reemplazan automáticamente.
            </p>
          </div>

          <div className="p-3.5 bg-slate-800/40 border border-slate-700/50 rounded-xl space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              <span>Resumen de formato</span>
            </div>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-slate-400 pt-1">
              <div className="truncate">
                • Preset: <strong className="text-slate-200">{presetName}</strong>
              </div>
              <div className="truncate">
                • Fuente: <strong className="text-slate-200">{options.fontFamily} {options.bodyFontSizePt}pt</strong>
              </div>
              <div className="truncate">
                • Títulos: <span className="text-slate-200">{HEADING_LABELS[options.headingMode]}</span>
              </div>
              <div className="truncate">
                • Interlineado: <span className="text-slate-200">{options.lineSpacing}</span>
              </div>
            </div>
          </div>

          {!isDocx && isExporting && pdfProgress && pdfProgress.total > 1 && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Renderizando páginas...</span>
                <span className="font-mono text-slate-300">
                  {pdfProgress.current} / {pdfProgress.total}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-150"
                  style={{
                    width: `${Math.round((pdfProgress.current / pdfProgress.total) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isExporting}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-lg text-white shadow-lg transition-all active:scale-95 disabled:opacity-50 ${
                isDocx
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/25'
                  : 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-500/25'
              }`}
            >
              {isExporting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>
                    {pdfProgress && pdfProgress.total > 1
                      ? `Página ${pdfProgress.current}/${pdfProgress.total}...`
                      : 'Procesando...'}
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Descargar .{format}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
