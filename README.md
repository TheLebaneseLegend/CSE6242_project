# Team 88 — Short-Term Rental Pricing & Guest Experience Explorer

Interactive census-tract dashboard for **Austin, Texas** and **Nashville, Tennessee**. Uses **Leaflet** for the map and **D3** for map colors, comparisons, seasonal charts, review-topic bars, and the month brush. All data are separate **GeoJSON/JSON files** in `data/`. No backend, build step, or API key is required.

## Run locally

From the project folder:

```bash
python -m http.server 8000
```

Open <http://localhost:8000/>. Browsers generally block JSON `fetch()` requests from a `file://` page, so **do not open `index.html` directly**. D3, Leaflet, fonts, and OpenStreetMap tiles need an internet connection. Map polygons use the project's local GeoJSON and can render without map tiles once the libraries are loaded.

## Files

```text
index.html                      Page structure and accessibility labels
styles.css                      Green-and-cream styling and disabled states
app.js                          Leaflet map and straightforward D3 charts
data/
  austin.geojson                Austin tract boundaries and observed indicators
  nashville.geojson             Nashville tract boundaries and observed indicators
  austin_seasonality.json       Monthly calendar unavailability and review counts
  nashville_seasonality.json    Same measures for Nashville
  austin_reviews.json           Team BERTopic / DistilBERT tract summaries
  nashville_reviews.json        Team BERTopic / DistilBERT tract summaries
  feature_status.json           Explicit missing-result inventory (no estimates)
  README.md                     Data definitions and provenance
scripts/
  validate_data.py              Standard-library data integrity checks
README.md                       Setup and known limitations
README.txt                      Brief installation and execution instructions
```

## Available displays

- **Geographic map:** listing counts, listing density, median nightly price, estimated occupied nights, STR/long-term rent ratio, and negative sentence share. Missing metrics shade tracts gray.
- **Neighborhood snapshot:** observed rental, demographic, and review-sentiment measures.
- **Pricing panel:** observed median nightly prices only; the unavailable predicted-price comparison is gray.
- **Seasonality:** actual exported calendar-unavailability and review counts by month. Select a month range using the D3 brush; only the seasonal summary updates. Monthly price and topic filters are not supported by the supplied summaries.
- **Guest themes:** tract-level BERTopic theme counts and DistilBERT sentence sentiment, with a switch between common themes and the largest numbers of negative mentions.
- **Rental economics:** available STR annual revenue estimates, ACS-based annual rent, ratio, and a clearly labeled simple gross break-even calculation.

## Missing outputs

1. **Review-augmented price-model predictions** by tract, for an observed-versus-predicted comparison.
2. **Final SHAP contribution data** for neighborhood explanations.
3. **Bottom-quartile rating-model results** and complaint-driver rankings.
4. **Topic-to-sentence-linked evidence excerpts**, verified as belonging to a specific BERTopic theme.
5. **Team-computed occupancy sensitivity bounds** based on documented assumptions.
6. **Final model-based what-if scenario predictions** for bedrooms, guests, and amenities.

## Interpretation and caveats

- Calendar **unavailability is not necessarily a booking**: unavailable dates may include host blocks. The calendar measures are not a direct measure of seasonally booked nights.
- `median_occupied_nights` and STR revenue are **review-based estimates** from the team's processed Inside Airbnb data, not verified transactions.
- The STR-to-long-term ratio is a tract aggregate: estimated revenue for active entire-home STR listings compared with an ACS-based annual rent measure. It is not a listing-level profit or a causal estimate of impacts on rents.
- The “gross break-even nights” calculation is **annual long-term rent ÷ observed tract median nightly price**, excluding platform fees, operating expenses, taxes and mismatches in unit type.
- Review-topic labels are **provisional**, and the submitted BERTopic/DistilBERT predictions have **not yet been human-validated**. The negative share refers to classified sentence segments, not the share of dissatisfied guests.
- The review charts are aggregated across the source time span. Selecting months only updates the seasonal chart: monthly review-topic associations and monthly tract prices were not included in the exports.
- Coordinates may be location-jittered; the dashboard presents tract-level statistics rather than listing addresses.

## Sources

- Processed **Inside Airbnb** Nashville (Sept. 19, 2026) and Austin (Sept. 17, 2026) data, joined to **2024 ACS 5-year** and **2024 TIGER tract** geography.
- Team 88 processed tract and calendar exports from the earlier dashboard/data pipeline.
- **Team88_Dashboard_Review_Data** BERTopic/DistilBERT handoff (Dec. 4, 2026), aggregated to census tracts. Review/model evaluation material is separate and is not displayed as completed human validation.
- Team 88 proposal and progress report define the eventual model and interface goals. Their proposed components remain disabled unless backed by a delivered export.
