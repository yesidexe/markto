import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Trash2,
  Sparkles,
  Copy,
  Check,
  Bold,
  Heading2,
  List,
  Table,
  Sigma,
  GitBranch,
  FileText,
} from 'lucide-react';

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  onFileLoaded?: (content: string, fileName: string) => void;
  onClear?: () => void;
  onLoadSample: () => void;
  loadedFileName?: string | null;
  onCopied?: () => void;
}

export const Editor: React.FC<EditorProps> = ({
  value,
  onChange,
  onFileLoaded,
  onClear,
  onLoadSample,
  loadedFileName,
  onCopied,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const wordsCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const linesCount = value ? value.split('\n').length : 0;
  const charsCount = value.length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      readFile(file);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const readFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content !== undefined) {
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        if (onFileLoaded) {
          onFileLoaded(content, baseName);
        } else {
          onChange(content);
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      readFile(file);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Silencio si el navegador bloquea acceso al portapapeles
    }
  };

  /**
   * Inserta un fragmento Markdown en la posición actual del cursor o envolviendo la selección.
   */
  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const nextValue = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  return (
    <div
      className={`flex flex-col h-full bg-slate-900 border rounded-2xl overflow-hidden shadow-xl transition-all ${
        isDragging ? 'border-blue-500 bg-blue-950/20' : 'border-slate-800'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Barra superior del editor */}
      <div className="px-3 sm:px-4 py-2 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-slate-200 truncate">Editor Markdown</span>
          {loadedFileName && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-950/60 border border-blue-800/60 text-blue-300 text-[11px] font-mono truncate max-w-[160px]"
              title={`Archivo cargado: ${loadedFileName}`}
            >
              <FileText className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{loadedFileName}.md</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
          <button
            onClick={onLoadSample}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            title="Cargar documento de ejemplo"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Ejemplo</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            title="Subir archivo .md desde tu ordenador"
          >
            <UploadCloud className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">Subir .md</span>
          </button>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            title="Copiar Markdown al portapapeles"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">Copiar</span>
          </button>

          <button
            onClick={() => {
              if (onClear) {
                onClear();
              } else {
                onChange('');
              }
            }}
            className="flex items-center gap-1 p-1.5 rounded-md hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 transition-colors whitespace-nowrap"
            title="Limpiar editor"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Barra rápida de inserción Markdown */}
      <div className="px-3 sm:px-4 py-1.5 bg-slate-950/60 border-b border-slate-800/70 flex items-center gap-1 overflow-x-auto text-[11px] text-slate-400">
        <button
          type="button"
          onClick={() => insertSnippet('\n## ', '', 'Subtítulo')}
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Insertar encabezado H2"
        >
          <Heading2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Título</span>
        </button>
        <button
          type="button"
          onClick={() => insertSnippet('**', '**', 'negrita')}
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Negrita"
        >
          <Bold className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Negrita</span>
        </button>
        <button
          type="button"
          onClick={() => insertSnippet('\n- ', '', 'Elemento de lista')}
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Insertar lista"
        >
          <List className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Lista</span>
        </button>
        <button
          type="button"
          onClick={() =>
            insertSnippet(
              '\n| Columna 1 | Columna 2 |\n| :--- | :--- |\n| ',
              ' | Dato 2 |\n',
              'Dato 1'
            )
          }
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Insertar tabla Markdown"
        >
          <Table className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tabla</span>
        </button>
        <button
          type="button"
          onClick={() => insertSnippet('\n$$\n', '\n$$\n', 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}')}
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Insertar fórmula LaTeX en bloque"
        >
          <Sigma className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Fórmula</span>
        </button>
        <button
          type="button"
          onClick={() =>
            insertSnippet('\n```mermaid\nflowchart TD\n    ', '\n```\n', 'A["Inicio"] --> B["Fin"]')
          }
          className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-800 hover:text-slate-200 transition-colors whitespace-nowrap"
          title="Insertar diagrama Mermaid"
        >
          <GitBranch className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Diagrama</span>
        </button>
      </div>

      {/* Área de texto */}
      <div className="relative flex-1 flex flex-col min-h-0">
        {isDragging && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-sm text-blue-400 pointer-events-none">
            <UploadCloud className="w-12 h-12 animate-bounce mb-2" />
            <p className="font-semibold text-base">Suelta tu archivo .md aquí</p>
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="# Escribe o pega tu Markdown aquí...
También puedes arrastrar un archivo .md directamente."
          className="flex-1 w-full p-4 bg-transparent text-slate-200 font-mono text-[13px] leading-relaxed outline-none resize-none selection:bg-blue-600/30 placeholder:text-slate-600"
          spellCheck={false}
        />
      </div>

      {/* Barra de estado inferior */}
      <div className="px-3 sm:px-4 py-1.5 bg-slate-950/80 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 select-none">
        <div className="flex items-center gap-2">
          <span>{linesCount} líneas</span>
          <span>•</span>
          <span>{wordsCount} palabras</span>
          <span>•</span>
          <span>{charsCount.toLocaleString()} caracteres</span>
        </div>
        <span className="text-[10px] text-slate-500 hidden sm:inline">
          Autoguardado local • UTF-8
        </span>
      </div>
    </div>
  );
};
