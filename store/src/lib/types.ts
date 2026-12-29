export type PaymentMode = "demo" | "razorpay_test";

export type PaymentMethod =
  | "upi"
  | "credit_card"
  | "debit_card"
  | "netbanking"
  | "wallet"
  | "cod";

export type FulfilmentState =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentState =
  | "unpaid"
  | "pending"
  | "authorized"
  | "captured"
  | "failed"
  | "cod_due"
  | "cod_collected"
  | "refund_initiated"
  | "refunded";

export interface ProductVariant {
  sku: string;
  label: string;
  stock: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  category: string;
  subcategory: string;
  productType: string;
  brand: string;
  audience: string;
  collection: string | null;
  character: string | null;
  pricePaise: number;
  mrpPaise: number;
  currency: "INR";
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  optionName: string | null;
  keywords: string;
  specs: string[];
  variants: ProductVariant[];
  demoOnly: boolean;
}

export interface Department {
  key: string;
  display: string;
  slug: string;
  coverId: string;
  demoProducts: number;
  groups: Record<string, number>;
  approvedScope: string[];
}

export interface PhotoSource {
  id: string;
  image: string;
  provider: string;
  source: string;
  download: string | null;
  providerTerms: string;
  originalSha256: string | null;
  author: string;
  title: string;
  category: string;
  subcategory: string;
  sha256: string;
  bytes: number;
  width: number;
  height: number;
  changes: string;
}

export interface ApprovedConcept {
  id: string;
  name: string;
  department: string;
  type: string;
  audience: string;
  phase: string;
  selection: string;
  collection: string | null;
  character: string | null;
  candidateBrand: string | null;
  demoOnly: boolean;
  publish: boolean;
}

export interface CoverageSummary {
  photos: number;
  departments: Record<string, number>;
  groups: number;
  variants: number;
  uniqueHashes: number;
  totalImageBytes: number;
  largestImageBytes: number;
  longSideAtMost256: number;
  providers: Record<string, number>;
}

export interface CartLine {
  productId: string;
  sku: string;
  quantity: number;
}

export interface PricedItem {
  productId: string;
  sku: string;
  title: string;
  variantLabel: string;
  category: string;
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  pricePaise: number;
  mrpPaise: number;
  quantity: number;
  stock: number;
  isSensitive: boolean;
}

export interface CouponEvaluation {
  code: string;
  label: string;
  description: string;
  eligible: boolean;
  discountPaise: number;
  shortfallPaise: number;
  reason: string;
  scopedDepartment: string | null;
}

export interface PriceQuote {
  mrpPaise: number;
  subtotalPaise: number;
  itemSavingsPaise: number;
  couponCode: string;
  discountPaise: number;
  shippingPaise: number;
  freeShippingShortfallPaise: number;
  totalPaise: number;
  sportsSubtotalPaise: number;
  computersSubtotalPaise: number;
  evaluations: CouponEvaluation[];
  bestCoupon: CouponEvaluation | null;
}

export interface Address {
  id: string;
  label: "Home" | "Work" | "Other";
  recipient: string;
  phone: string;
  line1: string;
  line2?: string;
  locality: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault: boolean;
}

export interface DeliveryZone {
  pinCode: string;
  city: string;
  state: string;
  codEligible: boolean;
  etaDaysMin: number;
  etaDaysMax: number;
  note?: string;
}

export interface OrderLineSnapshot {
  productId: string;
  sku: string;
  title: string;
  variantLabel: string;
  category: string;
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  unitPricePaise: number;
  unitMrpPaise: number;
  quantity: number;
  lineTotalPaise: number;
  isSensitive: boolean;
}

export interface OrderTimelineEvent {
  at: string;
  eventType: string;
  message: string;
  actor: "customer" | "system" | "admin";
}

export interface Order {
  id: string;
  orderRef: string;
  mode: PaymentMode;
  idempotencyKey: string;
  paymentMethod: PaymentMethod;
  fulfilmentState: FulfilmentState;
  paymentState: PaymentState;
  mrpPaise: number;
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  couponCode: string;
  lines: OrderLineSnapshot[];
  addressSnapshot: Address;
  etaText: string;
  timeline: OrderTimelineEvent[];
  createdAt: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  simulatedLabel: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderRef: string;
  sku: string;
  title: string;
  reason: string;
  status:
    | "requested"
    | "approved"
    | "rejected"
    | "refund_initiated"
    | "refund_completed";
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  orderId: string;
  authorLabel: string;
  rating: number;
  title: string;
  body: string;
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupportCase {
  id: string;
  orderRef: string | null;
  subject: string;
  message: string;
  status: "open" | "in_review" | "resolved";
  createdAt: string;
}

export interface AdminAuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface SizeProfile {
  unit: "cm" | "in";
  apparelSize: string;
  footwearUk: string;
  kidsAge: string;
}

export interface KitDefinition {
  id: string;
  name: string;
  tagline: string;
  productIds: string[];
}
