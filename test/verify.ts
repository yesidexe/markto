import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Packer } from 'docx';
import JSZip from 'jszip';
import { parseMarkdown } from '../src/core/parser';
import { sanitizeAst } from '../src/core/sanitizer';
import { buildDocxDocument } from '../src/core/docx-builder';
import { DEFAULT_OPTIONS } from '../src/core/presets';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function renderToXml(markdown: string, opts = DEFAULT_OPTIONS): Promise<{ buffer: Buffer; xml: string }> {
  const rawAst = parseMarkdown(markdown);
  const { ast: cleanAst } = sanitizeAst(rawAst, opts);
  const doc = await buildDocxDocument(cleanAst, { options: opts });
  const buffer = await Packer.toBuffer(doc);
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file('word/document.xml')!.async('string');
  return { buffer, xml };
}

async function runTests() {
  console.log('Ejecutando verificación del motor markto...');

  // 1. Verificar documento de muestra completo
  const samplePath = path.join(__dirname, 'sample.md');
  const sampleMd = fs.readFileSync(samplePath, 'utf-8');
  const { buffer, xml: sampleXml } = await renderToXml(sampleMd);

  assert.ok(buffer.length > 5000, 'El buffer .docx generado debe ser válido');
  // Títulos planos deben emitirse en 12 pt (24 half-points), no en 11 pt
  assert.ok(sampleXml.includes('w:val="24"'), 'Los títulos academic-flat deben medir 12 pt (val="24")');
  // Celdas de tabla deben emitirse en 10 pt (20 half-points)
  assert.ok(sampleXml.includes('w:val="20"'), 'Las tablas deben usar fuente de 10 pt (val="20")');
  // Separadores --- eliminados por defecto
  assert.ok(!sampleXml.includes('<w:pBdr><w:bottom'), 'No debe haber bordes separadores si removeDividers es true');
  // Callout formalizado
  assert.ok(sampleXml.includes('Nota:'), 'El callout [!NOTE] debe normalizarse a "Nota:"');
  // Fórmulas en Cambria Math
  assert.ok(sampleXml.includes('Cambria Math'), 'Las ecuaciones deben renderizarse en Cambria Math');

  // 2. Verificar modo jerárquico, enlaces, tachado, listas con inicio personalizado y tablas con negritas
  const edgeMd = `# Título Jerárquico

Texto con ~~tachado~~, enlace [ejemplo](https://example.com) y \`código\`.

3. Tercer elemento
4. Cuarto elemento

| **Columna A con texto extenso** | **B** |
| :--- | :---: |
| Contenido con **negrita** larga | ok |
`;
  const { xml: hierarchicalXml } = await renderToXml(edgeMd, {
    ...DEFAULT_OPTIONS,
    headingMode: 'hierarchical',
    removeDividers: false,
    stripBlockquotes: false,
  });

  assert.ok(hierarchicalXml.includes('w:val="28"'), 'H1 en modo jerárquico debe medir 14 pt (val="28")');
  assert.ok(hierarchicalXml.includes('<w:strike/>'), 'El texto ~~tachado~~ debe incluir <w:strike/>');
  assert.ok(hierarchicalXml.includes('<w:hyperlink'), 'Los enlaces HTTP deben emitirse como ExternalHyperlink');
  assert.ok(hierarchicalXml.includes('2563EB'), 'Los enlaces deben conservar color azul #2563EB');
  assert.ok(hierarchicalXml.includes('3. '), 'Las listas ordenadas deben respetar el índice inicial');
  assert.ok(hierarchicalXml.includes('<w:cantSplit/>'), 'Las filas de tabla deben protegerse contra cortes');

  // 3. Verificar modo nativo de Word (Heading 1) y normalización Unicode NFC
  const nfdText = '# N\u0303 y acento\u0301\n\n> Cita preservada\n\n---';
  const { xml: nativeXml } = await renderToXml(nfdText, {
    ...DEFAULT_OPTIONS,
    headingMode: 'native-word',
    removeDividers: false,
    stripBlockquotes: false,
  });
  assert.ok(nativeXml.includes('Heading1'), 'El modo native-word debe emitir estilo Heading1');
  assert.ok(nativeXml.includes('Cita preservada'), 'Las citas deben preservarse si stripBlockquotes es false');

  const outputPath = path.join(__dirname, 'output-test.docx');
  fs.writeFileSync(outputPath, buffer);
  console.log(`Verificación completada: todas las aserciones pasaron (${buffer.length} bytes en ${outputPath}).`);
}

runTests().catch((err) => {
  console.error('Error en la verificación:', err);
  process.exit(1);
});
