"""
DALTON Offline Product Similarity (TF-IDF + Cosine Similarity)
Reads ../data/products.json (read-only) and computes reproducible content-based
similar product recommendations without modifying the storefront catalogue.
"""
from __future__ import annotations

import json
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

HERE = Path(__file__).resolve().parent
CATALOG_PATH = HERE.parent / "data" / "products.json"
OUT_DIR = HERE / "artifacts"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with CATALOG_PATH.open(encoding="utf-8") as fh:
        products = json.load(fh)

    corpus = [
        " ".join(
            [
                str(p.get("title", "")),
                str(p.get("brand", "")),
                str(p.get("category", "")),
                str(p.get("subcategory", "")),
                str(p.get("audience", "")),
                str(p.get("keywords", "")),
            ]
        )
        for p in products
    ]

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1)
    matrix = vectorizer.fit_transform(corpus)
    sims = cosine_similarity(matrix)

    sample_out: dict[str, list[dict[str, object]]] = {}
    for idx in range(min(50, len(products))):
        row = sims[idx]
        top_indices = row.argsort()[::-1][1:6]
        pid = str(products[idx]["id"])
        sample_out[pid] = [
            {
                "id": str(products[j]["id"]),
                "title": str(products[j]["title"]),
                "score": round(float(row[j]), 4),
            }
            for j in top_indices
        ]

    out_file = OUT_DIR / "similar_products.sample.json"
    out_file.write_text(json.dumps(sample_out, indent=2), encoding="utf-8")
    print(f"Computed TF-IDF matrix {matrix.shape} across {len(products)} products.")
    print(f"Wrote top-5 neighbours sample (50 products) -> {out_file}")


if __name__ == "__main__":
    main()
