export type HeadingMode = 'academic-flat' | 'hierarchical' | 'native-word';

export type FontFamily = 'Arial' | 'Calibri' | 'Times New Roman' | 'Inter';

export interface FormattingOptions {
  fontFamily: FontFamily;
  bodyFontSizePt: number;
  tableFontSizePt: number;
  headingMode: HeadingMode;
  lineSpacing: number;
  paragraphSpacingAfterPt: number;

  removeDividers: boolean;
  formalizeCallouts: boolean;
  stripBlockquotes: boolean;

  codeFontFamily: 'Consolas' | 'Courier New';
  codeFontSizePt: number;

  tableHeaderShading: string;
  tableBorderColor: string;

  mermaidTheme: 'default' | 'neutral';
  mermaidDpiScale: number;
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  options: FormattingOptions;
}

export interface MermaidRenderResult {
  svg: string;
  pngBase64?: string;
  width?: number;
  height?: number;
}
