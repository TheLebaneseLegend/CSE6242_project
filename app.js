/* Team 88: Leaflet map and D3 charts. All datasets are loaded from data/. */
'use strict';

const $ = id => document.getElementById(id);
const cities = {
  austin: { name: 'Austin', center: [30.28, -97.75], zoom: 11 },
  nashville: { name: 'Nashville', center: [36.16, -86.78], zoom: 11 }
};
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const colors = ['#edf5ed', '#cce4d4', '#97c7ab', '#62a987', '#2e7959'];
const metrics = {
  median_price: ['Median nightly price', 'money'],
  n_listings: ['Listing count', 'count'],
  listings_per_1k_units: ['Listings per 1,000 homes', 'decimal'],
  str_to_ltr_ratio: ['STR / long-term rent ratio', 'ratio'],
  median_occupied_nights: ['Estimated occupied nights', 'count'],
  negative_share: ['Negative review sentiment', 'percent']
};
const state = {
  city: 'austin', metric: 'median_price',
  geography: null, calendar: {}, reviews: {},
  tractLayer: null, selectedLayer: null, scale: null,
  monthRange: [0, 11], cityMedianPrice: null
};
let map;

function showError(message) {
  const box = $('errorMessage');
  box.textContent = message;
  box.hidden = false;
  console.error(message);
}

function clearError() {
  $('errorMessage').hidden = true;
}

const isNumber = x => typeof x === 'number' && Number.isFinite(x);
const number = x => isNumber(x) ? Math.round(x).toLocaleString() : 'Not available';
const money = x => isNumber(x) ? '$' + Math.round(x).toLocaleString() : 'Not available';
const decimal = x => isNumber(x) ? x.toFixed(1) : 'Not available';
const percent = x => isNumber(x) ? (x * 100).toFixed(1) + '%' : 'Not available';
const ratio = x => isNumber(x) ? x.toFixed(2) + '×' : 'Not available';

function formatted(value, type) {
  if (type === 'money') return money(value);
  if (type === 'decimal') return decimal(value);
  if (type === 'percent') return percent(value);
  if (type === 'ratio') return ratio(value);
  return number(value);
}

function currentTract() {
  if (!state.selectedLayer) return null;
  const props = state.selectedLayer.feature.properties;
  return {
    props,
    calendar: state.calendar[props.geoid]?.monthly || [],
    review: state.reviews[props.geoid] || {}
  };
}

function mapValue(feature) {
  const props = feature.properties;
  return state.metric === 'negative_share'
    ? state.reviews[props.geoid]?.negative_share
    : props[state.metric];
}

function initMap() {
  map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.5, preferCanvas: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors', maxZoom: 18
  }).addTo(map);
}

function resetView() {
  const city = cities[state.city];
  map.setView(city.center, city.zoom);
}

function tractStyle(layer) {
  const value = mapValue(layer.feature);
  const selected = layer === state.selectedLayer;
  return {
    fillColor: isNumber(value) ? state.scale(value) : '#e3e7e3',
    fillOpacity: 0.86,
    color: selected ? '#1c5a3e' : '#f8faf7',
    weight: selected ? 2.4 : 0.5
  };
}

function refreshMapColors() {
  const values = state.geography.features.map(mapValue).filter(isNumber).sort(d3.ascending);
  const low = d3.quantile(values, 0.05) ?? 0;
  const p95 = d3.quantile(values, 0.95) ?? 1;
  const high = p95 <= low ? low + 1 : p95;
  state.scale = d3.scaleQuantize().domain([low, high]).range(colors);

  const [label, type] = metrics[state.metric];
  $('legendTitle').textContent = label;
  $('legendLow').textContent = formatted(low, type);
  $('legendHigh').textContent = '≥ ' + formatted(high, type);
  d3.select('#legendColors').selectAll('i').data(colors).join('i')
    .style('background-color', color => color);

  state.tractLayer.eachLayer(layer => {
    layer.setStyle(tractStyle(layer));
    const text = `${layer.feature.properties.tract_name}<br>${label}: <b>${formatted(mapValue(layer.feature), type)}</b>`;
    layer.setTooltipContent(text);
  });
  state.selectedLayer?.bringToFront();
}

function selectTract(layer) {
  const previous = state.selectedLayer;
  state.selectedLayer = layer;
  if (previous && previous !== layer) previous.setStyle(tractStyle(previous));
  layer.setStyle(tractStyle(layer));
  layer.bringToFront();
  state.monthRange = [0, 11];
  updateTractPanels();
}

function drawMap() {
  if (state.tractLayer) map.removeLayer(state.tractLayer);
  state.selectedLayer = null;

  state.tractLayer = L.geoJSON(state.geography, {
    style: { color: '#f8faf7', weight: 0.5, fillOpacity: 0.86 },
    onEachFeature: (_, layer) => {
      layer.bindTooltip(layer.feature.properties.tract_name, { sticky: true });
      layer.on('click', () => selectTract(layer));
      layer.on('mouseover', () => {
        if (layer !== state.selectedLayer) layer.setStyle({ weight: 1.6, color: '#3a795b' });
      });
      layer.on('mouseout', () => layer.setStyle(tractStyle(layer)));
    }
  }).addTo(map);

  refreshMapColors();
  resetView();
  // Choose a well-populated tract with both review and rent data for the first view.
  // All other tracts remain selectable, including those with missing fields.
  const candidates = state.tractLayer.getLayers().filter(layer => {
    const p = layer.feature.properties;
    const months = state.calendar[p.geoid]?.monthly || [];
    return p.n_listings >= 10 && isNumber(p.median_price) &&
      isNumber(p.ltr_annual_rent) && isNumber(p.median_str_revenue_entire) &&
      state.reviews[p.geoid]?.n_sentences > 0 &&
      months.some(month => month.total > 0);
  });
  candidates.sort((a, b) =>
    Math.abs(a.feature.properties.n_listings - 80) -
    Math.abs(b.feature.properties.n_listings - 80));
  const first = candidates[0] || state.tractLayer.getLayers().find(
    layer => layer.feature.properties.n_listings > 0);
  if (first) selectTract(first);
  setTimeout(() => map.invalidateSize(), 70);
}

function updateCitySummary() {
  const tracts = state.geography.features;
  const prices = tracts.map(f => f.properties.median_price).filter(isNumber);
  state.cityMedianPrice = d3.median(prices);
  const withReviews = Object.values(state.reviews).filter(r => r.n_sentences > 0).length;
  $('cityName').textContent = cities[state.city].name;
  $('cityListings').textContent = number(d3.sum(tracts, f => f.properties.n_listings || 0));
  $('cityPrice').textContent = money(state.cityMedianPrice);
  $('cityCoverage').textContent = `${withReviews} / ${tracts.length}`;
  $('dataStatus').textContent = `${tracts.length} census tracts loaded`;
}

function updateTractPanels() {
  const data = currentTract();
  if (!data) return;
  const { props: p, calendar, review } = data;
  $('tractName').textContent = p.tract_name;
  $('tractSubtitle').textContent = `${cities[state.city].name} · Census tract ${p.geoid}`;
  $('tractPrice').textContent = money(p.median_price);
  $('tractListings').textContent = number(p.n_listings);
  $('tractNights').textContent = number(p.median_occupied_nights);
  $('tractRating').textContent = isNumber(p.mean_rating) ? p.mean_rating.toFixed(2) + ' / 5' : 'Not available';
  $('tractIncome').textContent = money(p.median_hh_income);
  $('tractRent').textContent = money(p.median_gross_rent);
  $('tractDensity').textContent = decimal(p.listings_per_1k_units);
  $('tractNegative').textContent = percent(review.negative_share);

  drawBars('priceChart', [
    { label: 'Selected tract', value: p.median_price, color: '#2d7958' },
    { label: 'City median of tracts', value: state.cityMedianPrice, color: '#a4cbb1' }
  ]);
  drawSeason(calendar);
  drawReviews(review);
  drawBars('rentChart', [
    { label: 'Estimated annual STR revenue', value: p.median_str_revenue_entire, color: '#2d7958' },
    { label: 'Annual long-term rent', value: p.ltr_annual_rent, color: '#a4cbb1' }
  ]);
  $('rentRatio').textContent = ratio(p.str_to_ltr_ratio);
  const nights = isNumber(p.ltr_annual_rent) && isNumber(p.median_price) && p.median_price > 0
    ? Math.ceil(p.ltr_annual_rent / p.median_price) : null;
  $('breakEven').textContent = !isNumber(nights) ? 'Not available' : nights > 365 ? '>365' : number(nights);
}

// Reusable horizontal bar chart for observed prices and estimated rent figures.
function drawBars(target, rows) {
  const root = d3.select('#' + target).html('');
  const validRows = rows.filter(row => isNumber(row.value));
  if (!validRows.length) {
    root.append('p').attr('class', 'empty-chart').text('No data available for this tract.');
    return;
  }
  const width = 500, margin = 8, barWidth = width - 2 * margin;
  const rowHeight = 66, height = rows.length * rowHeight + 4;
  const maxValue = d3.max(validRows, row => row.value);
  const scale = d3.scaleLinear().domain([0, maxValue || 1]).range([0, barWidth]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`)
    .attr('role', 'img').attr('aria-label', 'Horizontal bar chart');
  rows.forEach((row, index) => {
    const y = index * rowHeight + 6;
    svg.append('text').attr('x', margin).attr('y', y + 13)
      .attr('class', 'chart-label').text(row.label);
    svg.append('text').attr('x', width - margin).attr('y', y + 13)
      .attr('class', 'chart-value').attr('text-anchor', 'end')
      .text(money(row.value));
    svg.append('rect').attr('x', margin).attr('y', y + 26)
      .attr('width', barWidth).attr('height', 20).attr('rx', 3)
      .attr('fill', '#eaf1eb');
    if (isNumber(row.value)) {
      svg.append('rect').attr('x', margin).attr('y', y + 26)
        .attr('width', Math.max(0, scale(row.value))).attr('height', 20)
        .attr('rx', 3).attr('fill', row.color);
    }
  });
}

// A simple D3 brush selects months and updates the calendar summary only.
function drawSeason(calendar) {
  const root = d3.select('#seasonChart').html('');
  if (!calendar.length || !calendar.some(m => m.total > 0)) {
    root.append('p').attr('class', 'footnote').text('No calendar data for this tract.');
    $('seasonSummary').textContent = 'No seasonal data available.';
    return;
  }
  const width = 500, height = 215;
  const left = 36, right = 10, top = 12, bottom = 35;
  const base = height - bottom;
  const data = months.map((name, i) => ({
    month: i,
    value: calendar[i]?.total > 0 ? 100 * calendar[i].unavailable / calendar[i].total : null
  }));
  const x = d3.scaleBand().domain(d3.range(12)).range([left, width - right]).padding(0.24);
  const y = d3.scaleLinear().domain([0, 100]).range([base, top]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  svg.append('g').attr('transform', `translate(${left},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(n => n + '%'))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').attr('font-size', 11).attr('fill', '#64766b'));
  svg.selectAll('rect.month').data(data).join('rect').attr('class', 'month')
    .attr('x', d => x(d.month)).attr('y', d => isNumber(d.value) ? y(d.value) : base)
    .attr('height', d => isNumber(d.value) ? base - y(d.value) : 0)
    .attr('width', x.bandwidth()).attr('rx', 3).attr('fill', '#76b08d')
    .append('title').text(d => `${months[d.month]}: ${isNumber(d.value) ? d.value.toFixed(1) + '% unavailable' : 'No data'}`);
  svg.append('g').attr('transform', `translate(0,${base + 5})`)
    .call(d3.axisBottom(x).tickSize(0).tickFormat(i => months[i]))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').attr('font-size', 10).attr('fill', '#64766b'));

  const brush = d3.brushX().extent([[left, top], [width - right, base]])
    .on('end', event => {
      if (!event.sourceEvent || !event.selection) return;
      const [start, finish] = event.selection;
      const first = Math.max(0, Math.min(11, Math.floor((start - left) / x.step())));
      const last = Math.max(first, Math.min(11, Math.floor((finish - left) / x.step())));
      state.monthRange = [first, last];
      updateSeasonSummary();
    });
  svg.append('g').attr('class', 'month-brush').call(brush)
    .call(brush.move, [x(0) - 2, x(11) + x.bandwidth() + 2]);
  svg.select('.selection').attr('fill', '#5ba47d').attr('fill-opacity', 0.2)
    .attr('stroke', '#347b56');
  updateSeasonSummary();
}

function updateSeasonSummary() {
  const calendar = currentTract()?.calendar || [];
  const [first, last] = state.monthRange;
  const selected = calendar.slice(first, last + 1);
  const total = d3.sum(selected, m => m.total || 0);
  const unavailable = d3.sum(selected, m => m.unavailable || 0);
  const reviews = d3.sum(selected, m => m.reviews || 0);
  const period = first === last ? months[first] : `${months[first]}–${months[last]}`;
  $('seasonSummary').textContent = total > 0
    ? `${period}: ${(100 * unavailable / total).toFixed(1)}% unavailable nights · ${number(reviews)} reviews`
    : `${period}: no calendar data`;
}

function drawReviews(review) {
  $('negativeShare').textContent = percent(review.negative_share);
  $('reviewCoverage').textContent = review.n_sentences > 0
    ? `${number(review.n_sentences)} classified sentences from ${number(review.n_listings_with_features)} listings`
    : 'No review analysis available for this tract.';
  const root = d3.select('#topicChart').html('');
  const sortBy = $('topicSort').value === 'complaints' ? 'negative' : 'sentences';
  const topics = (Array.isArray(review.topics) ? review.topics : []).filter(t => t.sentences > 0)
    .sort((a, b) => b[sortBy] - a[sortBy]).slice(0, 5);
  if (!topics.length) {
    root.append('p').attr('class', 'footnote').text('No review themes for this tract.');
    return;
  }
  const width = 520, height = topics.length * 38 + 10, left = 220, barWidth = 245;
  const x = d3.scaleLinear().domain([0, d3.max(topics, t => t.sentences) || 1]).range([0, barWidth]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  topics.forEach((topic, i) => {
    const y = i * 38 + 7;
    const name = topic.name.length > 31 ? topic.name.slice(0, 29) + '…' : topic.name;
    svg.append('text').attr('x', 2).attr('y', y + 12).attr('font-size', 11)
      .attr('fill', '#516c59').text(name).append('title').text(topic.name);
    svg.append('rect').attr('x', left).attr('y', y).attr('width', barWidth)
      .attr('height', 15).attr('fill', '#eaf1eb').attr('rx', 3);
    svg.append('rect').attr('x', left).attr('y', y).attr('width', x(topic.sentences))
      .attr('height', 15).attr('fill', '#71ae8a').attr('rx', 3);
    const negatives = Math.min(topic.sentences, Math.max(0, topic.negative || 0));
    svg.append('rect').attr('x', left + x(topic.sentences - negatives)).attr('y', y)
      .attr('width', x(negatives)).attr('height', 15).attr('fill', '#b18a76');
    svg.append('text').attr('x', 508).attr('y', y + 12).attr('text-anchor', 'end')
      .attr('font-size', 11).attr('fill', '#516c59').text(number(topic.sentences));
  });
}

async function loadJSON(path) {
  let response;
  try {
    response = await fetch(path);
  } catch (error) {
    throw new Error(`Could not request ${path}: ${error.message}`);
  }
  if (!response.ok) throw new Error(`Missing ${path} (HTTP ${response.status})`);
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}: ${error.message}`);
  }
}

async function loadCity(city) {
  $('dataStatus').textContent = 'Loading ' + cities[city].name + '…';
  clearError();
  try {
    const [geography, calendar, reviews] = await Promise.all([
      loadJSON(`data/${city}.geojson`),
      loadJSON(`data/${city}_seasonality.json`),
      loadJSON(`data/${city}_reviews.json`)
    ]);
    if (!Array.isArray(geography.features)) {
      throw new Error('Geographic data is missing the GeoJSON features array');
    }
    state.city = city;
    state.geography = geography;
    state.calendar = calendar;
    state.reviews = reviews;
    state.monthRange = [0, 11];
    updateCitySummary();
    drawMap();
  } catch (err) {
    $('dataStatus').textContent = `Data error: ${err.message}`;
    const advice = location.protocol === 'file:'
      ? 'Run python run_local.py instead of opening index.html directly.'
      : 'Open check.html for a file-by-file test, or ensure the complete data/ folder was uploaded.';
    showError(`${err.message}. ${advice}`);
  }
}

async function main() {
  // A collapsed map is a sign that styles.css did not load from the same folder.
  // This can happen when only index.html and app.js are uploaded to GitHub Pages.
  if ($('map').getBoundingClientRect().height < 100) {
    showError('styles.css did not load. Upload styles.css alongside index.html, or open check.html to see which files are missing.');
  }
  if (!window.L || !window.d3) {
    $('dataStatus').textContent = 'Map libraries unavailable';
    showError('D3 or Leaflet did not load. This site needs an internet connection for its map libraries; check if a network filter blocks cdnjs, jsDelivr, or unpkg.');
    return;
  }
  initMap();
  $('citySelect').addEventListener('change', event => loadCity(event.target.value));
  $('metricSelect').addEventListener('change', event => {
    state.metric = event.target.value;
    if (state.geography) refreshMapColors();
  });
  $('topicSort').addEventListener('change', () => {
    if (state.selectedLayer) drawReviews(currentTract().review);
  });
  $('resetMap').addEventListener('click', resetView);
  await loadCity(state.city);
}
main().catch(err => {
  $('dataStatus').textContent = 'Dashboard error';
  showError(`Could not initialize dashboard: ${err.message}`);
});
