/* Team 88 — simple D3 + Leaflet dashboard. No backend and no API keys. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const green = ['#eaf3e9', '#c8e1d0', '#94c6aa', '#60a884', '#247555'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const metricNames = {
    price: 'Observed nightly price', predicted: 'Predicted nightly price',
    listings: 'Number of listings', density: 'Listings per 1,000 homes',
    ratio: 'STR / long-term rent ratio'
  };
  const exists = n => typeof n === 'number' && Number.isFinite(n);
  const money = n => exists(n) ? '$'+Math.round(n).toLocaleString() : 'N/A';
  const number = n => exists(n) ? Math.round(n).toLocaleString() : 'N/A';
  const smallNumber = n => exists(n) ? n.toFixed(1) : 'N/A';
  const ratio = n => exists(n) ? n.toFixed(2)+'×' : 'N/A';

  if (!window.L || !window.d3 || !window.EXPLORER_DATA) {
    $('mapStatus').textContent = 'Could not load D3 or Leaflet. Check your internet connection and make sure data.js is present.';
    return;
  }

  let city = 'austin', metric = 'price', selected = null;
  let selectedLayer = null, tractLayer = null, palette = null;
  const map = L.map('map', {scrollWheelZoom:false, preferCanvas:true}).setView([30.27,-97.74], 11);
  // OpenStreetMap background tiles do not need an API key.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:'© OpenStreetMap contributors', maxZoom:18
  }).addTo(map);

  const tracts = () => EXPLORER_DATA[city].features;
  const getRatio = p => exists(p.revenue) && exists(p.rent) && p.rent > 0 ? p.revenue/p.rent : null;
  const value = p => metric === 'ratio' ? getRatio(p) : p[metric];
  const formatMetric = n => metric === 'price' || metric === 'predicted' ? money(n)
    : metric === 'ratio' ? ratio(n) : metric === 'density' ? smallNumber(n) : number(n);

  function makeColors() {
    const values = tracts().map(f => value(f.properties)).filter(exists).sort(d3.ascending);
    const upper = d3.quantile(values, .95) || 1;
    palette = d3.scaleQuantize().domain([0, Math.max(1,upper)]).range(green);
    d3.select('#legendColors').selectAll('i').data(green).join('i').style('background', d => d);
    $('legendTitle').textContent = metricNames[metric];
    $('legendLow').textContent = formatMetric(0);
    $('legendHigh').textContent = '≥ '+formatMetric(upper);
  }
  function style(layer) {
    const active = layer === selectedLayer;
    const v = value(layer.feature.properties);
    return {fillColor: exists(v) ? palette(v) : '#e2e7e2', fillOpacity:.83,
      color: active ? '#1b5942' : '#fff', weight:active ? 2.5 : .7};
  }
  function updateMapColors() {
    makeColors();
    if (!tractLayer) return;
    tractLayer.eachLayer(layer => {
      layer.setStyle(style(layer));
      layer.setTooltipContent(`${layer.feature.properties.name}<br>${metricNames[metric]}: <b>${formatMetric(value(layer.feature.properties))}</b>`);
    });
    if (selectedLayer) selectedLayer.bringToFront();
  }
  function loadCity() {
    if (tractLayer) map.removeLayer(tractLayer);
    selected = null; selectedLayer = null;
    makeColors();
    tractLayer = L.geoJSON({type:'FeatureCollection',features:tracts()}, {
      style: f => ({fillColor:exists(value(f.properties)) ? palette(value(f.properties)) : '#e2e7e2',fillOpacity:.83,color:'#fff',weight:.7}),
      onEachFeature: (feature,layer) => {
        layer.bindTooltip(feature.properties.name, {sticky:true});
        layer.on('click', () => chooseTract(layer));
        layer.on('mouseover', () => {if(layer !== selectedLayer) layer.setStyle({color:'#66997c',weight:1.5});});
        layer.on('mouseout', () => layer.setStyle(style(layer)));
      }
    }).addTo(map);
    updateMapColors();
    map.fitBounds(tractLayer.getBounds(),{padding:[15,15],maxZoom:12});
    map.invalidateSize();
    updateCityNumbers();
    // Open a tract with enough listings for meaningful example charts.
    const example = tractLayer.getLayers().filter(l => exists(l.feature.properties.price) && l.feature.properties.scenarios.length)
      .sort((a,b) => (b.feature.properties.listings || 0)-(a.feature.properties.listings || 0))[0];
    if (example) chooseTract(example);
    $('mapStatus').textContent = `${city==='austin'?'Austin':'Nashville'} · ${tracts().length} census tracts · click any tract to explore`;
  }
  function updateCityNumbers() {
    const p = tracts().map(f=>f.properties);
    $('cityListings').textContent = number(d3.sum(p,d=>d.listings||0));
    $('cityPrice').textContent = money(d3.median(p.map(d=>d.price).filter(exists)));
    $('cityReviews').textContent = number(d3.sum(p,d=>d3.sum(d.seasonal,m=>m[2])));
  }
  function chooseTract(layer) {
    const previous = selectedLayer;
    selectedLayer=layer; selected=layer.feature.properties;
    if (previous && previous !== layer) previous.setStyle(style(previous));
    layer.setStyle(style(layer)); layer.bringToFront();
    $('bedrooms').value=2; $('guests').value='4';
    $('pool').checked=false; $('parking').checked=false;
    $('nights').value=exists(selected.occupied)?Math.max(0,Math.min(365,Math.round(selected.occupied/5)*5)):120;
    updateTract();
  }

  // A small reusable D3 bar chart for price and rent comparisons.
  function compareBars(target,rows) {
    const root=d3.select('#'+target); root.selectAll('*').remove();
    if(rows.some(d=>!exists(d.value))) return root.append('p').attr('class','chart-empty').text('Not enough data for this comparison.');
    const width=480, height=142;
    const svg=root.append('svg').attr('viewBox',`0 0 ${width} ${height}`);
    const x=d3.scaleLinear().domain([0,d3.max(rows,d=>d.value)*1.1 || 1]).range([0,430]);
    rows.forEach((d,i)=>{
      const y=i*64+8;
      svg.append('text').attr('x',10).attr('y',y+13).attr('fill','#728c7a').attr('font-size',12).text(d.label);
      svg.append('text').attr('x',465).attr('y',y+13).attr('text-anchor','end').attr('fill','#295f46').attr('font-weight',700).attr('font-size',12).text(money(d.value));
      svg.append('rect').attr('x',10).attr('y',y+22).attr('width',440).attr('height',21).attr('rx',3).attr('fill','#edf2ed');
      svg.append('rect').attr('x',10).attr('y',y+22).attr('width',x(d.value)).attr('height',21).attr('rx',3).attr('fill',d.color);
    });
  }
  function drawSeason() {
    const root=d3.select('#seasonChart'); root.selectAll('*').remove();
    const isReviews=$('seasonSelect').value==='reviews';
    const data=selected.seasonal.map(([unavailable,total,reviews],i)=>({month:months[i],value:isReviews?reviews:total?100*unavailable/total:null}));
    const width=510, height=193, m={left:40,right:12,top:18,bottom:34};
    const svg=root.append('svg').attr('viewBox',`0 0 ${width} ${height}`);
    const x=d3.scaleBand().domain(months).range([m.left,width-m.right]).padding(.22);
    const max=d3.max(data,d=>d.value)||1;
    const y=d3.scaleLinear().domain([0,isReviews?max*1.15:100]).range([height-m.bottom,m.top]);
    svg.append('g').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(d=>isReviews?d:d+'%'))
      .call(g=>g.select('.domain').remove()).call(g=>g.selectAll('text').attr('fill','#829688').attr('font-size',10));
    svg.selectAll('rect').data(data).join('rect')
      .attr('x',d=>x(d.month)).attr('y',d=>exists(d.value)?y(d.value):y(0))
      .attr('width',x.bandwidth()).attr('height',d=>exists(d.value)?y(0)-y(d.value):0)
      .attr('fill','#419a74').attr('rx',2).append('title')
      .text(d=>`${d.month}: ${exists(d.value)?(isReviews?number(d.value):d.value.toFixed(1)+'%'):'N/A'}`);
    svg.append('g').attr('transform',`translate(0,${height-m.bottom+7})`).call(d3.axisBottom(x).tickSize(0))
      .call(g=>g.select('.domain').remove()).call(g=>g.selectAll('text').attr('fill','#829688').attr('font-size',10));
  }
  function drawReviews() {
    const root=d3.select('#reviewChart');root.selectAll('*').remove();
    const rows=selected.themes.slice(0,5);
    if(!rows.length) {
      root.append('p').attr('class','chart-empty').text('No review themes for this tract.');
      $('positiveQuote').textContent='No positive excerpt available.';
      $('negativeQuote').textContent='No complaint excerpt available.';
      return;
    }
    const w=510,h=rows.length*34+12,svg=root.append('svg').attr('viewBox',`0 0 ${w} ${h}`);
    const scale=d3.scaleLinear().domain([0,d3.max(rows,d=>d.positive+d.negative)||1]).range([0,300]);
    rows.forEach((d,i)=>{
      const y=i*34+5;
      svg.append('text').attr('x',6).attr('y',y+15).attr('font-size',11).attr('fill','#718578').text(d.name);
      svg.append('rect').attr('x',126).attr('y',y+2).attr('width',300).attr('height',19).attr('fill','#edf2ed').attr('rx',3);
      svg.append('rect').attr('x',126).attr('y',y+2).attr('width',scale(d.positive)).attr('height',19).attr('fill','#389271').attr('rx',2);
      svg.append('rect').attr('x',126+scale(d.positive)).attr('y',y+2).attr('width',scale(d.negative)).attr('height',19).attr('fill','#c98774').attr('rx',2);
      svg.append('text').attr('x',440).attr('y',y+16).attr('font-size',11).attr('fill','#315d45').text(number(d.positive+d.negative));
    });
    const praise=rows.find(d=>d.positive>0 && d.good);
    const complaint=selected.themes.find(d=>d.negative>0 && d.bad);
    $('positiveQuote').textContent=praise?`“${praise.good}”`:'No positive excerpt available.';
    $('negativeQuote').textContent=complaint?`“${complaint.bad}”`:'No complaint excerpt available.';
  }
  function updateEconomics() {
    compareBars('rentChart',[
      {label:'Estimated STR revenue (annual)',value:selected.revenue,color:'#319271'},
      {label:'Long-term rent (annual)',value:selected.rent,color:'#96b9a4'}
    ]);
    $('rentRatio').textContent=ratio(getRatio(selected));
    const nights=exists(selected.entire_price)&&selected.entire_price>0 && exists(selected.rent)
      ? Math.ceil(selected.rent/selected.entire_price):null;
    $('breakEven').textContent=exists(nights)?(nights>365?'>365':number(nights)):'N/A';
  }
  function updateWhatIf() {
    if (!selected) return;
    const beds=+$('bedrooms').value, guests=+$('guests').value, occupied=+$('nights').value;
    const mask=Number($('pool').checked)+2*Number($('parking').checked);
    const guestIndex=[2,4,6,8].indexOf(guests);
    const index=((beds-1)*4+guestIndex)*4+mask;
    const result=selected.scenarios[index];
    $('bedLabel').textContent=beds; $('nightsLabel').textContent=number(occupied);
    $('scenarioPrice').textContent=result?money(result[0]):'N/A';
    $('scenarioRevenue').textContent=result?money(result[0]*occupied):'N/A';
    if(!result){$('drivers').textContent='No model prediction for this tract.';$('scenarioInfo').textContent='Try another tract with enough listings.';return;}
    const gross=result[0]*occupied;
    if(exists(selected.rent)) $('scenarioInfo').textContent=`At ${number(occupied)} nights, estimated gross revenue is ${money(Math.abs(gross-selected.rent))} ${gross>=selected.rent?'above':'below'} local annual rent.`;
    else $('scenarioInfo').textContent='Local annual rent is not available for this tract.';
    const details=result[1].map(([id,pct])=>`${EXPLORER_FEATURES[id]} ${pct>=0?'+':''}${pct.toFixed(1)}%`);
    $('drivers').textContent='Leading SHAP associations: '+details.join(' · ')+'. These are not causal effects.';
  }
  function updateTract() {
    if(!selected)return;
    $('tractName').textContent=selected.name;
    $('tractId').textContent=`Census tract ${selected.geoid} · ${city==='austin'?'Austin area':'Nashville area'}`;
    $('tractPrice').textContent=money(selected.price);
    $('tractListings').textContent=number(selected.listings);
    $('tractRating').textContent=exists(selected.rating)?selected.rating.toFixed(2)+'/5':'N/A';
    $('tractNights').textContent=number(selected.occupied);
    compareBars('priceChart',[
      {label:'Observed median',value:selected.price,color:'#318d6b'},
      {label:'Predicted median',value:selected.predicted,color:'#99bdaa'}
    ]);
    $('priceNote').textContent='LightGBM baseline trained on Nashville listing characteristics. Austin is a held-out city; predictions are exploratory.';
    drawSeason();drawReviews();updateEconomics();updateWhatIf();
  }

  $('citySelect').addEventListener('change',e=>{city=e.target.value;loadCity();});
  $('metricSelect').addEventListener('change',e=>{metric=e.target.value;updateMapColors();});
  $('resetMap').addEventListener('click',()=>tractLayer && map.fitBounds(tractLayer.getBounds(),{padding:[15,15]}));
  $('seasonSelect').addEventListener('change',()=>selected&&drawSeason());
  ['bedrooms','guests','pool','parking','nights'].forEach(id=>$(id).addEventListener('input',updateWhatIf));
  loadCity();
})();
