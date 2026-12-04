import { SHOPIFY_CONFIG } from '@oxisuretech/core';

export const DEFAULT_INTERVAL_DAYS = 90;
const MS_PER_DAY = 86_400_000;

export type ProductCatalogItem = {
  id: string;
  sku: string;
  variantId: number;
  name: string;
  subtitle: string;
  price: number;
  compareAtPrice: number;
  replacementIntervalDays: number;
};

export const PRODUCT_CATALOG: ProductCatalogItem[] = [
  {
    id: 'prod-001',
    sku: SHOPIFY_CONFIG.product.sku,
    variantId: SHOPIFY_CONFIG.product.variantId,
    name: 'OxiSure Tech Oxygen Tubing (1 Pack)',
    subtitle: '50 ft Non-Kinking 6-Channel High-Flow Hose',
    price: 45.99,
    compareAtPrice: 55.99,
    replacementIntervalDays: 90,
  },
  {
    id: 'prod-002',
    sku: 'KP-1V19-Z7P4',
    variantId: 43046763397209,
    name: 'OxiSure Tech Oxygen Tubing (2 Pack)',
    subtitle: 'Value 2 Pack · Two 50 ft 6-Channel Tubing Sets',
    price: 69.99,
    compareAtPrice: 89.99,
    replacementIntervalDays: 90,
  },
];

export function getProductByIdOrSku(idOrSku: string | null | undefined): ProductCatalogItem {
  if (!idOrSku) return PRODUCT_CATALOG[0];
  return (
    PRODUCT_CATALOG.find((p) => p.id === idOrSku || p.sku === idOrSku) ||
    PRODUCT_CATALOG[0]
  );
}

export function buildShopifyVariantCartUrl(
  variantId: number,
  quantity: number,
  discountCode: string,
  source: 'web' | 'mobile' = 'web'
): string {
  const qty = Math.max(1, quantity);
  const base = `${SHOPIFY_CONFIG.storeDomain}/cart/${variantId}:${qty}`;
  const params = new URLSearchParams({
    discount: discountCode,
    ref: `oxisure-${source}`,
    utm_source: 'oxisure',
    utm_medium: source,
    utm_campaign: 'reorder',
    utm_content: discountCode.toLowerCase(),
  });
  return `${base}?${params.toString()}`;
}

export type TrackedProductRow = {
  id: string;
  user_id: string;
  managed_person_id: string | null;
  product_id: string | null;
  quantity: number | null;
  purchase_date: string | null;
  next_replacement_date: string | null;
  status: string | null;
  purchase_source: string | null;
  avg_daily_use_hours: number | null;
  created_at: string | null;
  updated_at: string | null;
};

export type OrderRow = {
  id: string;
  user_id: string;
  tracked_product_id: string | null;
  managed_person_id: string | null;
  quantity: number | null;
  discount_percent: number | null;
  total_amount: number | null;
  subtotal: number | null;
  discount_code: string | null;
  status: string | null;
  financial_status: string | null;
  fulfillment_status: string | null;
  shopify_order_id: string | null;
  checkout_url: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  purchase_source: string | null;
  items: unknown;
  created_at: string | null;
};

export type ManagedPersonRow = {
  id: string;
  caregiver_id: string;
  name: string;
  age: number | null;
  gender: string | null;
  notes: string | null;
  created_at: string | null;
};

/**
 * Linear, non-wrapping replacement tracker calculation.
 * Uses `purchase_date` and `next_replacement_date` from `tracked_products`
 * (or falls back to `intervalDays` from `purchase_date`).
 */
export function computeTrackedProductState(
  tracked: Pick<TrackedProductRow, 'purchase_date' | 'next_replacement_date' | 'quantity' | 'created_at'> | null | undefined,
  intervalDays: number = DEFAULT_INTERVAL_DAYS
) {
  const qty = Math.max(1, tracked?.quantity ?? 1);
  const safeInterval = Math.max(1, intervalDays);

  if (!tracked) {
    return {
      startDate: new Date(),
      nextReplacementDate: new Date(Date.now() + safeInterval * MS_PER_DAY),
      elapsedDays: 0,
      intervalDays: safeInterval,
      daysLeft: safeInterval,
      daysOverdue: 0,
      reorderDaysLeft: safeInterval * qty,
      progress: 0,
      isOverdue: false,
      status: { color: 'emerald' as const, label: 'On Track' },
    };
  }

  const startStr = tracked.purchase_date || tracked.created_at;
  const startDate = startStr ? new Date(startStr) : new Date();
  const nextReplacementDate = tracked.next_replacement_date
    ? new Date(tracked.next_replacement_date)
    : new Date(startDate.getTime() + safeInterval * MS_PER_DAY);

  const totalCycleDays = Math.max(
    1,
    Math.round((nextReplacementDate.getTime() - startDate.getTime()) / MS_PER_DAY)
  );

  const nowMs = Date.now();
  const elapsedDays = Math.max(0, Math.floor((nowMs - startDate.getTime()) / MS_PER_DAY));
  const rawDaysLeft = Math.ceil((nextReplacementDate.getTime() - nowMs) / MS_PER_DAY);
  const daysLeft = Math.max(0, rawDaysLeft);
  const daysOverdue = Math.max(0, -rawDaysLeft);

  // Supply remaining across all packs/tubes on hand
  const totalSupplyEndMs = startDate.getTime() + totalCycleDays * qty * MS_PER_DAY;
  const reorderDaysLeft = Math.ceil((totalSupplyEndMs - nowMs) / MS_PER_DAY);
  const progress = Math.max(0, Math.min(100, (elapsedDays / totalCycleDays) * 100));
  const isOverdue = rawDaysLeft <= 0;

  let status: { color: 'emerald' | 'amber' | 'red'; label: string };
  if (rawDaysLeft > 14) {
    status = { color: 'emerald', label: 'On Track' };
  } else if (rawDaysLeft > 3) {
    status = { color: 'amber', label: 'Due Soon' };
  } else if (rawDaysLeft > 0) {
    status = { color: 'red', label: 'Replace Now' };
  } else {
    status = { color: 'red', label: 'Overdue' };
  }

  return {
    startDate,
    nextReplacementDate,
    elapsedDays,
    intervalDays: totalCycleDays,
    daysLeft,
    daysOverdue,
    reorderDaysLeft,
    progress,
    isOverdue,
    status,
  };
}

export function getDisplayName(email?: string | null, fullName?: string | null) {
  if (fullName && fullName.trim()) return fullName.trim();
  const rawName = email?.split('@')[0] || 'User';
  return (
    rawName
      .replace(/[._-]/g, ' ')
      .replace(/\d+$/g, '')
      .trim()
      .split(' ')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'User'
  );
}

export function formatIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}
