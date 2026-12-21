import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Layers,
  Search,
  TrendingDown,
  Zap,
} from 'lucide-react';
import type {
  CompareResponse,
  ComparisonOption,
  DietaryFilter,
  FlavorId,
  FlavorOption,
  MenuItem,
  SortTab,
} from '../../shared/types';
import { FoodImage } from './FoodImage';
import { ReceiptPanel } from './ReceiptPanel';
import { SwiggyRatingBadge, VegIcon } from './SwiggyMarks';

interface CompareViewProps {
  query: string;
  onChangeQuery: (q: string) => void;
  onSubmitSearch: () => void;
  selectedFlavor: FlavorId;
  flavors: FlavorOption[];
  onSelectFlavor: (flavor: FlavorId) => void;
  dietary: DietaryFilter;
  onSelectDietary: (dietary: DietaryFilter) => void;
  maxBudget: number | null;
  onChangeMaxBudget: (budget: number | null) => void;
  compareData: CompareResponse | null;
  loading: boolean;
  error: string | null;
  activeSort: SortTab;
  onSelectSort: (tab: SortTab) => void;
  selectedOutletId: string | null;
  onSelectOutlet: (outletId: string) => void;
  onApplyOptimiser: (
    outletId: string,
    item: {
      itemKey: string;
      menuItemId: string;
      name: string;
      price: number;
      isVeg: boolean;
      imageKey: string;
    },
  ) => void;
  onAddOutletSide: (outletId: string, side: MenuItem) => void;
  onLockPrice: (option: ComparisonOption) => void;
  isLocking: boolean;
  isBasketMode: boolean;
  onClearBasketMode: () => void;
}

export function CompareView({
  query,
  onChangeQuery,
  onSubmitSearch,
  selectedFlavor,
  flavors,
  onSelectFlavor,
  dietary,
  onSelectDietary,
  maxBudget,
  onChangeMaxBudget,
  compareData,
  loading,
  error,
  activeSort,
  onSelectSort,
  selectedOutletId,
  onSelectOutlet,
  onApplyOptimiser,
  onAddOutletSide,
  onLockPrice,
  isLocking,
  isBasketMode,
  onClearBasketMode,
}: CompareViewProps) {
  const [showMcpDrawer, setShowMcpDrawer] = useState(false);

  const sortedResults = (() => {
    const list = [...(compareData?.results ?? [])];
    if (activeSort === 'lowest') {
      return list.sort((a, b) => a.breakdown.finalPayable - b.breakdown.finalPayable);
    }
    if (activeSort === 'popular') {
      return list.sort(
        (a, b) => b.campusRepeatPct + b.rating * 10 - (a.campusRepeatPct + a.rating * 10),
      );
    }
    if (activeSort === 'fastest') {
      return list.sort((a, b) => a.etaMinutes - b.etaMinutes);
    }
    return list;
  })();

  const selectedOption =
    sortedResults.find((o) => o.outletId === selectedOutletId) ?? sortedResults[0] ?? null;

  const picks = compareData?.picks;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-soft-enter">
      {/* Header & Search Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#02060C]">
              {compareData?.queryLabel ?? (query || 'Compare Dishes')}
            </h1>
            {isBasketMode && (
              <button
                type="button"
                onClick={onClearBasketMode}
                className="text-xs font-bold text-[#FF5200] underline underline-offset-4 hover:text-[#E54900] cursor-pointer"
              >
                Switch to dish search
              </button>
            )}
          </div>
          <p className="text-sm text-[#686B78] mt-1">
            {compareData
              ? `${compareData.qualifiedOutletsCount} campus kitchens compared · Verified final bills for ${compareData.gate.name}`
              : 'Comparing final payable bills including GST, packaging, delivery, and auto-coupons.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isBasketMode && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitSearch();
              }}
              className="flex items-center gap-2 rounded-xl border border-[#D4D5D9] bg-[#F8F9FA] px-3 py-2 focus-within:border-[#FF5200] focus-within:bg-white transition-colors"
            >
              <Search className="h-4 w-4 text-[#686B78] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => onChangeQuery(e.target.value)}
                placeholder="Search dish..."
                className="w-40 sm:w-52 bg-transparent text-sm font-medium text-[#02060C] placeholder:text-[#686B78] outline-none"
              />
            </form>
          )}

          <button
            type="button"
            onClick={() => setShowMcpDrawer((v) => !v)}
            className="flex items-center gap-2 rounded-xl border border-[#D4D5D9] bg-white px-3.5 py-2 text-xs font-bold text-[#3D4152] transition-colors hover:border-[#FF5200] hover:text-[#FF5200] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5 text-[#FF5200]" />
            MCP Engine Trace
            {showMcpDrawer ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable 2-Stage Swiggy MCP Orchestration Drawer */}
      {showMcpDrawer && compareData && (
        <section className="rounded-2xl border border-[#E9E9EB] bg-[#F8F9FA] p-5 space-y-4 animate-soft-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E9E9EB] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#02060C]">
                Swiggy Food MCP Orchestration · 2-Stage Compute Funnel
              </h2>
              <p className="text-xs text-[#686B78] mt-0.5">{compareData.adapterNotice}</p>
            </div>
            <span className="font-mono text-xs font-bold text-[#1BA672] tabular-nums shrink-0">
              {compareData.totalPipelineMs} ms total compute
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            {compareData.mcpTrace.map((step, idx) => (
              <div
                key={`${step.tool}-${idx}`}
                className="rounded-xl border border-[#E9E9EB] bg-white p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#686B78]">Stage {step.stage}</span>
                  <span className="font-mono font-semibold text-[#1BA672] tabular-nums">
                    {step.durationMs}ms
                  </span>
                </div>
                <p className="font-mono text-xs font-semibold text-[#02060C] truncate">
                  {step.tool}
                </p>
                <p className="text-xs font-medium text-[#3D4152]">{step.label}</p>
                <p className="text-[11px] text-[#686B78] leading-snug">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Swiggy-Style Filter Strip */}
      {!isBasketMode && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {flavors.map((fl) => {
              const active = selectedFlavor === fl.id;
              return (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => onSelectFlavor(fl.id)}
                  className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#02060C] bg-[#02060C] text-white'
                      : 'border-[#D4D5D9] bg-white text-[#3D4152] hover:border-[#02060C]'
                  }`}
                >
                  {fl.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            {/* Veg / Non-Veg Segmented */}
            <div className="flex items-center gap-1 rounded-full bg-[#F2F3F5] p-1">
              {(['all', 'veg', 'non-veg'] as DietaryFilter[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDietary(d)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    dietary === d
                      ? 'bg-white text-[#02060C] shadow-xs'
                      : 'text-[#686B78] hover:text-[#02060C]'
                  }`}
                >
                  {d !== 'all' && <VegIcon isVeg={d === 'veg'} />}
                  {d === 'all' ? 'All' : d === 'veg' ? 'Pure Veg' : 'Non-Veg'}
                </button>
              ))}
            </div>

            {/* Max Payable Cap */}
            <div className="flex items-center gap-2 text-[#686B78]">
              <span className="font-semibold">Less than:</span>
              {[null, 150, 180, 220].map((cap) => (
                <button
                  key={String(cap)}
                  type="button"
                  onClick={() => onChangeMaxBudget(cap)}
                  className={`rounded-full border px-2.5 py-1 font-mono font-semibold transition-colors cursor-pointer tabular-nums ${
                    maxBudget === cap
                      ? 'border-[#FF5200] bg-[#FFF4EE] text-[#FF5200]'
                      : 'border-[#E9E9EB] bg-white text-[#3D4152] hover:border-[#D4D5D9]'
                  }`}
                >
                  {cap === null ? 'Any' : `₹${cap}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3 Skyscanner-Style Dominant Pick Cards (Swiggy White Theme) */}
      {picks && sortedResults.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              onSelectSort('lowest');
              if (picks.lowest) onSelectOutlet(picks.lowest.outletId);
            }}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              activeSort === 'lowest'
                ? 'border-[#1BA672] bg-[#EDFBF3] shadow-sm'
                : 'border-[#E9E9EB] bg-white hover:border-[#1BA672]/60'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#1BA672]">
              <TrendingDown className="h-4 w-4 shrink-0" />
              Lowest Payable
            </div>
            {picks.lowest && (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                  ₹{picks.lowest.breakdown.finalPayable}
                </span>
                <span className="text-xs font-medium text-[#3D4152] truncate">
                  {picks.lowest.outletName} · {picks.lowest.etaMinutes}m
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSort('popular');
              if (picks.popular) onSelectOutlet(picks.popular.outletId);
            }}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              activeSort === 'popular'
                ? 'border-[#FF5200] bg-[#FFF4EE] shadow-sm'
                : 'border-[#E9E9EB] bg-white hover:border-[#FF5200]/60'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#FF5200]">
              <Flame className="h-4 w-4 shrink-0" />
              Popular on Campus
            </div>
            {picks.popular && (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                  ₹{picks.popular.breakdown.finalPayable}
                </span>
                <span className="text-xs font-medium text-[#3D4152] truncate">
                  {picks.popular.outletName} · {picks.popular.campusRepeatPct}% repeat
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSort('fastest');
              if (picks.fastest) onSelectOutlet(picks.fastest.outletId);
            }}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              activeSort === 'fastest'
                ? 'border-[#02060C] bg-[#F2F3F5] shadow-sm'
                : 'border-[#E9E9EB] bg-white hover:border-[#686B78]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#02060C]">
              <Clock className="h-4 w-4 shrink-0" />
              Fastest to Gate
            </div>
            {picks.fastest && (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                  ₹{picks.fastest.breakdown.finalPayable}
                </span>
                <span className="text-xs font-medium text-[#3D4152] truncate">
                  {picks.fastest.outletName} · {picks.fastest.etaMinutes}m
                </span>
              </div>
            )}
          </button>
        </div>
      )}

      {/* Main 2-Column Comparison Grid */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-[#E9E9EB] bg-[#F2F3F5] animate-pulse"
              />
            ))}
          </div>
          <div className="lg:col-span-5 h-96 rounded-2xl border border-[#E9E9EB] bg-[#F2F3F5] animate-pulse" />
        </div>
      ) : sortedResults.length === 0 ? (
        <div className="rounded-2xl border border-[#E9E9EB] bg-[#F8F9FA] p-10 text-center space-y-3">
          <Layers className="h-8 w-8 text-[#686B78] mx-auto" />
          <p className="text-base font-bold text-[#02060C]">No matching campus kitchens found</p>
          <p className="text-sm text-[#686B78]">
            Try switching off the Pure Veg filter, clearing the flavor pill, or raising the budget
            cap.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectFlavor('all');
              onSelectDietary('all');
              onChangeMaxBudget(null);
              onChangeQuery('');
            }}
            className="rounded-xl bg-[#FF5200] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Authentic Swiggy Restaurant Listing Cards */}
          <div className="lg:col-span-7 space-y-3.5">
            {sortedResults.map((opt) => {
              const isSelected = selectedOption?.outletId === opt.outletId;
              const leadItem = opt.matchedItems[0];
              return (
                <button
                  key={opt.outletId}
                  type="button"
                  onClick={() => onSelectOutlet(opt.outletId)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#FF5200] bg-white shadow-[0_6px_22px_-8px_rgba(255,82,0,0.22)]'
                      : opt.isSponsored
                        ? 'border-amber-300 bg-[#FFFDF8] hover:shadow-[0_6px_20px_-10px_rgba(2,6,12,0.12)]'
                        : 'border-[#E9E9EB] bg-white hover:shadow-[0_6px_20px_-10px_rgba(2,6,12,0.12)]'
                  }`}
                >
                  {opt.isSponsored && (
                    <div className="flex items-center justify-between text-[11px] mb-2.5 pb-2 border-b border-amber-200/70">
                      <span className="font-bold text-amber-800">
                        {opt.sponsorLabel} · {opt.slowHourNote}
                      </span>
                      <span className="font-bold text-amber-700">Ad</span>
                    </div>
                  )}

                  <div className="flex items-center gap-4">
                    {/* Swiggy dish photo with signature bottom coupon scrim */}
                    <div className="relative h-24 w-28 rounded-xl overflow-hidden bg-[#F2F3F5] shrink-0">
                      <FoodImage
                        imageKey={leadItem?.imageKey}
                        alt={leadItem?.name ?? opt.outletName}
                        className="h-full w-full"
                      />
                      {opt.breakdown.couponDiscount > 0 && (
                        <>
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                          <span className="absolute bottom-1.5 left-2 right-1 font-display text-[11px] font-extrabold text-white tracking-tight truncate">
                            ₹{opt.breakdown.couponDiscount} OFF
                          </span>
                        </>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {leadItem && <VegIcon isVeg={leadItem.isVeg} />}
                            <h3 className="font-display text-lg font-bold text-[#02060C] truncate">
                              {opt.outletName}
                            </h3>
                          </div>
                          <p className="text-xs font-medium text-[#686B78] truncate mt-0.5">
                            {opt.matchedItems.map((i) => `${i.quantity}x ${i.name}`).join(' + ')}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-mono text-xl font-bold text-[#02060C] tabular-nums">
                            ₹{opt.breakdown.finalPayable}
                          </p>
                          <p className="text-[11px] font-semibold text-[#1BA672]">All-in total</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-[#3D4152]">
                          <SwiggyRatingBadge rating={opt.rating} />
                          <span className="text-[#686B78]">·</span>
                          <span>{opt.etaMinutes} mins</span>
                          <span className="text-[#686B78]">·</span>
                          <span className="font-normal text-[#686B78]">
                            {opt.campusRepeatPct}% campus repeat
                          </span>
                        </span>

                        <span className="flex items-center gap-2 font-bold tabular-nums">
                          {opt.breakdown.couponCode && (
                            <span className="text-[#1BA672]">
                              {opt.breakdown.couponCode}
                            </span>
                          )}
                          {opt.breakdown.smartOptimiser && (
                            <span className="text-[#FF5200]">
                              Unlock extra deal
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Sticky Swiggy "Bill Details" Panel */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            {selectedOption && (
              <ReceiptPanel
                option={selectedOption}
                onApplyOptimiser={onApplyOptimiser}
                onAddOutletSide={onAddOutletSide}
                onLockPrice={onLockPrice}
                isLocking={isLocking}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
