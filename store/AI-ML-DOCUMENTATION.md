# DALTON AI, Search & Offline ML Documentation

All storefront smart features run **100% free** with **zero paid AI APIs** and **honest technical descriptions**.

## 1. Live Storefront Features (TypeScript — Runs on Vercel/Browser)
- **DALTON Assist (`src/lib/dalton-assist.ts`, `DaltonAssist.tsx`)**: Deterministic catalogue-grounded retrieval engine using normalized keyword/token weighting, Indian currency parsing, coupon calculation rules, local order lookup, and policy responses. Honestly labelled as retrieval & rule-based assistance — **not** a trained generative LLM.
- **Smart Budget Builder (`src/lib/smart-budget.ts`, `/smart-budget`)**: Multi-product optimiser using integer-paise pricing, coupon evaluation, delivery fee rules, lock/swap/regenerate, and strict budget caps (never exceeds budget silently).
- **Visual Image Search (`src/components/VisualSearchModal.tsx`)**: Validates JPEG/PNG/WebP up to 5 MB and computes an in-memory 24×24 dominant RGB colour-tone vector to match catalogue colour keywords without storing uploaded photos. Neural CLIP/MobileNet embeddings are **not** bundled to keep initial load lightweight and zero-cost.
- **Personalized Recommendations (`src/lib/recommendations.ts`)**: Content-based department/budget similarity using genuine local history (recently viewed, wishlist, bag), excluding sensitive items, explaining each suggestion, and providing a clear-history button.
- **Indian Currency Search (`src/lib/search.ts`)**: Parses `₹50,000`, `50k`, `2k`, `1.5 lakh`, `between ₹1,000 and ₹2,000`, inline `size XL` / `size 6`, typo tolerance (`crocks`, `hedphones`, `keybord`, `tourser`), and exact `DLT-XXX` IDs.

## 2. Optional Offline Python ML Module (`store/ml/`)
- **Live storefront does NOT require Python.**
- `tfidf_similarity.py`: Reads read-only `../data/products.json` (`1,050` items), builds a `TfidfVectorizer(ngram_range=(1, 2))` matrix, computes cosine similarity, and exports `artifacts/similar_products.sample.json`.
- `demo_analytics.py`: Generates an **isolated synthetic demo dataset** (`artifacts/synthetic_orders.csv`, seed `42`, `240` synthetic orders across `60` synthetic customers) to run KMeans RFM segmentation (`n_clusters=3`) and market-basket co-occurrence pairs. Zero synthetic rows are uploaded to Supabase.
- No accuracy percentages or business KPIs are fabricated; run the scripts locally to inspect actual computed artifacts.
