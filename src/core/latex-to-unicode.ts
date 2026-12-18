const GREEK_MAP: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
  rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
  phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ',
  Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
};

const SYMBOL_MAP: Record<string, string> = {
  pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
  infty: '∞', partial: '∂', nabla: '∇',
  sum: '∑', prod: '∏', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆', supseteq: '⊇',
  cup: '∪', cap: '∩', emptyset: '∅', setminus: '∖',
  forall: '∀', exists: '∃', nexists: '∄', neg: '¬', land: '∧', lor: '∨',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⟺', mapsto: '↦',
  circ: '∘', bullet: '•', angle: '∠', perp: '⊥', parallel: '∥',
  dots: '…', ldots: '…', cdots: '⋯',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  'a': 'ᵃ', 'b': 'ᵇ', 'c': 'ᶜ', 'd': 'ᵈ', 'e': 'ᵉ', 'f': 'ᶠ', 'g': 'ᵍ', 'h': 'ʰ', 'i': 'ⁱ', 'j': 'ʲ',
  'k': 'ᵏ', 'l': 'ˡ', 'm': 'ᵐ', 'n': 'ⁿ', 'o': 'ᵒ', 'p': 'ᵖ', 'r': 'ʳ', 's': 'ˢ', 't': 'ᵗ', 'u': 'ᵘ',
  'v': 'ᵛ', 'w': 'ʷ', 'x': 'ˣ', 'y': 'ʸ', 'z': 'ᶻ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  'a': 'ₐ', 'e': 'ₑ', 'h': 'ₕ', 'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ', 'n': 'ₙ',
  'o': 'ₒ', 'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ',
};

function toSuperscript(str: string): string {
  return str.split('').map((char) => SUPERSCRIPT_MAP[char] || char).join('');
}

function toSubscript(str: string): string {
  return str.split('').map((char) => SUBSCRIPT_MAP[char] || char).join('');
}

function extractBraced(str: string, startIndex: number): { content: string; endIndex: number } | null {
  const openIdx = str.indexOf('{', startIndex);
  if (openIdx === -1) return null;

  let depth = 1;
  let i = openIdx + 1;
  while (i < str.length && depth > 0) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') depth--;
    i++;
  }

  if (depth === 0) {
    return {
      content: str.slice(openIdx + 1, i - 1),
      endIndex: i,
    };
  }
  return null;
}

function parseFractions(str: string): string {
  let result = str;
  let fracIdx = result.search(/\\(?:d?frac)\s*\{/);

  while (fracIdx !== -1) {
    const num = extractBraced(result, fracIdx);
    if (!num) break;
    const den = extractBraced(result, num.endIndex);
    if (!den) break;

    const parsedNum = parseFractions(num.content);
    const parsedDen = parseFractions(den.content);

    const replacement = `(${parsedNum})/(${parsedDen})`;
    result = result.slice(0, fracIdx) + replacement + result.slice(den.endIndex);
    fracIdx = result.search(/\\(?:d?frac)\s*\{/);
  }

  return result;
}

export function latexToUnicode(latex: string): string {
  if (!latex) return '';
  let result = latex.trim();

  result = result.replace(/\\(?:text|mathrm|mathbf|mathit|textbf|textit)\{([^}]+)\}/g, '$1');
  result = parseFractions(result);

  let sqrtIdx = result.search(/\\sqrt\s*(?:\[|\{)/);
  while (sqrtIdx !== -1) {
    if (result[sqrtIdx + 5] === '[') {
      const closeBracket = result.indexOf(']', sqrtIdx + 5);
      if (closeBracket !== -1) {
        const n = result.slice(sqrtIdx + 6, closeBracket);
        const inside = extractBraced(result, closeBracket + 1);
        if (inside) {
          result =
            result.slice(0, sqrtIdx) +
            `${toSuperscript(n)}√(${inside.content})` +
            result.slice(inside.endIndex);
        } else {
          break;
        }
      } else {
        break;
      }
    } else {
      const inside = extractBraced(result, sqrtIdx);
      if (inside) {
        result = result.slice(0, sqrtIdx) + `√(${inside.content})` + result.slice(inside.endIndex);
      } else {
        break;
      }
    }
    sqrtIdx = result.search(/\\sqrt\s*(?:\[|\{)/);
  }

  result = result.replace(/\^\{([^{}]+)\}/g, (_match, sup) => toSuperscript(sup));
  result = result.replace(/\^([a-zA-Z0-9+\-])/g, (_match, sup) => toSuperscript(sup));
  result = result.replace(/_\{([^{}]+)\}/g, (_match, sub) => toSubscript(sub));
  result = result.replace(/_([a-zA-Z0-9+\-])/g, (_match, sub) => toSubscript(sub));

  for (const [cmd, unicode] of Object.entries(GREEK_MAP)) {
    result = result.replace(new RegExp(`\\\\${cmd}\\b`, 'g'), unicode);
  }

  for (const [cmd, unicode] of Object.entries(SYMBOL_MAP)) {
    result = result.replace(new RegExp(`\\\\${cmd}\\b`, 'g'), unicode);
  }

  result = result
    .replace(/\\left\(/g, '(')
    .replace(/\\right\)/g, ')')
    .replace(/\\left\[/g, '[')
    .replace(/\\right\]/g, ']')
    .replace(/\\left\\\{/g, '{')
    .replace(/\\right\\\}/g, '}')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}');

  result = result.replace(
    /\\(sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|exp|log|ln|lim|min|max|det|gcd)\b/g,
    '$1'
  );
  result = result.replace(/\\(?:quad|qquad)/g, '   ');
  result = result.replace(/\\[,;:!]/g, ' ');
  result = result.replace(/\\([a-zA-Z]+)/g, '$1');

  return result.replace(/\s+/g, ' ').trim();
}
