import { Star } from 'lucide-react';

export function VegIcon({ isVeg, className = '' }: { isVeg: boolean; className?: string }) {
  return (
    <span
      className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border shrink-0 ${
        isVeg ? 'border-[#0F8A65]' : 'border-[#E43B4F]'
      } ${className}`}
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      {isVeg ? (
        <span className="h-1.5 w-1.5 rounded-full bg-[#0F8A65]" />
      ) : (
        <span className="h-0 w-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent border-b-[#E43B4F]" />
      )}
    </span>
  );
}

export function SwiggyRatingBadge({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-[#02060C] tabular-nums">
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1BA672] text-white shrink-0">
        <Star className="h-2.5 w-2.5 fill-white stroke-white" />
      </span>
      {rating.toFixed(1)}
    </span>
  );
}
