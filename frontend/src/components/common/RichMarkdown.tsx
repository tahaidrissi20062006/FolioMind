import React from 'react';
import { BookOpen } from 'lucide-react';
import type { DocumentItem } from '../../types';
import type { TranslationSchema } from '../../i18n/translations';
import { CodeBlock } from './CodeBlock';

interface RichMarkdownProps {
  text: string;
  t: TranslationSchema;
  findDocByTitle: (rawTitle: string) => DocumentItem | undefined;
  onJumpToPage: (page: number) => void;
  onJumpToDocumentAndPage: (docId: string | undefined, page: number) => void;
}

export function RichMarkdown({
  text,
  t,
  findDocByTitle,
  onJumpToPage,
  onJumpToDocumentAndPage,
}: RichMarkdownProps) {
  const renderInlineContent = (lineText: string) => {
    const tokens = lineText.split(
      /(\[[^\[\]]+\|\s*(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/gi
    );

    return tokens.map((token, index) => {
      const crossDocMatch = token.match(
        /^\[([^\[\]\|]+)\|\s*(ص|p\.?|page)\s*:?\s*(\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*)\]$/i
      );
      if (crossDocMatch) {
        const docTitle = crossDocMatch[1].trim();
        const isArabic = /ص/.test(crossDocMatch[2]);
        const pageNumbers = crossDocMatch[3].match(/\d+/g) || [];
        const matchedDoc = findDocByTitle(docTitle);
        const shortTitle = docTitle.replace(/\.pdf$/i, '');

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((numStr, pIdx) => {
              const pageNum = parseInt(numStr, 10);
              const label =
                pIdx === 0
                  ? isArabic
                    ? `${shortTitle} • ص: ${pageNum}`
                    : `${shortTitle} • p. ${pageNum}`
                  : isArabic
                    ? `ص: ${pageNum}`
                    : `p. ${pageNum}`;
              return (
                <button
                  key={`${index}-${pIdx}`}
                  type="button"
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

      const citationGroupMatch = token.match(
        /^\[(?:ص|p\.?|page)\s*:?\s*\d+(?:\s*[,،\-–]\s*(?:(?:ص|p\.?|page)\s*:?\s*)?\d+)*\]$/i
      );
      if (citationGroupMatch) {
        const pageNumbers = token.match(/\d+/g) || [];
        const isArabic = /ص/.test(token);

        return (
          <React.Fragment key={index}>
            {pageNumbers.map((numStr, pIdx) => {
              const pageNum = parseInt(numStr, 10);
              const label = isArabic ? `ص: ${pageNum}` : `p. ${pageNum}`;
              return (
                <button
                  key={`${index}-${pIdx}`}
                  type="button"
                  onClick={() => onJumpToPage(pageNum)}
                  title={`${t.jumpTooltip} ${pageNum}`}
                  className="mx-1 inline-flex items-center gap-1 rounded-full bg-[#8C9BFF]/12 hover:bg-[#8C9BFF]/24 px-2.5 py-0.5 text-[11.5px] font-medium text-[#B8C2FF] hover:text-white border border-[#8C9BFF]/25 hover:border-[#8C9BFF]/50 transition-all cursor-pointer align-middle"
                >
                  <BookOpen className="w-3 h-3 text-[#9AA8FF] shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </React.Fragment>
        );
      }

      const boldMatch = token.match(/^\*\*([^*]+)\*\*$/);
      if (boldMatch) {
        return (
          <strong key={index} className="font-semibold text-[#F4F6FA]">
            {boldMatch[1]}
          </strong>
        );
      }

      const italicMatch = token.match(/^\*([^*\n]+)\*$/);
      if (italicMatch) {
        return (
          <em key={index} className="italic text-[#B8BEC9]">
            {italicMatch[1]}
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

  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const lines = segment.slice(3, -3).split('\n');
          const langTag = lines[0]?.trim() || '';
          const codeBody = lines.slice(1).join('\n');
          return <CodeBlock key={segIdx} language={langTag} code={codeBody} />;
        }

        const lines = segment.split('\n');
        return (
          <div key={segIdx} className="space-y-2">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1.5" />;

              if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
                return <hr key={lIdx} className="my-4 border-white/[0.07]" />;
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="text-[14px] font-semibold text-[#9DD9F8] pt-2.5">
                    {renderInlineContent(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3
                    key={lIdx}
                    className="text-[15.5px] font-semibold text-[#ECEEF2] pt-3.5 pb-1.5 border-b border-white/[0.06]"
                  >
                    {renderInlineContent(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={lIdx} className="text-[18px] font-semibold tracking-tight text-[#ECEEF2] pt-3">
                    {renderInlineContent(trimmed.slice(2))}
                  </h2>
                );
              }
              if (trimmed.startsWith('> ')) {
                return (
                  <blockquote
                    key={lIdx}
                    className="border-s-2 border-[#8C9BFF]/55 ps-3.5 pe-3 py-2 my-2 text-[#B8BEC9] bg-[#1A1D24]/70 rounded-e-xl"
                  >
                    {renderInlineContent(trimmed.slice(2))}
                  </blockquote>
                );
              }
              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 ps-1">
                    <span className="mt-[0.62rem] w-1.5 h-1.5 rounded-full bg-[#8C9BFF]/80 shrink-0" />
                    <div className="flex-1 min-w-0">
                      {renderInlineContent(trimmed.replace(/^[-*•]\s+/, ''))}
                    </div>
                  </div>
                );
              }
              const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 ps-1">
                    <span className="font-semibold text-[#9AA8FF] shrink-0">{numMatch[1]}</span>
                    <div className="flex-1 min-w-0">{renderInlineContent(numMatch[2])}</div>
                  </div>
                );
              }

              return <p key={lIdx}>{renderInlineContent(line)}</p>;
            })}
          </div>
        );
      })}
    </>
  );
}
