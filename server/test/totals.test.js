import { describe, expect, it } from 'vitest';
import { calculateTotals } from '../src/cart/totals.js';

const line = (unitPriceCents, quantity = 1) => ({ unitPriceCents, quantity });

describe('calculateTotals', () => {
  it('adds up the lines, then shipping and tax', () => {
    expect(calculateTotals([line(1800, 2), line(625)])).toEqual({
      subtotalCents: 4225,
      shippingCents: 599,
      taxCents: 338,
      totalCents: 5162,
      missingForFreeShippingCents: 3275,
    });
  });

  it('charges shipping one cent below the limit and drops it at the limit', () => {
    expect(calculateTotals([line(7499)])).toMatchObject({
      shippingCents: 599,
      missingForFreeShippingCents: 1,
    });
    expect(calculateTotals([line(7500)])).toMatchObject({
      shippingCents: 0,
      missingForFreeShippingCents: 0,
    });
  });

  it('rounds tax to the nearest cent', () => {
    expect(calculateTotals([line(106)]).taxCents).toBe(8); // 8.48
    expect(calculateTotals([line(107)]).taxCents).toBe(9); // 8.56
  });

  it('stays exact where floating point dollars would not', () => {
    // 0.1 + 0.2 is 0.30000000000000004
    expect(calculateTotals([line(10), line(20)]).subtotalCents).toBe(30);
  });

  it('is zero for an empty cart', () => {
    expect(calculateTotals([])).toMatchObject({
      subtotalCents: 0,
      shippingCents: 0,
      totalCents: 0,
    });
  });
});
