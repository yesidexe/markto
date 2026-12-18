import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { Root } from 'mdast';

export function parseMarkdown(markdown: string): Root {
  const cleanMarkdown = (markdown || '').normalize('NFC');
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath);
  return processor.parse(cleanMarkdown) as Root;
}
