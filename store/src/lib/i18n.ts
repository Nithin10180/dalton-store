export type LangCode = "en" | "kn" | "hi";

export interface LangStrings {
  searchPlaceholder: string;
  deliverTo: string;
  account: string;
  orders: string;
  wishlist: string;
  cart: string;
  categories: string;
  seeAll: string;
  shopNow: string;
  dealsOfDay: string;
  addToCart: string;
  buyNow: string;
  freeDelivery: string;
  checkout: string;
}

export const LANG_LABELS: Record<LangCode, { short: string; name: string; speechLocale: string }> = {
  en: { short: "EN", name: "English", speechLocale: "en-IN" },
  kn: { short: "ಕನ್ನ", name: "ಕನ್ನಡ", speechLocale: "kn-IN" },
  hi: { short: "हिं", name: "हिन्दी", speechLocale: "hi-IN" },
};

export const STRINGS: Record<LangCode, LangStrings> = {
  en: {
    searchPlaceholder: "Search products",
    deliverTo: "Deliver to",
    account: "Account",
    orders: "Orders",
    wishlist: "Wishlist",
    cart: "Cart",
    categories: "Categories",
    seeAll: "See all",
    shopNow: "Shop now",
    dealsOfDay: "Deals of the Day",
    addToCart: "Add to cart",
    buyNow: "Buy now",
    freeDelivery: "Free delivery",
    checkout: "Checkout",
  },
  kn: {
    searchPlaceholder: "ಉತ್ಪನ್ನಗಳನ್ನು ಹುಡುಕಿ",
    deliverTo: "ತಲುಪಿಸುವ ಸ್ಥಳ",
    account: "ಖಾತೆ",
    orders: "ಆರ್ಡರ್‌ಗಳು",
    wishlist: "ಇಷ್ಟಪಟ್ಟಿ",
    cart: "ಕಾರ್ಟ್",
    categories: "ವರ್ಗಗಳು",
    seeAll: "ಎಲ್ಲಾ ನೋಡಿ",
    shopNow: "ಈಗ ಖರೀದಿಸಿ",
    dealsOfDay: "ಇಂದಿನ ಕೊಡುಗೆಗಳು",
    addToCart: "ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ",
    buyNow: "ಈಗಲೇ ಕೊಳ್ಳಿ",
    freeDelivery: "ಉಚಿತ ಡೆಲಿವರಿ",
    checkout: "ಚೆಕ್‌ಔಟ್",
  },
  hi: {
    searchPlaceholder: "उत्पाद खोजें",
    deliverTo: "डिलीवरी स्थान",
    account: "खाता",
    orders: "ऑर्डर",
    wishlist: "विशलिस्ट",
    cart: "कार्ट",
    categories: "श्रेणियाँ",
    seeAll: "सभी देखें",
    shopNow: "अभी खरीदें",
    dealsOfDay: "आज की डील्स",
    addToCart: "कार्ट में जोड़ें",
    buyNow: "अभी खरीदें",
    freeDelivery: "मुफ़्त डिलीवरी",
    checkout: "चेकआउट",
  },
};
