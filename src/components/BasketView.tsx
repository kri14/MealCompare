import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type {
  AddOnCatalogItem,
  BasketEntry,
  CompareResponse,
  ComparisonOption,
} from '../../shared/types';
import { FoodImage } from './FoodImage';
import { SwiggyRatingBadge, VegIcon } from './SwiggyMarks';

interface BasketViewProps {
  basket: BasketEntry[];
  addOns: AddOnCatalogItem[];
  onAddToBasket: (item: BasketEntry) => void;
  onUpdateQty: (itemKey: string, delta: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onClearBasket: () => void;
  basketCompare: CompareResponse | null;
  onLockPrice: (option: ComparisonOption) => void;
  onJumpToCompareBasket: () => void;
  isLocking: boolean;
}

export function BasketView({
  basket,
  addOns,
  onAddToBasket,
  onUpdateQty,
  onRemoveItem,
  onClearBasket,
  basketCompare,
  onLockPrice,
  onJumpToCompareBasket,
  isLocking,
}: BasketViewProps) {
  const bestOption = basketCompare?.picks.lowest ?? null;
  const totalUnits = basket.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#02060C]">
            Build your basket &amp; compare totals
          </h1>
          <p className="text-sm text-[#686B78] mt-1">
            Add burgers, sides, drinks, or desserts once. Instantly see which campus kitchen has
            the lowest final bill.
          </p>
        </div>
        {basket.length > 0 && (
          <button
            type="button"
            onClick={onClearBasket}
            className="text-xs font-bold text-[#FF5200] hover:text-[#E54900] cursor-pointer self-start sm:self-auto"
          >
            Clear basket
          </button>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left: Cart Items + Swiggy Add-Ons */}
        <div className="lg:col-span-7 space-y-6">
          {basket.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4D5D9] bg-[#F8F9FA] p-10 text-center space-y-3">
              <ShoppingBag className="h-8 w-8 text-[#686B78] mx-auto" />
              <p className="text-base font-bold text-[#02060C]">Your MealCompare basket is empty</p>
              <p className="text-sm text-[#686B78] max-w-md mx-auto">
                Add dishes below to compare the complete payable basket across nearby Swiggy campus
                outlets.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E9E9EB] bg-white shadow-sm divide-y divide-[#E9E9EB]">
              {basket.map((entry) => (
                <div key={entry.itemKey} className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <FoodImage
                      imageKey={entry.imageKey}
                      alt={entry.name}
                      className="h-14 w-14 rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <VegIcon isVeg={entry.isVeg} />
                        <p className="text-sm font-bold text-[#02060C] truncate">{entry.name}</p>
                      </div>
                      <p className="text-xs text-[#686B78] mt-0.5 tabular-nums">
                        Ref ~₹{entry.referencePrice} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Iconic Swiggy Green Stepper */}
                    <div className="flex items-center rounded-lg border border-[#D4D5D9] bg-white shadow-xs">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.itemKey, -1)}
                        aria-label={`Decrease ${entry.name}`}
                        className="p-2 text-[#1BA672] hover:bg-[#EDFBF3] rounded-l-lg cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-sm font-bold text-[#1BA672] tabular-nums">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.itemKey, 1)}
                        aria-label={`Increase ${entry.name}`}
                        className="p-2 text-[#1BA672] hover:bg-[#EDFBF3] rounded-r-lg cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(entry.itemKey)}
                      aria-label={`Remove ${entry.name}`}
                      className="p-1.5 text-[#93959F] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Complete Your Meal Section */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#02060C]">
              Complete your meal with
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {addOns.map((addon) => {
                const inBasket = basket.find((b) => b.itemKey === addon.itemKey);
                return (
                  <div
                    key={addon.itemKey}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9E9EB] bg-white p-3 hover:shadow-sm transition-shadow"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FoodImage
                        imageKey={addon.imageKey}
                        alt={addon.name}
                        className="h-14 w-14 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <VegIcon isVeg={addon.isVeg} />
                          <p className="text-sm font-bold text-[#02060C] truncate">{addon.name}</p>
                        </div>
                        <p className="text-xs text-[#686B78] truncate mt-0.5">
                          {addon.tagline} · ~₹{addon.referencePrice}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onAddToBasket({
                          itemKey: addon.itemKey,
                          name: addon.name,
                          category: addon.category,
                          flavor: addon.flavor,
                          isVeg: addon.isVeg,
                          quantity: 1,
                          referencePrice: addon.referencePrice,
                          imageKey: addon.imageKey,
                        })
                      }
                      className="rounded-lg border border-[#D4D5D9] bg-white px-3.5 py-1.5 text-xs font-extrabold uppercase text-[#1BA672] shadow-xs transition-colors hover:border-[#1BA672] hover:bg-[#EDFBF3] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {inBasket ? `+1 (${inBasket.quantity})` : 'ADD'}
                    </button>
                  </div>
                );
              })}

              {[
                {
                  itemKey: 'udta-punjab-burger',
                  name: 'Udta Punjab Burger',
                  category: 'burgers' as const,
                  flavor: 'makhani-paneer' as const,
                  isVeg: true,
                  referencePrice: 129,
                  imageKey: 'dish_makhani_paneer_burger' as const,
                  tagline: 'Makhani paneer classic',
                },
                {
                  itemKey: 'korean-spicy-burger',
                  name: 'Korean Spicy Burger',
                  category: 'burgers' as const,
                  flavor: 'korean-spicy' as const,
                  isVeg: false,
                  referencePrice: 149,
                  imageKey: 'dish_korean_spicy_burger' as const,
                  tagline: 'Gochujang crispy',
                },
              ].map((main) => {
                const inBasket = basket.find((b) => b.itemKey === main.itemKey);
                return (
                  <div
                    key={main.itemKey}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9E9EB] bg-white p-3 hover:shadow-sm transition-shadow"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FoodImage
                        imageKey={main.imageKey}
                        alt={main.name}
                        className="h-14 w-14 rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <VegIcon isVeg={main.isVeg} />
                          <p className="text-sm font-bold text-[#02060C] truncate">{main.name}</p>
                        </div>
                        <p className="text-xs text-[#686B78] truncate mt-0.5">
                          {main.tagline} · ~₹{main.referencePrice}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onAddToBasket({
                          itemKey: main.itemKey,
                          name: main.name,
                          category: main.category,
                          flavor: main.flavor,
                          isVeg: main.isVeg,
                          quantity: 1,
                          referencePrice: main.referencePrice,
                          imageKey: main.imageKey,
                        })
                      }
                      className="rounded-lg border border-[#D4D5D9] bg-white px-3.5 py-1.5 text-xs font-extrabold uppercase text-[#1BA672] shadow-xs transition-colors hover:border-[#1BA672] hover:bg-[#EDFBF3] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {inBasket ? `+1 (${inBasket.quantity})` : 'ADD'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Cross-Outlet Basket Winner Card */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E9E9EB] bg-white p-5 shadow-[0_8px_28px_-14px_rgba(2,6,12,0.14)] space-y-4">
            <h2 className="font-display text-xl font-bold text-[#02060C]">
              Lowest bill for your basket
            </h2>

            {!bestOption || basket.length === 0 ? (
              <p className="text-sm text-[#686B78]">
                Add at least one item to compare final payable prices across campus kitchens.
              </p>
            ) : (
              <>
                <div className="rounded-xl border border-[#BFEBD7] bg-[#EDFBF3] p-4 space-y-1">
                  <p className="text-xs font-bold text-[#1BA672]">
                    Best match · {totalUnits} item{totalUnits > 1 ? 's' : ''}
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-bold text-[#02060C]">
                      {bestOption.outletName}
                    </p>
                    <p className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                      ₹{bestOption.breakdown.finalPayable}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#3D4152]">
                    {bestOption.etaMinutes} mins · {bestOption.matchTypeLabel}
                    {bestOption.breakdown.couponCode
                      ? ` · ${bestOption.breakdown.couponCode}`
                      : ''}
                  </p>
                </div>

                <div className="divide-y divide-dashed divide-[#D4D5D9]">
                  {(basketCompare?.results ?? []).slice(0, 4).map((opt) => (
                    <div
                      key={opt.outletId}
                      className="flex items-center justify-between text-sm py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[#02060C] font-bold truncate">{opt.outletName}</p>
                        <p className="text-xs text-[#686B78] flex items-center gap-1.5 mt-0.5">
                          <SwiggyRatingBadge rating={opt.rating} />
                          <span>·</span>
                          <span>{opt.etaMinutes}m</span>
                          <span>·</span>
                          <span className="text-[#1BA672] font-semibold">
                            Save ₹{opt.breakdown.totalSavings}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#02060C] tabular-nums shrink-0">
                        ₹{opt.breakdown.finalPayable}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isLocking}
                    onClick={() => onLockPrice(bestOption)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5200] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#E54900] disabled:opacity-60 cursor-pointer"
                  >
                    {isLocking
                      ? 'Locking...'
                      : `LOCK BEST BASKET · ₹${bestOption.breakdown.finalPayable}`}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onJumpToCompareBasket}
                    className="w-full rounded-xl border border-[#D4D5D9] bg-white px-4 py-2.5 text-sm font-bold text-[#3D4152] transition-colors hover:border-[#02060C] cursor-pointer"
                  >
                    View Bill Details comparison
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
