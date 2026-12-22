import type { SourceCitation } from '../types';

export interface GroupedSource extends SourceCitation {
  count: number;
  snippets: string[];
}

const ARABIC_CHAR_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_CHAR_RE = /[A-Za-z\u00C0-\u024F]/;
const ARABIC_GLOBAL_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_GLOBAL_RE = /[A-Za-z\u00C0-\u024F]/g;

/**
 * Determines natural reading direction for mixed Arabic/Latin text
 * after stripping code blocks, URLs, and citation tags.
 */
export function detectTextDir(
  text: string,
  fallback: 'ltr' | 'rtl' = 'ltr'
): 'ltr' | 'rtl' {
  if (!text) return fallback;

  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .trim();

  if (!cleaned) return fallback;

  const arabicMatch = ARABIC_CHAR_RE.exec(cleaned);
  const latinMatch = LATIN_CHAR_RE.exec(cleaned);

  if (!arabicMatch && !latinMatch) return fallback;
  if (arabicMatch && !latinMatch) return 'rtl';
  if (!arabicMatch && latinMatch) return 'ltr';

  const firstArabicIdx = arabicMatch!.index;
  const firstLatinIdx = latinMatch!.index;

  const arabicCount = (cleaned.match(ARABIC_GLOBAL_RE) || []).length;
  const latinCount = (cleaned.match(LATIN_GLOBAL_RE) || []).length;

  if (firstArabicIdx < firstLatinIdx) {
    return latinCount > arabicCount * 2.5 ? 'ltr' : 'rtl';
  }

  return arabicCount > latinCount * 1.5 ? 'rtl' : 'ltr';
}

/**
 * Groups duplicate citations pointing to the same document and page number,
 * keeps the highest relevance score, merges snippets, and orders pages ascending.
 */
export function dedupeSources(
  sources: SourceCitation[] | undefined,
  maxCount = 6
): GroupedSource[] {
  if (!sources || sources.length === 0) return [];

  const grouped = new Map<string, GroupedSource>();

  for (const src of sources) {
    if (!Number.isFinite(src.page_number) || src.page_number <= 0) continue;
    const docKey = (src.document_id || src.document_title || '__current__')
      .trim()
      .toLowerCase();
    const key = `${docKey}|${src.page_number}`;
    const trimmedSnippet = (src.snippet || '').trim();

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...src,
        count: 1,
        snippets: trimmedSnippet ? [trimmedSnippet] : [],
      });
      continue;
    }

    existing.count += 1;
    if (src.score > existing.score) {
      existing.score = src.score;
      if (trimmedSnippet) existing.snippet = trimmedSnippet;
    }
    if (!existing.document_id && src.document_id) {
      existing.document_id = src.document_id;
    }
    if (!existing.document_title && src.document_title) {
      existing.document_title = src.document_title;
    }
    if (
      trimmedSnippet &&
      existing.snippets.length < 3 &&
      !existing.snippets.includes(trimmedSnippet)
    ) {
      existing.snippets.push(trimmedSnippet);
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .sort((a, b) => {
      const docA = (a.document_id || a.document_title || '').toLowerCase();
      const docB = (b.document_id || b.document_title || '').toLowerCase();
      if (docA !== docB) return docA.localeCompare(docB);
      return a.page_number - b.page_number;
    });
}

/**
 * Deduplicates and sorts raw page number tokens from inline citations.
 */
export function dedupePageNumbers(rawNumbers: string[]): number[] {
  const unique = new Set<number>();
  for (const raw of rawNumbers) {
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      unique.add(parsed);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}