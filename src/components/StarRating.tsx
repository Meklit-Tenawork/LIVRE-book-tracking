import { Star } from 'lucide-react';

interface StarRatingProps {
  value: number;
  onChange?: (rating: number) => void;
  readonly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showNumeric?: boolean;
}

export function StarRating({
  value,
  onChange,
  readonly = false,
  size = 'md',
  showNumeric = true,
}: StarRatingProps) {
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 26 : 22;

  return (
    <div className="inline-flex items-center gap-2">
      <div
        className="inline-flex items-center gap-1"
        role={readonly ? 'img' : 'radiogroup'}
        aria-label={`Rating: ${value} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= value;
          if (readonly) {
            return (
              <Star
                key={star}
                size={iconSize}
                className={
                  filled
                    ? 'text-[#8B4A32] fill-[#8B4A32]'
                    : 'text-[#CDBDAE] fill-transparent'
                }
                aria-hidden="true"
              />
            );
          }

          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
              onClick={() => onChange?.(value === star ? 0 : star)}
              className="p-1.5 rounded-md hover:bg-[#EDE2D5] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B4A32] cursor-pointer"
            >
              <Star
                size={iconSize}
                className={
                  filled
                    ? 'text-[#8B4A32] fill-[#8B4A32]'
                    : 'text-[#B9A696] fill-transparent hover:text-[#8B4A32]'
                }
              />
            </button>
          );
        })}
      </div>
      {showNumeric && (
        <span className="text-base font-medium text-[#5A4A40] tabular-nums">
          {value > 0 ? `${value} / 5` : 'Unrated'}
        </span>
      )}
    </div>
  );
}
