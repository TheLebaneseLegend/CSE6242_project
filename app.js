/* Team 88: Leaflet map and D3 charts. All datasets are loaded from data/. */
'use strict';

const $ = id => document.getElementById(id);
const cities = {
  austin: { name: 'Austin', center: [30.28, -97.75], zoom: 10.5 },
  nashville: { name: 'Nashville', center: [36.16, -86.78], zoom: 10.5 }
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
    layer.setTooltipContent(`${layer.feature.properties.tract_name}<br>${label}: <b>${formatted(mapValue(layer.feature), type)}</b>`);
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
  // Start on a tract with both listings and review data.
  const available = state.tractLayer.getLayers().filter(layer => {
    const props = layer.feature.properties;
    return props.n_listings >= 10 && state.reviews[props.geoid]?.n_sentences > 0;
  });
  if (available.length) {
    available.sort((a, b) => Math.abs(a.feature.properties.n_listings - 80) -
                              Math.abs(b.feature.properties.n_listings - 80));
    selectTract(available[0]);
  } else {
    const first = state.tractLayer.getLayers()[0];
    if (first) selectTract(first);
  }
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
  if (!rows.some(r => isNumber(r.value))) {
    root.append('p').attr('class', 'footnote').text('No data available for this tract.');
    return;
  }
  const width = 500, barWidth = 470, rowHeight = 61;
  const height = rows.length * rowHeight + 4;
  const largest = d3.max(rows.filter(r => isNumber(r.value)), r => r.value) || 1;
  const x = d3.scaleLinear().domain([0, largest]).range([0, barWidth]);
  const svg = root.append('svg').attr('viewBox', `0 0 ${width} ${height}`);
  rows.forEach((row, i) => {
    const y = i * rowHeight + 4;
    svg.append('text').attr('x', 6).attr('y', y + 13).attr('font-size', 12)
      .attr('fill', '#526f5b').text(row.label);
    svg.append('text').attr('x', 490).attr('y', y + 13).attr('font-size', 12)
      .attr('text-anchor', 'end').attr('font-weight', 600).attr('fill', '#244335')
      .text(money(row.value));
    svg.append('rect').attr('x', 6).attr('y', y + 24).attr('width', barWidth)
      .attr('height', 19).attr('fill', '#eaf1eb').attr('rx', 3);
    if (isNumber(row.value)) svg.append('rect').attr('x', 6).attr('y', y + 24)
      .attr('width', x(row.value)).attr('height', 19).attr('fill', row.color).attr('rx', 3);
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
    .attr('width', x.bandwidth()).attr('rx', 3).attr('fill', '#76b08d');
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
  const topics = (review.topics || []).filter(t => t.sentences > 0)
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
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
  return response.json();
}

async function loadCity(city) {
  $('dataStatus').textContent = 'Loading ' + cities[city].name + '…';
  try {
    const [geography, calendar, reviews] = await Promise.all([
      loadJSON(`data/${city}.geojson`),
      loadJSON(`data/${city}_seasonality.json`),
      loadJSON(`data/${city}_reviews.json`)
    ]);
    state.city = city;
    state.geography = geography;
    state.calendar = calendar;
    state.reviews = reviews;
    state.monthRange = [0, 11];
    updateCitySummary();
    drawMap();
  } catch (err) {
    $('dataStatus').textContent = 'Could not load data';
    $('errorMessage').textContent = err.message + '. Please run a local server or use GitHub Pages.';
    $('errorMessage').hidden = false;
  }
}

async function main() {
  if (!window.L || !window.d3) {
    $('dataStatus').textContent = 'Map libraries unavailable';
    $('errorMessage').textContent = 'Leaflet and D3 require an internet connection.';
    $('errorMessage').hidden = false;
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
main();
