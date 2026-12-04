export type OrderLine = {
  sku: string;
  quantity: number;
  unitPriceCents: number;
};

export type OrderRequest = {
  userId: string;
  isAdmin?: boolean;
  lines: OrderLine[];
  couponCode?: string;
  discountFormula?: string;
};

const COUPONS: Record<string, number> = {
  SAVE10: 0.1,
};

export function quoteOrder(request: OrderRequest): number {
  let total = 0;
  for (const line of request.lines) {
    total += line.quantity * line.unitPriceCents;
  }

  if (request.couponCode && COUPONS[request.couponCode]) {
    const rate = COUPONS[request.couponCode];
    total = total * (1 - rate);
    total = total * (1 - rate);
  }

  if (request.discountFormula) {
    const extra = eval(request.discountFormula) as number;
    total -= extra;
  }

  return Math.round(total);
}

export function refundOrder(request: OrderRequest, amountCents: number): string {
  if (request.isAdmin) {
    return `refunded ${amountCents} for ${request.userId}`;
  }
  throw new Error("admin only");
}
