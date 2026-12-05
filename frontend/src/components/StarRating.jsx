import { Star } from 'lucide-react';

export function RatingBadge({ averageRating, ratingCount, size = 'sm' }) {
  if (!ratingCount || ratingCount === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
        <Star className="h-3.5 w-3.5 fill-emerald-500 text-emerald-500" />
        New
      </span>
    );
  }

  const textSize = size === 'lg' ? 'text-base' : 'text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 border border-amber-200 ${textSize}`}
    >
      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
      {Number(averageRating).toFixed(1)}
      <span className="text-amber-600 font-normal">({ratingCount})</span>
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="p-1.5 rounded-lg hover:bg-amber-50 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400"
          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
        >
          <Star
            className={`h-8 w-8 ${
              star <= value
                ? 'fill-amber-400 text-amber-500'
                : 'text-slate-300'
            }`}
          />
        </button>
      ))}
    </div>
  );
}
