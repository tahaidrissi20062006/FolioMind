import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import type { DocumentItem } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { CodeBlock } from './CodeBlock';
import { dedupePageNumbers, detectTextDir } from '../../utils/textUtils';

interface RichMarkdownProps {
  text: string;
  t: TranslationSchema;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onJumpToPage: (page: number) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

const INLINE_TOKEN_RE =
  /(\[[^\[\]|]+\]\(https?:\/\/[^\s)]+\)|\[[^\[\]]+\|\s*(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/gi;

const TABLE_SEP_RE = /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/;

function splitTableCells(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

export function RichMarkdown({
  text,
  t,
  findDocByTitle,
  onJumpToPage,
  onJumpToDocumentAndPage,
}: RichMarkdownProps) {
  const renderInlineContent = (lineText: string, depth = 0): React.ReactNode => {
    if (depth > 2) return lineText;

    const tokens = lineText.split(INLINE_TOKEN_RE);

    return tokens.map((token, index) => {
      if (!token) return null;

      // Safe Markdown links (http/https only)
      const linkMatch = token.match(/^\[([^\[\]|]+)\]\((https?:\/\/[^\s)]+)\)$/i);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        return (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#9DD9F8] hover:text-white underline decoration-[#9DD9F8]/45 underline-offset-2 transition"
          >
            <span>{label}</span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
          </a>
        );
      }

      // Cross-document citations: [Doc Title | p. 8, 10, 10]
      const crossDocMatch = token.match(
        /^\[([^\[\]|]+)\|\s*(?:ص|p\.?|page)\s*:?\s*(\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*)\]$/i
      );
      if (crossDocMatch) {
        const docTitle = crossDocMatch[1].trim();
        const pageNumbers = dedupePageNumbers(crossDocMatch[2].match(/\d+/g) || []);
        const matchedDoc = findDocByTitle(docTitle);
        const shortTitle = docTitle.replace(/\.pdf$/i, '');

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((pageNum, pIdx) => {
              const label =
                pIdx === 0
                  ? `${shortTitle} • ${t.sourceRef} ${pageNum}`
                  : `${t.sourceRef} ${pageNum}`;
              return (
                <button
                  key={`${index}-${pageNum}`}
                  type="button"
                  dir={t.dir}
                  onClick={() => onJumpToDocumentAndPage(matchedDoc?.id, pageNum)}
                  title={`${t.jumpTooltip} ${pageNum}`}
                  className="mx-1 inline-flex items-center gap-1 rounded-full bg-amber-500/12 hover:bg-amber-500/22 px-2.5 py-0.5 text-[11.5px] font-medium text-amber-200 border border-amber-400/25 hover:border-amber-300/45 transition-all cursor-pointer align-middle"
                >
                  <BookOpen className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate max-w-[180px]">{label}</span>
                </button>
              );
            })}
          </React.Fragment>
        );
      }

      // Single-document citations: [p. 8, 10, 10] or [ص: 8]
      const citationGroupMatch = token.match(
        /^\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]$/i
      );
      if (citationGroupMatch) {
        const pageNumbers = dedupePageNumbers(token.match(/\d+/g) || []);

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((pageNum) => (
              <button
                key={`${index}-${pageNum}`}
                type="button"
                dir={t.dir}
                onClick={() => onJumpToPage(pageNum)}
                title={`${t.jumpTooltip} ${pageNum}`}
                className="mx-1 inline-flex items-center gap-1 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/24 px-2.5 py-0.5 text-[11.5px] font-medium text-[#B8C2FF] hover:text-white border border-[#8C9BFF]/25 hover:border-[#8C9BFF]/50 transition-all cursor-pointer align-middle"
              >
                <BookOpen className="w-3 h-3 text-[#9AA8FF] shrink-0" />
                <span>
                  {t.sourceRef} {pageNum}
                </span>
              </button>
            ))}
          </React.Fragment>
        );
      }

      const boldMatch = token.match(/^\*\*([^*]+)\*\*$/);
      if (boldMatch) {
        return (
          <strong key={index} className="font-semibold text-[#F4F6FA]">
            {renderInlineContent(boldMatch[1], depth + 1)}
          </strong>
        );
      }

      const italicMatch = token.match(/^\*([^*\n]+)\*$/);
      if (italicMatch) {
        return (
          <em key={index} className="italic text-[#B8BEC9]">
            {renderInlineContent(italicMatch[1], depth + 1)}
          </em>
        );
      }

      const codeMatch = token.match(/^`([^`]+)`$/);
      if (codeMatch) {
        return (
          <code
            key={index}
            dir="ltr"
            className="px-1.5 py-0.5 mx-0.5 rounded-md bg-white/[0.06] border border-white/[0.06] text-[#9DD9F8] font-mono text-[12px]"
          >
            {codeMatch[1]}
          </code>
        );
      }

      return <span key={index}>{token}</span>;
    });
  };

  const renderMarkdownBlock = (segment: string, segIdx: number) => {
    const lines = segment.split('\n');
    const nodes: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        nodes.push(<div key={`sp-${i}`} className="h-1.5" />);
        i += 1;
        continue;
      }

      if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
        nodes.push(<hr key={`hr-${i}`} className="my-4 border-white/[0.07]" />);
        i += 1;
        continue;
      }

      // Markdown tables
      if (trimmed.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) {
        const headers = splitTableCells(trimmed);
        const bodyRows: string[][] = [];
        let j = i + 2;
        while (j < lines.length && lines[j].trim().includes('|')) {
          bodyRows.push(splitTableCells(lines[j]));
          j += 1;
        }
        const tableDir = detectTextDir(headers.join(' '), t.dir);
        nodes.push(
          <div
            key={`tbl-${i}`}
            dir={tableDir}
            className="my-3 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#161922]/75"
          >
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-white/[0.045] border-b border-white/[0.08]">
                  {headers.map((head, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-3 py-2 text-start font-semibold text-[#ECEEF2] whitespace-nowrap"
                    >
                      {renderInlineContent(head)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="border-b last:border-b-0 border-white/[0.05] hover:bg-white/[0.025]"
                  >
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-[#C7CCD6] align-top">
                        {renderInlineContent(row[cIdx] || '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        i = j;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        const content = trimmed.slice(4);
        nodes.push(
          <h4
            key={`h3-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="text-[14px] font-semibold text-[#9DD9F8] pt-2.5"
          >
            {renderInlineContent(content)}
          </h4>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        const content = trimmed.slice(3);
        nodes.push(
          <h3
            key={`h2-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="text-[15.5px] font-semibold text-[#ECEEF2] pt-3.5 pb-1.5 border-b border-white/[0.06]"
          >
            {renderInlineContent(content)}
          </h3>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('# ')) {
        const content = trimmed.slice(2);
        nodes.push(
          <h2
            key={`h1-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="text-[18px] font-semibold tracking-tight text-[#ECEEF2] pt-3"
          >
            {renderInlineContent(content)}
          </h2>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        const content = trimmed.slice(2);
        nodes.push(
          <blockquote
            key={`bq-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="border-s-2 border-[#8C9BFF]/55 ps-3.5 pe-3 py-2 my-2 text-[#B8BEC9] bg-[#1A1D24]/70 rounded-e-xl"
          >
            {renderInlineContent(content)}
          </blockquote>
        );
        i += 1;
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        const content = trimmed.replace(/^[-*•]\s+/, '');
        nodes.push(
          <div
            key={`ul-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="flex items-start gap-2.5 ps-1"
          >
            <span className="mt-[0.62rem] w-1.5 h-1.5 rounded-full bg-[#8C9BFF]/80 shrink-0" />
            <div className="flex-1 min-w-0">{renderInlineContent(content)}</div>
          </div>
        );
        i += 1;
        continue;
      }

      const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (numMatch) {
        const content = numMatch[2];
        nodes.push(
          <div
            key={`ol-${i}`}
            dir={detectTextDir(content, t.dir)}
            className="flex items-start gap-2.5 ps-1"
          >
            <span className="font-semibold text-[#9AA8FF] shrink-0">{numMatch[1]}</span>
            <div className="flex-1 min-w-0">{renderInlineContent(content)}</div>
          </div>
        );
        i += 1;
        continue;
      }

      nodes.push(
        <p key={`p-${i}`} dir={detectTextDir(rawLine, t.dir)}>
          {renderInlineContent(rawLine)}
        </p>
      );
      i += 1;
    }

    return (
      <div key={segIdx} className="space-y-2">
        {nodes}
      </div>
    );
  };

  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```') && segment.length >= 6) {
          const inner = segment.slice(3, -3);
          const lines = inner.split('\n');
          if (lines.length === 1) {
            return <CodeBlock key={segIdx} language="" code={lines[0].trim()} />;
          }
          const firstLine = lines[0]?.trim() || '';
          const hasLangTag = /^[a-zA-Z0-9_+#.-]{1,20}$/.test(firstLine);
          const langTag = hasLangTag ? firstLine : '';
          const codeBody = (hasLangTag ? lines.slice(1) : lines).join('\n');
          return <CodeBlock key={segIdx} language={langTag} code={codeBody} />;
        }

        return renderMarkdownBlock(segment, segIdx);
      })}
    </>
  );
}