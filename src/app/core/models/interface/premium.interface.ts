export interface PremiumPlan {
  code: string;
  name: string;
  price: number;
  /** Price in US cents, for display only. Billing is in rupiah. */
  priceUsdCents: number;
  periodNote: string;
  featured: boolean;
  features: string[];
  /** The line under the price. */
  summary: string;
}

export interface PlanOrder {
  id: string;
  planCode: string;
  amount: number;
  status: 'PENDING' | 'ACTIVE' | 'CANCELLED' | 'ENDED';
  redirectUrl?: string;
  endsAt?: string;
}

export interface PremiumOverview {
  available: boolean;
  plans: PremiumPlan[];
  /** Rows of the comparison table. */
  comparison: { label: string; free: boolean; pro: boolean; suite: boolean }[];
  current?: PlanOrder;
  pending: PlanOrder[];
}

export type PayMethod = 'QRIS' | 'VA' | 'CARD';

export interface HelpFaq {
  question: string;
  answer: string;
}
