"""Check the final dashboard's separate GeoJSON/JSON data files."""
from pathlib import Path
import json

root=Path(__file__).resolve().parents[1]/'data'
for city,expected in [('austin',471),('nashville',174)]:
    geo=json.loads((root/f'{city}.geojson').read_text())
    review=json.loads((root/f'{city}_reviews.json').read_text())
    season=json.loads((root/f'{city}_seasonality.json').read_text())
    ids=[str(f['properties']['geoid']) for f in geo['features']]
    assert len(ids)==expected and len(set(ids))==expected
    assert set(review).issubset(ids) and set(season).issubset(ids)
    for tract,summary in season.items():
        assert len(summary.get('monthly',[]))==12
        for month in summary['monthly']:
            assert month['total']>=0 and 0<=month['unavailable']<=month['total']
    for tract,r in review.items():
        assert r['n_sentences']>=0
        if r['n_sentences']>0:
            assert r['negative_share'] is not None and 0<=r['negative_share']<=1
    print(city.title(),':',len(ids),'tracts,',len(review),'review records,',len(season),'season records – OK')
