# Team 88 — Short-Term Rental Neighborhood Explorer

A simplified interactive dashboard for the course project **Short-Term Rental Pricing & Guest Experience Explorer**. The site uses **Leaflet** for the clickable census-tract map and **D3.js** for the choropleth colors and SVG charts.

This version keeps the green-and-cream look from the earlier dashboard, but reduces the number of filters and panels. It intentionally uses plain JavaScript rather than React, Dash, or a build system.

## Start here

1. Extract the ZIP into a folder.
2. Open `index.html` in a browser. The processed data is included in `data.js`, so no API or local data request is necessary.
3. If your browser limits local files, run `python -m http.server 8000` in this folder and open `http://localhost:8000`.

**Internet is required** for the Leaflet and D3 libraries (loaded from public CDNs) and the OpenStreetMap background tiles. **No API key is needed.** Tract polygons are provided by `data.js`, not requested from a server.

## GitHub Pages

1. Create a **public** GitHub repository (or a repository with Pages enabled under your plan).
2. Upload the **extracted contents** of the project into the repository's root. `index.html` should sit at the top level next to `app.js`.
3. In repository **Settings → Pages**, set Source to **Deploy from a branch**, branch `main`, folder `/(root)`; save.
4. The site will appear at `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/` once deployment finishes.

If you already have a Pages site, replace the old website files with the new files in this ZIP, then commit changes.

## What is included

| File | Contents |
| --- | --- |
| `index.html` | Readable HTML structure for the map and cards |
| `styles.css` | Colors, spacing, responsive layout |
| `app.js` | Leaflet map, D3 color scale, charts, and interactions (~210 lines) |
| `data.js` | Static Austin and Nashville tract data and precomputed model scenarios |
| `README.md` | These instructions and project limitations |

## How to use the dashboard

- Select **Austin** or **Nashville**. The map starts on an example tract in each city.
- Change **Color map by** to compare observed prices, modeled prices, listing counts, listing density, or short-term-to-long-term rental revenue ratios.
- **Click a census tract** to update its nightly-price comparison, review themes, seasonality, revenue comparison, and what-if estimates.
- Use the **Seasonality** selector to choose between calendar unavailable share and monthly review counts.
- In **What-if**, change bedrooms, guest capacity, pool, parking, and assumed occupied nights. The price comes from precomputed LightGBM scenario predictions, while gross revenue is simply `predicted nightly rate × assumed occupied nights`.

## What was simplified

The earlier version included a tract search, listing-type filter, nine map metrics, four overview statistics, a month-brush interaction, modeled rating-risk indicators, and a separate SHAP bar chart. These have been removed. The new version still demonstrates the key ideas from the proposal, but is easier to explain and maintain.

## Data & methodological notes

- **Geography:** 471 Austin-area tracts and 174 Nashville tracts. All geography is aggregated to census tracts, not individual properties.
- **Observed prices:** Nightly listing-price medians computed from Inside Airbnb data. The city overview's typical price is the *median of tract-level medians*, not a listing-weighted city median.
- **Predicted prices:** A LightGBM baseline trained on Nashville data and evaluated on held-out Nashville tracts and Austin as an external city. These are estimates and may be inaccurate for specific properties.
- **What-if:** Predictions for the displayed combinations of bedrooms, guest capacity, pool, and parking were precomputed from the model. Displayed SHAP associations are explanatory contributions; **they do not establish causal price effects**. The model does not yet incorporate the final proposed review-sentiment features.
- **Seasonality:** Future calendar unavailable dates are not equivalent to confirmed occupancy. Reviews come from a different time window; the two signals are not directly comparable.
- **Guest themes:** Counts and example excerpts derive from exploratory keyword matching against a systematic recent-review sample (examples come from source reviews), not the originally proposed BERTopic model or a validated sentiment classifier. Counts represent mentions, not unique guest experiences.
- **STR economics:** Estimated annual STR revenue (active entire homes) versus neighborhood long-term annual rent is a *gross* comparison. The break-even night estimate uses annual long-term rent divided by the tract's observed median entire-home nightly price. Operating expenses, fees, taxes, vacancy, and property differences are excluded.
- **Missing observations:** Tracts with insufficient data will display N/A rather than fabricated estimates.

**Sources:** Inside Airbnb Austin (September 17, 2026) and Nashville (September 19, 2026), American Community Survey 2024 five-year tract estimates, TIGER 2024 tract boundaries. Models, review rules, and aggregations are provided from the team's existing processed data export.

## Easy edits

- Change **colors** in the first few lines of `styles.css` and the `green` array near the top of `app.js`.
- Change the **map dropdown options** in `index.html`; `metricNames` and `value()` in `app.js` control the label and value.
- Edit **card headings and explanatory text** directly in `index.html`.
- `data.js` is a generated data export. **Do not hand-edit its contents**; replace it if the team reruns preprocessing or produces improved model results.

The site contains no backend, build step, paid map provider, or API key.
