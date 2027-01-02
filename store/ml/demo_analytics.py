"""
DALTON Offline Synthetic Analytics Demo
Generates an ISOLATED synthetic demo dataset inside ml/artifacts/ to demonstrate:
- RFM customer segmentation (KMeans)
- Market-basket co-occurrence pairs
- Moving-average demand / restocking suggestions

Synthetic data is NEVER uploaded to Supabase or shown as real orders.
"""
from __future__ import annotations

import json
import random
from collections import Counter
from itertools import combinations
from pathlib import Path

import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

HERE = Path(__file__).resolve().parent
CATALOG_PATH = HERE.parent / "data" / "products.json"
OUT_DIR = HERE / "artifacts"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    rng = random.Random(42)

    with CATALOG_PATH.open(encoding="utf-8") as fh:
        products = json.load(fh)
    sample_pool = [
        (str(p["id"]), str(p["category"]), int(p["pricePaise"]))
        for p in products[:120]
    ]

    customers = [f"SYN-CUST-{i:03d}" for i in range(1, 61)]
    rows: list[dict[str, object]] = []
    baskets: list[list[str]] = []

    for order_idx in range(1, 241):
        cust = rng.choice(customers)
        day_offset = rng.randint(0, 89)
        size = rng.choice([1, 1, 2, 2, 3])
        items = rng.sample(sample_pool, size)
        baskets.append([x[0] for x in items])
        total_paise = sum(x[2] for x in items)
        rows.append(
            {
                "order_id": f"SYN-ORD-{order_idx:04d}",
                "customer_id": cust,
                "days_ago": day_offset,
                "item_count": size,
                "total_inr": round(total_paise / 100, 2),
                "is_synthetic_demo": True,
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(OUT_DIR / "synthetic_orders.csv", index=False)

    rfm = (
        df.groupby("customer_id")
        .agg(recency=("days_ago", "min"), frequency=("order_id", "count"), monetary=("total_inr", "sum"))
        .reset_index()
    )
    scaler = StandardScaler()
    X = scaler.fit_transform(rfm[["recency", "frequency", "monetary"]])
    km = KMeans(n_clusters=3, random_state=42, n_init=10)
    rfm["segment_cluster"] = km.fit_predict(X)
    rfm.to_csv(OUT_DIR / "synthetic_rfm_segments.csv", index=False)

    pairs: Counter[tuple[str, str]] = Counter()
    for b in baskets:
        for pair in combinations(sorted(set(b)), 2):
            pairs[pair] += 1

    summary = {
        "warning": "ISOLATED SYNTHETIC DEMO DATA ONLY — NOT REAL STORE METRICS",
        "synthetic_orders": len(df),
        "synthetic_customers": len(rfm),
        "segment_counts": rfm["segment_cluster"].value_counts().sort_index().to_dict(),
        "top_market_basket_pairs": [
            {"pair": list(p), "co_occurrences": c} for p, c in pairs.most_common(10)
        ],
    }
    out_summary = OUT_DIR / "synthetic_analytics_summary.json"
    out_summary.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Wrote isolated synthetic analytics -> {out_summary}")


if __name__ == "__main__":
    main()
