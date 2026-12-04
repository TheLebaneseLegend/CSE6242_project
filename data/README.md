# Data directory

These are actual data files, not JavaScript wrappers. The application reads them through browser `fetch()`.

| File | Content | Geographic key |
|---|---|---|
| `austin.geojson` | 471 tract polygons with observed housing and STR aggregates | `properties.geoid` |
| `nashville.geojson` | 174 tract polygons with observed housing and STR aggregates | `properties.geoid` |
| `austin_seasonality.json` | 12 monthly `{total, unavailable, reviews}` objects for each tract | JSON object key |
| `nashville_seasonality.json` | Same measures for Nashville | JSON object key |
| `austin_reviews.json` | BERTopic/DistilBERT topic and sentiment summaries | JSON object key |
| `nashville_reviews.json` | Same measures for Nashville | JSON object key |
| `feature_status.json` | Availability flags for undelivered final outputs | feature name |

## Missing results

The following final outputs were **not supplied**: review-augmented tract price predictions; final SHAP contributions; bottom-quartile rating model and complaint drivers; topic-linked source-verified example sentences; occupancy sensitivity export; model-based what-if predictions. They are absent instead of being filled by reference models or generated examples.

The preceding prototype's `*_analytics.json` files also contained exploratory model predictions, scenarios, and selected review excerpts. Those values are **not included** in this version. Only the existing calendar-derived monthly summaries have been retained, in `*_seasonality.json`.

## Caveats

- The seasonal `unavailable` field may include host-blocked nights.
- The review model classifies sentence segments, not unique guests.
- Not every tract has price or review observations. Missing numeric values are `null`, not zero.
- Topic descriptions are provisional and have not yet been independently verified.
- The STR-to-rent ratio is an aggregate comparison, not net profit or a causal rental-market effect.
