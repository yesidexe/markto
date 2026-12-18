export interface TokenMetrics {
  markdownTokens: number;
  charCount: number;
  wordCount: number;
  rawEstimatedTokens: number;
  savingsPercent: number;
  estimatedReadingTimeSeconds: number;
}

export function estimateTokenMetrics(markdown: string, pageCount?: number): TokenMetrics {
  const charCount = markdown.length;
  const words = markdown.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Aproximación BPE para español y contenido técnico (~3.8 caracteres/token)
  const markdownTokens = Math.max(1, Math.ceil(charCount / 3.8));
  const estimatedPages =
    pageCount && pageCount > 0 ? pageCount : Math.max(1, Math.ceil(charCount / 2200));

  const rawVisionTokens = estimatedPages * 1300;
  const rawBloatedTokens = Math.ceil(markdownTokens * 1.85) + estimatedPages * 150;
  const rawEstimatedTokens = Math.max(markdownTokens * 2, Math.min(rawVisionTokens, rawBloatedTokens));

  const savingsPercent = Math.min(
    95,
    Math.max(10, Math.round(((rawEstimatedTokens - markdownTokens) / rawEstimatedTokens) * 100))
  );
  const estimatedReadingTimeSeconds = Number((markdownTokens / 1200).toFixed(1));

  return {
    markdownTokens,
    charCount,
    wordCount,
    rawEstimatedTokens,
    savingsPercent,
    estimatedReadingTimeSeconds: Math.max(0.1, estimatedReadingTimeSeconds),
  };
}
