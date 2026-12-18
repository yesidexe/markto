import React, { useEffect } from 'react';
import { X, RotateCcw, HelpCircle } from 'lucide-react';
import { FormattingOptions, FontFamily } from '../core/types';
import { DEFAULT_OPTIONS } from '../core/presets';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: FormattingOptions;
  onChangeOptions: (newOptions: FormattingOptions) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  options,
  onChangeOptions,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const update = <K extends keyof FormattingOptions>(key: K, value: FormattingOptions[K]) => {
    onChangeOptions({ ...options, [key]: value });
  };

  const handleReset = () => {
    onChangeOptions({ ...DEFAULT_OPTIONS });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-modal-in"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Configuración de Formato y Reglas</h2>
            <p className="text-xs text-slate-400">
              Personaliza la tipografía y reglas de limpieza para Word (.docx) y PDF
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Cerrar ajustes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-4">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-blue-400">
              1. Tipografía y Encabezados
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Fuente Principal
                </label>
                <select
                  value={options.fontFamily}
                  onChange={(e) => update('fontFamily', e.target.value as FontFamily)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="Arial">Arial (Estándar)</option>
                  <option value="Calibri">Calibri</option>
                  <option value="Times New Roman">Times New Roman (APA)</option>
                  <option value="Inter">Inter</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tamaño de Cuerpo
                </label>
                <select
                  value={options.bodyFontSizePt}
                  onChange={(e) => update('bodyFontSizePt', parseFloat(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value={10}>10 pt</option>
                  <option value={10.5}>10.5 pt</option>
                  <option value={11}>11 pt (Recomendado)</option>
                  <option value={11.5}>11.5 pt</option>
                  <option value={12}>12 pt</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Interlineado
                </label>
                <select
                  value={options.lineSpacing}
                  onChange={(e) => update('lineSpacing', parseFloat(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value={1.0}>1.0 (Sencillo)</option>
                  <option value={1.15}>1.15 (Estándar)</option>
                  <option value={1.5}>1.5 (Académico / APA)</option>
                  <option value={2.0}>2.0 (Doble)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <span>Modo de Títulos y Encabezados</span>
                <span
                  title="Los títulos planos evitan que Word aplique estilos vinculados predeterminados"
                  className="cursor-help"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                </span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                    options.headingMode === 'academic-flat'
                      ? 'border-blue-500 bg-blue-500/10 text-white'
                      : 'border-slate-700 hover:border-slate-600 bg-slate-900 text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="headingMode"
                    value="academic-flat"
                    checked={options.headingMode === 'academic-flat'}
                    onChange={() => update('headingMode', 'academic-flat')}
                    className="mt-0.5 text-blue-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-semibold text-xs block">Plano (12 pt Negrita)</span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Sin estilos vinculados nativos de Word.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                    options.headingMode === 'hierarchical'
                      ? 'border-blue-500 bg-blue-500/10 text-white'
                      : 'border-slate-700 hover:border-slate-600 bg-slate-900 text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="headingMode"
                    value="hierarchical"
                    checked={options.headingMode === 'hierarchical'}
                    onChange={() => update('headingMode', 'hierarchical')}
                    className="mt-0.5 text-blue-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-semibold text-xs block">Jerárquico (14/13/12 pt)</span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Escala diferenciada manteniendo texto plano.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                    options.headingMode === 'native-word'
                      ? 'border-blue-500 bg-blue-500/10 text-white'
                      : 'border-slate-700 hover:border-slate-600 bg-slate-900 text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="headingMode"
                    value="native-word"
                    checked={options.headingMode === 'native-word'}
                    onChange={() => update('headingMode', 'native-word')}
                    className="mt-0.5 text-blue-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-semibold text-xs block">Nativo Word (Índice)</span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Etiquetas Heading 1-3 para tabla de contenido.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-4">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-blue-400">
              2. Tablas, Código y Diagramas
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Texto en Tablas
                </label>
                <select
                  value={options.tableFontSizePt}
                  onChange={(e) => update('tableFontSizePt', parseFloat(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value={9}>9 pt</option>
                  <option value={9.5}>9.5 pt</option>
                  <option value={10}>10 pt (Recomendado)</option>
                  <option value={10.5}>10.5 pt</option>
                  <option value={11}>11 pt</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Fuente de Código
                </label>
                <select
                  value={options.codeFontFamily}
                  onChange={(e) =>
                    update('codeFontFamily', e.target.value as 'Consolas' | 'Courier New')
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="Consolas">Consolas</option>
                  <option value="Courier New">Courier New</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tema Mermaid
                </label>
                <select
                  value={options.mermaidTheme}
                  onChange={(e) =>
                    update('mermaidTheme', e.target.value as 'default' | 'neutral')
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="default">Claro Estándar</option>
                  <option value="neutral">Neutral / Escala de Grises</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-2.5">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-blue-400">
              3. Reglas de Sanitización
            </h3>

            <label className="flex items-center justify-between p-3 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
              <div className="pr-3">
                <span className="font-medium text-slate-200 block text-xs">
                  Eliminar líneas separadoras (&apos;---&apos;)
                </span>
                <span className="text-[11px] text-slate-400">
                  Evita bordes horizontales innecesarios entre secciones en Word.
                </span>
              </div>
              <input
                type="checkbox"
                checked={options.removeDividers}
                onChange={(e) => update('removeDividers', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded bg-slate-800 border-slate-700 focus:ring-0 cursor-pointer flex-shrink-0"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
              <div className="pr-3">
                <span className="font-medium text-slate-200 block text-xs">
                  Normalizar callouts (&gt; [!NOTE], etc.)
                </span>
                <span className="text-[11px] text-slate-400">
                  Convierte etiquetas de alertas en párrafos con prefijo en negrita (ej: <b>Nota:</b>).
                </span>
              </div>
              <input
                type="checkbox"
                checked={options.formalizeCallouts}
                onChange={(e) => update('formalizeCallouts', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded bg-slate-800 border-slate-700 focus:ring-0 cursor-pointer flex-shrink-0"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer">
              <div className="pr-3">
                <span className="font-medium text-slate-200 block text-xs">
                  Aplanar citas (blockquotes) a párrafos directos
                </span>
                <span className="text-[11px] text-slate-400">
                  Desactiva esta opción para conservar sangría y barra lateral izquierda en citas.
                </span>
              </div>
              <input
                type="checkbox"
                checked={options.stripBlockquotes}
                onChange={(e) => update('stripBlockquotes', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded bg-slate-800 border-slate-700 focus:ring-0 cursor-pointer flex-shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar por defecto</span>
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
          >
            Aplicar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
