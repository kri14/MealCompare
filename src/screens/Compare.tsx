// The comparison: Lowest Payable / Popular / Fastest (/ Nearest) views over live Swiggy bills.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BadgePercent, Bike, ChevronRight, Clock3, Megaphone, MapPin, Plus, Sparkles, TrendingDown, Trophy, Wallet, Zap } from 'lucide-react';
import { api, ApiFailure, rupees, track } from '../api';
import { go } from '../lib/router';
import { useSession } from '../lib/session';
import { CartConsentCard, SaverModeControl, TraceButton } from '../ui/shared';
import { BillBreakdown, NoBillNote, payableOf, PriceTag } from '../ui/bill';
import { Button, Empty, ErrorNote, Img, InfoNote, Rating, Sheet, Skeleton, Spinner, VegMark } from '../ui/kit';
import type { CompareResponse, CompareTab, ComparisonOption, HandoffResult, SaverMode } from '../../shared/types';

const TABS: { id: CompareTab; label: string; icon: typeof Zap }[] = [
  { id: 'lowest', label: 'Lowest Payable', icon: TrendingDown },
  { id: 'popular', label: 'Popular Picks', icon: Trophy },
  { id: 'fastest', label: 'Fastest', icon: Zap },
  { id: 'nearest', label: 'Nearest', icon: MapPin },
];

export function parseCompareParams(p: URLSearchParams) {
  const items = p.get('items') ? (JSON.parse(p.get('items')!) as { name: string; quantity: number }[]) : undefined;
  const extras = p.get('extras')?.split('|').filter(Boolean);
  const q = p.get('q') || items?.[0]?.name || '';
  return {
    query: q,
    flavour: p.get('flavour') || undefined,
    vegOnly: p.get('veg') === '1' ? true : undefined,
    budget: p.get('budget') ? Number(p.get('budget')) : undefined,
    maxEtaMin: p.get('eta') ? Number(p.get('eta')) : undefined,
    items: items || (extras?.length ? [{ name: q, quantity: 1 }, ...extras.map((e) => ({ name: e, quantity: 1 }))] : undefined),
  };
}

export default function Compare({ params }: { params: URLSearchParams }) {
  const { prefs, savePrefs } = useSession();
  const req = useMemo(() => parseCompareParams(params), [params]);
  const [mode, setMode] = useState<SaverMode>(prefs?.saverMode || 'balanced');
  const [data, setData] = useState<CompareResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<CompareTab>(mode === 'super_saver' ? 'lowest' : mode === 'convenience' ? 'fastest' : 'popular');
  const [selected, setSelected] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async (m: SaverMode) => {
    setLoading(true); setErr(null);
    try {
      const r = await api<CompareResponse>('/compare', { body: { ...req, saverMode: m, priceLive: true } });
      setData(r);
    } catch (e) { setErr((e as Error).message); }
    finally { setLoading(false); }
  }, [req]);

  useEffect(() => { void load(mode); }, [load, mode, tick]);

  const byId = useMemo(() => new Map((data?.options || []).map((o) => [o.restaurant.id, o])), [data]);
  const list = useMemo(() => {
    if (!data) return [];
    const order = data.order[tab]?.length ? data.order[tab] : data.order.lowest;
    return order.map((id) => byId.get(id)!).filter(Boolean);
  }, [data, tab, byId]);
  const sel = selected ? byId.get(selected) || (data?.sponsored?.restaurant.id === selected ? data.sponsored : null) : null;
  const desktopSel = sel || list[0] || null;
  const tabs = TABS.filter((t) => t.id !== 'nearest' || data?.nearestAvailable);
  const title = req.items?.length ? req.items.map((i) => `${i.quantity > 1 ? i.quantity + '× ' : ''}${i.name}`).join(' + ') : `${req.flavour ? req.flavour + ' ' : ''}${req.query}`;

  const changeMode = (m: SaverMode) => { setMode(m); void savePrefs({ saverMode: m }); setTab(m === 'super_saver' ? 'lowest' : m === 'convenience' ? 'fastest' : 'popular'); };
  const pickTab = (t: CompareTab) => { setTab(t); track('tab_view', { tab: t }, req.query); };
  const open = (o: ComparisonOption, sponsored = false) => { setSelected(o.restaurant.id); track(sponsored ? 'sponsored_click' : 'option_open', { restaurantId: o.restaurant.id }, req.query); };

  return (
    <div>
      <div className="mb-4 flex items-start gap-2">
        <button onClick={() => history.length > 1 ? history.back() : go('/')} aria-label="Back" className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-wash"><ArrowLeft size={22} /></button>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-mute">{req.items?.length ? 'Compare My Usual Order' : 'MealCompare'}</p>
          <h1 className="truncate text-[22px] font-extrabold capitalize leading-tight text-ink md:text-[26px]">{title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-mute">
            {req.vegOnly && <span className="inline-flex items-center gap-1"><VegMark veg size={12} />Veg</span>}
            {req.budget && <span>Under {rupees(req.budget)}</span>}
            {req.maxEtaMin && <span>Within {req.maxEtaMin} min</span>}
            {data && <TraceButton trace={data.trace} />}
          </div>
        </div>
      </div>

      <div className="mb-4 max-w-xl"><SaverModeControl compact value={mode} onChange={changeMode} /></div>

      {err && <ErrorNote onRetry={() => setTick((t) => t + 1)}>{err}</ErrorNote>}
      {loading && !data && <LoadingState />}

      {data && (
        <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : ''}>
          {data.pricingBlockedReason && <div className="mb-4"><CartConsentCard reason={data.pricingBlockedReason} onGranted={() => setTick((t) => t + 1)} /></div>}
          {data.weeklyBudgetLeft != null && <div className="mb-4"><InfoNote tone="green"><Wallet size={14} className="mr-1 inline" />{rupees(data.weeklyBudgetLeft)} left in your weekly food budget. Options above it are marked.</InfoNote></div>}

          {data.options.length === 0 ? (
            <Empty title="No matching kitchens right now" body="Nothing near you meets the filters (open now, rated 3.8+, and in stock). Try another flavour, a higher budget or later." action={<Button variant="outline" onClick={() => go('/')}>Search again</Button>} />
          ) : (
            <>
              <div className={`grid gap-2.5 ${tabs.length === 4 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-3'}`} role="tablist" aria-label="Compare by">
                {tabs.map((t) => {
                  const o = data.picks[t.id] ? byId.get(data.picks[t.id]!) : undefined;
                  const on = tab === t.id;
                  return (
                    <button key={t.id} role="tab" aria-selected={on} onClick={() => pickTab(t.id)}
                      className={`rounded-2xl border-2 p-3 text-left transition-all ${on ? 'border-swiggy bg-swiggy-soft' : 'border-line bg-white hover:border-mute'}`}>
                      <span className={`flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide ${on ? 'text-swiggy' : 'text-mute'}`}><t.icon size={14} />{t.label}</span>
                      {o ? (
                        <>
                          <span className="mt-1.5 block text-[19px] font-extrabold tabular text-ink">{rupees(payableOf(o))}</span>
                          <span className="block truncate text-[12px] text-ink-2">{o.restaurant.name}</span>
                          <span className="block text-[11px] text-mute">{t.id === 'nearest' && o.restaurant.distanceKm != null ? `${o.restaurant.distanceKm} km` : o.restaurant.etaRange?.toLowerCase() ?? ''}</span>
                        </>
                      ) : <span className="mt-1.5 block text-[13px] text-mute">—</span>}
                    </button>
                  );
                })}
              </div>
              {data.spread && <p className="mt-3 text-[13px] text-ink-2"><Sparkles size={14} className="mr-1 inline text-swiggy" />Final bills for the same {data.mode === 'basket' ? 'meal' : 'dish'} range from <b>{rupees(data.spread.min)}</b> to <b>{rupees(data.spread.max)}</b> near you. That’s <b className="text-good">{rupees(data.spread.max - data.spread.min)}</b> you can save by choosing well.</p>}

              <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
                <div className="min-w-0 space-y-3">
                  {data.sponsored && <OptionCard o={data.sponsored} sponsored onOpen={() => open(data.sponsored!, true)} active={desktopSel?.restaurant.id === data.sponsored.restaurant.id} />}
                  {list.map((o, i) => <OptionCard key={o.restaurant.id} o={o} rank={i + 1} tab={tab} onOpen={() => open(o)} active={desktopSel?.restaurant.id === o.restaurant.id} />)}
                  <p className="pt-2 text-[12px] text-mute">Showing open kitchens rated 3.8★ or more. Live bills are fetched for the top {data.options.filter((o) => o.billStatus === 'live').length || 'few'} kitchens to keep this fast; others show Swiggy’s menu price.</p>
                </div>
                <aside className="hidden lg:block">
                  <div className="sticky top-20 rounded-3xl border border-line p-5 shadow-[var(--shadow-card)]">
                    {desktopSel ? <OptionDetail o={desktopSel} compareMax={data.spread?.max ?? null} query={req.query} /> : null}
                  </div>
                </aside>
              </div>
            </>
          )}
        </div>
      )}

      <div className="lg:hidden">
        <Sheet open={!!sel} onClose={() => setSelected(null)} title={sel?.restaurant.name}>
          {sel && <OptionDetail o={sel} compareMax={data?.spread?.max ?? null} query={req.query} />}
        </Sheet>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      <div className="flex items-center gap-2 rounded-2xl bg-swiggy-soft p-4 text-[14px] font-semibold text-[#8A3300]"><Spinner />Asking Swiggy for live bills at nearby kitchens. This takes 5–20 seconds.</div>
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}
    </div>
  );
}

function OptionCard({ o, rank, tab, sponsored, onOpen, active }: { o: ComparisonOption; rank?: number; tab?: CompareTab; sponsored?: boolean; onOpen: () => void; active?: boolean }) {
  const r = o.restaurant;
  return (
    <button onClick={onOpen} className={`flex w-full gap-3.5 rounded-2xl border p-3 text-left transition-all md:p-3.5 ${active ? 'lg:border-ink lg:shadow-[var(--shadow-card)]' : 'border-line'} ${sponsored ? 'bg-[#FAFAFC]' : 'bg-white'} hover:shadow-[var(--shadow-card)]`}>
      <div className="relative shrink-0">
        <Img src={o.items[0]?.imageUrl || r.imageUrl} alt={o.items[0]?.name || r.name} className="h-[92px] w-[92px] rounded-xl md:h-[104px] md:w-[104px]" />
        {o.nudge && <span className="absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-[10px] font-extrabold uppercase leading-tight text-white">Offer inside</span>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {sponsored ? <span className="mb-0.5 inline-flex items-center gap-1 rounded bg-[#ECECF2] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ad"><Megaphone size={10} />Ad · marked by Swiggy</span>
              : rank === 1 && tab ? <span className="mb-0.5 inline-block rounded bg-good-soft px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-good">Best {tab === 'lowest' ? 'price' : tab === 'popular' ? 'rated' : tab}</span> : null}
            <p className="truncate text-[16px] font-extrabold text-ink">{r.name}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-ink-2">
              <Rating value={r.rating} count={r.totalRatings} />
              {r.etaRange && <span className="inline-flex items-center gap-1"><Clock3 size={12} />{r.etaRange.toLowerCase()}</span>}
              {r.distanceKm != null && <span className="inline-flex items-center gap-1"><Bike size={12} />{r.distanceKm} km</span>}
            </div>
          </div>
          <PriceTag o={o} />
        </div>
        <div className="mt-1.5 space-y-0.5">
          {o.items.map((i) => <p key={i.menuItemId} className="flex items-center gap-1.5 truncate text-[13px] text-mute"><VegMark veg={i.isVeg} size={11} /><span className="truncate">{i.name}</span><span className="shrink-0 tabular">· {rupees(i.price)}</span></p>)}
          {o.missing.length > 0 && <p className="text-[12px] font-semibold text-nonveg">Doesn’t have: {o.missing.join(', ')}</p>}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {o.bill?.couponCode && <Pill tone="green"><BadgePercent size={12} />{o.bill.couponCode} applied · −{rupees(o.bill.couponDiscount)}</Pill>}
          {o.nudge && <Pill tone="orange"><Plus size={12} />Add {rupees(o.nudge.addAmount)} to unlock {o.nudge.couponCode || 'an offer'}</Pill>}
          {o.promo && <Pill tone="orange"><Sparkles size={12} />{o.promo.headline}</Pill>}
          {o.overBudget && <Pill tone="red">Over your budget</Pill>}
        </div>
      </div>
      <ChevronRight size={18} className="mt-1 hidden shrink-0 text-mute md:block" />
    </button>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: 'green' | 'orange' | 'red' }) {
  const t = { green: 'bg-good-soft text-[#0B6B4C]', orange: 'bg-swiggy-soft text-[#B13A00]', red: 'bg-[#FFEDEF] text-nonveg' }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-bold ${t}`}>{children}</span>;
}

interface Topup { menuItemId: string; name: string; price: number; isVeg: boolean | null; category: string }

function OptionDetail({ o, compareMax, query }: { o: ComparisonOption; compareMax: number | null; query: string }) {
  const [topups, setTopups] = useState<Topup[] | null>(null);
  const [added, setAdded] = useState<Topup | null>(null);
  const [handoff, setHandoff] = useState<HandoffResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsReplace, setNeedsReplace] = useState<string | null>(null);

  useEffect(() => { setTopups(null); setAdded(null); setHandoff(null); setErr(null); setNeedsReplace(null); }, [o.restaurant.id]);

  const loadTopups = async () => {
    if (!o.nudge) return;
    setTopups([]);
    try { setTopups((await api<{ suggestions: Topup[] }>(`/topups?restaurantId=${encodeURIComponent(o.restaurant.id)}&amount=${o.nudge.addAmount}`)).suggestions); }
    catch (e) { setErr((e as Error).message); setTopups(null); }
  };

  const send = async (replaceExisting = false) => {
    setBusy(true); setErr(null);
    try {
      const items = [...o.items.map((i) => ({ menuItemId: i.menuItemId, quantity: 1, name: i.name })), ...(added ? [{ menuItemId: added.menuItemId, quantity: 1, name: added.name }] : [])];
      const r = await api<HandoffResult>('/handoff', { body: { restaurantId: o.restaurant.id, restaurantName: o.restaurant.name, items, couponCode: added ? o.nudge?.couponCode : o.bill?.couponCode, replaceExisting, comparedMax: compareMax } });
      setHandoff(r); setNeedsReplace(null);
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'CART_NOT_EMPTY') setNeedsReplace(e.message);
      else setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  if (handoff) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-good-soft p-4">
          <p className="text-[17px] font-extrabold text-[#0B6B4C]">Ready in your Swiggy cart</p>
          <p className="mt-1 text-[14px] text-[#0B6B4C]">{handoff.message}</p>
        </div>
        {handoff.bill && <BillBreakdown bill={handoff.bill} />}
        <InfoNote>MealCompare stops here. Payment and order confirmation happen in the Swiggy app, where Swiggy shows the final amount.</InfoNote>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden lg:block">
        <p className="text-[19px] font-extrabold text-ink">{o.restaurant.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-2"><Rating value={o.restaurant.rating} count={o.restaurant.totalRatings} />{o.restaurant.etaRange && <span>{o.restaurant.etaRange.toLowerCase()}</span>}{o.restaurant.areaName && <span>· {o.restaurant.areaName}</span>}</div>
      </div>
      {o.bill ? <BillBreakdown bill={o.bill} /> : (
        <div>
          <ul className="mb-3 space-y-1">{o.items.map((i) => <li key={i.menuItemId} className="flex justify-between text-[14px]"><span className="text-ink-2">{i.name}</span><span className="tabular font-semibold">{rupees(i.price)}</span></li>)}</ul>
          <NoBillNote o={o} />
        </div>
      )}

      {o.nudge && (
        <div className="rounded-2xl border border-[#FFD9C4] bg-swiggy-soft p-4">
          <p className="flex items-center gap-1.5 text-[15px] font-extrabold text-ink"><Sparkles size={16} className="text-swiggy" />Smart Offer Optimiser</p>
          <p className="mt-1 text-[13px] text-ink-2">Add {rupees(o.nudge.addAmount)} more to unlock <b>{o.nudge.title}</b>{o.nudge.estimatedSaving ? <> (about {rupees(o.nudge.estimatedSaving)} off)</> : null}. Offer terms from Swiggy.</p>
          {topups === null && <button onClick={() => { void loadTopups(); track('nudge_accepted', { restaurantId: o.restaurant.id }, query); }} className="mt-2 text-[13px] font-extrabold text-swiggy">Show items that unlock it →</button>}
          {topups && topups.length === 0 && <p className="mt-2 flex items-center gap-2 text-[13px] text-mute"><Spinner size={14} />Checking the menu…</p>}
          {topups && topups.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {topups.map((t) => (
                <li key={t.menuItemId}>
                  <button onClick={() => setAdded(added?.menuItemId === t.menuItemId ? null : t)} className={`flex w-full items-center gap-2 rounded-xl border bg-white px-3 py-2 text-left text-[13px] ${added?.menuItemId === t.menuItemId ? 'border-swiggy' : 'border-line'}`}>
                    <VegMark veg={t.isVeg} size={11} /><span className="flex-1 truncate font-semibold text-ink">{t.name}</span><span className="tabular font-bold">+{rupees(t.price)}</span>
                    <span className={`text-[11px] font-extrabold ${added?.menuItemId === t.menuItemId ? 'text-swiggy' : 'text-mute'}`}>{added?.menuItemId === t.menuItemId ? 'ADDED' : 'ADD'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {added && <p className="mt-2 text-[12px] text-ink-2">Swiggy will recalculate the bill with {added.name} and try to apply {o.nudge.couponCode || 'the offer'} when you send it to your cart.</p>}
        </div>
      )}

      {o.promo && <InfoNote tone="orange"><b>{o.promo.headline}</b> · {o.promo.window}. Partner-funded off-peak offer, code {o.promo.couponCode}{o.promo.applicable ? ' (applicable now)' : ' (not applicable to this cart yet)'}.</InfoNote>}
      {o.sponsored && <InfoNote>This listing is a paid placement, marked as an ad by Swiggy. It is shown separately and never changes the organic ranking.</InfoNote>}

      {err && <ErrorNote>{err}</ErrorNote>}
      {needsReplace && (
        <div className="rounded-2xl border border-line p-4">
          <p className="text-[14px] font-bold text-ink">{needsReplace}</p>
          <p className="mt-1 text-[13px] text-mute">Replace it with this order? The items already in your Swiggy cart will be removed.</p>
          <div className="mt-3 flex gap-2"><Button variant="dark" disabled={busy} onClick={() => void send(true)}>Replace cart</Button><Button variant="outline" onClick={() => setNeedsReplace(null)}>Keep my cart</Button></div>
        </div>
      )}
      {!needsReplace && (
        <Button className="w-full" disabled={busy || o.missing.length > 0} onClick={() => void send(false)}>
          {busy ? <Spinner /> : null}{o.missing.length ? 'Missing items at this kitchen' : `Send to Swiggy cart${o.bill && !added ? ` · ${rupees(o.bill.toPay)}` : ''}`}
        </Button>
      )}
      <p className="text-center text-[11.5px] text-mute">Adds these items to your Swiggy cart. You review and pay in the Swiggy app. Nothing is ordered from here.</p>
    </div>
  );
}
