DESCRIPTION
Team 88 short-term rental neighborhood explorer. It visualizes Austin and Nashville census tract data, observed prices, seasonal unavailability, BERTopic/DistilBERT review summaries, and STR versus long-term-rent estimates using Leaflet and D3. A precomputed exploratory LightGBM scenario table supports the interactive what-if controls; this is not the final review-augmented model.

INSTALLATION
Python 3 is needed only to serve the static files locally. No Python packages are required. Use a modern browser with internet access for D3/Leaflet and the OpenStreetMap basemap. Preserve the separate data/ directory.

EXECUTION
From the project folder, run `python run_local.py` (or `python -m http.server 8000`) and browse to http://localhost:8000/. Use check.html to diagnose missing resources. GitHub Pages can host the same root files without modification.
