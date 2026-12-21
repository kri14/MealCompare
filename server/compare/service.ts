// Orchestrates a comparison: Stage 1 (read-only discovery over many outlets) -> Stage 2 (live Swiggy bills for
// the top N only, using a temporary cart that must start empty and is always cleared) -> ranking.
import { config } from '../config.js';
import type { SessionRow } from '../security/session.js';
import type { Trace } from '../swiggy/mcpClient.js';
import { CartNotEmptyError, NeedsChoicesError, cartIsEmpty, flushCartSafely, getCartAfterCleanup, priceAt, searchMenu, searchRestaurants, type CartLine } from '../swiggy/food.js';
import {
  bestPerRestaurant, buildNudge, mergeRestaurant, popularityScore, scoreAndOrder, selectForPricing,
} from './engine.js';
import { activePromotionsFor } from '../features/promotions.js';
import type { CompareRequest, CompareResponse, ComparisonOption, MenuHit, RestaurantInfo } from '../../shared/types.js';

const locks = new Map<string, Promise<unknown>>();
/** One Swiggy cart per account: serialise cart work per session. */
export function withCartLock<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(sessionId) || Promise.resolve();
  const run = prev.then(fn, fn);
  locks.set(sessionId, run.catch(() => undefined));
  return run;
}

interface Candidate {
  id: string;
  restaurant: RestaurantInfo;
  items: MenuHit[];
  qty: number[];
  missing: string[];
  price: number | null;
  popularity: number;
  eta: number | null;
  isAd: boolean;
}

interface Cached { at: number; options: ComparisonOption[]; sponsored: ComparisonOption | null; priced: boolean; blocked?: string; trace: Trace }
const cache = new Map<string, Cached>();
const CACHE_MS = 5 * 60 * 1000;

function cacheKey(s: SessionRow, req: CompareRequest, addressId: string) {
  return JSON.stringify([s.id, addressId, req.query.toLowerCase(), req.flavour || '', (req.items || []).map((i) => [i.name.toLowerCase(), i.quantity]), !!req.vegOnly, req.budget || 0, req.maxEtaMin || 0, !!req.priceLive && !!s.cart_consent]);
}

export function clearCompareCache(sessionId: string) {
  for (const k of cache.keys()) if (k.startsWith(`["${sessionId}"`)) cache.delete(k);
}

async function discover(s: SessionRow, req: CompareRequest, addressId: string, trace: Trace): Promise<Candidate[]> {
  const basket = (req.items || []).filter((i) => i.name.trim());
  const dishQueries = basket.length ? basket : [{ name: req.query, quantity: 1 }];
  const [menus, restaurantsRaw] = await Promise.all([
    Promise.all(dishQueries.map((d) => searchMenu(s, d.name, addressId, { vegOnly: req.vegOnly, pages: basket.length > 1 ? 2 : 3, trace }))),
    searchRestaurants(s, dishQueries[0].name, addressId, trace).catch(() => []),
  ]);
  const restInfo = new Map<string, RestaurantInfo>();
  const ads = new Set<string>();
  for (const r of restaurantsRaw) { restInfo.set(r.info.id, r.info); if (r.isAd) ads.add(r.info.id); }
  for (const m of menus) for (const [id, info] of m.restaurants) restInfo.set(id, mergeRestaurant(info, restInfo.get(id)));

  const perDish = menus.map((m, i) => bestPerRestaurant(m.hits, { flavour: i === 0 ? req.flavour : undefined, vegOnly: req.vegOnly }));
  const allIds = new Set(perDish.flatMap((m) => [...m.keys()]));
  const out: Candidate[] = [];
  for (const id of allIds) {
    const info = restInfo.get(id);
    if (!info || !info.open) continue;
    if (info.rating != null && info.rating < config.qualityFloor) continue;
    if (req.maxEtaMin && info.etaMin != null && info.etaMin > req.maxEtaMin) continue;
    const items: MenuHit[] = [];
    const qty: number[] = [];
    const missing: string[] = [];
    let price = 0;
    perDish.forEach((m, i) => {
      const hit = m.get(id);
      if (hit) { items.push({ ...hit }); qty.push(dishQueries[i].quantity); price += (hit.price ?? 0) * dishQueries[i].quantity; }
      else missing.push(dishQueries[i].name);
    });
    // Basket: allow at most one missing item for 3+ item baskets, none for smaller ones.
    if (missing.length > (dishQueries.length >= 3 ? 1 : 0)) continue;
    out.push({
      id, restaurant: info, items, qty, missing, price,
      popularity: popularityScore(info.rating, info.totalRatings, items.some((h) => h.isBestseller)),
      eta: info.etaMin, isAd: ads.has(id),
    });
  }
  return out;
}

function lineItems(c: Candidate): CartLine[] {
  return c.items.map((h, i) => ({ menuItemId: h.menuItemId, name: h.name, quantity: c.qty[i] ?? 1 }));
}

function toOption(c: Candidate): ComparisonOption {
  return {
    restaurant: c.restaurant, items: c.items, missing: c.missing, bill: null, billStatus: 'menu_only',
    nudge: null, promo: null, sponsored: c.isAd, overBudget: false,
    scores: { lowest: c.price ?? Infinity, popular: c.popularity, fastest: c.eta ?? Infinity, nearest: c.restaurant.distanceKm },
  };
}

export async function runCompare(s: SessionRow, req: CompareRequest, addressId: string, ctx: { weeklyBudgetLeft: number | null }): Promise<CompareResponse> {
  const key = cacheKey(s, req, addressId);
  let c = cache.get(key);
  if (!c || Date.now() - c.at > CACHE_MS) {
    const trace: Trace = [];
    const candidates = await discover(s, req, addressId, trace);
    const organic = candidates.filter((x) => !x.isAd);
    const adPool = candidates.filter((x) => x.isAd).sort((a, b) => b.popularity - a.popularity);
    const toPrice = selectForPricing(organic, config.maxPricedOutlets, req.saverMode);
    const sponsoredCand = adPool[0] || null;
    const options = new Map<string, ComparisonOption>(organic.map((x) => [x.id, toOption(x)]));
    const sponsoredOpt = sponsoredCand ? toOption(sponsoredCand) : null;
    let priced = false;
    let blocked: string | undefined;

    if (req.priceLive && !s.cart_consent) blocked = 'Allow MealCompare to use your empty Swiggy cart to see final payable bills.';
    if (req.priceLive && s.cart_consent && (toPrice.length || sponsoredCand)) {
      await withCartLock(s.id, async () => {
        const cart = await getCartAfterCleanup(s, addressId, trace);
        if (!cartIsEmpty(cart)) {
          blocked = new CartNotEmptyError(cart?.data?.restaurant?.name ?? null).message;
          return;
        }
        let lastRestaurant: string | null = null;
        const promos = activePromotionsFor([...toPrice.map((x) => x.id), ...(sponsoredCand ? [sponsoredCand.id] : [])]);
        try {
          // Outlets whose dish needs add-on choices are skipped and replaced by the next organic outlet (max 3 extra tries).
          const queue = [...toPrice, ...(sponsoredCand ? [sponsoredCand] : [])];
          const reserve = selectForPricing(organic, organic.length, req.saverMode).filter((x) => !toPrice.includes(x));
          let extra = 0;
          const replace = () => { const r = reserve.shift(); if (r && extra < 3) { extra++; queue.splice(queue.length - (sponsoredCand ? 1 : 0), 0, r); } };
          for (let qi = 0; qi < queue.length; qi++) {
            const cand = queue[qi];
            const opt = cand === sponsoredCand ? sponsoredOpt! : options.get(cand.id)!;
            if (cand.items.some((h) => h.needsCustomisation)) {
              opt.billStatus = 'menu_only';
              opt.billNote = 'Has size/add-on choices: pick them in Swiggy to see the exact bill.';
              if (cand !== sponsoredCand) replace();
              continue;
            }
            try {
              lastRestaurant = cand.id;
              const { bill, coupons } = await priceAt(s, addressId, { id: cand.id, name: cand.restaurant.name }, lineItems(cand), trace);
              opt.bill = bill;
              opt.billStatus = bill ? 'live' : 'error';
              if (!bill) opt.billNote = 'Swiggy did not return a bill for this outlet.';
              if (bill) {
                opt.nudge = buildNudge(coupons, bill.itemTotal);
                const promo = promos.get(cand.id);
                if (promo) {
                  const match = coupons.find((cp) => cp.code?.toUpperCase() === promo.couponCode.toUpperCase());
                  opt.promo = { ...promo, applicable: !!match?.applicable };
                  if (!match) opt.promo = null; // Swiggy does not offer this coupon right now: never show it
                }
              }
              priced = true;
            } catch (e) {
              if (e instanceof NeedsChoicesError) {
                opt.billStatus = 'menu_only';
                opt.billNote = 'Has add-on or size choices on Swiggy: pick them there to see the exact bill.';
                if (cand !== sponsoredCand) replace();
              } else if ((e as { code?: number })?.code === 429) {
                opt.billStatus = 'error';
                opt.billNote = 'Swiggy is limiting requests right now. Try again in a minute.';
                break; // stop pricing; the cart is still cleared below
              } else {
                opt.billStatus = 'error';
                opt.billNote = (e as Error).message.slice(0, 140);
              }
            }
          }
        } finally {
          await flushCartSafely(s, trace, lastRestaurant);
        }
      });
    }
    c = { at: Date.now(), options: [...options.values()], sponsored: sponsoredOpt, priced, blocked, trace };
    cache.set(key, c);
  }

  // Re-rank on every request so Saver Mode changes are instant and free.
  const options = c.options.map((o) => ({ ...o, overBudget: false }));
  const ranked = scoreAndOrder(options, req.saverMode);
  const priceOf = (o: ComparisonOption) => o.bill?.toPay ?? null;
  const budget = Math.min(...[req.budget, ctx.weeklyBudgetLeft].filter((x): x is number => typeof x === 'number'));
  if (Number.isFinite(budget)) for (const o of options) { const p = priceOf(o) ?? o.items.reduce((a, h) => a + (h.price ?? 0), 0); o.overBudget = p > budget; }
  // Organic list shown in Saver-Mode order; priced outlets first so live bills lead.
  const pos = new Map(ranked.composite.map((id, i) => [id, i]));
  options.sort((a, b) => Number(b.billStatus === 'live') - Number(a.billStatus === 'live') || (pos.get(a.restaurant.id)! - pos.get(b.restaurant.id)!));
  const live = options.filter((o) => o.billStatus === 'live');
  const pool = live.length ? live : options;
  const firstIn = (ids: string[]) => ids.find((id) => pool.some((o) => o.restaurant.id === id && o.missing.length === 0)) ?? ids.find((id) => pool.some((o) => o.restaurant.id === id));
  const pays = live.map((o) => o.bill!.toPay);
  return {
    query: req.query,
    mode: req.items?.length ? 'basket' : 'dish',
    saverMode: req.saverMode,
    options,
    sponsored: c.sponsored,
    picks: {
      lowest: firstIn(ranked.order.lowest),
      popular: firstIn(ranked.order.popular),
      fastest: firstIn(ranked.order.fastest),
      ...(ranked.nearestAvailable ? { nearest: firstIn(ranked.order.nearest) } : {}),
    },
    order: ranked.order,
    nearestAvailable: ranked.nearestAvailable,
    priced: c.priced,
    pricingBlockedReason: c.blocked,
    spread: pays.length >= 2 ? { min: Math.min(...pays), max: Math.max(...pays) } : null,
    weeklyBudgetLeft: ctx.weeklyBudgetLeft,
    trace: c.trace,
    generatedAt: c.at,
  };
}
