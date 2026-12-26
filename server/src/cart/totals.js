const SHIPPING_CENTS = 599;
const FREE_SHIPPING_FROM_CENTS = 7500;
const TAX_PERCENT = 8;

/** The only place where money is added up. Amounts are whole cents, so sums are exact. */
export function calculateTotals(lines) {
  const subtotalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  const shipsFree = subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_FROM_CENTS;
  const shippingCents = shipsFree ? 0 : SHIPPING_CENTS;
  const taxCents = Math.round((subtotalCents * TAX_PERCENT) / 100);

  return {
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    missingForFreeShippingCents: shipsFree ? 0 : FREE_SHIPPING_FROM_CENTS - subtotalCents,
  };
}
