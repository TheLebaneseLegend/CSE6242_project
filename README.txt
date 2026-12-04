DESCRIPTION
Team 88 — Short-Term Rental Pricing & Guest Experience Explorer.
Static D3/Leaflet dashboard for Austin and Nashville. Click census tracts to
explore observed listings, prices, seasonality, review topics, and estimated
STR-versus-long-term rent. Missing final model outputs are clearly disabled
and gray. Geographic and analytical data remain in separate JSON/GeoJSON files.

INSTALLATION
Requires Python 3 (for local file serving), a modern browser, and an internet
connection for Leaflet, D3, fonts and background map tiles. No API key,
database, frontend build, or Python package installation required.

EXECUTION
From the project folder run: python -m http.server 8000
Open http://localhost:8000/ in a browser.
This folder also deploys directly to GitHub Pages (main branch, root folder).
Do not open index.html as file:// because browser fetch security may block data.

See README.md for data provenance, disabled features, methods and limitations.
