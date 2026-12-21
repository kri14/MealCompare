// Typed client for the MealCompare API. Every call is same-origin and carries the CSRF header.
import type { ApiError } from '../shared/types';

export class ApiFailure extends Error {
  constructor(public status: number, public body: ApiError) { super(body.error); }
  get code() { return this.body.code; }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method || (init.body !== undefined ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', 'X-MealCompare': '1' },
    credentials: 'same-origin',
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text || res.statusText }; }
  if (!res.ok) throw new ApiFailure(res.status, (data as ApiError) || { error: res.statusText });
  return data as T;
}

export const track = (type: string, payload?: unknown, query?: string) => {
  void api('/events', { body: { type, payload, query } }).catch(() => undefined);
};

export const rupees = (n: number | null | undefined, digits = 0) =>
  n == null || !Number.isFinite(n) ? '—' : `₹${n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 })}`;
