import React, { useState } from 'react';

export const DatapadEmblem: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <img src="./icon.svg" className={className} alt="" aria-hidden="true" />
);

export const EraBackdropImage: React.FC<{
  src: string;
  alt: string;
  title: string;
  className?: string;
}> = ({ src, alt, title, className = 'h-32 w-full' }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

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
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${className} object-cover`}
    />
  );
};
