# Data assets

All geographic, seasonal and review data are stored separately from the HTML and JavaScript code.

- `austin.geojson` and `nashville.geojson`: census tract boundary polygons and tract-level Inside Airbnb/ACS attributes
- `austin_seasonality.json` and `nashville_seasonality.json`: monthly calendar-day totals, unavailable days and review counts by tract GEOID
- `austin_reviews.json` and `nashville_reviews.json`: tract-level BERTopic and DistilBERT sentiment aggregates

The GEOID is the 11-character census tract code shared across all datasets. All six data assets are used as submitted; absent model deliverables are not replaced by estimates.

Data are aggregates and model classifications. They are not exact listing addresses, confirmed occupancy, human-verified reviews, or a finished rating/predicted-price model.
