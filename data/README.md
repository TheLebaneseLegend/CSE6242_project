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
