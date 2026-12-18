/**
 * Declaraciones de tipos para bibliotecas que no cuentan con tipos oficiales en @types/
 * 
 * En TypeScript, cuando una librería de npm como 'mammoth' o 'turndown-plugin-gfm'
 * no incluye un archivo index.d.ts, este archivo le indica al compilador
 * las firmas de los métodos y estructuras para que no marque errores en 'npm run build'.
 */

declare module 'mammoth' {
  export interface ConversionResult {
    value: string;
    messages: Array<{
      type: string;
      message: string;
    }>;
  }

  export interface Options {
    arrayBuffer?: ArrayBuffer;
    buffer?: Buffer;
    path?: string;
    styleMap?: string | string[];
    includeDefaultStyleMap?: boolean;
  }

  export function convertToHtml(input: Options): Promise<ConversionResult>;
  export function convertToMarkdown(input: Options): Promise<ConversionResult>;
  export function extractRawText(input: Options): Promise<ConversionResult>;
}

declare module 'turndown-plugin-gfm' {
  import TurndownService from 'turndown';
  export function gfm(service: TurndownService): void;
  export function tables(service: TurndownService): void;
  export function strikethrough(service: TurndownService): void;
  export function taskListItems(service: TurndownService): void;
}
