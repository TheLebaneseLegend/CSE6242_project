# Team 88 — Short-Term Rental Explorer

A small static D3/Leaflet dashboard showing short-term rental patterns for Austin and Nashville. The website is intentionally written in plain HTML, CSS, and JavaScript; no framework, compilation, API key, or backend is required.

## Run locally

1. Keep `index.html`, `app.js`, `styles.css`, and the **entire `data/` folder** together.
2. From this directory, run `python run_local.py` (or `python -m http.server 8000`).
3. Open `http://localhost:8000` in a browser.
4. Don't open `index.html` via `file://` because the browser may block reading separate JSON/GeoJSON files.

Internet access is required for the D3 and Leaflet libraries and OpenStreetMap base tiles. If a campus or workplace network blocks the CDNs, the diagnostic page `check.html` can identify unavailable resources. The tract data itself does not require an external API.

## GitHub Pages

Upload the **contents of this folder** to the root of a repository. Under Settings > Pages, select "Deploy from a branch", `main`, and `/ (root)`. The published site URL will be `https://USERNAME.github.io/REPOSITORY/`. Keep the filenames and directory structure unchanged. The site uses only relative links.

## Source files

- `index.html` — website layout.
- `styles.css` — simple green-and-cream layout and muted street-map styling.
- `app.js` — Leaflet map interactions, D3 chart drawing, city/tract/month selection, calculations.
- `data/austin.geojson`, `data/nashville.geojson` — processed census tract polygons and observed listing/ACS metrics from the team pipelines.
- `data/*_reviews.json` — team BERTopic/DistilBERT tract-level review summaries, exported earlier for the dashboard.
- `data/*_seasonality.json` — processed monthly calendar unavailability and review counts.
- `data/*_whatif.json` — precomputed scenario predictions and top feature contributions from the earlier LightGBM listing + ACS baseline. These are stored separately from JavaScript, with no inference server required.
- `data/manifest.json` — dataset provenance and coverage figures.
- `scripts/check_data.py` — checks source integrity and joins.
- `check.html` — shows which local files loaded or failed.
- `run_local.py` — launches a local development server.

## Available visualizations

- Six map coloring metrics with missing data shaded gray.
- Tract details, observed tract-price comparison and a pin-to-compare control.
- Seasonal bar chart with month brushing. The brush updates **the seasonal summary only**: monthly pricing, topic, or rent exports were not supplied and should not be represented as month-specific.
- BERTopic theme counts and negative classifications from DistilBERT.
- Annual gross STR revenue versus ACS annual long-term rent. The displayed dollar difference is simply the difference between two source estimates, not net profit.
- A **functional what-if panel** using precomputed scenarios from an exploratory LightGBM price model trained on Nashville listings and ACS fields. Bedrooms, capacity, pool, free parking, and workspace update the estimated price and four leading baseline-model SHAP contributions. This is not the team's final review-augmented model.

## Interpretation / limitations

- "Median tract price" means median **of tract-level medians**, not listing-weighted city price.
- Estimated STR revenue is the tract median of review-based annual estimates for active entire-home listings; long-term rent is based on 12 × ACS tract median gross rent. The measures differ in population and should be treated as descriptive comparisons, not individual property profit estimates.
- Calendar nights marked unavailable may include bookings, host blocks, or other restrictions. Do not interpret the share as confirmed occupancy.
- Sentiment labels are model classifications; topic names are provisional and are not yet human-validated.
- Missing tracts are never interpreted as $0 prices or 0% sentiment.
- The team's final review-augmented price model and SHAP exports, rating-driver model, linked review evidence sentences, and verified occupancy-sensitivity outputs were **not supplied**. The what-if uses **existing exploratory LightGBM baseline predictions** derived from the earlier model-preparation process, not the unavailable final team model; it is clearly labeled as such. No synthetic actual listing prices or fake validation results are used.
- Each scenario uses a representative entire-home reference listing in the selected tract (other attributes fixed), changing bedrooms, guest capacity, pool, free parking, and workspace. Only tracts with enough modeled listings have scenario tables; other tracts show missing model data. Model SHAP contributions describe association, not causation.
- The baseline model was trained on Nashville September 2026 data and applied to Austin as an external city. The scenario grid has five bedroom values, four guest capacities, and eight amenity combinations (160 precomputed scenarios per covered tract).

## Data validation

Run `python scripts/check_data.py`. This confirms 471 Austin and 174 Nashville tracts, unique tract IDs, matching joined IDs, 12 months per tract, calendar arithmetic, and valid review share bounds.

For more details about methodology, see the team's proposal and progress report. The site is a descriptive dashboard with an exploratory, precomputed ML what-if panel; it does not run machine-learning inference in the browser.
