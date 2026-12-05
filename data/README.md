# Dashboard data files

These files remain separate from the JavaScript source. Do not rename or move them outside `data/`.

- `austin.geojson` — 471 tract boundaries and observed rental/ACS metrics, copied from `team088_data_austin.zip` (`data/processed/austin/tracts.geojson`).
- `nashville.geojson` — 174 tract boundaries and observed rental/ACS metrics, copied from the Nashville `tracts.geojson` upload.
- `{city}_reviews.json` — tract-level BERTopic/DistilBERT topic and sentiment summaries from the received Team88 review data handoff; exported in the earlier dashboard files.
- `{city}_seasonality.json` — 12-month calendar-unavailability and review-count aggregations from earlier dashboard preparation. These secondary exports should be audited against raw Parquet for formal analysis.
- `manifest.json` — file origins, missing outputs, and validated coverage counts.

Join key: `geoid` (11-digit census tract identifier, always a string).

A zero `n_listings` in the GeoJSON represents no listings; a missing `median_price`, missing rent ratio, or missing review sentiment represents unavailable information, not a zero value.

All chart variables are observational or derived directly from these fields. No final predicted-price, final SHAP, or final rating-risk model exports were supplied; those results are not embedded here.

## Precomputed what-if model data

`austin_whatif.json` and `nashville_whatif.json` store predictions and four largest feature contributions from the previously trained LightGBM baseline (listing characteristics + census-tract context). This baseline does not include the final BERTopic/DistilBERT review features and is **not the team's final price model**.

Within each tract, the `scenarios` array has 160 rows in this order: bedroom 1–5, guest capacity [2,4,6,8], and 3-bit amenity mask (pool=1, free parking=2, workspace=4). Each row is `[predicted_price_usd, [[feature_index, approximate_percent_factor],...]]`. Missing tracts have no scenario rows. The underlying model was fit from real project listings; outputs are model estimates, not observed prices.
