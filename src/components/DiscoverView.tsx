import { useState } from 'react';
import { ArrowRight, Clock, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import type {
  FlavorId,
  FlavorOption,
  ParsedCravingFilter,
  UsualOrderTemplate,
} from '../../shared/types';
import { FoodImage } from './FoodImage';
import { SwiggyRatingBadge } from './SwiggyMarks';

interface DiscoverViewProps {
  flavors: FlavorOption[];
  usualOrders: UsualOrderTemplate[];
  onStartDishSearch: (query: string, flavor?: FlavorId) => void;
  onCompareUsualOrder: (template: UsualOrderTemplate) => void;
  onApplyParsedFilter: (filter: ParsedCravingFilter) => void;
  onOpenConcierge: (prefillPrompt?: string) => void;
  monthlySpent: number;
  monthlyLimit: number;
  totalSaved: number;
}

const QUICK_DISCOVER_SHORTCUTS = [
  { label: 'Burger Meal under ₹175', query: 'burger meal', maxBudget: 175 },
  { label: 'Spicy Veg under ₹160', query: 'spicy paneer', flavor: 'korean-spicy' as FlavorId },
  { label: 'Dum Biryani Bowls', query: 'biryani', flavor: 'hyderabadi-biryani' as FlavorId },
  { label: 'Quick Aloo Tikka', query: 'aloo tikka', flavor: 'aloo-tikka' as FlavorId },
];

export function DiscoverView({
  flavors,
  usualOrders,
  onStartDishSearch,
  onCompareUsualOrder,
  onApplyParsedFilter,
  onOpenConcierge,
  monthlySpent,
  monthlyLimit,
  totalSaved,
}: DiscoverViewProps) {
  const [searchText, setSearchText] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setParseError(null);
    const trimmed = searchText.trim();
    if (!trimmed) {
      onStartDishSearch('burger meal', 'all');
      return;
    }

    const looksLikeCraving =
      trimmed.split(/\s+/).length >= 4 || /₹|\bunder\b|\brs\b|\bveg\b|\bmins?\b|\bbudget\b/i.test(trimmed);

    if (looksLikeCraving) {
      setAiParsing(true);
      try {
        const res = await fetch('/api/parse-craving', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ craving: trimmed }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not parse craving.');
        }
        onApplyParsedFilter(data as ParsedCravingFilter);
      } catch (err) {
        setParseError(
          err instanceof Error
            ? err.message
            : 'AI filter helper unavailable. Showing standard dish comparison.',
        );
        onStartDishSearch(trimmed, 'all');
      } finally {
        setAiParsing(false);
      }
      return;
    }

    onStartDishSearch(trimmed, 'all');
  };

  const budgetPct = Math.min(100, Math.round((monthlySpent / Math.max(1, monthlyLimit)) * 100));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-12 animate-soft-enter">
      {/* Swiggy-Style Crisp White Hero Split */}
      <section className="grid gap-8 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-7">
          <div className="space-y-3.5">
            <p className="text-sm font-bold text-[#FF5200]">
              MealCompare for Swiggy Food
            </p>
            <h1
              className="font-display text-4xl font-bold tracking-tight text-[#02060C] sm:text-5xl leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Order the dish you crave at the lowest final bill.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#686B78]">
              No more opening five restaurant carts. MealCompare checks GST, packaging, delivery,
              and best auto-coupons across nearby campus kitchens so you see the exact payable
              amount first.
            </p>
          </div>

          {/* Swiggy Rounded Search Bar */}
          <div className="space-y-3">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-[#D4D5D9] bg-[#F8F9FA] p-2 shadow-sm focus-within:border-[#FF5200] focus-within:bg-white transition-all"
            >
              <div className="flex flex-1 items-center gap-3 px-2.5 py-1.5">
                <Search className="h-5 w-5 text-[#686B78] shrink-0" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder='Search for "Burger meal" or "spicy veg under ₹180"'
                  className="w-full bg-transparent text-sm sm:text-base font-medium text-[#02060C] placeholder:text-[#686B78] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={aiParsing}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#FF5200] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#E54900] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {aiParsing ? 'Matching...' : 'Compare'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {parseError && <p className="text-xs font-medium text-[#FF5200]">{parseError}</p>}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#686B78]">
              <span className="font-semibold text-[#3D4152]">Popular:</span>
              {QUICK_DISCOVER_SHORTCUTS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => onStartDishSearch(s.query, s.flavor ?? 'all')}
                  className="font-medium text-[#3D4152] underline decoration-[#D4D5D9] underline-offset-4 transition-colors hover:text-[#FF5200] hover:decoration-[#FF5200] cursor-pointer whitespace-nowrap"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Swiggy-Style Usual Order Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#E9E9EB] bg-[#FFF4EE] p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#02060C]">Compare my usual order</p>
              <p className="text-xs text-[#3D4152]">
                {usualOrders[0]?.subtitle ?? '1x Burger + 1x Fries + 1x Cold Coffee'} · Instant
                all-in total match
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCompareUsualOrder(usualOrders[0])}
              className="rounded-xl bg-white border border-[#FF5200] px-4 py-2 text-sm font-bold text-[#FF5200] transition-colors hover:bg-[#FF5200] hover:text-white whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              Run Usual Match
            </button>
          </div>
        </div>

        {/* Hero Food Card with Signature Swiggy Bottom Discount Overlay */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-3xl bg-[#F2F3F5] shadow-[0_12px_36px_-16px_rgba(2,6,12,0.22)] min-h-[340px]">
          <FoodImage
            imageKey="hero_burger_meal"
            alt="Crispy burger meal combo with peri peri fries and iced cold coffee"
            className="h-full w-full lg:h-full transition-transform duration-500 hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 space-y-1.5">
            <p className="font-display text-sm font-bold tracking-wide text-[#5CE1A8]">
              LOWEST PAYABLE · BURGER SINGH
            </p>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-2xl font-bold text-white">
                  Burger Meal + Lava Unlock
                </p>
                <p className="text-xs text-white/80 mt-0.5">
                  GST, packaging, platform fee &amp; auto-coupon included
                </p>
              </div>
              <p className="font-mono text-2xl font-bold text-white tabular-nums shrink-0">
                ₹154
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Iconic Swiggy "What's on your mind?" Circular Dish Carousel */}
      <section className="space-y-6 border-t border-[#E9E9EB] pt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#02060C]">
              What’s on your mind?
            </h2>
            <p className="text-sm text-[#686B78] mt-1">
              Tap a dish flavor to compare exact checkout bills across nearby campus restaurants.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartDishSearch('', 'all')}
            className="hidden sm:flex items-center gap-1.5 text-sm font-bold text-[#FF5200] hover:text-[#E54900] cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Compare all
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
          {flavors.map((flavor) => (
            <button
              key={flavor.id}
              type="button"
              onClick={() => onStartDishSearch(flavor.id === 'all' ? '' : flavor.label, flavor.id)}
              className="group flex flex-col items-center text-center gap-2.5 cursor-pointer"
            >
              <div className="aspect-square w-full max-w-[116px] overflow-hidden rounded-full bg-[#F2F3F5] border-2 border-transparent group-hover:border-[#FF5200] shadow-sm transition-all duration-200 group-hover:-translate-y-1">
                <FoodImage
                  imageKey={flavor.imageKey}
                  alt={flavor.label}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-108"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#3D4152] group-hover:text-[#FF5200] transition-colors leading-tight">
                  {flavor.label}
                </p>
                <p className="text-[11px] text-[#686B78] mt-0.5 truncate max-w-[120px]">
                  {flavor.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Swiggy-Style Top Hostel Basket Cards + Student Budget Card */}
      <section className="grid gap-8 lg:grid-cols-12 items-start border-t border-[#E9E9EB] pt-10">
        <div className="lg:col-span-8 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#02060C]">
              Late-night hostel baskets near you
            </h2>
            <p className="text-sm text-[#686B78] mt-1">
              One tap compares these full combos across every participating kitchen.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {usualOrders.map((template, idx) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onCompareUsualOrder(template)}
                className="group flex flex-col text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F2F3F5]">
                  <FoodImage
                    imageKey={template.imageKey}
                    alt={template.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <p className="absolute bottom-2.5 left-3 font-display text-base font-extrabold tracking-tight text-white uppercase">
                    Save up to ₹{template.estimatedSavings}
                  </p>
                </div>
                <div className="pt-3 space-y-1">
                  <p className="text-base font-bold text-[#02060C] group-hover:text-[#FF5200] transition-colors truncate">
                    {template.title}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3D4152]">
                    <SwiggyRatingBadge rating={idx === 0 ? 4.3 : idx === 1 ? 4.4 : 4.2} />
                    <span>·</span>
                    <span>{idx === 0 ? '19 mins' : idx === 1 ? '21 mins' : '20 mins'}</span>
                  </div>
                  <p className="text-xs text-[#686B78] line-clamp-1">{template.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Swiggy-Styled Budget & AI Concierge Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#E9E9EB] bg-white p-6 shadow-[0_6px_24px_-12px_rgba(2,6,12,0.12)] space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#686B78]">
              Monthly campus budget
            </p>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                ₹{monthlySpent}
                <span className="text-sm font-medium text-[#686B78]"> / ₹{monthlyLimit}</span>
              </p>
              <span className="text-xs font-bold text-[#1BA672] tabular-nums">
                Saved ₹{totalSaved}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F2F3F5]">
              <div
                className="h-full rounded-full bg-[#FF5200] transition-all duration-300"
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </div>

          <div className="border-t border-dashed border-[#D4D5D9] pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#02060C]">
              <Sparkles className="h-4 w-4 text-[#FF5200]" />
              Ask AI Campus Concierge
            </div>
            <p className="text-xs leading-relaxed text-[#686B78]">
              Tell us your remaining dinner budget, spice mood, and delivery window. Grounded in
              real menu totals and coupon unlocks.
            </p>
            <button
              type="button"
              onClick={() =>
                onOpenConcierge(
                  'I have ₹180 left for dinner tonight, vegetarian, need something spicy at hostel in 20 mins',
                )
              }
              className="w-full rounded-xl border border-[#E9E9EB] bg-[#F8F9FA] px-3.5 py-2.5 text-left text-xs font-medium text-[#3D4152] transition-colors hover:border-[#FF5200] hover:bg-[#FFF4EE] cursor-pointer"
            >
              “₹180 left, veg, spicy, at hostel in 20 mins”
            </button>
            <button
              type="button"
              onClick={() => onOpenConcierge()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5200] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E54900] cursor-pointer"
            >
              Open AI Concierge
              <Clock className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}
