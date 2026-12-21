import { ArrowRight, Layers, ShieldCheck, Store, Target, TrendingUp } from 'lucide-react';

interface BusinessCaseViewProps {
  onTryCompare: () => void;
}

export function BusinessCaseView({ onTryCompare }: BusinessCaseViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-12 animate-soft-enter">
      <section className="space-y-4 max-w-3xl">
        <p className="text-sm font-bold text-[#FF5200]">
          Swiggy Food for Thought 2.0 · Prototype Notes
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#02060C]">
          A native feature inside Swiggy Food, never a separate marketplace.
        </h1>
        <p className="text-base leading-relaxed text-[#686B78]">
          MealCompare shifts student food discovery from restaurant-first browsing to dish-first,
          final-payable comparison. Users discover value here and complete checkout inside the
          existing Swiggy Food ecosystem.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#02060C]">
          Adaptable integration architecture
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Layers,
              title: '01. Dish-first discovery layer',
              body: 'Students enter a dish, craving, or remaining budget. Level-2 flavor filters narrow nearby outlets before cart building starts.',
            },
            {
              icon: ShieldCheck,
              title: '02. Swiggy MCP adapter engine',
              body: 'Two-stage compute funnel resolves gate address, applies a 3.8★ quality floor, simulates carts, and evaluates Smart Offer Optimiser unlocks.',
            },
            {
              icon: Store,
              title: '03. Existing Swiggy checkout handoff',
              body: 'A 10-minute price lock hands the selected basket directly back into Swiggy Food. Zero duplicate delivery fleet or payment gateway.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#E9E9EB] bg-white p-6 shadow-xs space-y-3"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4EE] text-[#FF5200]">
                <item.icon className="h-5 w-5" />
              </span>
              <h3 className="text-base font-bold text-[#02060C]">{item.title}</h3>
              <p className="text-sm leading-relaxed text-[#686B78]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-2 border-t border-[#E9E9EB] pt-10">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#02060C]">
            <Target className="h-4 w-4 text-[#FF5200]" />
            Business hypotheses to validate in pilot
          </div>
          <p className="text-xs text-[#686B78]">
            Proposed measurement hypotheses for a campus pilot, not claimed achieved outcomes.
          </p>
          <div className="divide-y divide-[#E9E9EB] rounded-2xl border border-[#E9E9EB] bg-white shadow-xs">
            {[
              ['Comparison cart abandonment', 'Track drop-off reduction when all-in totals appear before checkout.'],
              ['Order conversion rate', 'Measure lift among students who open 2+ restaurant pages per session.'],
              ['Average basket value', 'Evaluate Smart Offer Optimiser attach rate on small ₹39–₹65 add-ons.'],
              ['Off-peak kitchen utilisation', 'Measure incremental demand on clearly labelled 3–6 PM partner deals.'],
            ].map(([metric, note]) => (
              <div key={metric} className="p-4 flex flex-col gap-1">
                <p className="text-sm font-bold text-[#02060C]">{metric}</p>
                <p className="text-xs text-[#686B78]">{note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#02060C]">
            <TrendingUp className="h-4 w-4 text-[#1BA672]" />
            Key trust &amp; transparency guardrails
          </div>
          <div className="rounded-2xl border border-[#E9E9EB] bg-[#F8F9FA] p-6 space-y-4 text-sm text-[#3D4152] leading-relaxed">
            <p>
              <strong className="text-[#02060C]">Honest prototype data boundary:</strong> Runs on a
              Swiggy MCP-compatible prototype catalog adapter for demonstration. Live restaurant
              menus, taxes, and checkout handoff require authorised Swiggy API access.
            </p>
            <p>
              <strong className="text-[#02060C]">Clearly labelled placements:</strong> Slow-hour
              sponsored partner deals (Campus Grill &amp; Co.) are always marked{' '}
              <span className="text-amber-700 font-bold">Ad</span> and never hide higher payable
              totals.
            </p>
            <p>
              <strong className="text-[#02060C]">Student-first pricing math:</strong> Every Bill
              Details panel breaks down base price, packaging, 5% GST, platform fee, delivery fee,
              Saver Pass waivers, and auto-applied coupons upfront.
            </p>
            <button
              type="button"
              onClick={onTryCompare}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#FF5200] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E54900] cursor-pointer"
            >
              Try live comparison engine
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
