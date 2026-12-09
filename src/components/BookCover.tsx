import { useState } from 'react';

interface BookCoverProps {
  title: string;
  author: string;
  coverUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const CLOTH_SWATCHES = [
  { bg: 'bg-[#E7DACB]', border: 'border-[#D5C3AE]', text: 'text-[#2C201B]', sub: 'text-[#5C4B41]' },
  { bg: 'bg-[#DFC9B8]', border: 'border-[#CCB09B]', text: 'text-[#2B1D17]', sub: 'text-[#5B453A]' },
  { bg: 'bg-[#D8CFC2]', border: 'border-[#C4B8A7]', text: 'text-[#26201B]', sub: 'text-[#574E45]' },
  { bg: 'bg-[#E2CFC7]', border: 'border-[#CEB5AB]', text: 'text-[#2E1E19]', sub: 'text-[#61473E]' },
  { bg: 'bg-[#DDD3C5]', border: 'border-[#C9BCAA]', text: 'text-[#271F19]', sub: 'text-[#5A4D42]' },
];

function getSwatchIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }
  return Math.abs(hash) % CLOTH_SWATCHES.length;
}

export function BookCover({ title, author, coverUrl, size = 'md' }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClasses = {
    sm: 'w-20 aspect-[3/4]',
    md: 'w-28 sm:w-32 aspect-[3/4]',
    lg: 'w-40 sm:w-44 aspect-[3/4]',
  }[size];

  const swatch = CLOTH_SWATCHES[getSwatchIndex(title + author)];
  const showImage = Boolean(coverUrl && !imgFailed);

  if (showImage) {
    return (
      <div
        className={`${sizeClasses} shrink-0 rounded-md overflow-hidden border border-[#D8C8B6] bg-[#EDE2D5] shadow-sm relative`}
      >
        <img
          src={coverUrl}
          alt={`Cover of ${title} by ${author}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 10 || e.currentTarget.naturalHeight <= 10) {
              setImgFailed(true);
            }
          }}
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} shrink-0 rounded-md overflow-hidden border ${swatch.border} ${swatch.bg} relative flex flex-col justify-between p-3 select-none shadow-sm`}
      aria-label={`Clothbound cover for ${title} by ${author}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-2.5 w-px bg-black/10"
      />
      <div className="pl-2 pt-1">
        <p
          className={`font-serif font-medium leading-snug line-clamp-4 ${swatch.text} ${
            size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm'
          }`}
        >
          {title}
        </p>
      </div>
      <div className="pl-2 pb-0.5">
        <p
          className={`font-sans leading-tight line-clamp-2 ${swatch.sub} ${
            size === 'sm' ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {author}
        </p>
      </div>
    </div>
  );
}
