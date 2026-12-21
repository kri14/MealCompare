import { describe, expect, it } from 'vitest';
import { parseIntentRules } from '../server/ai/intent';

describe('rules-based intent parser (used when no AI key is configured)', () => {
  it('extracts dish, veg, budget and time', () => {
    const i = parseIntentRules('veg burger under ₹150 in 25 mins');
    expect(i).toMatchObject({ dish: 'burger', vegOnly: true, budget: 150, maxEtaMin: 25, quantity: 1, source: 'rules' });
  });
  it('treats non-veg as not veg-only and finds extras for a basket', () => {
    const i = parseIntentRules('2 chicken burgers with fries and a coke, non-veg, below rs 300');
    expect(i.vegOnly).toBe(false);
    expect(i.quantity).toBe(2);
    expect(i.budget).toBe(300);
    expect(i.extras).toEqual(['fries', 'coke']);
    expect(i.flavour).toBe('chicken');
  });
  it('captures things to avoid', () => {
    expect(parseIntentRules('biryani without egg').avoid).toEqual(['egg']);
  });
});
