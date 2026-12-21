import type { BasketEntry, SavedOrderRecord } from '../../shared/types';

const KEYS = {
  basket: 'mc_swiggy_basket_v1',
  gateId: 'mc_swiggy_gate_v1',
  saverPass: 'mc_swiggy_saver_pass_v1',
  saverMode: 'mc_swiggy_saver_mode_v1',
  budget: 'mc_swiggy_budget_v1',
  orders: 'mc_swiggy_orders_v1',
};

export interface BudgetState {
  monthlyLimit: number;
  monthlySpent: number;
  totalSaved: number;
  ordersCount: number;
}

const DEFAULT_BUDGET: BudgetState = {
  monthlyLimit: 1200,
  monthlySpent: 540,
  totalSaved: 214,
  ordersCount: 4,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadBasket(): BasketEntry[] {
  return readJson<BasketEntry[]>(KEYS.basket, []);
}

export function saveBasket(items: BasketEntry[]): void {
  writeJson(KEYS.basket, items);
}

export function loadGateId(): string {
  return readJson<string>(KEYS.gateId, 'hostel-4');
}

export function saveGateId(gateId: string): void {
  writeJson(KEYS.gateId, gateId);
}

export function loadSaverPass(): boolean {
  return readJson<boolean>(KEYS.saverPass, true);
}

export function saveSaverPass(active: boolean): void {
  writeJson(KEYS.saverPass, active);
}

export function loadSaverMode(): number {
  return readJson<number>(KEYS.saverMode, 35);
}

export function saveSaverMode(mode: number): void {
  writeJson(KEYS.saverMode, mode);
}

export function loadBudget(): BudgetState {
  return readJson<BudgetState>(KEYS.budget, DEFAULT_BUDGET);
}

export function saveBudget(budget: BudgetState): void {
  writeJson(KEYS.budget, budget);
}

export function loadOrders(): SavedOrderRecord[] {
  return readJson<SavedOrderRecord[]>(KEYS.orders, [
    {
      id: 'MC-8K2P1',
      outletName: 'Burger Singh',
      summary: 'Udta Punjab Burger + Peri Peri Fries',
      paidAmount: 154,
      savedAmount: 65,
      gateName: 'Hostel 4, Main Gate',
      orderedAt: 'Yesterday, 11:12 PM',
    },
    {
      id: 'MC-4R9N3',
      outletName: 'Seoul Bites',
      summary: 'Korean Spicy Gochujang Burger',
      paidAmount: 149,
      savedAmount: 42,
      gateName: 'Block C, Boys Hostel',
      orderedAt: '3 days ago',
    },
  ]);
}

export function saveOrders(orders: SavedOrderRecord[]): void {
  writeJson(KEYS.orders, orders);
}
