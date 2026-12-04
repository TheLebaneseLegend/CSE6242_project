# Team 88 — Short-Term Rental Explorer

A simple interactive dashboard for comparing short-term rentals by census tract in **Austin, TX** and **Nashville, TN**. Built with Leaflet for the map, D3.js for the charts and color scales, and plain HTML/CSS/JavaScript.

## Run locally

From the folder containing `index.html`:

```bash
python -m http.server 8000
```

Open `http://localhost:8000` in your browser. A local server is necessary because browsers often block `fetch()` calls to local data files when opening `index.html` directly. An internet connection is needed for D3, Leaflet and OpenStreetMap tiles; no API key is required.

## Publish on GitHub Pages

Upload the **contents** of this folder to the root of the GitHub repository. In **Settings → Pages**, select **Deploy from a branch**, `main`, and `/(root)`. Do not move the files out of `data/`. The entry point must be `index.html` at the root.

## Project files

```text
index.html                  Page layout
styles.css                  Colors and layout
app.js                      Leaflet map, D3 charts, interactions
data/
  austin.geojson            Austin tract boundaries + observed tract metrics
  nashville.geojson         Nashville tract boundaries + observed tract metrics
  austin_seasonality.json   Monthly calendar and review activity
  nashville_seasonality.json
  austin_reviews.json       BERTopic topics and sentiment, per tract
  nashville_reviews.json
  README.md                 Data notes
scripts/check_data.py       Verify tract IDs and data relationships
README.md                   These instructions
README.txt                  Submission-friendly setup notes
```

Run the data checker with:

```bash
python scripts/check_data.py
```

## Using the dashboard

1. Choose Austin or Nashville.
2. Change **Color tracts by** to shade the map using a different metric.
3. Click a tract to update the neighborhood details and four charts.
4. Drag across the monthly bar chart to summarize a smaller period.
5. Use **Reset view** to recenter the map.

### Available views

- **Nightly prices:** the tract's observed median price and the citywide median of tract medians (not a model prediction).
- **Seasonal activity:** percentage of calendar nights marked unavailable and number of monthly reviews.
- **Guest review themes:** sentence counts per BERTopic theme and negative classifications from DistilBERT. The theme names are provisional.
- **STR vs long-term rent:** tract-level estimated annual STR revenue and 12 × monthly long-term rent; ratio and approximate gross break-even nights.
- **What-if:** visible but disabled because final scenario predictions were not supplied.

The planned final price model / SHAP comparisons, rating classifier, topic-linked example sentences and occupancy sensitivity model are **not included** because supporting outputs were not provided. No synthetic observations or substitute predictions are used.

## Interpretation notes

- The map displays **census tract aggregates**, not exact listing locations. Missing tract values are not zero and appear gray when mapping that metric.
- The pricing comparison uses medians; the city figure is a median **across tract medians**, not a listing-weighted city median.
- Calendar unavailability can include owner-blocked dates, so it is not a verified occupancy rate.
- STR revenue and STR-to-rent ratios are estimates, not net profit or measures of causal housing impacts.
- The gross break-even calculation is `annual long-term rent ÷ tract median nightly price`, without accounting for fees, cleaning, taxes or unit differences.
- BERTopic and DistilBERT classifications are model outputs and have not been independently verified with human labels in this dashboard.

Data sources: Inside Airbnb city extracts, 2024 ACS 5-year tables, and TIGER 2024 census tracts; derived data exported from the Team 88 processing pipeline and review-mining handoff.
