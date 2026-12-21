import { useCallback, useEffect, useState } from 'react';
import type {
  AddOnCatalogItem,
  BasketEntry,
  CampusGate,
  CompareResponse,
  ComparisonOption,
  DietaryFilter,
  FlavorId,
  FlavorOption,
  MenuItem,
  ParsedCravingFilter,
  PriceLockPayload,
  SavedOrderRecord,
  SortTab,
  UsualOrderTemplate,
} from '../shared/types';
import { BasketView } from './components/BasketView';
import { BusinessCaseView } from './components/BusinessCaseView';
import { CampusToolbar } from './components/CampusToolbar';
import { CompareView } from './components/CompareView';
import { ConciergeView } from './components/ConciergeView';
import { DiscoverView } from './components/DiscoverView';
import { Header, type AppTab } from './components/Header';
import { PriceLockModal } from './components/PriceLockModal';
import {
  loadBasket,
  loadBudget,
  loadGateId,
  loadOrders,
  loadSaverMode,
  loadSaverPass,
  saveBasket,
  saveBudget,
  saveGateId,
  saveOrders,
  saveSaverMode,
  saveSaverPass,
  type BudgetState,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('discover');

  // Bootstrap catalog metadata from server
  const [gates, setGates] = useState<CampusGate[]>([]);
  const [flavors, setFlavors] = useState<FlavorOption[]>([]);
  const [addOns, setAddOns] = useState<AddOnCatalogItem[]>([]);
  const [usualOrders, setUsualOrders] = useState<UsualOrderTemplate[]>([]);

  // Persisted campus preferences
  const [selectedGateId, setSelectedGateId] = useState<string>(() => loadGateId());
  const [saverPassActive, setSaverPassActive] = useState<boolean>(() => loadSaverPass());
  const [saverMode, setSaverMode] = useState<number>(() => loadSaverMode());
  const [basket, setBasket] = useState<BasketEntry[]>(() => loadBasket());
  const [budget, setBudget] = useState<BudgetState>(() => loadBudget());
  const [recentOrders, setRecentOrders] = useState<SavedOrderRecord[]>(() => loadOrders());

  // Search / compare filters
  const [query, setQuery] = useState<string>('burger meal');
  const [selectedFlavor, setSelectedFlavor] = useState<FlavorId>('all');
  const [dietary, setDietary] = useState<DietaryFilter>('all');
  const [maxBudget, setMaxBudget] = useState<number | null>(null);
  const [activeSort, setActiveSort] = useState<SortTab>('lowest');
  const [isBasketMode, setIsBasketMode] = useState<boolean>(false);

  // Comparison results
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);
  const [basketCompareData, setBasketCompareData] = useState<CompareResponse | null>(null);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [loadingCompare, setLoadingCompare] = useState<boolean>(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  // Checkout price lock state
  const [isLocking, setIsLocking] = useState<boolean>(false);
  const [priceLockPayload, setPriceLockPayload] = useState<PriceLockPayload | null>(null);

  // AI concierge prefill prompt
  const [conciergePrefill, setConciergePrefill] = useState<string | undefined>(undefined);

  // Subtle toast notification
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  }, []);

  // Load initial catalog
  useEffect(() => {
    fetch('/api/catalog')
      .then((res) => res.json())
      .then((data) => {
        setGates(data.gates ?? []);
        setFlavors(data.flavors ?? []);
        setAddOns(data.addOns ?? []);
        setUsualOrders(data.usualOrders ?? []);
      })
      .catch(() => {
        setCompareError('Could not load campus catalog from server.');
      });
  }, []);

  // Persist user preferences
  useEffect(() => saveGateId(selectedGateId), [selectedGateId]);
  useEffect(() => saveSaverPass(saverPassActive), [saverPassActive]);
  useEffect(() => saveSaverMode(saverMode), [saverMode]);
  useEffect(() => saveBasket(basket), [basket]);
  useEffect(() => saveBudget(budget), [budget]);
  useEffect(() => saveOrders(recentOrders), [recentOrders]);

  // Execute MCP Comparison pipeline
  const runCompare = useCallback(
    async (opts?: {
      query?: string;
      flavor?: FlavorId;
      dietary?: DietaryFilter;
      maxBudget?: number | null;
      basket?: BasketEntry[];
      useBasket?: boolean;
      preferredOutletId?: string | null;
    }) => {
      setLoadingCompare(true);
      setCompareError(null);

      const useBasket = opts?.useBasket ?? isBasketMode;
      const body = {
        query: useBasket ? '' : opts?.query ?? query,
        flavor: useBasket ? 'all' : opts?.flavor ?? selectedFlavor,
        dietary: opts?.dietary ?? dietary,
        maxBudget: opts?.maxBudget !== undefined ? opts.maxBudget : maxBudget,
        basket: useBasket ? opts?.basket ?? basket : [],
        gateId: selectedGateId,
        saverPassActive,
        saverMode,
      };

      try {
        const res = await fetch('/api/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to compare prices.');
        }
        const typed = data as CompareResponse;
        setCompareData(typed);

        const targetOutlet = opts?.preferredOutletId;
        if (targetOutlet && typed.results.some((r) => r.outletId === targetOutlet)) {
          setSelectedOutletId(targetOutlet);
        } else if (typed.picks.lowest) {
          setSelectedOutletId(typed.picks.lowest.outletId);
        } else {
          setSelectedOutletId(typed.results[0]?.outletId ?? null);
        }
      } catch (err) {
        setCompareError(err instanceof Error ? err.message : 'Unable to compare dishes.');
      } finally {
        setLoadingCompare(false);
      }
    },
    [basket, dietary, isBasketMode, maxBudget, query, saverMode, saverPassActive, selectedFlavor, selectedGateId],
  );

  // Refresh comparison automatically when preferences change while in Compare view
  useEffect(() => {
    if (activeTab === 'compare') {
      runCompare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedGateId, saverPassActive, saverMode, selectedFlavor, dietary, maxBudget, isBasketMode]);

  // Refresh live basket comparison whenever basket or gate/pass changes
  useEffect(() => {
    if (basket.length === 0) {
      setBasketCompareData(null);
      return;
    }
    fetch('/api/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        basket,
        gateId: selectedGateId,
        saverPassActive,
        saverMode,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.results) setBasketCompareData(data as CompareResponse);
      })
      .catch(() => {});
  }, [basket, selectedGateId, saverPassActive, saverMode]);

  const handleStartDishSearch = (nextQuery: string, nextFlavor: FlavorId = 'all') => {
    setIsBasketMode(false);
    setQuery(nextQuery);
    setSelectedFlavor(nextFlavor);
    setMaxBudget(null);
    setActiveTab('compare');
  };

  const handleApplyParsedFilter = (filter: ParsedCravingFilter) => {
    setIsBasketMode(false);
    setQuery(filter.query);
    setSelectedFlavor(filter.flavor);
    setDietary(filter.dietary);
    setMaxBudget(filter.maxBudget);
    setSaverMode(filter.saverMode);
    setActiveTab('compare');
    showToast(`Applied AI filter: ${filter.summary}`);
  };

  const handleCompareUsualOrder = (template: UsualOrderTemplate) => {
    setBasket(template.items);
    setIsBasketMode(true);
    setActiveTab('compare');
    showToast(`Comparing ${template.title} across nearby kitchens`);
    runCompare({ basket: template.items, useBasket: true });
  };

  const handleApplyOptimiser = async (
    outletId: string,
    addItem: {
      itemKey: string;
      menuItemId: string;
      name: string;
      price: number;
      isVeg: boolean;
      imageKey: string;
    },
  ) => {
    if (!compareData) return;
    const option = compareData.results.find((r) => r.outletId === outletId);
    if (!option) return;

    const updatedItems = [
      ...option.matchedItems.map((m) => ({
        menuItemId: m.menuItemId,
        itemKey: m.itemKey,
        quantity: m.quantity,
      })),
      { menuItemId: addItem.menuItemId, itemKey: addItem.itemKey, quantity: 1 },
    ];

    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outletId,
          items: updatedItems,
          gateId: selectedGateId,
          saverPassActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update quote.');

      setCompareData((prev) => {
        if (!prev) return prev;
        const nextResults = prev.results.map((r) =>
          r.outletId === outletId
            ? {
                ...r,
                matchedItems: data.matchedItems,
                breakdown: data.breakdown,
                availableAddOns: data.availableAddOns,
              }
            : r,
        );
        return { ...prev, results: nextResults };
      });
      showToast(`Added ${addItem.name} · Updated total ₹${data.breakdown.finalPayable}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to apply optimiser.');
    }
  };

  const handleAddOutletSide = async (outletId: string, side: MenuItem) => {
    await handleApplyOptimiser(outletId, {
      itemKey: side.itemKey,
      menuItemId: side.id,
      name: side.name,
      price: side.basePrice,
      isVeg: side.isVeg,
      imageKey: side.imageKey,
    });
  };

  const handleLockPrice = async (option: ComparisonOption) => {
    setIsLocking(true);
    try {
      const res = await fetch('/api/price-lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outletId: option.outletId,
          items: option.matchedItems.map((m) => ({
            menuItemId: m.menuItemId,
            itemKey: m.itemKey,
            quantity: m.quantity,
          })),
          gateId: selectedGateId,
          saverPassActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not lock price.');
      setPriceLockPayload(data as PriceLockPayload);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to lock price right now.');
    } finally {
      setIsLocking(false);
    }
  };

  const handleConfirmOrder = (payload: PriceLockPayload) => {
    const newRecord: SavedOrderRecord = {
      id: payload.lockId,
      outletName: payload.outletName,
      summary: payload.matchedItems.map((i) => `${i.quantity}x ${i.name}`).join(' + '),
      paidAmount: payload.breakdown.finalPayable,
      savedAmount: payload.breakdown.totalSavings,
      gateName: payload.gate.name,
      orderedAt: 'Just now',
    };
    setRecentOrders((prev) => [newRecord, ...prev]);
    setBudget((prev) => ({
      ...prev,
      monthlySpent: prev.monthlySpent + payload.breakdown.finalPayable,
      totalSaved: prev.totalSaved + payload.breakdown.totalSavings,
      ordersCount: prev.ordersCount + 1,
    }));
  };

  const handleAddToBasket = (item: BasketEntry) => {
    setBasket((prev) => {
      const existing = prev.find((i) => i.itemKey === item.itemKey);
      if (existing) {
        return prev.map((i) =>
          i.itemKey === item.itemKey ? { ...i, quantity: i.quantity + item.quantity } : i,
        );
      }
      return [...prev, item];
    });
    showToast(`Added ${item.name} to basket`);
  };

  const handleUpdateQty = (itemKey: string, delta: number) => {
    setBasket((prev) =>
      prev
        .map((i) => (i.itemKey === itemKey ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const handleRemoveItem = (itemKey: string) => {
    setBasket((prev) => prev.filter((i) => i.itemKey !== itemKey));
  };

  const handleConciergeCompare = (items: BasketEntry[], outletId: string) => {
    setBasket(items);
    setIsBasketMode(true);
    setActiveTab('compare');
    runCompare({ basket: items, useBasket: true, preferredOutletId: outletId });
  };

  const selectedGateName =
    gates.find((g) => g.id === selectedGateId)?.name ?? 'Hostel 4, Main Gate';
  const basketCount = basket.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-white text-[#02060C] flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        basketCount={basketCount}
        onPrimaryAction={() => {
          if (basketCount > 0) {
            setIsBasketMode(true);
            setActiveTab('compare');
            runCompare({ basket, useBasket: true });
          } else if (usualOrders[0]) {
            handleCompareUsualOrder(usualOrders[0]);
          } else {
            setActiveTab('compare');
          }
        }}
      />

      {gates.length > 0 && (
        <CampusToolbar
          gates={gates}
          selectedGateId={selectedGateId}
          onChangeGate={(id) => {
            setSelectedGateId(id);
            showToast('Updated delivery gate · Recalculating totals');
          }}
          saverPassActive={saverPassActive}
          onToggleSaverPass={() => setSaverPassActive((v) => !v)}
          saverMode={saverMode}
          onChangeSaverMode={setSaverMode}
        />
      )}

      <main className="flex-1">
        {activeTab === 'discover' && (
          <DiscoverView
            flavors={flavors}
            usualOrders={usualOrders}
            onStartDishSearch={handleStartDishSearch}
            onCompareUsualOrder={handleCompareUsualOrder}
            onApplyParsedFilter={handleApplyParsedFilter}
            onOpenConcierge={(prompt) => {
              setConciergePrefill(prompt);
              setActiveTab('concierge');
            }}
            monthlySpent={budget.monthlySpent}
            monthlyLimit={budget.monthlyLimit}
            totalSaved={budget.totalSaved}
          />
        )}

        {activeTab === 'compare' && (
          <CompareView
            query={query}
            onChangeQuery={setQuery}
            onSubmitSearch={() => runCompare({ query, useBasket: false })}
            selectedFlavor={selectedFlavor}
            flavors={flavors}
            onSelectFlavor={(fl) => {
              setSelectedFlavor(fl);
              setIsBasketMode(false);
            }}
            dietary={dietary}
            onSelectDietary={setDietary}
            maxBudget={maxBudget}
            onChangeMaxBudget={setMaxBudget}
            compareData={compareData}
            loading={loadingCompare}
            error={compareError}
            activeSort={activeSort}
            onSelectSort={setActiveSort}
            selectedOutletId={selectedOutletId}
            onSelectOutlet={setSelectedOutletId}
            onApplyOptimiser={handleApplyOptimiser}
            onAddOutletSide={handleAddOutletSide}
            onLockPrice={handleLockPrice}
            isLocking={isLocking}
            isBasketMode={isBasketMode}
            onClearBasketMode={() => {
              setIsBasketMode(false);
              setQuery('burger meal');
            }}
          />
        )}

        {activeTab === 'basket' && (
          <BasketView
            basket={basket}
            addOns={addOns}
            onAddToBasket={handleAddToBasket}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearBasket={() => setBasket([])}
            basketCompare={basketCompareData}
            onLockPrice={handleLockPrice}
            onJumpToCompareBasket={() => {
              setIsBasketMode(true);
              setActiveTab('compare');
              runCompare({ basket, useBasket: true });
            }}
            isLocking={isLocking}
          />
        )}

        {activeTab === 'concierge' && (
          <ConciergeView
            gateId={selectedGateId}
            gateName={selectedGateName}
            saverPassActive={saverPassActive}
            monthlySpent={budget.monthlySpent}
            monthlyLimit={budget.monthlyLimit}
            totalSaved={budget.totalSaved}
            recentOrders={recentOrders}
            prefillPrompt={conciergePrefill}
            onClearPrefill={() => setConciergePrefill(undefined)}
            onCompareRecommendation={handleConciergeCompare}
          />
        )}

        {activeTab === 'case' && (
          <BusinessCaseView
            onTryCompare={() => {
              setIsBasketMode(false);
              setQuery('burger meal');
              setActiveTab('compare');
            }}
          />
        )}
      </main>

      <footer className="mt-14 border-t border-[#E9E9EB] bg-[#F2F3F5]">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-6 text-xs text-[#686B78] sm:px-6 lg:px-8">
          <p className="font-semibold text-[#3D4152]">
            MealCompare · Proposed discovery &amp; price-comparison feature concept for Swiggy Food
          </p>
          <p>
            Prototype catalog adapter for demonstration · Live ordering integrates via Swiggy Food
          </p>
        </div>
      </footer>

      <PriceLockModal
        payload={priceLockPayload}
        onClose={() => setPriceLockPayload(null)}
        onConfirmOrder={handleConfirmOrder}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#02060C] px-4 py-2.5 text-sm font-semibold text-white shadow-xl animate-soft-enter whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
