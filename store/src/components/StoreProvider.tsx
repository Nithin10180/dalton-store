"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MAX_QTY_PER_SKU, calculateQuote, isSensitiveProduct } from "@/lib/pricing";
import { appendRewardEntrySafe, calculateEarnedPoints } from "@/lib/rewards";
import { DEFAULT_CITY, DEFAULT_DELIVERY_PIN, lookupDeliveryZone, formatEtaText } from "@/lib/serviceability";
import type {
  GiftOptions,
  NamedWishlist,
  NotificationPrefs,
  ProductAlert,
  ProductQuestion,
  ReviewVoteMap,
  RewardEntry,
  SavedCustomKit,
  StoreNotification,
} from "@/lib/store-v3-types";
import type {
  Address,
  AdminAuditEntry,
  CartLine,
  Order,
  PaymentMethod,
  PaymentMode,
  PaymentState,
  PricedItem,
  ReturnRequest,
  Review,
  SizeProfile,
  SupportCase,
} from "@/lib/types";

const STORAGE_KEY = "dalton.store.v2";

export interface CheckoutDraft {
  addressId: string;
  paymentMethod: PaymentMethod;
  notes: string;
  idempotencyKey: string;
}

export interface StorePreferences {
  discreetDisplay: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  sizeProfile: SizeProfile;
}

export interface AdminProductOverride {
  pricePaise?: number;
  stockBySku?: Record<string, number>;
  archived?: boolean;
}

export interface PersistedStoreState {
  cart: CartLine[];
  coupon: string;
  buyNow: CartLine[] | null;
  buyNowCoupon: string;
  saved: string[];
  recentlyViewed: string[];
  compareIds: string[];
  deliveryPin: string;
  deliveryCity: string;
  addresses: Address[];
  orders: Order[];
  submittedKeys: Record<string, string>; // idempotencyKey -> orderId
  returns: ReturnRequest[];
  reviews: Review[];
  cases: SupportCase[];
  adminOverrides: Record<string, AdminProductOverride>;
  disabledCoupons: string[];
  auditLog: AdminAuditEntry[];
  preferences: StorePreferences;
  checkoutDraft: CheckoutDraft;
  // V3 extensions (all persisted cleanly in localStorage for demo mode)
  notifications: StoreNotification[];
  notificationPrefs: NotificationPrefs;
  rewardLedger: RewardEntry[];
  namedWishlists: NamedWishlist[];
  productAlerts: ProductAlert[];
  productQuestions: ProductQuestion[];
  reviewHelpfulVotes: ReviewVoteMap;
  savedCustomKits: SavedCustomKit[];
  deselectedCartSkus: string[]; // empty => all selected by default
  giftOptions: GiftOptions;
  searchHistory: string[];
  // V3.2 extensions
  applyRewardsInCart: boolean;
  priceHistory: Record<string, { at: string; pricePaise: number; note: string }[]>;
}

export interface CatalogIndexItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  subcategory: string;
  brand: string;
  audience: string;
  pricePaise: number;
  mrpPaise: number;
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  optionName: string | null;
  variants: { sku: string; label: string; stock: number }[];
}

export interface ToastMessage {
  id: string;
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const DEFAULT_ADDRESS: Address = {
  id: "addr-demo-blr",
  label: "Home",
  recipient: "Demo Customer",
  phone: "9845012345",
  line1: "12 Example Road",
  line2: "Near Demo Park",
  locality: "HSR Layout",
  landmark: "Opposite Sample Library",
  city: "Bengaluru",
  state: "Karnataka",
  pinCode: DEFAULT_DELIVERY_PIN,
  isDefault: true,
};

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function createInitialState(): PersistedStoreState {
  return {
    cart: [],
    coupon: "",
    buyNow: null,
    buyNowCoupon: "",
    saved: [],
    recentlyViewed: [],
    compareIds: [],
    deliveryPin: DEFAULT_DELIVERY_PIN,
    deliveryCity: DEFAULT_CITY,
    addresses: [DEFAULT_ADDRESS],
    orders: [],
    submittedKeys: {},
    returns: [],
    reviews: [],
    cases: [],
    adminOverrides: {},
    disabledCoupons: [],
    auditLog: [],
    preferences: {
      discreetDisplay: false,
      largeText: false,
      reducedMotion: false,
      sizeProfile: {
        unit: "cm",
        apparelSize: "",
        footwearUk: "",
        kidsAge: "",
      },
    },
    checkoutDraft: {
      addressId: DEFAULT_ADDRESS.id,
      paymentMethod: "upi",
      notes: "",
      idempotencyKey: makeId("idem"),
    },
    notifications: [],
    notificationPrefs: {
      orders: true,
      offers: true,
      alerts: true,
      support: true,
    },
    rewardLedger: [],
    namedWishlists: [],
    productAlerts: [],
    productQuestions: [],
    reviewHelpfulVotes: {},
    savedCustomKits: [],
    deselectedCartSkus: [],
    giftOptions: {
      enabled: false,
      message: "",
      deliveryPreference: "standard",
    },
    searchHistory: [],
    applyRewardsInCart: false,
    priceHistory: {},
  };
}

interface StoreContextValue {
  hydrated: boolean;
  paymentMode: PaymentMode;
  state: PersistedStoreState;
  catalogMap: Map<string, CatalogIndexItem>;
  cartCount: number;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (text: string, undo?: { label: string; action: () => void }) => void;
  // Variant modal control
  variantModalProduct: CatalogIndexItem | null;
  openVariantModal: (product: CatalogIndexItem) => void;
  closeVariantModal: () => void;
  // Pin modal control
  pinModalOpen: boolean;
  openPinModal: () => void;
  closePinModal: () => void;
  // Categories drawer control (shared between header and mobile bottom bar)
  categoriesDrawerOpen: boolean;
  setCategoriesDrawerOpen: (open: boolean) => void;
  // Derived helpers
  getEffectivePrice: (product: CatalogIndexItem) => number;
  getEffectiveStock: (productId: string, sku: string, fallback: number) => number;
  isArchived: (productId: string) => boolean;
  resolvePricedItems: (lines: CartLine[]) => PricedItem[];
  disabledCouponSet: Set<string>;
  // Actions
  setDeliveryPin: (pinCode: string) => { ok: boolean; message: string };
  toggleSaved: (productId: string) => void;
  recordRecentlyViewed: (productId: string) => void;
  clearRecentlyViewed: () => void;
  toggleCompare: (product: CatalogIndexItem) => { ok: boolean; message: string };
  clearCompare: () => void;
  setCompareList: (ids: string[]) => void;
  addToCart: (productId: string, sku: string, qty?: number) => { added: number; message: string };
  addManyToCart: (lines: CartLine[]) => { ok: boolean; message: string; undoLines: CartLine[] };
  updateCartQty: (sku: string, qty: number) => void;
  changeCartVariant: (oldSku: string, newSku: string, productId: string) => void;
  removeFromCart: (sku: string) => void;
  saveCartLineForLater: (sku: string, productId: string) => void;
  startBuyNow: (productId: string, sku: string, qty?: number) => void;
  clearBuyNow: () => void;
  setCoupon: (code: string, isBuyNow?: boolean) => void;
  // Addresses & draft
  saveAddress: (addr: Omit<Address, "id"> & { id?: string }) => Address;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  updateCheckoutDraft: (patch: Partial<CheckoutDraft>) => void;
  rotateIdempotencyKey: () => void;
  // Orders
  placeDemoOrder: (params: {
    intent: "cart" | "buy_now";
    address: Address;
    paymentMethod: PaymentMethod;
    outcome: "captured" | "pending" | "cod_due";
    idempotencyKey: string;
  }) => { order: Order | null; error?: string; replayed?: boolean };
  settlePendingDemoOrder: (orderId: string, newState: PaymentState) => void;
  cancelDemoOrder: (orderId: string, reason: string) => void;
  requestDemoReturn: (orderId: string, sku: string, title: string, reason: string) => void;
  advanceDemoReturn: (returnId: string, status: ReturnRequest["status"]) => void;
  reorderFromOrder: (orderId: string) => { limited: boolean; missing: number; addedCount: number };
  // Reviews & support
  upsertReview: (input: Omit<Review, "id" | "createdAt" | "updatedAt" | "hidden"> & { id?: string }) => void;
  deleteReview: (id: string) => void;
  toggleHideReview: (id: string) => void;
  createSupportCase: (orderRef: string | null, subject: string, message: string) => SupportCase;
  // Preferences
  updatePreferences: (patch: Partial<StorePreferences>) => void;
  // Demo admin (strictly local only)
  adminUpdateProduct: (productId: string, patch: { pricePaise?: number; archived?: boolean; stockBySku?: Record<string, number> }, summary: string) => void;
  adminToggleCoupon: (code: string, active: boolean) => void;
  adminTransitionOrder: (orderId: string, fulfilmentState: Order["fulfilmentState"], paymentState?: PaymentState, note?: string) => void;
  resetAllDemoData: () => void;
  // V3 actions
  clearAcknowledgedGuestData: (acknowledgedSkus: string[], acknowledgedSavedIds: string[]) => void;
  addNotification: (input: Omit<StoreNotification, "id" | "read" | "createdAt">) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  redeemDemoRewardPoints: (points: number, reason: string) => { ok: boolean; message: string };
  createNamedWishlist: (name: string) => NamedWishlist;
  deleteNamedWishlist: (id: string) => void;
  toggleProductInWishlist: (wishlistId: string, productId: string) => void;
  toggleProductAlert: (productId: string, kind: "price_drop" | "restock", targetPricePaise?: number) => void;
  askProductQuestion: (productId: string, question: string) => void;
  voteReviewHelpful: (reviewId: string) => void;
  saveCustomKit: (input: Omit<SavedCustomKit, "id" | "createdAt">) => SavedCustomKit;
  deleteCustomKit: (id: string) => void;
  toggleCartSkuSelected: (sku: string) => void;
  setAllCartSkusSelected: (selected: boolean) => void;
  updateGiftOptions: (patch: Partial<GiftOptions>) => void;
  recordSearchQuery: (query: string) => void;
  clearSearchHistory: () => void;
  setApplyRewardsInCart: (enabled: boolean) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  catalogIndex,
  paymentMode,
}: {
  children: React.ReactNode;
  catalogIndex: CatalogIndexItem[];
  paymentMode: PaymentMode;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedStoreState>(createInitialState);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [variantModalProduct, setVariantModalProduct] =
    useState<CatalogIndexItem | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [categoriesDrawerOpen, setCategoriesDrawerOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const catalogMap = useMemo(() => {
    const map = new Map<string, CatalogIndexItem>();
    for (const item of catalogIndex) map.set(item.id, item);
    return map;
  }, [catalogIndex]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedStoreState>;
        const base = createInitialState();
        setState({
          ...base,
          ...parsed,
          preferences: {
            ...base.preferences,
            ...(parsed.preferences ?? {}),
            sizeProfile: {
              ...base.preferences.sizeProfile,
              ...(parsed.preferences?.sizeProfile ?? {}),
            },
          },
          checkoutDraft: {
            ...base.checkoutDraft,
            ...(parsed.checkoutDraft ?? {}),
          },
          addresses:
            Array.isArray(parsed.addresses) && parsed.addresses.length > 0
              ? parsed.addresses
              : base.addresses,
        });
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota failures
    }
  }, [state, hydrated]);

  // Apply accessibility classes globally
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dalton-large-text", state.preferences.largeText);
    root.classList.toggle("dalton-reduced-motion", state.preferences.reducedMotion);
  }, [state.preferences.largeText, state.preferences.reducedMotion]);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (text: string, undo?: { label: string; action: () => void }) => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({
        id: makeId("toast"),
        text,
        undoLabel: undo?.label,
        onUndo: undo?.action,
      });
      toastTimer.current = setTimeout(() => setToast(null), 4200);
    },
    []
  );

  const getEffectivePrice = useCallback(
    (product: CatalogIndexItem) =>
      state.adminOverrides[product.id]?.pricePaise ?? product.pricePaise,
    [state.adminOverrides]
  );

  const getEffectiveStock = useCallback(
    (productId: string, sku: string, fallback: number) => {
      const override = state.adminOverrides[productId]?.stockBySku?.[sku];
      return typeof override === "number" ? Math.max(0, override) : fallback;
    },
    [state.adminOverrides]
  );

  const isArchived = useCallback(
    (productId: string) => Boolean(state.adminOverrides[productId]?.archived),
    [state.adminOverrides]
  );

  const disabledCouponSet = useMemo(
    () => new Set(state.disabledCoupons),
    [state.disabledCoupons]
  );

  const resolvePricedItems = useCallback(
    (lines: CartLine[]): PricedItem[] => {
      const out: PricedItem[] = [];
      for (const line of lines) {
        const p = catalogMap.get(line.productId);
        if (!p) continue;
        const v = p.variants.find((x) => x.sku === line.sku);
        if (!v) continue;
        out.push({
          productId: p.id,
          sku: v.sku,
          title: p.title,
          variantLabel: v.label,
          category: p.category,
          image: p.image,
          imageAlt: p.imageAlt,
          width: p.width,
          height: p.height,
          pricePaise: getEffectivePrice(p),
          mrpPaise: Math.max(p.mrpPaise, getEffectivePrice(p)),
          quantity: line.quantity,
          stock: getEffectiveStock(p.id, v.sku, v.stock),
          isSensitive: isSensitiveProduct(p),
        });
      }
      return out;
    },
    [catalogMap, getEffectivePrice, getEffectiveStock]
  );

  const cartCount = useMemo(
    () => state.cart.reduce((sum, x) => sum + x.quantity, 0),
    [state.cart]
  );

  const setDeliveryPin = useCallback(
    (pinCode: string) => {
      const result = lookupDeliveryZone(pinCode);
      if (!result.validFormat) return { ok: false, message: result.message };
      setState((prev) => ({
        ...prev,
        deliveryPin: pinCode.trim(),
        deliveryCity: result.zone?.city ?? "Other PIN",
      }));
      showToast(
        result.serviceable
          ? `Delivery updated to ${result.zone?.city} (${pinCode.trim()})`
          : `PIN ${pinCode.trim()} saved — outside example delivery zones`
      );
      return { ok: true, message: result.message };
    },
    [showToast]
  );

  const toggleSaved = useCallback(
    (productId: string) => {
      setState((prev) => {
        const exists = prev.saved.includes(productId);
        const nextSaved = exists
          ? prev.saved.filter((id) => id !== productId)
          : [productId, ...prev.saved];
        return { ...prev, saved: nextSaved };
      });
      const wasSaved = state.saved.includes(productId);
      const p = catalogMap.get(productId);
      const label =
        state.preferences.discreetDisplay && p && isSensitiveProduct(p)
          ? "Item"
          : (p?.title ?? "Item");
      showToast(wasSaved ? `Removed ${label} from saved` : `Saved ${label}`);
    },
    [catalogMap, showToast, state.preferences.discreetDisplay, state.saved]
  );

  const recordRecentlyViewed = useCallback((productId: string) => {
    setState((prev) => {
      if (prev.recentlyViewed[0] === productId) return prev;
      const next = [
        productId,
        ...prev.recentlyViewed.filter((id) => id !== productId),
      ].slice(0, 12);
      return { ...prev, recentlyViewed: next };
    });
  }, []);

  const clearRecentlyViewed = useCallback(() => {
    setState((prev) => ({ ...prev, recentlyViewed: [] }));
    showToast("Cleared recently viewed products");
  }, [showToast]);

  const toggleCompare = useCallback(
    (product: CatalogIndexItem) => {
      let result = { ok: true, message: "Updated compare list" };
      setState((prev) => {
        if (prev.compareIds.includes(product.id)) {
          result = { ok: true, message: `Removed ${product.title} from Compare` };
          return {
            ...prev,
            compareIds: prev.compareIds.filter((id) => id !== product.id),
          };
        }
        if (prev.compareIds.length >= 3) {
          result = { ok: false, message: "Compare holds up to 3 items. Remove one first." };
          return prev;
        }
        const firstId = prev.compareIds[0];
        if (firstId) {
          const first = catalogMap.get(firstId);
          if (first && first.category !== product.category) {
            result = {
              ok: false,
              message: `Compare keeps items in one department (${first.category}). Clear Compare to switch.`,
            };
            return prev;
          }
        }
        result = { ok: true, message: `Added ${product.title} to Compare` };
        return { ...prev, compareIds: [...prev.compareIds, product.id] };
      });
      showToast(result.message);
      return result;
    },
    [catalogMap, showToast]
  );

  const clearCompare = useCallback(() => {
    setState((prev) => ({ ...prev, compareIds: [] }));
    showToast("Cleared comparison list");
  }, [showToast]);

  const setCompareList = useCallback((ids: string[]) => {
    setState((prev) => ({ ...prev, compareIds: [...new Set(ids)].slice(0, 3) }));
  }, []);

  const addToCart = useCallback(
    (productId: string, sku: string, qty = 1) => {
      const p = catalogMap.get(productId);
      const v = p?.variants.find((x) => x.sku === sku);
      if (!p || !v || isArchived(productId)) {
        return { added: 0, message: "Product unavailable." };
      }
      const stock = getEffectiveStock(productId, sku, v.stock);
      const maxAllowed = Math.min(stock, MAX_QTY_PER_SKU);
      if (maxAllowed <= 0) {
        showToast("This option is out of demo stock.");
        return { added: 0, message: "Out of stock." };
      }

      const existingQty =
        state.cart.find((l) => l.sku === sku)?.quantity ?? 0;
      const added = Math.min(qty, Math.max(0, maxAllowed - existingQty));
      if (added > 0) {
        setState((prev) => {
          const existing = prev.cart.find((l) => l.sku === sku);
          const curQty = existing?.quantity ?? 0;
          const delta = Math.min(qty, Math.max(0, maxAllowed - curQty));
          if (delta <= 0) return prev;
          const nextCart = existing
            ? prev.cart.map((l) =>
                l.sku === sku ? { ...l, quantity: l.quantity + delta } : l
              )
            : [...prev.cart, { productId, sku, quantity: delta }];
          return { ...prev, cart: nextCart };
        });
      }

      const msg =
        added > 0
          ? `Added ${added} to cart`
          : `Reached limit (${maxAllowed} max for this option)`;
      showToast(msg);
      return { added, message: msg };
    },
    [catalogMap, getEffectiveStock, isArchived, showToast, state.cart]
  );

  const addManyToCart = useCallback(
    (lines: CartLine[]) => {
      // Atomic validation before mutation
      const snapshotCart = [...state.cart];
      for (const line of lines) {
        const p = catalogMap.get(line.productId);
        const v = p?.variants.find((x) => x.sku === line.sku);
        if (!p || !v || isArchived(line.productId)) {
          return {
            ok: false,
            message: `${p?.title ?? line.productId} is unavailable.`,
            undoLines: [],
          };
        }
        const stock = getEffectiveStock(line.productId, line.sku, v.stock);
        const maxAllowed = Math.min(stock, MAX_QTY_PER_SKU);
        const existingQty =
          snapshotCart.find((l) => l.sku === line.sku)?.quantity ?? 0;
        if (existingQty + line.quantity > maxAllowed) {
          return {
            ok: false,
            message: `${p.title} (${v.label}) exceeds available limit (${maxAllowed}). Deselect it and try again.`,
            undoLines: [],
          };
        }
      }

      setState((prev) => {
        const next = [...prev.cart];
        for (const line of lines) {
          const idx = next.findIndex((l) => l.sku === line.sku);
          if (idx >= 0) {
            const cur = next[idx];
            if (cur) {
              next[idx] = { ...cur, quantity: cur.quantity + line.quantity };
            }
          } else {
            next.push({ ...line });
          }
        }
        return { ...prev, cart: next };
      });

      showToast(`Added ${lines.length} kit items to cart`, {
        label: "Undo",
        action: () => setState((prev) => ({ ...prev, cart: snapshotCart })),
      });
      return {
        ok: true,
        message: "Kit added to cart.",
        undoLines: snapshotCart,
      };
    },
    [catalogMap, getEffectiveStock, isArchived, showToast, state.cart]
  );

  const updateCartQty = useCallback(
    (sku: string, qty: number) => {
      setState((prev) => {
        const line = prev.cart.find((l) => l.sku === sku);
        if (!line) return prev;
        const p = catalogMap.get(line.productId);
        const v = p?.variants.find((x) => x.sku === sku);
        if (!p || !v) return prev;
        const max = Math.min(
          getEffectiveStock(line.productId, sku, v.stock),
          MAX_QTY_PER_SKU
        );
        const clamped = Math.max(1, Math.min(max, qty));
        return {
          ...prev,
          cart: prev.cart.map((l) =>
            l.sku === sku ? { ...l, quantity: clamped } : l
          ),
        };
      });
    },
    [catalogMap, getEffectiveStock]
  );

  const changeCartVariant = useCallback(
    (oldSku: string, newSku: string, productId: string) => {
      if (oldSku === newSku) return;
      setState((prev) => {
        const oldLine = prev.cart.find((l) => l.sku === oldSku);
        if (!oldLine) return prev;
        const p = catalogMap.get(productId);
        const v = p?.variants.find((x) => x.sku === newSku);
        if (!p || !v) return prev;
        const max = Math.min(
          getEffectiveStock(productId, newSku, v.stock),
          MAX_QTY_PER_SKU
        );
        const existingTarget = prev.cart.find((l) => l.sku === newSku);
        const withoutOld = prev.cart.filter((l) => l.sku !== oldSku);
        if (existingTarget) {
          return {
            ...prev,
            cart: withoutOld.map((l) =>
              l.sku === newSku
                ? { ...l, quantity: Math.min(max, l.quantity + oldLine.quantity) }
                : l
            ),
          };
        }
        return {
          ...prev,
          cart: [
            ...withoutOld,
            { productId, sku: newSku, quantity: Math.min(max, oldLine.quantity) },
          ],
        };
      });
    },
    [catalogMap, getEffectiveStock]
  );

  const removeFromCart = useCallback(
    (sku: string) => {
      const prevCart = [...state.cart];
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((l) => l.sku !== sku),
      }));
      showToast("Removed item from cart", {
        label: "Undo",
        action: () => setState((prev) => ({ ...prev, cart: prevCart })),
      });
    },
    [showToast, state.cart]
  );

  const saveCartLineForLater = useCallback(
    (sku: string, productId: string) => {
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((l) => l.sku !== sku),
        saved: prev.saved.includes(productId)
          ? prev.saved
          : [productId, ...prev.saved],
      }));
      showToast("Moved to Saved items");
    },
    [showToast]
  );

  const startBuyNow = useCallback((productId: string, sku: string, qty = 1) => {
    setState((prev) => ({
      ...prev,
      buyNow: [{ productId, sku, quantity: Math.max(1, Math.min(MAX_QTY_PER_SKU, qty)) }],
      buyNowCoupon: "",
      checkoutDraft: {
        ...prev.checkoutDraft,
        idempotencyKey: makeId("idem"),
      },
    }));
  }, []);

  const clearBuyNow = useCallback(() => {
    setState((prev) => ({ ...prev, buyNow: null, buyNowCoupon: "" }));
  }, []);

  const setCoupon = useCallback((code: string, isBuyNow = false) => {
    const clean = code.trim().toUpperCase();
    setState((prev) =>
      isBuyNow ? { ...prev, buyNowCoupon: clean } : { ...prev, coupon: clean }
    );
  }, []);

  const saveAddress = useCallback((input: Omit<Address, "id"> & { id?: string }) => {
    const id = input.id ?? makeId("addr");
    const saved: Address = { ...input, id };
    setState((prev) => {
      const exists = prev.addresses.some((a) => a.id === id);
      let next = exists
        ? prev.addresses.map((a) => (a.id === id ? saved : a))
        : [...prev.addresses, saved];
      if (saved.isDefault || next.length === 1) {
        next = next.map((a) => ({ ...a, isDefault: a.id === id }));
      }
      return {
        ...prev,
        addresses: next,
        deliveryPin: saved.isDefault ? saved.pinCode : prev.deliveryPin,
        deliveryCity: saved.isDefault ? saved.city : prev.deliveryCity,
        checkoutDraft: { ...prev.checkoutDraft, addressId: id },
      };
    });
    return saved;
  }, []);

  const deleteAddress = useCallback((id: string) => {
    setState((prev) => {
      const remaining = prev.addresses.filter((a) => a.id !== id);
      if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
        const first = remaining[0];
        if (first) remaining[0] = { ...first, isDefault: true };
      }
      return { ...prev, addresses: remaining };
    });
  }, []);

  const setDefaultAddress = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.addresses.find((a) => a.id === id);
      return {
        ...prev,
        addresses: prev.addresses.map((a) => ({ ...a, isDefault: a.id === id })),
        deliveryPin: target?.pinCode ?? prev.deliveryPin,
        deliveryCity: target?.city ?? prev.deliveryCity,
        checkoutDraft: { ...prev.checkoutDraft, addressId: id },
      };
    });
  }, []);

  const updateCheckoutDraft = useCallback((patch: Partial<CheckoutDraft>) => {
    setState((prev) => ({
      ...prev,
      checkoutDraft: { ...prev.checkoutDraft, ...patch },
    }));
  }, []);

  const rotateIdempotencyKey = useCallback(() => {
    setState((prev) => ({
      ...prev,
      checkoutDraft: { ...prev.checkoutDraft, idempotencyKey: makeId("idem") },
    }));
  }, []);

  const placeDemoOrder = useCallback(
    (params: {
      intent: "cart" | "buy_now";
      address: Address;
      paymentMethod: PaymentMethod;
      outcome: "captured" | "pending" | "cod_due";
      idempotencyKey: string;
    }) => {
      // Idempotency guard prevents duplicate orders on double-click or resize
      const existingId = state.submittedKeys[params.idempotencyKey];
      if (existingId) {
        const found = state.orders.find((o) => o.id === existingId);
        if (found) return { order: found, replayed: true };
      }

      const sourceLines = params.intent === "buy_now" ? state.buyNow ?? [] : state.cart;
      if (sourceLines.length === 0) {
        return { order: null, error: "Your basket is empty. Add an item before checkout." };
      }

      const priced = resolvePricedItems(sourceLines);
      if (priced.length === 0) {
        return { order: null, error: "Selected items are unavailable." };
      }

      for (const item of priced) {
        if (item.stock < item.quantity) {
          return {
            order: null,
            error: `Insufficient demo stock for ${item.title} (${item.variantLabel}).`,
          };
        }
      }

      const zoneCheck = lookupDeliveryZone(params.address.pinCode);
      if (!zoneCheck.serviceable || !zoneCheck.zone) {
        return { order: null, error: zoneCheck.message };
      }

      const chosenCoupon =
        params.intent === "buy_now" ? state.buyNowCoupon : state.coupon;
      const quote = calculateQuote(priced, chosenCoupon, disabledCouponSet);
      const now = new Date().toISOString();
      const orderId = makeId("ord");
      const orderRef = `DLT-${String(state.orders.length + 1).padStart(5, "0")}`;

      const fulfilmentState: Order["fulfilmentState"] =
        params.outcome === "pending" ? "pending" : "confirmed";

      const newOrder: Order = {
        id: orderId,
        orderRef,
        mode: "demo",
        idempotencyKey: params.idempotencyKey,
        paymentMethod: params.paymentMethod,
        fulfilmentState,
        paymentState: params.outcome,
        mrpPaise: quote.mrpPaise,
        subtotalPaise: quote.subtotalPaise,
        discountPaise: quote.discountPaise,
        shippingPaise: quote.shippingPaise,
        totalPaise: quote.totalPaise,
        couponCode: quote.couponCode,
        lines: priced.map((i) => ({
          productId: i.productId,
          sku: i.sku,
          title: i.title,
          variantLabel: i.variantLabel,
          category: i.category,
          image: i.image,
          imageAlt: i.imageAlt,
          width: i.width,
          height: i.height,
          unitPricePaise: i.pricePaise,
          unitMrpPaise: i.mrpPaise,
          quantity: i.quantity,
          lineTotalPaise: i.pricePaise * i.quantity,
          isSensitive: i.isSensitive,
        })),
        addressSnapshot: { ...params.address },
        etaText: formatEtaText(zoneCheck.zone),
        timeline: [
          {
            at: now,
            eventType:
              params.outcome === "cod_due"
                ? "order_confirmed_cod"
                : params.outcome === "pending"
                  ? "payment_pending"
                  : "payment_simulated_success",
            message:
              params.outcome === "cod_due"
                ? "Demo order confirmed — cash on delivery payment due."
                : params.outcome === "pending"
                  ? "Simulated payment pending confirmation. Use Refresh Status or complete simulation."
                  : "Simulated payment succeeded — no real funds moved.",
            actor: "customer",
          },
        ],
        createdAt: now,
        simulatedLabel: "Simulated Demo Order • No real money or shipping",
      };

      setState((prev) => {
        const nextOverrides = { ...prev.adminOverrides };
        for (const item of priced) {
          const cur = nextOverrides[item.productId] ?? {};
          const nextStockBySku = { ...(cur.stockBySku ?? {}) };
          nextStockBySku[item.sku] = Math.max(0, item.stock - item.quantity);
          nextOverrides[item.productId] = { ...cur, stockBySku: nextStockBySku };
        }
        const earned =
          params.outcome === "captured"
            ? calculateEarnedPoints(quote.totalPaise)
            : 0;
        const rewardUpdate =
          earned > 0
            ? appendRewardEntrySafe(prev.rewardLedger, {
                id: makeId("rwd"),
                eventKey: `order-earn:${orderId}`,
                pointsDelta: earned,
                reason: `Earned on demo order ${orderRef}`,
                orderRef,
                createdAt: now,
              })
            : { ledger: prev.rewardLedger, applied: false };

        const notif: StoreNotification = {
          id: makeId("ntf"),
          category: params.outcome === "pending" ? "payment" : "order",
          title:
            params.outcome === "cod_due"
              ? `Order ${orderRef} placed (COD due)`
              : params.outcome === "pending"
                ? `Payment pending for ${orderRef}`
                : `Order ${orderRef} confirmed`,
          body: `${priced.length} item(s) · ${newOrder.etaText}${earned > 0 ? ` · +${earned} DALTON Rewards pts` : ""}`,
          href: `/orders/${orderId}`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          orders: [newOrder, ...prev.orders],
          submittedKeys: {
            ...prev.submittedKeys,
            [params.idempotencyKey]: orderId,
          },
          adminOverrides: nextOverrides,
          rewardLedger: rewardUpdate.ledger,
          notifications: prev.notificationPrefs.orders
            ? [notif, ...prev.notifications].slice(0, 60)
            : prev.notifications,
          // Keep Buy Now isolated from the regular cart!
          cart: params.intent === "cart" ? [] : prev.cart,
          coupon: params.intent === "cart" ? "" : prev.coupon,
          deselectedCartSkus: params.intent === "cart" ? [] : prev.deselectedCartSkus,
          buyNow: params.intent === "buy_now" ? null : prev.buyNow,
          buyNowCoupon: params.intent === "buy_now" ? "" : prev.buyNowCoupon,
          checkoutDraft: {
            ...prev.checkoutDraft,
            idempotencyKey: makeId("idem"),
          },
        };
      });

      return { order: newOrder };
    },
    [
      disabledCouponSet,
      resolvePricedItems,
      state.buyNow,
      state.buyNowCoupon,
      state.cart,
      state.coupon,
      state.orders,
      state.submittedKeys,
    ]
  );

  const settlePendingDemoOrder = useCallback(
    (orderId: string, newState: PaymentState) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          // Never downgrade captured order
          if (o.paymentState === "captured" && newState === "failed") return o;
          return {
            ...o,
            paymentState: newState,
            fulfilmentState:
              newState === "captured" ? "confirmed" : o.fulfilmentState,
            timeline: [
              ...o.timeline,
              {
                at: now,
                eventType: `payment_${newState}`,
                message:
                  newState === "captured"
                    ? "Simulated payment confirmed after pending check."
                    : `Simulated payment status updated to ${newState}.`,
                actor: "system",
              },
            ],
          };
        }),
      }));
    },
    []
  );

  const cancelDemoOrder = useCallback(
    (orderId: string, reason: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target || target.fulfilmentState === "cancelled") return prev;
        if (["shipped", "out_for_delivery", "delivered"].includes(target.fulfilmentState)) {
          return prev;
        }
        const nextOverrides = { ...prev.adminOverrides };
        for (const line of target.lines) {
          const base = catalogMap.get(line.productId);
          const v = base?.variants.find((x) => x.sku === line.sku);
          const currentStock =
            nextOverrides[line.productId]?.stockBySku?.[line.sku] ?? v?.stock ?? 0;
          const cur = nextOverrides[line.productId] ?? {};
          nextOverrides[line.productId] = {
            ...cur,
            stockBySku: {
              ...(cur.stockBySku ?? {}),
              [line.sku]: currentStock + line.quantity,
            },
          };
        }
        return {
          ...prev,
          adminOverrides: nextOverrides,
          orders: prev.orders.map((o) =>
            o.id !== orderId
              ? o
              : {
                  ...o,
                  fulfilmentState: "cancelled",
                  paymentState:
                    o.paymentState === "captured"
                      ? "refunded"
                      : o.paymentState === "cod_due"
                        ? "unpaid"
                        : o.paymentState,
                  timeline: [
                    ...o.timeline,
                    {
                      at: now,
                      eventType: "order_cancelled",
                      message:
                        o.paymentState === "captured"
                          ? `Cancelled (${reason}). Simulated refund recorded.`
                          : `Cancelled (${reason}). No funds charged.`,
                      actor: "customer",
                    },
                  ],
                }
          ),
        };
      });
      showToast("Demo order cancelled");
    },
    [catalogMap, showToast]
  );

  const requestDemoReturn = useCallback(
    (orderId: string, sku: string, title: string, reason: string) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order || order.fulfilmentState !== "delivered") return;
      const now = new Date().toISOString();
      const req: ReturnRequest = {
        id: makeId("ret"),
        orderId,
        orderRef: order.orderRef,
        sku,
        title,
        reason,
        status: "requested",
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        returns: [req, ...prev.returns],
        orders: prev.orders.map((o) =>
          o.id !== orderId
            ? o
            : {
                ...o,
                timeline: [
                  ...o.timeline,
                  {
                    at: now,
                    eventType: "return_requested",
                    message: `Return requested for ${title}: ${reason} (simulated).`,
                    actor: "customer",
                  },
                ],
              }
        ),
      }));
      showToast("Simulated return request submitted");
    },
    [showToast, state.orders]
  );

  const advanceDemoReturn = useCallback(
    (returnId: string, status: ReturnRequest["status"]) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        returns: prev.returns.map((r) =>
          r.id === returnId ? { ...r, status, updatedAt: now } : r
        ),
        auditLog: [
          {
            id: makeId("aud"),
            at: now,
            actor: "Demo Admin",
            action: `return_${status}`,
            entityType: "return",
            entityId: returnId,
            summary: `Updated demo return status to ${status}`,
          },
          ...prev.auditLog,
        ],
      }));
    },
    []
  );

  const reorderFromOrder = useCallback(
    (orderId: string) => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { limited: false, missing: 0, addedCount: 0 };
      let limited = false;
      let missing = 0;
      let addedCount = 0;

      setState((prev) => {
        const nextCart = [...prev.cart];
        for (const line of order.lines) {
          const p = catalogMap.get(line.productId);
          const v = p?.variants.find((x) => x.sku === line.sku);
          if (!p || !v || prev.adminOverrides[line.productId]?.archived) {
            missing++;
            continue;
          }
          const stock =
            prev.adminOverrides[line.productId]?.stockBySku?.[line.sku] ??
            v.stock;
          const max = Math.min(stock, MAX_QTY_PER_SKU);
          const existing = nextCart.find((l) => l.sku === line.sku);
          const curQty = existing?.quantity ?? 0;
          const toAdd = Math.min(line.quantity, Math.max(0, max - curQty));
          if (toAdd < line.quantity) limited = true;
          if (toAdd > 0) {
            addedCount += toAdd;
            if (existing) {
              const idx = nextCart.findIndex((l) => l.sku === line.sku);
              nextCart[idx] = { ...existing, quantity: curQty + toAdd };
            } else {
              nextCart.push({
                productId: line.productId,
                sku: line.sku,
                quantity: toAdd,
              });
            }
          }
        }
        return { ...prev, cart: nextCart, buyNow: null };
      });

      showToast(
        missing || limited
          ? "Added available items (some quantities adjusted for stock)."
          : "Items added back to cart. Review before checkout."
      );
      return { limited, missing, addedCount };
    },
    [catalogMap, showToast, state.orders]
  );

  const upsertReview = useCallback(
    (
      input: Omit<Review, "id" | "createdAt" | "updatedAt" | "hidden"> & {
        id?: string;
      }
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const existing = prev.reviews.find(
          (r) => r.id === input.id || r.productId === input.productId
        );
        if (existing) {
          return {
            ...prev,
            reviews: prev.reviews.map((r) =>
              r.id === existing.id
                ? {
                    ...r,
                    rating: input.rating,
                    title: input.title,
                    body: input.body,
                    updatedAt: now,
                  }
                : r
            ),
          };
        }
        return {
          ...prev,
          reviews: [
            {
              id: makeId("rev"),
              productId: input.productId,
              orderId: input.orderId,
              authorLabel: input.authorLabel,
              rating: input.rating,
              title: input.title,
              body: input.body,
              hidden: false,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.reviews,
          ],
        };
      });
      showToast("Saved demo review");
    },
    [showToast]
  );

  const deleteReview = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== id),
      }));
      showToast("Deleted review");
    },
    [showToast]
  );

  const toggleHideReview = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reviews: prev.reviews.map((r) =>
        r.id === id ? { ...r, hidden: !r.hidden } : r
      ),
    }));
  }, []);

  const createSupportCase = useCallback(
    (orderRef: string | null, subject: string, message: string) => {
      const newCase: SupportCase = {
        id: makeId("case"),
        orderRef,
        subject,
        message,
        status: "open",
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, cases: [newCase, ...prev.cases] }));
      showToast(`Support case ${newCase.id} created (demo)`);
      return newCase;
    },
    [showToast]
  );

  const updatePreferences = useCallback((patch: Partial<StorePreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const adminUpdateProduct = useCallback(
    (
      productId: string,
      patch: {
        pricePaise?: number;
        archived?: boolean;
        stockBySku?: Record<string, number>;
      },
      summary: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const cur = prev.adminOverrides[productId] ?? {};
        const nextPrice =
          patch.pricePaise !== undefined ? Math.max(100, Math.round(patch.pricePaise)) : undefined;
        const nextHistory =
          nextPrice !== undefined
            ? {
                ...prev.priceHistory,
                [productId]: [
                  ...(prev.priceHistory[productId] ?? []),
                  { at: now, pricePaise: nextPrice, note: "Admin demo update" },
                ].slice(-20),
              }
            : prev.priceHistory;
        return {
          ...prev,
          priceHistory: nextHistory,
          adminOverrides: {
            ...prev.adminOverrides,
            [productId]: {
              ...cur,
              ...(nextPrice !== undefined ? { pricePaise: nextPrice } : {}),
              ...(patch.archived !== undefined ? { archived: patch.archived } : {}),
              ...(patch.stockBySku
                ? { stockBySku: { ...(cur.stockBySku ?? {}), ...patch.stockBySku } }
                : {}),
            },
          },
          auditLog: [
            {
              id: makeId("aud"),
              at: now,
              actor: "Demo Admin (local only)",
              action: "product_update",
              entityType: "product",
              entityId: productId,
              summary,
            },
            ...prev.auditLog,
          ],
        };
      });
      showToast(summary);
    },
    [showToast]
  );

  const adminToggleCoupon = useCallback(
    (code: string, active: boolean) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        disabledCoupons: active
          ? prev.disabledCoupons.filter((c) => c !== code)
          : [...new Set([...prev.disabledCoupons, code])],
        auditLog: [
          {
            id: makeId("aud"),
            at: now,
            actor: "Demo Admin (local only)",
            action: active ? "coupon_enable" : "coupon_pause",
            entityType: "coupon",
            entityId: code,
            summary: `${active ? "Enabled" : "Paused"} ${code} in local demo`,
          },
          ...prev.auditLog,
        ],
      }));
      showToast(`${code} ${active ? "enabled" : "paused"}`);
    },
    [showToast]
  );

  const adminTransitionOrder = useCallback(
    (
      orderId: string,
      fulfilmentState: Order["fulfilmentState"],
      paymentState?: PaymentState,
      note?: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id !== orderId
            ? o
            : {
                ...o,
                fulfilmentState,
                paymentState: paymentState ?? o.paymentState,
                timeline: [
                  ...o.timeline,
                  {
                    at: now,
                    eventType: `admin_${fulfilmentState}`,
                    message:
                      note ??
                      `Simulated update: fulfilment → ${fulfilmentState}${paymentState ? `, payment → ${paymentState}` : ""}.`,
                    actor: "admin",
                  },
                ],
              }
        ),
        auditLog: [
          {
            id: makeId("aud"),
            at: now,
            actor: "Demo Admin (local only)",
            action: `order_${fulfilmentState}`,
            entityType: "order",
            entityId: orderId,
            summary: note ?? `Transitioned order to ${fulfilmentState}`,
          },
          ...prev.auditLog,
        ],
      }));
      showToast("Order status updated (simulated)");
    },
    [showToast]
  );

  const resetAllDemoData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(createInitialState());
    showToast("All local demo data reset");
  }, [showToast]);

  const clearAcknowledgedGuestData = useCallback(
    (acknowledgedSkus: string[], acknowledgedSavedIds: string[]) => {
      if (acknowledgedSkus.length === 0 && acknowledgedSavedIds.length === 0) return;
      const skuSet = new Set(acknowledgedSkus);
      const idSet = new Set(acknowledgedSavedIds);
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((l) => !skuSet.has(l.sku)),
        saved: prev.saved.filter((id) => !idSet.has(id)),
      }));
    },
    []
  );

  const addNotification = useCallback(
    (input: Omit<StoreNotification, "id" | "read" | "createdAt">) => {
      setState((prev) => ({
        ...prev,
        notifications: [
          {
            ...input,
            id: makeId("ntf"),
            read: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.notifications,
        ].slice(0, 60),
      }));
    },
    []
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast("All notifications marked read");
  }, [showToast]);

  const deleteNotification = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
  }, []);

  const updateNotificationPrefs = useCallback((patch: Partial<NotificationPrefs>) => {
    setState((prev) => ({
      ...prev,
      notificationPrefs: { ...prev.notificationPrefs, ...patch },
    }));
  }, []);

  const redeemDemoRewardPoints = useCallback(
    (points: number, reason: string) => {
      const clean = Math.floor(points);
      if (clean <= 0) return { ok: false, message: "Enter a positive point amount." };
      const balance = state.rewardLedger.reduce((s, e) => s + e.pointsDelta, 0);
      if (clean > balance) {
        return { ok: false, message: "Not enough demo reward points." };
      }
      const now = new Date().toISOString();
      const entry: RewardEntry = {
        id: makeId("rwd"),
        eventKey: `redeem:${makeId("k")}`,
        pointsDelta: -clean,
        reason: reason.trim() || "Demo voucher redemption preview",
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        rewardLedger: [entry, ...prev.rewardLedger],
        notifications: [
          {
            id: makeId("ntf"),
            category: "rewards" as const,
            title: `Redeemed ${clean} DALTON Rewards pts`,
            body: entry.reason,
            href: "/account#rewards",
            read: false,
            createdAt: now,
          },
          ...prev.notifications,
        ].slice(0, 60),
      }));
      showToast(`Redeemed ${clean} demo reward points`);
      return { ok: true, message: "Redeemed (non-cash demo voucher)." };
    },
    [showToast, state.rewardLedger]
  );

  const createNamedWishlist = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 48) || "Saved list";
      const list: NamedWishlist = {
        id: makeId("wl"),
        name: clean,
        productIds: [],
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        namedWishlists: [list, ...prev.namedWishlists],
      }));
      showToast(`Created list "${clean}"`);
      return list;
    },
    [showToast]
  );

  const deleteNamedWishlist = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        namedWishlists: prev.namedWishlists.filter((w) => w.id !== id),
      }));
      showToast("Deleted wishlist");
    },
    [showToast]
  );

  const toggleProductInWishlist = useCallback(
    (wishlistId: string, productId: string) => {
      setState((prev) => ({
        ...prev,
        namedWishlists: prev.namedWishlists.map((w) => {
          if (w.id !== wishlistId) return w;
          const has = w.productIds.includes(productId);
          return {
            ...w,
            productIds: has
              ? w.productIds.filter((id) => id !== productId)
              : [productId, ...w.productIds],
          };
        }),
      }));
    },
    []
  );

  const toggleProductAlert = useCallback(
    (productId: string, kind: "price_drop" | "restock", targetPricePaise?: number) => {
      const exists = state.productAlerts.some(
        (a) => a.productId === productId && a.kind === kind
      );
      const now = new Date().toISOString();
      setState((prev) => {
        if (prev.productAlerts.some((a) => a.productId === productId && a.kind === kind)) {
          return {
            ...prev,
            productAlerts: prev.productAlerts.filter(
              (a) => !(a.productId === productId && a.kind === kind)
            ),
          };
        }
        return {
          ...prev,
          productAlerts: [
            { id: makeId("alt"), productId, kind, targetPricePaise, createdAt: now },
            ...prev.productAlerts,
          ],
        };
      });
      showToast(
        exists
          ? `Removed ${kind === "price_drop" ? "price-drop" : "back-in-stock"} alert`
          : `${kind === "price_drop" ? "Price-drop" : "Back-in-stock"} alert saved on this device`
      );
    },
    [showToast, state.productAlerts]
  );

  const askProductQuestion = useCallback(
    (productId: string, question: string) => {
      const clean = question.trim().slice(0, 280);
      if (clean.length < 5) return;
      const item: ProductQuestion = {
        id: makeId("qa"),
        productId,
        question: clean,
        answer: null,
        authorLabel: "Shopper (device demo)",
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        productQuestions: [item, ...prev.productQuestions],
      }));
      showToast("Question posted locally (awaiting seller answer)");
    },
    [showToast]
  );

  const voteReviewHelpful = useCallback((reviewId: string) => {
    setState((prev) => ({
      ...prev,
      reviewHelpfulVotes: {
        ...prev.reviewHelpfulVotes,
        [reviewId]: (prev.reviewHelpfulVotes[reviewId] ?? 0) + 1,
      },
    }));
  }, []);

  const saveCustomKit = useCallback(
    (input: Omit<SavedCustomKit, "id" | "createdAt">) => {
      const kit: SavedCustomKit = {
        ...input,
        id: makeId("kit"),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        savedCustomKits: [kit, ...prev.savedCustomKits].slice(0, 25),
      }));
      showToast(`Saved "${kit.title}" to your account`);
      return kit;
    },
    [showToast]
  );

  const deleteCustomKit = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        savedCustomKits: prev.savedCustomKits.filter((k) => k.id !== id),
      }));
      showToast("Removed saved kit");
    },
    [showToast]
  );

  const toggleCartSkuSelected = useCallback((sku: string) => {
    setState((prev) => {
      const set = new Set(prev.deselectedCartSkus);
      if (set.has(sku)) set.delete(sku);
      else set.add(sku);
      return { ...prev, deselectedCartSkus: [...set] };
    });
  }, []);

  const setAllCartSkusSelected = useCallback((selected: boolean) => {
    setState((prev) => ({
      ...prev,
      deselectedCartSkus: selected ? [] : prev.cart.map((l) => l.sku),
    }));
  }, []);

  const updateGiftOptions = useCallback((patch: Partial<GiftOptions>) => {
    setState((prev) => ({
      ...prev,
      giftOptions: { ...prev.giftOptions, ...patch },
    }));
  }, []);

  const recordSearchQuery = useCallback((query: string) => {
    const clean = query.trim().slice(0, 80);
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      searchHistory: [
        clean,
        ...prev.searchHistory.filter((q) => q.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 12),
    }));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setState((prev) => ({ ...prev, searchHistory: [] }));
    showToast("Cleared search history");
  }, [showToast]);

  const setApplyRewardsInCart = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, applyRewardsInCart: enabled }));
  }, []);

  const value: StoreContextValue = {
    hydrated,
    paymentMode,
    state,
    catalogMap,
    cartCount,
    toast,
    dismissToast,
    showToast,
    variantModalProduct,
    openVariantModal: setVariantModalProduct,
    closeVariantModal: () => setVariantModalProduct(null),
    pinModalOpen,
    openPinModal: () => setPinModalOpen(true),
    closePinModal: () => setPinModalOpen(false),
    categoriesDrawerOpen,
    setCategoriesDrawerOpen,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
    resolvePricedItems,
    disabledCouponSet,
    setDeliveryPin,
    toggleSaved,
    recordRecentlyViewed,
    clearRecentlyViewed,
    toggleCompare,
    clearCompare,
    setCompareList,
    addToCart,
    addManyToCart,
    updateCartQty,
    changeCartVariant,
    removeFromCart,
    saveCartLineForLater,
    startBuyNow,
    clearBuyNow,
    setCoupon,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    updateCheckoutDraft,
    rotateIdempotencyKey,
    placeDemoOrder,
    settlePendingDemoOrder,
    cancelDemoOrder,
    requestDemoReturn,
    advanceDemoReturn,
    reorderFromOrder,
    upsertReview,
    deleteReview,
    toggleHideReview,
    createSupportCase,
    updatePreferences,
    adminUpdateProduct,
    adminToggleCoupon,
    adminTransitionOrder,
    resetAllDemoData,
    clearAcknowledgedGuestData,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    updateNotificationPrefs,
    redeemDemoRewardPoints,
    createNamedWishlist,
    deleteNamedWishlist,
    toggleProductInWishlist,
    toggleProductAlert,
    askProductQuestion,
    voteReviewHelpful,
    saveCustomKit,
    deleteCustomKit,
    toggleCartSkuSelected,
    setAllCartSkusSelected,
    updateGiftOptions,
    recordSearchQuery,
    clearSearchHistory,
    setApplyRewardsInCart,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside <StoreProvider>.");
  }
  return ctx;
}
