import {
  Document,
  Paragraph,
  TextRun,
  ExternalHyperlink,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ImageRun,
  LineRuleType,
} from 'docx';
import type {
  Root,
  RootContent,
  Heading,
  Paragraph as MdParagraph,
  List,
  ListItem,
  Table as MdTable,
  TableRow as MdTableRow,
  TableCell as MdTableCell,
  Code as MdCode,
  Blockquote as MdBlockquote,
  PhrasingContent,
} from 'mdast';
import { FormattingOptions } from './types';
import { latexToUnicode } from './latex-to-unicode';

export interface DocxBuildOptions {
  options: FormattingOptions;
  mermaidImages?: Record<string, { base64: string; width: number; height: number }>;
}

interface InlineRunStyle {
  sizeHalfPoints: number;
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  color?: string;
  underline?: boolean;
}

const HEADING_LEVEL_MAP = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
] as const;

const TOTAL_PAGE_WIDTH_DXA = 9026; // A4 (11906 dxa) - márgenes de 1 pulgada c/u (2880 dxa)

/**
 * Extrae recursivamente la longitud visible de texto de un nodo AST para ponderar columnas.
 */
function extractNodeTextLength(node: unknown): number {
  if (!node || typeof node !== 'object') return 0;
  const n = node as Record<string, unknown>;
  let len = typeof n.value === 'string' ? n.value.length : 0;
  if (typeof n.alt === 'string') len += n.alt.length;
  if (Array.isArray(n.children)) {
    for (const child of n.children) {
      len += extractNodeTextLength(child);
    }
  }
  return len;
}

/**
 * Calcula anchos explícitos en DXA proporcionales al contenido de cada columna.
 */
function calculateColumnWidthsDxa(tableNode: MdTable): number[] {
  const numCols = tableNode.children[0]?.children?.length || 1;
  const colLengths: number[] = Array(numCols).fill(0);

  for (const rowNode of tableNode.children as MdTableRow[]) {
    rowNode.children.forEach((cellNode: MdTableCell, colIdx: number) => {
      colLengths[colIdx] = Math.max(colLengths[colIdx] || 0, extractNodeTextLength(cellNode));
    });
  }

  const totalWeight = colLengths.reduce((acc, len) => acc + Math.max(len, 8), 0);
  let colWidths = colLengths.map((len) =>
    Math.max(Math.floor((Math.max(len, 8) / totalWeight) * TOTAL_PAGE_WIDTH_DXA), 900)
  );

  // Si todas las columnas se expandieron al mínimo de 900, reajustar si la suma supera el ancho útil
  const currentSum = colWidths.reduce((a, b) => a + b, 0);
  if (currentSum !== TOTAL_PAGE_WIDTH_DXA && colWidths.length > 0) {
    const diff = TOTAL_PAGE_WIDTH_DXA - currentSum;
    colWidths[colWidths.length - 1] = Math.max(600, colWidths[colWidths.length - 1] + diff);
  }
  return colWidths;
}

function mapAlignment(
  align: string | null | undefined,
  fallback: (typeof AlignmentType)[keyof typeof AlignmentType]
) {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'left') return AlignmentType.LEFT;
  return fallback;
}

function isSafeExternalUrl(url: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(url.trim());
}

/**
 * Convierte un árbol sintáctico mdast en un documento OpenXML (.docx) nativo.
 */
export async function buildDocxDocument(ast: Root, config: DocxBuildOptions): Promise<Document> {
  const { options, mermaidImages = {} } = config;
  const bodySizeHalfPoints = Math.round(options.bodyFontSizePt * 2);
  const tableSizeHalfPoints = Math.round(options.tableFontSizePt * 2);
  const codeSizeHalfPoints = Math.round(options.codeFontSizePt * 2);
  const lineSpacingTwips = Math.round(options.lineSpacing * 240);
  const spacingAfterTwips = Math.round(options.paragraphSpacingAfterPt * 20);

  /**
   * Convierte nodos inline a instancias TextRun/ExternalHyperlink pasando todo el estilo
   * en el constructor (en docx v8.x mutar propiedades tras instanciar no modifica el XML).
   */
  function phrasingToRuns(
    nodes: PhrasingContent[],
    style: InlineRunStyle
  ): (TextRun | ExternalHyperlink)[] {
    const runs: (TextRun | ExternalHyperlink)[] = [];

    for (const node of nodes) {
      if (node.type === 'text') {
        runs.push(
          new TextRun({
            text: node.value,
            font: options.fontFamily,
            size: style.sizeHalfPoints,
            bold: style.bold,
            italics: style.italics,
            strike: style.strike,
            color: style.color,
            underline: style.underline ? {} : undefined,
          })
        );
      } else if (node.type === 'strong') {
        runs.push(...phrasingToRuns(node.children, { ...style, bold: true }));
      } else if (node.type === 'emphasis') {
        runs.push(...phrasingToRuns(node.children, { ...style, italics: true }));
      } else if (node.type === 'delete') {
        runs.push(...phrasingToRuns(node.children, { ...style, strike: true }));
      } else if (node.type === 'inlineCode') {
        const inlineCodeSize = Math.min(style.sizeHalfPoints, codeSizeHalfPoints);
        runs.push(
          new TextRun({
            text: node.value,
            font: options.codeFontFamily,
            size: inlineCodeSize,
            bold: style.bold,
            strike: style.strike,
            color: style.color,
            shading: { fill: 'F1F5F9' },
          })
        );
      } else if (node.type === 'break') {
        runs.push(new TextRun({ break: 1 }));
      } else if (node.type === 'html') {
        if (/^<br\s*\/?>$/i.test(node.value.trim())) {
          runs.push(new TextRun({ break: 1 }));
        }
      } else if (node.type === 'image') {
        const label = node.alt?.trim() || node.url;
        runs.push(
          new TextRun({
            text: `[Imagen: ${label}]`,
            font: options.fontFamily,
            size: style.sizeHalfPoints,
            italics: true,
            color: '64748B',
          })
        );
      } else if (node.type === 'link') {
        const linkChildren = phrasingToRuns(node.children as PhrasingContent[], {
          ...style,
          color: '2563EB',
          underline: true,
        });
        const textRunsOnly = linkChildren.filter(
          (child): child is TextRun => child instanceof TextRun
        );
        if (isSafeExternalUrl(node.url) && textRunsOnly.length > 0) {
          runs.push(
            new ExternalHyperlink({
              link: node.url.trim(),
              children: textRunsOnly,
            })
          );
        } else {
          runs.push(...linkChildren);
        }
      } else if ((node as { type: string }).type === 'inlineMath') {
        const rawMath = (node as { value?: string }).value || '';
        runs.push(
          new TextRun({
            text: latexToUnicode(rawMath),
            font: 'Cambria Math',
            size: style.sizeHalfPoints,
            bold: style.bold,
            italics: true,
            color: style.color,
          })
        );
      }
    }

    return runs;
  }

  function buildCodeBox(codeValue: string, indentLeftDxa = 0): (Paragraph | Table)[] {
    const boxWidth = Math.max(TOTAL_PAGE_WIDTH_DXA - indentLeftDxa, 3600);
    const codeParagraphs = codeValue.split('\n').map(
      (line) =>
        new Paragraph({
          children: [
            new TextRun({
              text: line.length > 0 ? line : ' ',
              font: options.codeFontFamily,
              size: codeSizeHalfPoints,
            }),
          ],
          spacing: {
            line: 220,
            lineRule: LineRuleType.AUTO,
            before: 20,
            after: 20,
          },
        })
    );

    const codeTable = new Table({
      width: { size: boxWidth, type: WidthType.DXA },
      columnWidths: [boxWidth],
      indent: indentLeftDxa > 0 ? { size: indentLeftDxa, type: WidthType.DXA } : undefined,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 2, color: 'E2E8F0' },
        bottom: { style: BorderStyle.SINGLE, size: 2, color: 'E2E8F0' },
        left: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
        right: { style: BorderStyle.SINGLE, size: 2, color: 'E2E8F0' },
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: boxWidth, type: WidthType.DXA },
              children: codeParagraphs,
              shading: { fill: 'F8FAFC' },
              margins: { top: 140, bottom: 140, left: 200, right: 200 },
            }),
          ],
        }),
      ],
    });

    return [codeTable, new Paragraph({ spacing: { after: 120 } })];
  }

  function buildMathParagraph(rawMath: string, indentLeftDxa = 0): Paragraph {
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      indent: indentLeftDxa > 0 ? { left: indentLeftDxa } : undefined,
      spacing: {
        before: 140,
        after: 140,
        line: lineSpacingTwips,
      },
      children: [
        new TextRun({
          text: latexToUnicode(rawMath),
          font: 'Cambria Math',
          size: bodySizeHalfPoints + 2,
          italics: true,
        }),
      ],
    });
  }

  function buildMermaidOrCode(codeNode: MdCode, indentLeftDxa = 0): (Paragraph | Table)[] {
    const mermaidId = (codeNode as { data?: { mermaidId?: string } }).data?.mermaidId;
    const imgData = mermaidId ? mermaidImages[mermaidId] : undefined;

    if (imgData?.base64) {
      const binaryString = atob(imgData.base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const maxWidthPt = Math.max(480 - Math.round(indentLeftDxa / 20), 240);
      const displayWidth = Math.min(imgData.width, maxWidthPt);
      let displayHeight = (imgData.height / imgData.width) * displayWidth;
      if (isNaN(displayHeight) || displayHeight <= 0) {
        displayHeight = 250;
      }

      return [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: bytes,
              transformation: {
                width: Math.round(displayWidth),
                height: Math.round(displayHeight),
              },
            }),
          ],
          spacing: { before: 200, after: 200 },
        }),
      ];
    }

    return buildCodeBox(codeNode.value, indentLeftDxa);
  }

  function buildBlockquote(bqNode: MdBlockquote, baseIndentDxa = 0): (Paragraph | Table)[] {
    const out: (Paragraph | Table)[] = [];
    const quoteIndent = baseIndentDxa + 360;

    for (const child of bqNode.children) {
      if (child.type === 'paragraph') {
        const runs = phrasingToRuns(child.children, {
          sizeHalfPoints: bodySizeHalfPoints,
          italics: true,
          color: '475569',
        });
        out.push(
          new Paragraph({
            children: runs,
            indent: { left: quoteIndent },
            border: {
              left: { style: BorderStyle.SINGLE, size: 18, color: 'CBD5E1', space: 10 },
            },
            spacing: {
              line: lineSpacingTwips,
              lineRule: LineRuleType.AUTO,
              after: spacingAfterTwips,
            },
          })
        );
      } else {
        out.push(...buildNodes([child], quoteIndent));
      }
    }
    return out;
  }

  function buildList(listNode: List, level = 0): (Paragraph | Table)[] {
    const out: (Paragraph | Table)[] = [];
    let itemNumber = typeof listNode.start === 'number' ? listNode.start : 1;

    for (const item of listNode.children as ListItem[]) {
      let isFirstParagraph = true;
      const itemIndentDxa = 720 * (level + 1);

      for (const itemChild of item.children) {
        if (itemChild.type === 'paragraph') {
          const runs = phrasingToRuns(itemChild.children, {
            sizeHalfPoints: bodySizeHalfPoints,
          });

          if (listNode.ordered && isFirstParagraph) {
            runs.unshift(
              new TextRun({
                text: `${itemNumber}. `,
                font: options.fontFamily,
                size: bodySizeHalfPoints,
                bold: true,
              })
            );
          }

          out.push(
            new Paragraph({
              children: runs,
              bullet: !listNode.ordered && isFirstParagraph ? { level } : undefined,
              indent:
                listNode.ordered || !isFirstParagraph
                  ? { left: itemIndentDxa, hanging: isFirstParagraph ? 360 : 0 }
                  : undefined,
              spacing: { after: 60, line: lineSpacingTwips },
            })
          );
          isFirstParagraph = false;
        } else if (itemChild.type === 'list') {
          out.push(...buildList(itemChild as List, level + 1));
        } else if (itemChild.type === 'code') {
          out.push(...buildMermaidOrCode(itemChild as MdCode, itemIndentDxa));
        } else if ((itemChild as { type: string }).type === 'math') {
          out.push(buildMathParagraph((itemChild as { value?: string }).value || '', itemIndentDxa));
        } else if (itemChild.type === 'blockquote') {
          out.push(...buildBlockquote(itemChild as MdBlockquote, itemIndentDxa));
        }
      }
      itemNumber++;
    }

    return out;
  }

  function buildTable(tableNode: MdTable): (Paragraph | Table)[] {
    const colWidthsDxa = calculateColumnWidthsDxa(tableNode);
    const numCols = colWidthsDxa.length;
    const borderColor = options.tableBorderColor || 'D0D5DD';
    const headerFill = options.tableHeaderShading || 'EAECEF';

    const rows: TableRow[] = (tableNode.children as MdTableRow[]).map((rowNode, rowIndex) => {
      const isHeader = rowIndex === 0;
      const cells: TableCell[] = rowNode.children.map((cellNode: MdTableCell, cIdx: number) => {
        const runs = phrasingToRuns(cellNode.children, {
          sizeHalfPoints: tableSizeHalfPoints,
          bold: isHeader,
        });
        const cellWidth = colWidthsDxa[cIdx] || Math.floor(TOTAL_PAGE_WIDTH_DXA / numCols);
        const colAlign = tableNode.align?.[cIdx];
        const alignment = mapAlignment(
          colAlign,
          isHeader ? AlignmentType.CENTER : AlignmentType.LEFT
        );

        return new TableCell({
          width: { size: cellWidth, type: WidthType.DXA },
          children: [
            new Paragraph({
              children: runs,
              alignment,
              spacing: { after: 40, line: 240 },
            }),
          ],
          shading: isHeader ? { fill: headerFill } : undefined,
          margins: { top: 100, bottom: 100, left: 140, right: 140 },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 2, color: borderColor },
            bottom: { style: BorderStyle.SINGLE, size: 2, color: borderColor },
            left: { style: BorderStyle.SINGLE, size: 2, color: borderColor },
            right: { style: BorderStyle.SINGLE, size: 2, color: borderColor },
          },
        });
      });

      return new TableRow({
        children: cells,
        tableHeader: isHeader,
        cantSplit: true,
      });
    });

    const docxTable = new Table({
      width: { size: TOTAL_PAGE_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: colWidthsDxa,
      rows,
    });

    return [docxTable, new Paragraph({ spacing: { after: spacingAfterTwips } })];
  }

  function buildNodes(nodes: RootContent[], indentLeftDxa = 0): (Paragraph | Table)[] {
    const elements: (Paragraph | Table)[] = [];

    for (const node of nodes) {
      if (node.type === 'heading') {
        const headingNode = node as Heading;
        const depth = headingNode.depth;

        let headingSizeHalfPoints = 24; // 12pt plano por defecto
        let spacingBefore = 240;

        if (options.headingMode === 'hierarchical' || options.headingMode === 'native-word') {
          if (depth === 1) headingSizeHalfPoints = 28; // 14pt
          else if (depth === 2) headingSizeHalfPoints = 26; // 13pt
          else headingSizeHalfPoints = 24; // 12pt
          spacingBefore = depth === 1 ? 360 : 240;
        }

        const runs = phrasingToRuns(headingNode.children, {
          sizeHalfPoints: headingSizeHalfPoints,
          bold: true,
        });

        elements.push(
          new Paragraph({
            heading:
              options.headingMode === 'native-word'
                ? HEADING_LEVEL_MAP[Math.min(Math.max(depth - 1, 0), 5)]
                : undefined,
            children: runs,
            indent: indentLeftDxa > 0 ? { left: indentLeftDxa } : undefined,
            spacing: { before: spacingBefore, after: 120 },
            keepNext: true,
          })
        );
      } else if (node.type === 'paragraph') {
        const runs = phrasingToRuns((node as MdParagraph).children, {
          sizeHalfPoints: bodySizeHalfPoints,
        });
        elements.push(
          new Paragraph({
            children: runs,
            indent: indentLeftDxa > 0 ? { left: indentLeftDxa } : undefined,
            spacing: {
              line: lineSpacingTwips,
              lineRule: LineRuleType.AUTO,
              after: spacingAfterTwips,
            },
          })
        );
      } else if (node.type === 'list') {
        elements.push(...buildList(node as List, 0));
      } else if ((node as { type: string }).type === 'math') {
        elements.push(buildMathParagraph((node as { value?: string }).value || '', indentLeftDxa));
      } else if (node.type === 'code') {
        elements.push(...buildMermaidOrCode(node as MdCode, indentLeftDxa));
      } else if (node.type === 'table') {
        elements.push(...buildTable(node as MdTable));
      } else if (node.type === 'blockquote') {
        elements.push(...buildBlockquote(node as MdBlockquote, indentLeftDxa));
      } else if (node.type === 'thematicBreak') {
        elements.push(
          new Paragraph({
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1', space: 6 },
            },
            spacing: { before: 120, after: 160 },
          })
        );
      }
    }

    return elements;
  }

  const docChildren = buildNodes(ast.children);

  return new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              bottom: 1440,
              left: 1440,
              right: 1440,
            },
          },
        },
        children: docChildren,
      },
    ],
  });
}
