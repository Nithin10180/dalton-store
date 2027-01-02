export type NotificationCategory =
  | "order"
  | "payment"
  | "refund"
  | "price_drop"
  | "stock"
  | "coupon"
  | "support"
  | "rewards";

export interface StoreNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationPrefs {
  orders: boolean;
  offers: boolean;
  alerts: boolean;
  support: boolean;
}

export type RewardTier = "Bronze" | "Silver" | "Gold" | "Platinum";

export interface RewardEntry {
  id: string;
  eventKey: string; // Idempotency guard against duplicate credits/debits
  pointsDelta: number; // positive = earned, negative = redeemed/reversed
  reason: string;
  orderRef?: string;
  createdAt: string;
}

export interface NamedWishlist {
  id: string;
  name: string;
  productIds: string[];
  createdAt: string;
}

export interface ProductAlert {
  id: string;
  productId: string;
  kind: "price_drop" | "restock";
  targetPricePaise?: number;
  createdAt: string;
}

export interface ProductQuestion {
  id: string;
  productId: string;
  question: string;
  answer: string | null;
  authorLabel: string;
  createdAt: string;
}

export interface SavedCustomKit {
  id: string;
  title: string;
  source: "smart_budget" | "outfit" | "gift_finder";
  budgetPaise?: number;
  productIds: string[];
  skuByProductId: Record<string, string>;
  createdAt: string;
}

export interface GiftOptions {
  enabled: boolean;
  message: string;
  deliveryPreference: "standard" | "weekend" | "morning";
}

export interface ReviewVoteMap {
  [reviewId: string]: number;
}
