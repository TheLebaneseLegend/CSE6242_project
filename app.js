/* Team 88 — linked Leaflet map and D3 charts. Data lives in data/*.json and *.geojson. */
'use strict';

const $ = id => document.getElementById(id);
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const cityNames = { austin: 'Austin', nashville: 'Nashville' };
const greens = ['#e7f2e9', '#c7e2d0', '#93c6aa', '#59a782', '#247654'];
const metrics = {
  median_price: ['Median nightly price', 'money'],
  n_listings: ['Number of listings', 'count'],
  listings_per_1k_units: ['Listings per 1,000 homes', 'decimal'],
  str_to_ltr_ratio: ['STR / long-term rent ratio', 'ratio'],
  median_occupied_nights: ['Estimated occupied nights', 'count'],
  negative_share: ['Negative review sentiment', 'percent']
};

const state = {
  city: 'austin', metric: 'median_price',
  geo: null, season: {}, reviews: {},
  tractLayer: null, selectedLayer: null, selected: null,
  monthRange: [0, 11], colorScale: null
};
let map;

const valid = value => typeof value === 'number' && Number.isFinite(value);
const count = value => valid(value) ? Math.round(value).toLocaleString() : 'Not available';
const money = value => valid(value) ? '$' + Math.round(value).toLocaleString() : 'Not available';
const decimal = value => valid(value) ? value.toFixed(1) : 'Not available';
const ratio = value => valid(value) ? value.toFixed(2) + '×' : 'Not available';
const percent = value => valid(value) ? (value * 100).toFixed(1) + '%' : 'Not available';

function format(value, type) {
  if (type === 'money') return money(value);
  if (type === 'ratio') return ratio(value);
  if (type === 'percent') return percent(value);
  if (type === 'decimal') return decimal(value);
  return count(value);
}
function selectedData() {
  if (!state.selected) return null;
  const geoid = state.selected.properties.geoid;
  return {
    tract: state.selected.properties,
    month: state.season[geoid]?.monthly || [],
    review: state.reviews[geoid] || {}
  };
}
function metricValue(feature) {
  const p = feature.properties;
  return state.metric === 'negative_share'
    ? state.reviews[p.geoid]?.negative_share : p[state.metric];
}
function error(message) {
  $('dataStatus').textContent = 'Data could not load';
  $('errorToast').textContent = message;
  $('errorToast').hidden = false;
}

// Leaflet handles map navigation and tract clicks; D3 controls the color scale.
function initMap() {
  map = L.map('map', { scrollWheelZoom: false, preferCanvas: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors', maxZoom: 18
  }).addTo(map);
}
function tractStyle(layer) {
  const value = metricValue(layer.feature);
  const selected = layer === state.selectedLayer;

  return {
    fillColor: valid(value)
        ? state.colorScale(value)
        : '#e5e9e6',
    fillOpacity: 0.9,
    color: selected ? '#174c36' : '#f8faf8',
    weight: selected ? 2.5 : 0.45
  };
}
function updateMapColors() {
  const values = state.geo.features.map(metricValue).filter(valid).sort(d3.ascending);
  const low = d3.quantile(values, .05) ?? 0;
  const top = d3.quantile(values, .95) ?? 1;
  const high = top <= low ? low + 1 : top;
  state.colorScale = d3.scaleQuantize().domain([low, high]).range(greens);
  const [label, type] = metrics[state.metric];
  $('legendTitle').textContent = label;
  $('legendLow').textContent = format(low, type);
  $('legendHigh').textContent = '≥ ' + format(high, type);
  d3.select('#legendSwatches').selectAll('i').data(greens).join('i')
    .style('background-color', color => color);

  if (state.tractLayer) state.tractLayer.eachLayer(layer => {
    layer.setStyle(tractStyle(layer));
    const p = layer.feature.properties;
    layer.setTooltipContent(`${p.tract_name}<br><b>${label}:</b> ${format(metricValue(layer.feature), type)}`);
  });
  state.selectedLayer?.bringToFront();
}
function selectTract(layer) {
  const previous = state.selectedLayer;
  state.selected = layer.feature;
  state.selectedLayer = layer;
  if (previous && previous !== layer) previous.setStyle(tractStyle(previous));
  layer.setStyle(tractStyle(layer));
  layer.bringToFront();
  $('mapCounter').textContent = layer.feature.properties.tract_name + ' · click another tract';
  state.monthRange = [0, 11];
  updatePanels();
}
function drawMap() {
  if (state.tractLayer) map.removeLayer(state.tractLayer);
  state.selected = null;
  state.selectedLayer = null;
  state.tractLayer = L.geoJSON(state.geo, {
    style: {
      fillColor: '#cadbcc',
      color: '#f8faf8',
      weight: 0.45,
      fillOpacity: 0.9
    },
    onEachFeature: (_, layer) => {
      layer.bindTooltip(layer.feature.properties.tract_name, { sticky: true });
      layer.on('click', () => selectTract(layer));
      layer.on('mouseover', () => {
        if (layer !== state.selectedLayer) layer.setStyle({ weight: 1.7, color: '#3a7e5d' });
      });
      layer.on('mouseout', () => layer.setStyle(tractStyle(layer)));
    }
  }).addTo(map);
  updateMapColors();
  map.fitBounds(state.tractLayer.getBounds(), { padding: [18, 18], maxZoom: 12 });

  // Start with a tract containing actual listing and review data.
  const layers = state.tractLayer.getLayers();
  const candidates = layers.filter(layer => {
    const p = layer.feature.properties;
    return p.n_listings >= 20 && state.reviews[p.geoid]?.n_sentences > 0;
  });
  candidates.sort((a, b) => Math.abs(a.feature.properties.n_listings - 100) -
                              Math.abs(b.feature.properties.n_listings - 100));
  if (candidates.length) selectTract(candidates[0]);
  else if (layers.length) selectTract(layers[0]);
  setTimeout(() => map.invalidateSize(), 60);
}
function updateCitySummary() {
  const features = state.geo.features;
  const prices = features.map(f => f.properties.median_price).filter(valid);
  const reviewed = Object.values(state.reviews).filter(r => r.n_sentences > 0).length;
  $('cityName').textContent = cityNames[state.city];
  $('cityTracts').textContent = count(features.length) + ' census tracts';
  $('cityListings').textContent = count(d3.sum(features, f => f.properties.n_listings || 0));
  $('cityPrice').textContent = money(d3.median(prices));
  $('cityCoverage').textContent = `${reviewed} / ${features.length}`;
  $('dataStatus').textContent = `${features.length} tracts loaded`;
}
function updatePanels() {
  const item = selectedData();
  if (!item) return;
  const { tract: p, month, review: r } = item;
  $('tractName').textContent = p.tract_name;
  $('tractSubtitle').textContent = cityNames[state.city] + ' · Census tract ' + p.geoid;
  $('tractPrice').textContent = money(p.median_price);
  $('tractListings').textContent = count(p.n_listings);
  $('tractNights').textContent = count(p.median_occupied_nights);
  $('tractRating').textContent = valid(p.mean_rating) ? p.mean_rating.toFixed(2) + ' / 5' : 'Not available';
  $('tractIncome').textContent = money(p.median_hh_income);
  $('tractRent').textContent = money(p.median_gross_rent);
  $('tractDensity').textContent = decimal(p.listings_per_1k_units);
  $('tractNegative').textContent = percent(r.negative_share);
  drawPrice(p);
  drawSeason(month);
  drawReviews(r);
  drawRent(p);
}

// Simple horizontal D3 bars used for observed prices and rental-economics data.
function comparison(target, rows) {
  const root = d3.select('#' + target).html('');
  const data = rows.filter(row => valid(row.value) && row.value >= 0);
  if (!data.length) {
    root.append('p').attr('class', 'fine-print').text('No observed data for this tract.');
    return;
  }
  const width = 520, height = Math.max(76, data.length * 62);
  const x = d3.scaleLinear().domain([0, d3.max(data, d => d.value) * 1.05 || 1]).range([0, 480]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  data.forEach((row, i) => {
    const y = i * 62 + 2;
    svg.append('text').attr('x', 12).attr('y', y + 13).attr('font-size', 12)
      .attr('fill', '#637c6e').text(row.label);
    svg.append('text').attr('x', 500).attr('y', y + 13).attr('text-anchor', 'end')
      .attr('font-size', 12).attr('font-weight', 700).attr('fill', '#276245').text(money(row.value));
    svg.append('rect').attr('x', 12).attr('y', y + 23).attr('width', 480)
      .attr('height', 19).attr('rx', 5).attr('fill', '#eff3ef');
    svg.append('rect').attr('x', 12).attr('y', y + 23).attr('width', x(row.value))
      .attr('height', 19).attr('rx', 5).attr('fill', row.color);
  });
}
function drawPrice(p) {
  comparison('priceChart', [{ label: 'Observed median nightly price',
    value: p.median_price, color: '#3c916d' }]);
}
function drawRent(p) {
  comparison('rentChart', [
    { label: 'Estimated STR annual revenue', value: p.median_str_revenue_entire, color: '#328b66' },
    { label: 'ACS-based annual long-term rent', value: p.ltr_annual_rent, color: '#91bc9f' }
  ]);
  $('rentRatio').textContent = ratio(p.str_to_ltr_ratio);
  const nights = valid(p.ltr_annual_rent) && valid(p.median_price) && p.median_price > 0
    ? Math.ceil(p.ltr_annual_rent / p.median_price) : null;
  $('breakEven').textContent = valid(nights) ? (nights > 365 ? '>365' : count(nights)) : 'Not available';
}

// D3 monthly calendar bars with a brush for selecting a time range.
function drawSeason(monthly) {
  const root = d3.select('#seasonChart').html('');
  if (!monthly.length || !monthly.some(m => m.total > 0)) {
    root.append('p').attr('class', 'fine-print').text('No calendar data for this tract.');
    $('seasonSummary').textContent = 'No monthly data available.';
    return;
  }
  const width = 520, height = 215;
  const margin = { left: 40, right: 14, top: 12, bottom: 34 };
  const baseline = height - margin.bottom;
  const data = months.map((name, i) => ({ name, month: i,
    value: monthly[i]?.total > 0 ? 100 * monthly[i].unavailable / monthly[i].total : null }));
  const x = d3.scaleBand().domain(d3.range(12))
    .range([margin.left, width - margin.right]).padding(.22);
  const y = d3.scaleLinear().domain([0, 100]).range([baseline, margin.top]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  svg.append('g').attr('transform', `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(n => n + '%'))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').style('fill', '#809688').style('font-size', '10px'));
  svg.selectAll('rect.month').data(data).join('rect').attr('class', 'month')
    .attr('x', d => x(d.month)).attr('y', d => valid(d.value) ? y(d.value) : baseline)
    .attr('height', d => valid(d.value) ? baseline - y(d.value) : 0)
    .attr('width', x.bandwidth()).attr('rx', 4).attr('fill', '#74b08f');
  svg.append('g').attr('transform', `translate(0,${baseline + 4})`)
    .call(d3.axisBottom(x).tickSize(0).tickFormat(i => months[i]))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('text').style('fill', '#809688').style('font-size', '10px'));

  const brush = d3.brushX().extent([[margin.left, margin.top], [width - margin.right, baseline]])
    .on('end', event => {
      if (!event.sourceEvent || !event.selection) return;
      const [left, right] = event.selection;
      const start = Math.max(0, Math.min(11, Math.floor((left - margin.left) / x.step())));
      const end = Math.max(start, Math.min(11, Math.floor((right - margin.left) / x.step())));
      state.monthRange = [start, end];
      updateSeasonSummary();
    });
  const selection = svg.append('g').attr('class', 'month-brush').call(brush);
  selection.call(brush.move, [x(0) - 2, x(11) + x.bandwidth() + 2]);
  selection.selectAll('.selection')
    .attr('fill', '#b0d7b9').attr('fill-opacity', .25).attr('stroke', '#287451');
  updateSeasonSummary();
}
function updateSeasonSummary() {
  const item = selectedData();
  if (!item || !item.month.length) return;
  const [first, last] = state.monthRange;
  const period = item.month.slice(first, last + 1);
  const total = d3.sum(period, m => m.total || 0);
  const unavailable = d3.sum(period, m => m.unavailable || 0);
  const reviews = d3.sum(period, m => m.reviews || 0);
  const label = first === last ? months[first] : `${months[first]}–${months[last]}`;
  $('seasonSummary').textContent = `${label}: ${total > 0 ? (100 * unavailable / total).toFixed(1) + '% unavailable nights' : 'no calendar coverage'} · ${count(reviews)} reviews.`;
}

// Review counts are from the supplied BERTopic and DistilBERT exports.
function drawReviews(review) {
  $('negativeShare').textContent = percent(review.negative_share);
  $('reviewCoverage').textContent = review.n_sentences > 0
    ? `${count(review.n_sentences)} classified sentences · ${count(review.n_listings_with_features)} reviewed listings`
    : 'No eligible review sentences';
  const root = d3.select('#topicChart').html('');
  const topics = (review.topics || []).filter(t => t.sentences > 0);
  const field = $('topicSort').value === 'complaints' ? 'negative' : 'sentences';
  const rows = [...topics].sort((a, b) => b[field] - a[field]).slice(0, 5);
  if (!rows.length) {
    root.append('p').attr('class', 'fine-print').text('No review topics for this tract.');
    return;
  }
  const width = 540, height = rows.length * 36 + 8, left = 220, barWidth = 250;
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  const scale = d3.scaleLinear().domain([0, d3.max(rows, d => d.sentences) || 1]).range([0, barWidth]);
  rows.forEach((t, i) => {
    const y = i * 36 + 7;
    svg.append('text').attr('x', 2).attr('y', y + 11).attr('font-size', 11)
      .attr('fill', '#617968').text(t.name.length > 30 ? t.name.slice(0, 28) + '…' : t.name)
      .append('title').text(t.name);
    svg.append('rect').attr('x', left).attr('y', y).attr('width', barWidth)
      .attr('height', 14).attr('rx', 3).attr('fill', '#edf3ee');
    svg.append('rect').attr('x', left).attr('y', y).attr('width', scale(t.sentences))
      .attr('height', 14).attr('rx', 3).attr('fill', '#74b08f');
    const negative = Math.max(0, Math.min(t.sentences, t.negative));
    svg.append('rect').attr('x', left + scale(t.sentences - negative)).attr('y', y)
      .attr('width', scale(negative)).attr('height', 14).attr('fill', '#b98b77');
    svg.append('text').attr('x', 489).attr('y', y + 11).attr('font-size', 10)
      .attr('fill', '#4a785c').text(count(t.sentences));
  });
}

async function fetchJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
  return response.json();
}
async function loadCity(city) {
  $('dataStatus').textContent = 'Loading ' + cityNames[city] + '…';
  try {
    const [geo, season, reviews] = await Promise.all([
      fetchJSON(`data/${city}.geojson`),
      fetchJSON(`data/${city}_seasonality.json`),
      fetchJSON(`data/${city}_reviews.json`)
    ]);
    state.city = city;
    state.geo = geo;
    state.season = season;
    state.reviews = reviews;
    state.monthRange = [0, 11];
    updateCitySummary();
    drawMap();
  } catch (e) {
    error(e.message + '. Run "python -m http.server 8000" or publish through GitHub Pages.');
  }
}
async function main() {
  if (!window.L || !window.d3) {
    error('The Leaflet or D3 library did not load. Check your internet connection.');
    return;
  }
  initMap();
  $('citySelect').addEventListener('change', event => loadCity(event.target.value));
  $('metricSelect').addEventListener('change', event => {
    state.metric = event.target.value;
    if (state.geo) updateMapColors();
  });
  $('topicSort').addEventListener('change', () => {
    if (state.selected) drawReviews(selectedData().review);
  });
  $('resetMap').addEventListener('click', () => {
    if (state.tractLayer) map.fitBounds(state.tractLayer.getBounds(), { padding: [18, 18] });
  });
  await loadCity(state.city);
}
main();
