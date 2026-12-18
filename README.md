# markto

Conversor local en el navegador (*client-side*) de **Markdown a Word (`.docx`) y PDF**, con extractor inverso de `.docx` y `.pdf` a Markdown GFM.

Demo: [markto-eta.vercel.app](https://markto-eta.vercel.app)

## Qué hace

- **Markdown → `.docx` / `.pdf`:** presets tipográficos (*Profesor Exigente*, *Documentación Técnica*, *APA*, *Calibri*), normalización de callouts (`> [!NOTE]`), supresión opcional de separadores `---`, tablas proporcionales en OpenXML (DXA), fórmulas LaTeX (`KaTeX` / `Cambria Math`) y diagramas **Mermaid** compilados en el cliente.
- **Word / PDF → Markdown:** extracción local con `mammoth` + `turndown` (`.docx`) y `pdfjs-dist` (`.pdf`), conservando tablas GFM, jerarquía de títulos y estimación de tokens.
- **100% local:** los documentos se procesan en el navegador sin subir archivos a ningún servidor.

## Stack

- **UI:** React 18, TypeScript, Vite 6, Tailwind CSS, Lucide
- **Markdown / AST:** `unified`, `remark-parse`, `remark-gfm`, `remark-math`
- **Exportación:** `docx`, `jsPDF`, `html2canvas`, `mermaid`, `katex`
- **Extracción inversa:** `mammoth`, `turndown`, `turndown-plugin-gfm`, `pdfjs-dist`

## Desarrollo local

```bash
git clone https://github.com/yesidexe/markto.git
cd markto
npm install
npm run dev
```

Scripts disponibles:

```bash
npm run dev        # Servidor local (http://localhost:5173)
npm run typecheck  # Verificación de tipos (tsc --noEmit)
npm test           # Pruebas OpenXML del motor .docx
npm run build      # Build de producción
```

## Estructura

```text
src/
├── core/          # Lógica desacoplada de React (parser, sanitizer, docx, pdf, mermaid, extractores)
├── components/    # Editor, Preview A4, ReverseConverter, Header y modales
└── App.tsx        # Estado principal, persistencia local y coordinación de exportaciones
test/
├── sample.md      # Documento de prueba
└── verify.ts      # Aserciones sobre el XML interno del .docx generado
```

## Limitaciones conocidas

- Límite de **25 MB** por archivo en extracción inversa para evitar bloqueos de memoria en el navegador.
- No ejecuta OCR sobre imágenes incrustadas en Word/PDF; inserta marcadores indicando su ubicación.
- Las fórmulas en `.docx` se exportan como UnicodeMath en `Cambria Math` (editables en Word con `Alt + =`).
