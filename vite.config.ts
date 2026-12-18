import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('pdfjs-dist')) return 'vendor-pdfjs';
          if (id.includes('mammoth') || id.includes('turndown')) return 'vendor-docx-extract';
          if (id.includes('/docx/') || id.includes('jszip')) return 'vendor-docx-build';
          if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-pdf-export';
          if (id.includes('katex')) return 'vendor-katex';
          if (id.includes('react') || id.includes('lucide-react')) return 'vendor-react';
        },
      },
    },
  },
});
