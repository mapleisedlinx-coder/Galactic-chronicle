import React, { useState } from 'react';

export const DatapadEmblem: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="3" width="58" height="58" rx="12" fill="#0E141C" stroke="#2B394C" strokeWidth="2" />
    <circle cx="32" cy="32" r="20" stroke="#E0A43E" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="6 4" />
    <path
      d="M32 10L36.5 27.5L54 32L36.5 36.5L32 54L27.5 36.5L10 32L27.5 27.5L32 10Z"
      fill="#E0A43E"
    />
    <circle cx="32" cy="32" r="5" fill="#0B0F14" stroke="#F6DBA6" strokeWidth="1.5" />
  </svg>
);

export const EraBackdropImage: React.FC<{
  src: string;
  alt: string;
  title: string;
  className?: string;
}> = ({ src, alt, title, className = 'h-32 w-full' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} relative flex items-end overflow-hidden bg-gradient-to-br from-[#16202D] via-[#0F1620] to-[#0B0F14] p-4`}
      >
        <DatapadEmblem className="w-8 h-8 opacity-40 mr-3 shrink-0" />
        <span className="font-display text-lg font-bold tracking-wide text-[#CBD5E1]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover`}
    />
  );
};
