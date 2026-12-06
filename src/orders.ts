import { randomUUID } from "node:crypto";
import type { QueryClient } from "./db";
import { createRefundsTable } from "./schema";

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

export type RefundRequest = OrderRequest & {
  orderId: string;
  reason?: string;
};

let refundsSchemaReady: Promise<unknown[]> | undefined;

export async function refundOrder(
  db: QueryClient,
  request: RefundRequest,
  amountCents: number,
): Promise<string> {
  if (!request.isAdmin) {
    throw new Error("admin only");
  }

  refundsSchemaReady ??= createRefundsTable(db).catch((error) => {
    refundsSchemaReady = undefined;
    throw error;
  });
  await refundsSchemaReady;

  await db.query(
    `INSERT INTO refunds (id, order_id, user_id, amount_cents, reason)
     VALUES (?, ?, ?, ?, ?)`,
    [
      randomUUID(),
      request.orderId,
      request.userId,
      amountCents,
      request.reason ?? null,
    ],
  );

  return `refunded ${amountCents} for ${request.userId}`;
}
