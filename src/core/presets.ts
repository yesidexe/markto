import { FormattingOptions, Preset } from './types';

export const DEFAULT_OPTIONS: FormattingOptions = {
  fontFamily: 'Arial',
  bodyFontSizePt: 11,
  tableFontSizePt: 10,
  headingMode: 'academic-flat',
  lineSpacing: 1.15,
  paragraphSpacingAfterPt: 6,
  removeDividers: true,
  formalizeCallouts: true,
  stripBlockquotes: true,
  codeFontFamily: 'Consolas',
  codeFontSizePt: 9.5,
  tableHeaderShading: 'EAECEF',
  tableBorderColor: 'D0D5DD',
  mermaidTheme: 'default',
  mermaidDpiScale: 2.0,
};

export const PRESETS: Preset[] = [
  {
    id: 'profesor-exigente',
    name: 'Profesor Exigente',
    description:
      'Arial 11 pt, títulos planos en 12 pt negrita sin estilos vinculados de Word, tablas en 10 pt con bordes, sin separadores --- y diagramas sobre fondo blanco.',
    options: {
      ...DEFAULT_OPTIONS,
      fontFamily: 'Arial',
      bodyFontSizePt: 11,
      tableFontSizePt: 10,
      headingMode: 'academic-flat',
      removeDividers: true,
      formalizeCallouts: true,
    },
  },
  {
    id: 'ingenieria-software',
    name: 'Documentación Técnica',
    description:
      'Arial 11 pt, encabezados jerárquicos (14/13/12 pt), bloques de código sombreados, tablas estructuradas y diagramas con tema claro.',
    options: {
      ...DEFAULT_OPTIONS,
      fontFamily: 'Arial',
      bodyFontSizePt: 11,
      tableFontSizePt: 10,
      headingMode: 'hierarchical',
      removeDividers: false,
      formalizeCallouts: true,
    },
  },
  {
    id: 'apa-academico',
    name: 'Formato APA / Clásico',
    description: 'Times New Roman 12 pt, interlineado 1.5, tablas sobrias y encabezados jerárquicos.',
    options: {
      ...DEFAULT_OPTIONS,
      fontFamily: 'Times New Roman',
      bodyFontSizePt: 12,
      tableFontSizePt: 10,
      headingMode: 'hierarchical',
      lineSpacing: 1.5,
      removeDividers: true,
      formalizeCallouts: true,
    },
  },
  {
    id: 'moderno-calibri',
    name: 'Moderno (Calibri)',
    description: 'Calibri 11 pt, espaciado estándar y bloques preservados, pensado para informes ejecutivos.',
    options: {
      ...DEFAULT_OPTIONS,
      fontFamily: 'Calibri',
      bodyFontSizePt: 11,
      tableFontSizePt: 10,
      headingMode: 'hierarchical',
      removeDividers: false,
      formalizeCallouts: false,
      stripBlockquotes: false,
    },
  },
];
