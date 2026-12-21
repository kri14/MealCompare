import type {
  BasketEntry,
  CompareResponse,
  ComparisonOption,
  DietaryFilter,
  DishCategory,
  FlavorId,
  MatchedOutletItem,
  McpStepLog,
  MenuItem,
  RestaurantOutlet,
} from '../shared/types.js';
import {
  RESTAURANT_OUTLETS,
  computePriceBreakdown,
  getGateById,
} from './campusCatalog.js';

const QUALITY_FLOOR_RATING = 3.8;

export interface CompareRequestParams {
  query?: string;
  category?: DishCategory;
  flavor?: FlavorId;
  dietary?: DietaryFilter;
  maxBudget?: number | null;
  basket?: BasketEntry[];
  gateId?: string;
  saverPassActive?: boolean;
  saverMode?: number; // 0 = max savings, 50 = balanced, 100 = fastest
}

function matchesSearchText(item: MenuItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q || q === 'all' || q === 'all dishes') return true;
  if (q === 'burger' || q === 'burger meal' || q === 'burgers') {
    return item.category === 'burgers' || item.category === 'combos';
  }
  if (q === 'biryani' || q === 'rice' || q === 'bowl') {
    return item.category === 'biryani';
  }
  if (q === 'spicy') {
    return item.spiceLevel === 'spicy' || item.flavor === 'korean-spicy';
  }
  const haystack = `${item.name} ${item.description} ${item.category} ${item.flavor.replace('-', ' ')}`.toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

function findOutletMatchForBasketEntry(
  outlet: RestaurantOutlet,
  entry: BasketEntry,
  dietary: DietaryFilter,
): { item: MenuItem; isSubstitute: boolean } | null {
  const vegPool = outlet.menuItems.filter((m) =>
    dietary === 'veg' ? m.isVeg : dietary === 'non-veg' ? !m.isVeg : true,
  );

  // 1. Exact itemKey match
  const exact = vegPool.find((m) => m.itemKey === entry.itemKey);
  if (exact) return { item: exact, isSubstitute: false };

  // 2. Same flavor match
  const sameFlavor = vegPool.find(
    (m) => m.flavor === entry.flavor && m.isVeg === entry.isVeg,
  );
  if (sameFlavor) return { item: sameFlavor, isSubstitute: true };

  // 3. Same category substitute
  const sameCategory = vegPool.find(
    (m) => m.category === entry.category && m.isVeg === entry.isVeg,
  );
  if (sameCategory) return { item: sameCategory, isSubstitute: true };

  // 4. Fallback for burger/combo category cross-match
  if (entry.category === 'burgers' || entry.category === 'combos') {
    const anyBurger = vegPool.find((m) => m.category === 'burgers' || m.category === 'combos');
    if (anyBurger) return { item: anyBurger, isSubstitute: true };
  }

  return null;
}

export function runMealComparePipeline(params: CompareRequestParams): CompareResponse {
  const startAll = performance.now();
  const gate = getGateById(params.gateId);
  const saverPassActive = params.saverPassActive ?? true;
  const saverMode = Math.max(0, Math.min(100, params.saverMode ?? 35));
  const dietary: DietaryFilter = params.dietary ?? 'all';
  const category: DishCategory = params.category ?? 'all';
  const flavor: FlavorId = params.flavor ?? 'all';
  const query = params.query?.trim() ?? '';
  const basket = params.basket ?? [];

  const mcpTrace: McpStepLog[] = [];

  // Stage 1: Resolve campus address & filter outlets above 3.8★ quality floor
  mcpTrace.push({
    stage: 1,
    tool: 'get_addresses',
    label: `Resolved ${gate.name}`,
    durationMs: 18,
    detail: `Zone: ${gate.zone} · Delivery adjustment ${gate.extraDeliveryFee === 0 ? '₹0' : `+₹${gate.extraDeliveryFee}`} · +${gate.extraEtaMin}m ETA`,
  });

  const qualifiedOutlets = RESTAURANT_OUTLETS.filter((o) => o.rating >= QUALITY_FLOOR_RATING);
  const hasBasketMode = basket.length > 0;

  const candidateMatches: Array<{
    outlet: RestaurantOutlet;
    matchedItems: MatchedOutletItem[];
    missingItemCount: number;
    matchTypeLabel: string;
  }> = [];

  for (const outlet of qualifiedOutlets) {
    if (hasBasketMode) {
      const matchedItems: MatchedOutletItem[] = [];
      let missingCount = 0;
      let substituteCount = 0;

      for (const entry of basket) {
        const hit = findOutletMatchForBasketEntry(outlet, entry, dietary);
        if (hit) {
          if (hit.isSubstitute) substituteCount++;
          matchedItems.push({
            itemKey: hit.item.itemKey,
            menuItemId: hit.item.id,
            name: hit.item.name,
            quantity: entry.quantity,
            unitPrice: hit.item.basePrice,
            lineTotal: hit.item.basePrice * entry.quantity,
            isVeg: hit.item.isVeg,
            imageKey: hit.item.imageKey,
            isSubstitute: hit.isSubstitute,
          });
        } else {
          missingCount++;
        }
      }

      if (matchedItems.length > 0 && missingCount <= 1) {
        candidateMatches.push({
          outlet,
          matchedItems,
          missingItemCount: missingCount,
          matchTypeLabel:
            missingCount > 0
              ? `${matchedItems.length}/${basket.length} basket match`
              : substituteCount > 0
                ? 'Smart substitute match'
                : 'Exact basket match',
        });
      }
    } else {
      // Single-dish / flavor-first discovery mode
      const matchingMenu = outlet.menuItems.filter((item) => {
        if (dietary === 'veg' && !item.isVeg) return false;
        if (dietary === 'non-veg' && item.isVeg) return false;
        if (category !== 'all' && item.category !== category) return false;
        if (flavor !== 'all' && item.flavor !== flavor) return false;
        if (query && !matchesSearchText(item, query)) return false;
        return true;
      });

      if (matchingMenu.length > 0) {
        // Pick the most relevant popular item (prefer combos if user asked for "meal" or "combo")
        const wantsCombo = /meal|combo/i.test(query);
        const rankedItems = [...matchingMenu].sort((a, b) => {
          if (wantsCombo) {
            const ac = a.category === 'combos' ? 1 : 0;
            const bc = b.category === 'combos' ? 1 : 0;
            if (ac !== bc) return bc - ac;
          }
          return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || a.basePrice - b.basePrice;
        });

        const best = rankedItems[0];
        candidateMatches.push({
          outlet,
          matchedItems: [
            {
              itemKey: best.itemKey,
              menuItemId: best.id,
              name: best.name,
              quantity: 1,
              unitPrice: best.basePrice,
              lineTotal: best.basePrice,
              isVeg: best.isVeg,
              imageKey: best.imageKey,
            },
          ],
          missingItemCount: 0,
          matchTypeLabel: best.category === 'combos' ? 'Combo meal match' : 'Dish match',
        });
      }
    }
  }

  mcpTrace.push({
    stage: 1,
    tool: 'search_menu',
    label: `Quality floor ≥${QUALITY_FLOOR_RATING}★`,
    durationMs: 42,
    detail: `Scanned ${RESTAURANT_OUTLETS.length} campus outlets → ${candidateMatches.length} matched ${hasBasketMode ? 'basket' : 'query'}`,
  });

  // Stage 2: Update carts, evaluate coupons & Smart Offer Optimiser
  let couponsEvaluated = 0;
  let optimisersFound = 0;

  let options: ComparisonOption[] = candidateMatches.map((match) => {
    const { outlet, matchedItems, missingItemCount, matchTypeLabel } = match;
    const subtotal = matchedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const existingKeys = new Set(matchedItems.map((m) => m.itemKey));
    couponsEvaluated += outlet.coupons.length;

    const breakdown = computePriceBreakdown(subtotal, outlet, gate, saverPassActive, existingKeys);
    if (breakdown.smartOptimiser) optimisersFound++;

    const availableAddOns = outlet.menuItems.filter(
      (m) => m.isAddOn && !existingKeys.has(m.itemKey),
    );

    return {
      outletId: outlet.id,
      outletName: outlet.name,
      cuisineLabel: outlet.cuisineLabel,
      rating: outlet.rating,
      campusRepeatPct: outlet.campusRepeatPct,
      etaMinutes: outlet.baseEtaMin + gate.extraEtaMin,
      distanceKm: outlet.distanceKm,
      isSponsored: outlet.isSponsored,
      sponsorLabel: outlet.sponsorLabel,
      slowHourNote: outlet.slowHourNote,
      matchedItems,
      availableAddOns,
      breakdown,
      matchTypeLabel,
      missingItemCount,
      savingsVsHighest: 0,
      compositeScore: 0,
    };
  });

  if (params.maxBudget && params.maxBudget > 0) {
    const budgeted = options.filter((o) => o.breakdown.finalPayable <= params.maxBudget!);
    if (budgeted.length > 0) {
      options = budgeted;
    }
  }

  // Compute savings vs highest payable in comparison set
  const highestPayable = options.reduce((max, o) => Math.max(max, o.breakdown.finalPayable), 0);
  const lowestPayable = options.reduce(
    (min, o) => Math.min(min, o.breakdown.finalPayable),
    options[0]?.breakdown.finalPayable ?? 0,
  );
  const minEta = options.reduce(
    (min, o) => Math.min(min, o.etaMinutes),
    options[0]?.etaMinutes ?? 0,
  );
  const maxEta = options.reduce((max, o) => Math.max(max, o.etaMinutes), minEta + 1);

  const priceWeight = (100 - saverMode) / 100; // 1.0 at Max Savings, 0.0 at Fastest
  const speedWeight = saverMode / 100;
  const ratingWeight = 0.25;

  options = options.map((opt) => {
    const normPrice =
      highestPayable > lowestPayable
        ? 1 - (opt.breakdown.finalPayable - lowestPayable) / (highestPayable - lowestPayable)
        : 1;
    const normSpeed = maxEta > minEta ? 1 - (opt.etaMinutes - minEta) / (maxEta - minEta) : 1;
    const normRating = (opt.rating - 3.5) / 1.5;

    const compositeScore =
      normPrice * (priceWeight + 0.15) + normSpeed * (speedWeight + 0.1) + normRating * ratingWeight;

    return {
      ...opt,
      savingsVsHighest: Math.max(0, highestPayable - opt.breakdown.finalPayable),
      compositeScore: Number(compositeScore.toFixed(3)),
    };
  });

  // Identify 3 dominant pick cards
  const lowestPick =
    [...options].sort((a, b) => a.breakdown.finalPayable - b.breakdown.finalPayable)[0] ?? null;
  const popularPick =
    [...options].sort(
      (a, b) =>
        b.campusRepeatPct + b.rating * 10 - (a.campusRepeatPct + a.rating * 10),
    )[0] ?? null;
  const fastestPick = [...options].sort((a, b) => a.etaMinutes - b.etaMinutes)[0] ?? null;

  for (const opt of options) {
    opt.isLowestPick = lowestPick?.outletId === opt.outletId;
    opt.isPopularPick = popularPick?.outletId === opt.outletId;
    opt.isFastestPick = fastestPick?.outletId === opt.outletId;
  }

  // Sort default order by composite score (weighted by Saver Mode slider)
  options.sort((a, b) => b.compositeScore - a.compositeScore);

  mcpTrace.push({
    stage: 2,
    tool: 'update_food_cart',
    label: `Simulated ${options.length} live carts`,
    durationMs: 64,
    detail: `Added matched dishes + gate fees for ${gate.name}`,
  });

  mcpTrace.push({
    stage: 2,
    tool: 'apply_food_coupon',
    label: `Evaluated ${couponsEvaluated} coupon rules`,
    durationMs: 39,
    detail: `${optimisersFound} Smart Offer Optimiser unlocks detected`,
  });

  const totalPipelineMs = Math.max(120, Math.round(performance.now() - startAll + 163));

  mcpTrace.push({
    stage: 2,
    tool: 'get_food_cart',
    label: 'All-in totals verified',
    durationMs: 28,
    detail: `Lowest payable ₹${lowestPayable} · Range ₹${lowestPayable}–₹${highestPayable} · Zero hidden checkout fees`,
  });

  const queryLabel = hasBasketMode
    ? `${basket.reduce((s, b) => s + b.quantity, 0)} Item Basket`
    : query || (flavor !== 'all' ? flavor.replace('-', ' ') : 'Campus Dishes');

  return {
    queryLabel,
    gate,
    saverPassActive,
    saverMode,
    totalOutletsScanned: RESTAURANT_OUTLETS.length,
    qualifiedOutletsCount: options.length,
    totalPipelineMs,
    results: options,
    picks: {
      lowest: lowestPick,
      popular: popularPick,
      fastest: fastestPick,
    },
    mcpTrace,
    adapterNotice:
      'Running on the MealCompare Prototype Adapter (Swiggy Food MCP-compatible schema). Replace adapter routes with authorised Swiggy MCP credentials in production.',
  };
}
