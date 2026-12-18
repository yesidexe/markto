import type {
  Root,
  RootContent,
  Parent,
  Blockquote,
  Paragraph,
  Text,
  Code,
  Strong,
} from 'mdast';
import { FormattingOptions } from './types';

export interface SanitizedAstResult {
  ast: Root;
  mermaidBlocks: { id: string; code: string }[];
}

export interface MermaidCodeNode extends Code {
  data?: {
    mermaidId?: string;
    [key: string]: unknown;
  };
}

const CALLOUT_MAP: Record<string, string> = {
  NOTE: 'Nota:',
  TIP: 'Consejo:',
  IMPORTANT: 'Importante:',
  WARNING: 'Advertencia:',
  CAUTION: 'Precaución:',
};

export function sanitizeAst(rawAst: Root, options: FormattingOptions): SanitizedAstResult {
  const ast: Root = JSON.parse(JSON.stringify(rawAst));
  const mermaidBlocks: { id: string; code: string }[] = [];
  let mermaidCounter = 0;

  function processChildren(parent: Parent) {
    const newChildren: RootContent[] = [];

    for (const child of parent.children) {
      if (child.type === 'thematicBreak') {
        if (options.removeDividers) {
          continue;
        }
        newChildren.push(child);
        continue;
      }

      if (child.type === 'code') {
        const codeNode = child as MermaidCodeNode;
        if (codeNode.lang && codeNode.lang.toLowerCase() === 'mermaid') {
          const id = `mermaid-${mermaidCounter++}`;
          mermaidBlocks.push({ id, code: codeNode.value });
          codeNode.data = {
            ...codeNode.data,
            mermaidId: id,
          };
        }
        newChildren.push(codeNode);
        continue;
      }

      if (child.type === 'blockquote') {
        const bqNode = child as Blockquote;

        if (options.formalizeCallouts && bqNode.children.length > 0) {
          const firstChild = bqNode.children[0];
          if (firstChild.type === 'paragraph') {
            const p = firstChild as Paragraph;
            if (p.children.length > 0 && p.children[0].type === 'text') {
              const textNode = p.children[0] as Text;
              const match = textNode.value.match(
                /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*([\s\S]*)$/i
              );

              if (match) {
                const tag = match[1].toUpperCase();
                const restOfText = match[2];
                const prefixLabel = CALLOUT_MAP[tag] || `${tag}:`;

                textNode.value = restOfText;
                const strongNode: Strong = {
                  type: 'strong',
                  children: [{ type: 'text', value: `${prefixLabel} ` }],
                };
                p.children.unshift(strongNode);
              }
            }
          }
        }

        // Recorrer hijos antes de decidir si se aplana la cita para conservar Mermaid y divisores internos
        processChildren(bqNode);

        if (options.stripBlockquotes) {
          for (const inner of bqNode.children) {
            newChildren.push(inner);
          }
          continue;
        }

        newChildren.push(bqNode);
        continue;
      }

      if ('children' in child && Array.isArray((child as Parent).children)) {
        processChildren(child as Parent);
      }

      newChildren.push(child);
    }

    parent.children = newChildren as Parent['children'];
  }

  processChildren(ast);

  return { ast, mermaidBlocks };
}
