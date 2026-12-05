# Team 88 — Short-Term Rental Explorer

A small static D3/Leaflet dashboard showing short-term rental patterns for Austin and Nashville. The website is intentionally written in plain HTML, CSS, and JavaScript; no framework, compilation, API key, or backend is required.

## Run locally

1. Keep `index.html`, `app.js`, `styles.css`, and the **entire `data/` folder** together.
2. From this directory, run `python run_local.py` (or `python -m http.server 8000`).
3. Open `http://localhost:8000` in a browser.

Internet access is required for the D3 and Leaflet libraries and OpenStreetMap base tiles.

## Source files

- `index.html` — website layout.
- `styles.css` — simple green-and-cream layout and muted street-map styling.
- `app.js` — Leaflet map interactions, D3 chart drawing, city/tract/month selection, calculations.
- `data/austin.geojson`, `data/nashville.geojson` — processed census tract polygons and observed listing/ACS metrics from the team pipelines.
- `data/*_reviews.json` — team BERTopic/DistilBERT tract-level review summaries, exported earlier for the dashboard.
- `data/*_seasonality.json` — processed monthly calendar unavailability and review counts.
- `data/*_whatif.json` — precomputed scenario predictions and top feature contributions from the earlier LightGBM listing + ACS baseline. These are stored separately from JavaScript, with no inference server required.
- `data/manifest.json` — dataset provenance and coverage figures.

## Available visualizations

- Six map coloring metrics with missing data shaded gray.
- Tract details, observed tract-price comparison and a pin-to-compare control.
- Seasonal bar chart with month brushing. The brush updates **the seasonal summary only**: monthly pricing, topic, or rent exports were not supplied and should not be represented as month-specific.
- BERTopic theme counts and negative classifications from DistilBERT.
- Annual gross STR revenue versus ACS annual long-term rent. The displayed dollar difference is simply the difference between two source estimates, not net profit.
- A ** what-if panel** using precomputed scenarios from an exploratory LightGBM price model trained on Nashville listings and ACS fields. Bedrooms, capacity, pool, free parking, and workspace update the estimated price and four leading baseline-model SHAP contributions.
