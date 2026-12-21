import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, Lightbulb, Send, Sparkles, TrendingUp, Users } from 'lucide-react';
import type {
  BasketEntry,
  ConciergeMessage,
  ConciergeRecommendation,
  ConciergeResponse,
  SavedOrderRecord,
} from '../../shared/types';
import { FoodImage } from './FoodImage';
import { SwiggyRatingBadge, VegIcon } from './SwiggyMarks';

interface ConciergeViewProps {
  gateId: string;
  gateName: string;
  saverPassActive: boolean;
  monthlySpent: number;
  monthlyLimit: number;
  totalSaved: number;
  recentOrders: SavedOrderRecord[];
  prefillPrompt?: string;
  onClearPrefill: () => void;
  onCompareRecommendation: (items: BasketEntry[], outletId: string) => void;
}

const STARTER_PROMPTS = [
  'I have ₹180 left for dinner tonight, vegetarian, need something spicy at hostel in 20 mins',
  'Suggest the cheapest filling meal with cold coffee under ₹220',
  'Compare spicy Korean burger options with fastest ETA',
  'Late-night exam biryani bowl under ₹210',
];

export function ConciergeView({
  gateId,
  gateName,
  saverPassActive,
  monthlySpent,
  monthlyLimit,
  totalSaved,
  recentOrders,
  prefillPrompt,
  onClearPrefill,
  onCompareRecommendation,
}: ConciergeViewProps) {
  const [messages, setMessages] = useState<ConciergeMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi! Tell me your budget, craving, dietary preference, or deadline for ${gateName}. I’ll pick verified Swiggy campus dishes with exact GST, delivery, and coupon math.`,
      timestamp: 'Ready',
      followUpSuggestions: ['Show spicy veg under ₹175', 'Cheapest burger meal combo'],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [latestInsight, setLatestInsight] = useState<{
    budgetTip: string;
    groupDynamic: string;
  }>({
    budgetTip: `You have spent ₹${monthlySpent} of your ₹${monthlyLimit} campus budget this month. Combining a small ₹45 side often unlocks ₹50–₹85 coupon tiers.`,
    groupDynamic: 'Late-night paneer burgers and dum biryani bowls lead repeat campus orders after 10 PM.',
  });

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const userMsg: ConciergeMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: 'Just now',
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          gateId,
          saverPassActive,
          monthlySpent,
          monthlyLimit,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to reach AI Campus Concierge.');
      }

      const payload = data as ConciergeResponse;
      setLatestInsight({
        budgetTip: payload.budgetTip,
        groupDynamic: payload.groupDynamic,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: payload.reply,
          timestamp: 'Verified',
          recommendations: payload.recommendations,
          budgetTip: payload.budgetTip,
          groupDynamic: payload.groupDynamic,
          followUpSuggestions: payload.followUpSuggestions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'The AI Campus Concierge encountered an issue answering that request.',
          error: err instanceof Error ? err.message : 'Service temporarily unavailable.',
          timestamp: 'Error',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (prefillPrompt) {
      sendMessage(prefillPrompt);
      onClearPrefill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillPrompt]);

  const budgetPct = Math.min(100, Math.round((monthlySpent / Math.max(1, monthlyLimit)) * 100));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-soft-enter">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Light-Mode Swiggy AI Chat */}
        <section className="lg:col-span-8 flex flex-col rounded-2xl border border-[#E9E9EB] bg-white shadow-[0_8px_28px_-14px_rgba(2,6,12,0.12)] overflow-hidden min-h-[600px] max-h-[78vh]">
          <div className="flex items-center justify-between border-b border-[#E9E9EB] bg-[#FFF4EE] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-[#FF5200]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#02060C]">
                  AI Campus Concierge
                </h1>
                <p className="text-xs text-[#686B78]">
                  Verified Swiggy menu totals, coupons &amp; ETA for {gateName}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#FF5200]">Phase 2 Concept</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#FAFAFB]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#FF5200] text-white font-medium shadow-xs'
                      : 'bg-white text-[#02060C] border border-[#E9E9EB] shadow-xs'
                  }`}
                >
                  {msg.text}
                  {msg.error && (
                    <p className="mt-2 text-xs text-red-600 border-t border-[#E9E9EB] pt-2">
                      {msg.error}
                    </p>
                  )}
                </div>

                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="mt-3 w-full grid gap-3 sm:grid-cols-2">
                    {msg.recommendations.map((rec: ConciergeRecommendation) => (
                      <div
                        key={`${rec.outletId}-${rec.dishTitle}`}
                        className="flex flex-col justify-between rounded-2xl border border-[#E9E9EB] bg-white p-3.5 shadow-xs gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <FoodImage
                            imageKey={rec.imageKey}
                            alt={rec.dishTitle}
                            className="h-14 w-14 rounded-xl shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <VegIcon isVeg={rec.isVeg} />
                              <p className="text-sm font-bold text-[#02060C] leading-snug truncate">
                                {rec.dishTitle}
                              </p>
                            </div>
                            <p className="text-xs font-medium text-[#686B78] mt-0.5">
                              {rec.outletName}
                            </p>
                            <p className="text-xs text-[#3D4152] mt-1.5 leading-snug">
                              {rec.reason}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-dashed border-[#D4D5D9] pt-2.5">
                          <div>
                            <p className="font-mono text-base font-bold text-[#02060C] tabular-nums">
                              ₹{rec.allInPayable}
                              <span className="text-[11px] font-sans font-bold text-[#1BA672] ml-1.5">
                                Save ₹{rec.savingsVsUsual}
                              </span>
                            </p>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#686B78] mt-0.5">
                              <SwiggyRatingBadge rating={rec.rating} />
                              <span>·</span>
                              <Clock className="h-3 w-3" /> {rec.etaMinutes}m
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onCompareRecommendation(rec.basketItems, rec.outletId)}
                            className="flex items-center gap-1 rounded-xl bg-[#FF5200] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#E54900] cursor-pointer whitespace-nowrap"
                          >
                            Compare
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.followUpSuggestions && msg.followUpSuggestions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {msg.followUpSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendMessage(s)}
                        className="rounded-full border border-[#D4D5D9] bg-white px-3 py-1 text-xs font-semibold text-[#3D4152] hover:border-[#FF5200] hover:text-[#FF5200] cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#686B78]">
                <Sparkles className="h-4 w-4 text-[#FF5200] animate-pulse" />
                Checking Swiggy campus menu totals, coupons &amp; ETA...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {messages.length <= 2 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar border-t border-[#E9E9EB] px-5 py-2.5 bg-white">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="rounded-full border border-[#E9E9EB] bg-[#F8F9FA] px-3 py-1.5 text-xs font-medium text-[#3D4152] hover:border-[#FF5200] hover:bg-[#FFF4EE] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {p.length > 48 ? `${p.slice(0, 48)}…` : p}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#E9E9EB] bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask e.g. "I have ₹180 left, veg, spicy in 20 mins"'
              className="flex-1 bg-[#F2F3F5] rounded-xl px-4 py-2.5 text-sm font-medium text-[#02060C] placeholder:text-[#686B78] outline-none focus:bg-white focus:ring-2 focus:ring-[#FF5200]/40"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-[#FF5200] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#E54900] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              Send
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>

        {/* Right: Predictive Savings & Recent Orders */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E9E9EB] bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#02060C] flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#FF5200]" />
                Predictive savings tracker
              </h2>
              <span className="font-mono text-xs font-bold text-[#1BA672] tabular-nums">
                Saved ₹{totalSaved}
              </span>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
                  ₹{monthlySpent}
                </span>
                <span className="text-xs text-[#686B78] tabular-nums">
                  of ₹{monthlyLimit} monthly goal
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F2F3F5]">
                <div
                  className="h-full rounded-full bg-[#FF5200]"
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#FFD6BF] bg-[#FFF4EE] p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#FF5200] flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5" /> Budget saving tip
              </p>
              <p className="text-xs leading-relaxed text-[#3D4152]">{latestInsight.budgetTip}</p>
            </div>

            <div className="rounded-xl border border-[#E9E9EB] bg-[#F8F9FA] p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#02060C] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#1BA672]" /> Campus ordering context
              </p>
              <p className="text-xs leading-relaxed text-[#686B78]">{latestInsight.groupDynamic}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9E9EB] bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#02060C]">Recent locked orders</h2>
            <div className="divide-y divide-dashed divide-[#D4D5D9]">
              {recentOrders.slice(0, 4).map((ord) => (
                <div key={ord.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#02060C] truncate">{ord.outletName}</p>
                    <p className="text-[11px] text-[#686B78] truncate mt-0.5">{ord.summary}</p>
                    <p className="text-[11px] text-[#93959F] mt-0.5">{ord.orderedAt}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-[#02060C] tabular-nums">
                      ₹{ord.paidAmount}
                    </p>
                    <p className="text-[11px] font-bold text-[#1BA672] tabular-nums">
                      Saved ₹{ord.savedAmount}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
