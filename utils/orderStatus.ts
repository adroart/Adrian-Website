/** An order's payment state, in the words a buyer and the studio read. */
const LABELS: Record<string, string> = {
  paid: 'Paid',
  unpaid: 'Payment on its way',
  pending: 'Payment on its way',
  failed: 'Payment failed',
  canceled: 'Canceled',
  partially_refunded: 'Partly refunded',
  refunded: 'Refunded',
  disputed: 'Disputed',
};

export function orderStatusLabel(status: string): string {
  return LABELS[status] ?? status.replaceAll('_', ' ');
}

/** Stripe has a receipt only once money has been taken. */
export function hasReceipt(order: { status: string; amountTotal: number }): boolean {
  return order.amountTotal > 0
    && ['paid', 'partially_refunded', 'refunded', 'disputed'].includes(order.status);
}
