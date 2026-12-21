import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, MapPin, ShieldCheck, X } from 'lucide-react';
import type { PriceLockPayload } from '../../shared/types';
import { FoodImage } from './FoodImage';

interface PriceLockModalProps {
  payload: PriceLockPayload | null;
  onClose: () => void;
  onConfirmOrder: (payload: PriceLockPayload) => void;
}

export function PriceLockModal({ payload, onClose, onConfirmOrder }: PriceLockModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!payload) return;
    setConfirmed(false);
    const computeRemaining = () =>
      Math.max(0, Math.floor((new Date(payload.expiresAt).getTime() - Date.now()) / 1000));
    setSecondsLeft(computeRemaining());
    const timer = window.setInterval(() => setSecondsLeft(computeRemaining()), 1000);
    return () => window.clearInterval(timer);
  }, [payload]);

  if (!payload) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const leadImage = payload.matchedItems[0]?.imageKey ?? 'hero_burger_meal';

  const handleConfirm = () => {
    setConfirmed(true);
    onConfirmOrder(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060C]/60 p-4 backdrop-blur-xs animate-soft-enter"
      role="dialog"
      aria-modal="true"
      aria-label="Locked Checkout Confirmation"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Swiggy Green Price Lock Banner */}
        <div className="flex items-center justify-between border-b border-[#BFEBD7] bg-[#EDFBF3] px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1BA672]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span className="tabular-nums">
              Price locked at ₹{payload.breakdown.finalPayable} for {mins}:{secs}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout dialog"
            className="rounded-full p-1 text-[#686B78] hover:bg-black/5 hover:text-[#02060C] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dish Photo Banner */}
        <div className="relative h-44 w-full overflow-hidden bg-[#F2F3F5]">
          <FoodImage imageKey={leadImage} alt={payload.outletName} className="h-full w-full" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute inset-x-5 bottom-3.5 flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold text-white/85">{payload.outletName}</p>
              <h2 className="font-display text-2xl font-bold text-white">
                {confirmed ? 'Sent to Swiggy Food' : `Order locked at ₹${payload.breakdown.finalPayable}`}
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-white/90 tabular-nums">
              {payload.lockId}
            </span>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {confirmed ? (
            <div className="space-y-4 py-1">
              <div className="flex items-start gap-3 rounded-2xl border border-[#BFEBD7] bg-[#EDFBF3] p-4">
                <CheckCircle2 className="h-5 w-5 text-[#1BA672] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#02060C]">
                    Handed off to Swiggy Food checkout
                  </p>
                  <p className="text-xs leading-relaxed text-[#3D4152]">
                    Your locked basket and savings of ₹{payload.breakdown.totalSavings} have been
                    recorded in your student budget tracker. Payment and delivery run natively
                    inside Swiggy Food.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#FF5200] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#E54900] cursor-pointer"
              >
                Done &amp; Back to MealCompare
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2 border-b border-dashed border-[#D4D5D9] pb-4">
                {payload.matchedItems.map((item) => (
                  <div
                    key={item.menuItemId}
                    className="flex items-center justify-between text-sm text-[#02060C]"
                  >
                    <span className="font-medium">
                      {item.quantity}x {item.name}
                    </span>
                    <span className="font-mono font-medium tabular-nums text-[#3D4152]">
                      ₹{item.lineTotal}
                    </span>
                  </div>
                ))}
                {payload.breakdown.totalSavings > 0 && (
                  <div className="mt-3 rounded-xl bg-[#EDFBF3] px-3 py-2 text-xs font-bold text-[#1BA672]">
                    You saved ₹{payload.breakdown.totalSavings} vs ₹
                    {payload.breakdown.grossBeforeSavings} menu gross
                    {payload.breakdown.couponCode ? ` (${payload.breakdown.couponCode})` : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#FF5200]" />
                  <div>
                    <p className="font-bold text-[#02060C]">{payload.gate.name}</p>
                    <p className="text-xs text-[#686B78] flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" /> Estimated in {payload.etaMinutes} mins
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xl font-bold text-[#02060C] tabular-nums">
                  ₹{payload.breakdown.finalPayable}
                </span>
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5200] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#E54900] cursor-pointer"
              >
                CONTINUE TO SWIGGY ORDER · ₹{payload.breakdown.finalPayable}
                <ExternalLink className="h-4 w-4" />
              </button>

              <p className="text-center text-[11px] text-[#686B78]">
                Authorised Swiggy Food checkout handoff · No independent payment gateway used.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
