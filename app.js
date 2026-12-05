/* Team 88 | D3 charts and Leaflet census tract map. Data stays in data/. */
'use strict';

const $ = id => document.getElementById(id);
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const palette = ['#edf4ec','#d6e8da','#a9d1b5','#72b18c','#397a57'];
const cities = {
  austin: { name:'Austin', center:[30.28,-97.75], zoom:10.5 },
  nashville: { name:'Nashville', center:[36.16,-86.78], zoom:10.5 }
};
const metrics = {
  median_price: ['Median nightly price','money'],
  n_listings: ['Listing count','count'],
  listings_per_1k_units: ['Listings per 1,000 homes','decimal'],
  str_to_ltr_ratio: ['STR / long-term rent','ratio'],
  median_occupied_nights: ['Estimated occupied nights','count'],
  negative_share: ['Negative-labeled reviews','percent']
};
let map;
const state = {
  city:'austin',metric:'median_price',seasonMetric:'unavailable',
  geometry:null,reviews:{},season:{},tractLayer:null,selected:null,
  pinned:null,cityMedian:null,scale:null,monthRange:[0,11],loading:0,
  whatif:null,whatifError:null
};
const numeric = v => typeof v === 'number' && Number.isFinite(v);
const count = v => numeric(v) ? Math.round(v).toLocaleString() : '—';
const dollars = v => numeric(v) ? '$'+Math.round(v).toLocaleString() : '—';
const decimal = v => numeric(v) ? v.toFixed(1) : '—';
const percentage = v => numeric(v) ? (v*100).toFixed(1)+'%' : '—';
const ratio = v => numeric(v) ? v.toFixed(2)+'×' : '—';
const format = (v,kind) => kind==='money' ? dollars(v) : kind==='ratio' ? ratio(v) : kind==='percent' ? percentage(v) : kind==='decimal' ? decimal(v) : count(v);
const median = arr => {
  const a=arr.filter(numeric).sort((a,b)=>a-b); const n=a.length;
  return n ? (n%2 ? a[(n-1)/2] : (a[n/2-1]+a[n/2])/2) : null;
};
const props = feature => feature.properties;
const reviewFor = feature => state.reviews[String(props(feature).geoid)] || {};
const seasonFor = feature => state.season[String(props(feature).geoid)]?.monthly || [];
const valueFor = feature => state.metric === 'negative_share'
  ? (reviewFor(feature).n_sentences>0 ? reviewFor(feature).negative_share : null)
  : props(feature)[state.metric];
const current = () => state.selected?.feature || null;

function error(message) {
  $('errorMessage').hidden=false; $('errorMessage').textContent=message;
  console.error(message);
}
function clearError(){ $('errorMessage').hidden=true; }
function initMap() {
  map = L.map('map',{scrollWheelZoom:false,preferCanvas:true,zoomSnap:0.5});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:'© OpenStreetMap contributors',maxZoom:18
  }).addTo(map);
}
function resetView(){const c=cities[state.city];map.setView(c.center,c.zoom);}
function shapeStyle(layer){
  const v=valueFor(layer.feature); const chosen=layer===state.selected;
  return {fillColor:numeric(v)?state.scale(v):'#e2e7e2',fillOpacity:.88,
    color:chosen?'#20563d':'#f6f9f5',weight:chosen?2.5:.45};
}
function colorMap(){
  const values=state.geometry.features.map(valueFor).filter(numeric).sort((a,b)=>a-b);
  const lo=d3.quantile(values,.05)??0; const upper=d3.quantile(values,.95)??1;
  const hi=upper>lo?upper:lo+1;
  state.scale=d3.scaleQuantize().domain([lo,hi]).range(palette);
  const [label,kind]=metrics[state.metric];
  $('legendLabel').textContent=label;$('legendLow').textContent=format(lo,kind);
  $('legendHigh').textContent='≥ '+format(hi,kind);
  d3.select('#legendSwatches').selectAll('i').data(palette).join('i')
    .style('background-color',d=>d);
  state.tractLayer.eachLayer(layer=>{
    layer.setStyle(shapeStyle(layer));
    const p=props(layer.feature);
    layer.setTooltipContent(`${p.tract_name}<br>${label}: <b>${format(valueFor(layer.feature),kind)}</b>`);
  });
  state.selected?.bringToFront();
}
function selectTract(layer){
  const before=state.selected;state.selected=layer;
  if(before && before!==layer) before.setStyle(shapeStyle(before));
  layer.setStyle(shapeStyle(layer));layer.bringToFront();
  state.monthRange=[0,11];updatePanels();
}
function drawMap(){
  if(state.tractLayer) map.removeLayer(state.tractLayer);
  state.selected=null;state.pinned=null;
  state.tractLayer=L.geoJSON(state.geometry,{
    style:()=>({fillColor:'#d4e4d7',color:'#f6f9f5',weight:.45,fillOpacity:.88}),
    onEachFeature:(feature,layer)=>{
      layer.bindTooltip(props(feature).tract_name,{sticky:true});
      layer.on('click',()=>selectTract(layer));
      layer.on('mouseover',()=>{if(layer!==state.selected)layer.setStyle({color:'#326a4a',weight:1.5});});
      layer.on('mouseout',()=>layer.setStyle(shapeStyle(layer)));
    }
  }).addTo(map);
  colorMap();resetView();
  // Choose a tract with enough observed metrics for the first view.
  const candidates=state.tractLayer.getLayers().filter(l=>{
    const p=props(l.feature);
    return p.n_listings>=15 && numeric(p.median_price) &&
      numeric(p.median_str_revenue_entire) && numeric(p.ltr_annual_rent) &&
      reviewFor(l.feature).n_sentences>0 && seasonFor(l.feature).some(m=>m.total>0);
  });
  candidates.sort((a,b)=>Math.abs(props(a.feature).n_listings-55)-Math.abs(props(b.feature).n_listings-55));
  const first=candidates[0] || state.tractLayer.getLayers().find(l=>props(l.feature).n_listings>0);
  if(first) selectTract(first);
  setTimeout(()=>map.invalidateSize(),120);
}
function updateCityTotals(){
  const all=state.geometry.features.map(props);
  state.cityMedian=median(all.map(p=>p.median_price));
  $('cityTracts').textContent=count(all.length);
  $('cityListings').textContent=count(d3.sum(all,p=>p.n_listings||0));
  $('cityPrice').textContent=dollars(state.cityMedian);
  $('cityRatio').textContent=ratio(median(all.map(p=>p.str_to_ltr_ratio)));
}
function updatePanels(){
  const feature=current();if(!feature)return;
  const p=props(feature),rev=reviewFor(feature),season=seasonFor(feature);
  $('tractName').textContent=p.tract_name;$('tractId').textContent='Census tract '+p.geoid;
  const details={tractListings:count(p.n_listings),tractActive:count(p.n_active),tractPrice:dollars(p.median_price),
    tractNights:count(p.median_occupied_nights),tractRating:numeric(p.mean_rating)?p.mean_rating.toFixed(2)+' / 5':'—',
    tractDensity:decimal(p.listings_per_1k_units),tractIncome:dollars(p.median_hh_income),
    tractMonthlyRent:dollars(p.median_gross_rent)};
  for(const [id,value] of Object.entries(details)) $(id).textContent=value;
  $('pinButton').disabled=!numeric(p.median_price);
  $('pinButton').textContent=state.pinned===p.geoid?'Unpin comparison tract':'Pin tract for comparison';
  $('comparisonNote').textContent=state.pinned
    ? 'Pinned: '+(state.geometry.features.find(f=>props(f).geoid===state.pinned)?.properties.tract_name||state.pinned)+'. Select another tract to compare.'
    : 'Optional: pin this tract, then click another tract on the map.';
  drawPrices(p);drawSeason(season);drawTopics(rev);drawEconomics(p);drawWhatif();
}
function horizontalBars(id,items){
  const target=d3.select('#'+id);target.selectAll('*').remove();
  const valid=items.filter(d=>numeric(d.value));
  if(!valid.length){target.append('p').attr('class','empty').text('No data available for this tract.');return;}
  const w=520,row=58,h=items.length*row+4,scale=d3.scaleLinear()
    .domain([0,d3.max(valid,d=>d.value)||1]).range([0,w-20]);
  const svg=target.append('svg').attr('viewBox',`0 0 ${w} ${h}`);
  items.forEach((d,i)=>{
    const y=i*row+5;
    svg.append('text').attr('x',8).attr('y',y+12).attr('class','chart-label').text(d.label);
    svg.append('text').attr('x',w-8).attr('y',y+12).attr('text-anchor','end')
      .attr('class','chart-value').text(d.kind==='ratio'?ratio(d.value):dollars(d.value));
    svg.append('rect').attr('x',8).attr('y',y+22).attr('width',w-16).attr('height',16)
      .attr('rx',3).attr('fill','#eef3ed');
    if(numeric(d.value))svg.append('rect').attr('x',8).attr('y',y+22)
      .attr('width',scale(Math.max(0,d.value))).attr('height',16).attr('rx',3)
      .attr('fill',d.color||'#4e936b');
  });
}
function drawPrices(p){
  const pin=state.geometry.features.find(f=>props(f).geoid===state.pinned);
  const rows=[{label:'Selected tract',value:p.median_price,color:'#397a57'},
    {label:'City median of tract medians',value:state.cityMedian,color:'#a2c4ac'}];
  if(pin && props(pin).geoid!==p.geoid)rows.push({label:'Pinned '+props(pin).tract_name,value:props(pin).median_price,color:'#8b9f8f'});
  horizontalBars('priceChart',rows);
  const delta=numeric(p.median_price)&&numeric(state.cityMedian)&&state.cityMedian>0
    ? 100*(p.median_price/state.cityMedian-1):null;
  $('priceNote').textContent=numeric(delta)
    ? `Selected tract's observed median is ${Math.abs(delta).toFixed(1)}% ${delta>=0?'above':'below'} the city median of tract medians.`
    : 'Observed median price is not available for this tract.';
}
function drawSeason(monthly){
  const target=d3.select('#seasonChart').html('');
  if(!monthly.some(m=>m.total>0)){
    target.append('p').attr('class','empty').text('No monthly calendar data for this tract.');
    $('seasonNote').textContent='No monthly data available.';return;
  }
  const mode=state.seasonMetric;
  const data=months.map((month,i)=>({month,i,value:mode==='reviews'?monthly[i]?.reviews:
    monthly[i]?.total>0?100*monthly[i].unavailable/monthly[i].total:null}));
  const w=520,h=215,left=39,right=12,top=12,bottom=34,base=h-bottom;
  const max=mode==='reviews'?Math.max(1,d3.max(data,d=>d.value||0)):100;
  const x=d3.scaleBand().domain(d3.range(12)).range([left,w-right]).padding(.22);
  const y=d3.scaleLinear().domain([0,max]).nice().range([base,top]);
  const svg=target.append('svg').attr('viewBox',`0 0 ${w} ${h}`);
  svg.append('g').attr('class','axis').attr('transform',`translate(${left},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(v=>mode==='reviews'?v:v+'%'))
    .call(g=>g.select('.domain').remove());
  svg.selectAll('rect.month').data(data).join('rect').attr('class','month')
    .attr('x',d=>x(d.i)).attr('width',x.bandwidth()).attr('rx',2)
    .attr('y',d=>numeric(d.value)?y(d.value):base)
    .attr('height',d=>numeric(d.value)?Math.max(0,base-y(d.value)):0)
    .attr('fill','#74ad87')
    .append('title').text(d=>d.month+': '+(numeric(d.value)?(mode==='reviews'?count(d.value):d.value.toFixed(1)+'% unavailable'):'No data'));
  svg.append('g').attr('class','axis').attr('transform',`translate(0,${base+4})`)
    .call(d3.axisBottom(x).tickSize(0).tickFormat(i=>months[i]))
    .call(g=>g.select('.domain').remove());
  const brush=d3.brushX().extent([[left,top],[w-right,base]])
    .on('end',event=>{
      if(!event.sourceEvent || !event.selection)return;
      const [a,b]=event.selection;
      state.monthRange=[Math.min(11,Math.max(0,Math.floor((a-left)/x.step()))),
        Math.min(11,Math.max(0,Math.ceil((b-left)/x.step())-1))];
      if(state.monthRange[1]<state.monthRange[0])state.monthRange[1]=state.monthRange[0];
      seasonSummary();
    });
  svg.append('g').attr('class','brush').call(brush)
    .call(brush.move,[x(state.monthRange[0]),x(state.monthRange[1])+x.bandwidth()]);
  svg.select('.selection').attr('fill','#549c6f').attr('fill-opacity',.18).attr('stroke','#549c6f');
  seasonSummary();
}
function seasonSummary(){
  const f=current();if(!f)return;
  const monthly=seasonFor(f),[start,end]=state.monthRange;
  const selected=monthly.slice(start,end+1);
  const total=d3.sum(selected,m=>m.total||0),unavailable=d3.sum(selected,m=>m.unavailable||0);
  const reviews=d3.sum(selected,m=>m.reviews||0);
  $('seasonNote').textContent=`${months[start]}–${months[end]}: ${total>0?(100*unavailable/total).toFixed(1)+'% of calendar nights unavailable':'no calendar data'} · ${count(reviews)} reviews. Drag to change months.`;
}
function drawTopics(review){
  $('negativeShare').textContent=review.n_sentences>0?percentage(review.negative_share):'—';
  $('reviewCoverage').textContent=review.n_sentences>0
    ? count(review.n_sentences)+' classified sentences from '+count(review.n_listings_with_features)+' listings'
    : 'No classified reviews for this tract';
  const target=d3.select('#topicChart').html('');
  const key=$('topicSort').value==='negative'?'negative':'sentences';
  const data=(review.topics||[]).filter(t=>t.sentences>0).sort((a,b)=>(b[key]||0)-(a[key]||0)).slice(0,5);
  if(!data.length){target.append('p').attr('class','empty').text('No review-theme data available.');return;}
  const w=550,h=data.length*42+6,left=224,max=Math.max(1,d3.max(data,d=>d[key]||0));
  const scale=d3.scaleLinear().domain([0,max]).range([0,258]);
  const svg=target.append('svg').attr('viewBox',`0 0 ${w} ${h}`);
  data.forEach((d,i)=>{
    const y=i*42+9;
    svg.append('text').attr('x',2).attr('y',y+12).attr('class','chart-label')
      .text(d.name.length>33?d.name.slice(0,31)+'…':d.name).append('title').text(d.name);
    svg.append('rect').attr('x',left).attr('y',y).attr('width',258).attr('height',16)
      .attr('rx',2).attr('fill','#edf3ee');
    svg.append('rect').attr('x',left).attr('y',y).attr('width',scale(d[key]||0)).attr('height',16)
      .attr('rx',2).attr('fill',key==='negative'?'#ad8d76':'#72af8d');
    svg.append('text').attr('x',w-9).attr('y',y+12).attr('text-anchor','end')
      .attr('class','chart-value').text(count(d[key]));
  });
}
function drawEconomics(p){
  horizontalBars('rentChart',[
    {label:'Estimated annual STR revenue (entire homes)',value:p.median_str_revenue_entire,color:'#397a57'},
    {label:'Annual long-term rent (ACS)',value:p.ltr_annual_rent,color:'#a2c4ac'}
  ]);
  $('rentRatio').textContent=ratio(p.str_to_ltr_ratio);
  const gap=numeric(p.median_str_revenue_entire)&&numeric(p.ltr_annual_rent)
    ? p.median_str_revenue_entire-p.ltr_annual_rent:null;
  $('rentGap').textContent=numeric(gap)?(gap<0?'−':'')+dollars(Math.abs(gap)):'—';
}
// The scenario table was produced offline using a listing + ACS LightGBM baseline.
// Grid order: bedrooms (1–5) × guest capacity (2,4,6,8) × amenity mask (0–7).
function whatifIndex(bedrooms,guests,pool,parking,workspace){
  const guestIndex=[2,4,6,8].indexOf(guests);
  if(bedrooms<1||bedrooms>5||guestIndex<0) return -1;
  const mask=(pool?1:0)+(parking?2:0)+(workspace?4:0);
  return (bedrooms-1)*32+guestIndex*8+mask;
}
function whatifControls(enabled){
  ['whatifBedrooms','whatifGuests','whatifPool','whatifParking','whatifWorkspace']
    .forEach(id=>$(id).disabled=!enabled);
}
function whatifSelection(){
  return whatifIndex(Number($('whatifBedrooms').value),Number($('whatifGuests').value),
    $('whatifPool').checked,$('whatifParking').checked,$('whatifWorkspace').checked);
}
function drawWhatif(){
  const feature=current();
  const scenarios=feature&&state.whatif?.scenarios?.[String(props(feature).geoid)];
  const available=Array.isArray(scenarios)&&scenarios.length===160;
  whatifControls(available);
  $('whatifObserved').textContent=feature?dollars(props(feature).median_price):'—';
  const chart=d3.select('#whatifDrivers').html('');
  if(!available){
    $('whatifPrice').textContent='—';$('whatifDelta').textContent='—';
    const message=state.whatifError||'No model scenario data for this tract.';
    $('whatifNote').textContent=message;
    chart.append('p').attr('class','empty').text('Model drivers unavailable.');
    return;
  }
  const index=whatifSelection();
  const [price,drivers]=scenarios[index]||[null,[]];
  // Reference is 2 bedrooms, 4 guests, with the three optional amenities off.
  const reference=scenarios[whatifIndex(2,4,false,false,false)]?.[0];
  $('whatifPrice').textContent=dollars(price);
  const change=numeric(price)&&numeric(reference)&&reference>0?100*(price/reference-1):null;
  $('whatifDelta').textContent=numeric(change)?`${change>=0?'+':'−'}${Math.abs(change).toFixed(1)}%`:'—';
  $('whatifNote').textContent='A representative entire-home listing in this tract; other attributes remain fixed. The change is relative to a 2-bedroom, 4-guest scenario with the three optional amenities off.';
  const data=(drivers||[]).map(([idx,pct])=>({name:state.whatif.features[idx]||'Other',value:pct}))
    .filter(d=>numeric(d.value)).slice(0,4);
  if(!data.length){chart.append('p').attr('class','empty').text('No model drivers available.');return;}
  const w=490,h=35*data.length+10,barX=224,barWidth=158;
  const max=Math.max(10,d3.max(data,d=>Math.abs(d.value))||10);
  const sx=d3.scaleLinear().domain([-max,max]).range([barX,barX+barWidth]);
  const middle=sx(0);
  const svg=chart.append('svg').attr('viewBox',`0 0 ${w} ${h}`);
  data.forEach((d,i)=>{
    const y=7+i*35;
    svg.append('text').attr('x',0).attr('y',y+13).attr('class','chart-label').text(d.name);
    svg.append('rect').attr('x',barX).attr('y',y+2).attr('width',barWidth).attr('height',16)
      .attr('fill','#f0f3ef').attr('rx',2);
    svg.append('line').attr('x1',middle).attr('x2',middle).attr('y1',y).attr('y2',y+20)
      .attr('stroke','#a4b4aa');
    svg.append('rect').attr('x',Math.min(middle,sx(d.value))).attr('y',y+2)
      .attr('width',Math.abs(sx(d.value)-middle)).attr('height',16).attr('rx',2)
      .attr('fill',d.value>=0?'#4b9368':'#ae8576');
    svg.append('text').attr('x',w-5).attr('y',y+15).attr('text-anchor','end')
      .attr('class','chart-value').text((d.value>=0?'+':'')+d.value.toFixed(1)+'%');
  });
}
async function fetchJSON(path){
  const response=await fetch(path);
  if(!response.ok)throw new Error(`${path}: HTTP ${response.status}`);
  try{return await response.json();}catch{throw new Error(`${path}: invalid JSON`);}
}
async function loadCity(city){
  const request=++state.loading;$('dataStatus').textContent='Loading '+cities[city].name+'…';
  clearError();
  try{
    const [geo,reviews,season,modelResult]=await Promise.all([
      fetchJSON(`data/${city}.geojson`),fetchJSON(`data/${city}_reviews.json`),
      fetchJSON(`data/${city}_seasonality.json`),
      fetchJSON(`data/${city}_whatif.json`).then(data=>({data,error:null}))
        .catch(e=>({data:null,error:'What-if scenarios could not load: '+e.message}))
    ]);
    if(request!==state.loading)return;
    if(!Array.isArray(geo.features)||!geo.features.length)throw new Error('Tract data is empty');
    state.city=city;state.geometry=geo;state.reviews=reviews;state.season=season;
    state.whatif=modelResult.data;state.whatifError=modelResult.error;
    $('whatifBedrooms').value='2';$('whatifGuests').value='4';
    ['whatifPool','whatifParking','whatifWorkspace'].forEach(id=>$(id).checked=false);
    state.monthRange=[0,11];updateCityTotals();drawMap();
    $('dataStatus').textContent=cities[city].name+' · '+count(geo.features.length)+' tracts loaded';
  }catch(e){
    if(request!==state.loading)return;
    $('dataStatus').textContent='Data loading failed';
    error(e.message+'. Run the local Python server and verify the data/ folder is present.');
  }
}
function main(){
  if(!window.d3||!window.L){
    $('dataStatus').textContent='D3 or Leaflet unavailable';
    error('The D3 or Leaflet library did not load. Connect to the internet or check browser/network blocking of jsDelivr, cdnjs, and unpkg.');
    return;
  }
  initMap();
  $('citySelect').addEventListener('change',e=>loadCity(e.target.value));
  $('metricSelect').addEventListener('change',e=>{state.metric=e.target.value;if(state.tractLayer)colorMap();});
  $('seasonMetric').addEventListener('change',e=>{state.seasonMetric=e.target.value;if(current())drawSeason(seasonFor(current()));});
  $('topicSort').addEventListener('change',()=>{if(current())drawTopics(reviewFor(current()));});
  $('resetView').addEventListener('click',resetView);
  ['whatifBedrooms','whatifGuests','whatifPool','whatifParking','whatifWorkspace']
    .forEach(id=>$(id).addEventListener('change',drawWhatif));
  $('pinButton').addEventListener('click',()=>{
    const f=current();if(!f)return;
    state.pinned=state.pinned===props(f).geoid?null:props(f).geoid;updatePanels();
  });
  loadCity('austin');
}
main();
