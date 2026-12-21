import { useState } from 'react';
import { ChevronDown, ChevronUp, Lock, ShieldCheck, Tag } from 'lucide-react';
import type { ComparisonOption, MenuItem } from '../../shared/types';
import { FoodImage } from './FoodImage';
import { SwiggyRatingBadge, VegIcon } from './SwiggyMarks';

interface ReceiptPanelProps {
  option: ComparisonOption;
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
}

export function ReceiptPanel({
  option,
  onApplyOptimiser,
  onAddOutletSide,
  onLockPrice,
  isLocking,
}: ReceiptPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const { breakdown } = option;
  const opt = breakdown.smartOptimiser;

  return (
    <div className="rounded-2xl border border-[#E9E9EB] bg-white p-5 shadow-[0_8px_28px_-14px_rgba(2,6,12,0.14)] space-y-5">
      {/* Restaurant Summary Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#E9E9EB] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-xl font-bold text-[#02060C] truncate">
              {option.outletName}
            </h3>
            {option.isSponsored && (
              <span className="text-[11px] font-bold text-amber-700">Ad</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#686B78] mt-1">
            <SwiggyRatingBadge rating={option.rating} />
            <span>·</span>
            <span>{option.etaMinutes} mins</span>
            <span>·</span>
            <span>{option.campusRepeatPct}% repeat</span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="font-mono text-2xl font-bold text-[#02060C] tabular-nums">
            ₹{breakdown.finalPayable}
          </p>
          <p className="text-[11px] font-bold text-[#1BA672]">TO PAY</p>
        </div>
      </div>

      {/* Matched Order Items */}
      <div className="space-y-3">
        {option.matchedItems.map((item) => (
          <div
            key={`${item.menuItemId}-${item.itemKey}`}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <VegIcon isVeg={item.isVeg} />
              <div className="min-w-0">
                <p className="text-[#02060C] font-semibold truncate">
                  {item.quantity}x {item.name}
                </p>
                {item.isSubstitute && (
                  <p className="text-[11px] text-[#686B78]">Closest campus menu match</p>
                )}
              </div>
            </div>
            <span className="font-mono text-sm font-medium text-[#3D4152] tabular-nums shrink-0">
              ₹{item.lineTotal}
            </span>
          </div>
        ))}
      </div>

      {/* Authentic Swiggy "Smart Offer Optimiser" Coupon Unlock Card */}
      {opt && (
        <div className="rounded-xl border border-[#FFD6BF] bg-[#FFF4EE] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <FoodImage
              imageKey={opt.addItemImageKey}
              alt={opt.addItemName}
              className="h-12 w-12 rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#FF5200]">
                Smart Coupon Unlock
              </p>
              <p className="text-xs font-bold text-[#02060C] leading-snug mt-0.5">
                {opt.headline}
              </p>
              <p className="text-[11px] text-[#3D4152] mt-0.5">{opt.reason}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onApplyOptimiser(option.outletId, {
                itemKey: opt.addItemKey,
                menuItemId: opt.addItemId,
                name: opt.addItemName,
                price: opt.addItemPrice,
                isVeg: opt.addItemIsVeg,
                imageKey: opt.addItemImageKey,
              })
            }
            className="rounded-lg border border-[#1BA672] bg-white px-4 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1BA672] shadow-xs transition-colors hover:bg-[#1BA672] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            + ADD
          </button>
        </div>
      )}

      {/* Swiggy-Style "Bill Details" Section */}
      <div className="border-t border-dashed border-[#D4D5D9] pt-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between text-left text-sm font-bold text-[#02060C] cursor-pointer"
        >
          <span>Bill Details</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#686B78]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#686B78]" />
          )}
        </button>

        {expanded && (
          <div className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between text-[#686B78]">
              <span>Item Total</span>
              <span className="font-mono text-[#3D4152] tabular-nums">
                ₹{breakdown.baseSubtotal}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#686B78]">
              <span>
                Delivery Fee{' '}
                {breakdown.saverPassDeliverySaved > 0 && (
                  <span className="text-[#1BA672] font-semibold">· FREE</span>
                )}
              </span>
              <span className="font-mono tabular-nums">
                {breakdown.saverPassDeliverySaved > 0 ? (
                  <>
                    <span className="line-through text-[#93959F] mr-1.5">
                      ₹{breakdown.originalDeliveryFee}
                    </span>
                    <span className="text-[#1BA672] font-semibold">₹0</span>
                  </>
                ) : (
                  <span className="text-[#3D4152]">₹{breakdown.deliveryFee}</span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#686B78]">
              <span>Platform Fee</span>
              <span className="font-mono text-[#3D4152] tabular-nums">
                ₹{breakdown.platformFee}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#686B78]">
              <span>GST &amp; Restaurant Packaging</span>
              <span className="font-mono text-[#3D4152] tabular-nums">
                ₹{breakdown.gstTax + breakdown.packagingFee}
              </span>
            </div>

            {breakdown.couponDiscount > 0 && (
              <div className="flex items-center justify-between text-[#1BA672] font-semibold pt-1">
                <span className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  Coupon ({breakdown.couponCode})
                </span>
                <span className="font-mono tabular-nums">−₹{breakdown.couponDiscount}</span>
              </div>
            )}

            <div className="flex items-center justify-between border-t-2 border-[#02060C] pt-3 text-base font-extrabold text-[#02060C]">
              <span>TO PAY</span>
              <span className="font-mono tabular-nums">₹{breakdown.finalPayable}</span>
            </div>
          </div>
        )}
      </div>

      {/* Add-On Strip if no optimiser active */}
      {option.availableAddOns.length > 0 && !opt && (
        <div className="space-y-2 border-t border-dashed border-[#D4D5D9] pt-4">
          <p className="text-xs font-bold text-[#3D4152]">Complete your meal</p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {option.availableAddOns.slice(0, 3).map((side) => (
              <button
                key={side.id}
                type="button"
                onClick={() => onAddOutletSide(option.outletId, side)}
                className="flex items-center gap-2 rounded-lg border border-[#E9E9EB] bg-[#F8F9FA] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[#1BA672] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="text-[#02060C]">{side.name}</span>
                <span className="font-mono text-[#1BA672] tabular-nums">+₹{side.basePrice}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Signature Swiggy Green Savings Banner */}
      {breakdown.totalSavings > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-[#BFEBD7] bg-[#EDFBF3] px-3.5 py-2.5 text-xs font-bold text-[#1BA672]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            Savings of ₹{breakdown.totalSavings} on this bill vs ₹{breakdown.grossBeforeSavings}
          </span>
        </div>
      )}

      {/* Swiggy Primary Checkout CTA */}
      <button
        type="button"
        disabled={isLocking}
        onClick={() => onLockPrice(option)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5200] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#E54900] disabled:opacity-60 cursor-pointer shadow-sm"
      >
        <Lock className="h-4 w-4" />
        {isLocking ? 'Locking price...' : `PROCEED TO PAY · ₹${breakdown.finalPayable}`}
      </button>

      <p className="text-center text-[11px] text-[#686B78]">
        Hands off to Swiggy Food checkout with a 10-minute locked price guarantee.
      </p>
    </div>
  );
}
