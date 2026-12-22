import React, { useId } from 'react';

interface GeneralAiGlyphProps {
  className?: string;
}

export const GeneralAiGlyph: React.FC<GeneralAiGlyphProps> = ({ className = 'w-5 h-5' }) => {
  const gradId = useId().replace(/:/g, '');

  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.75L14.45 9.55L21.25 12L14.45 14.45L12 21.25L9.55 14.45L2.75 12L9.55 9.55L12 2.75Z"
        stroke={`url(#${gradId})`}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.1" fill={`url(#${gradId})`} />
      <circle cx="18.6" cy="5.4" r="1.15" fill="#6EE7B7" />
    </svg>
  );
};