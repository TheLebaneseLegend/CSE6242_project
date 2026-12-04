"""Check that map, seasonality, and review data have matching tract identifiers."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'
EXPECTED = {'austin': 471, 'nashville': 174}


def read_json(name):
    with (DATA / name).open(encoding='utf-8') as file:
        return json.load(file)


for city, expected in EXPECTED.items():
    geometry = read_json(f'{city}.geojson')
    seasons = read_json(f'{city}_seasonality.json')
    reviews = read_json(f'{city}_reviews.json')
    ids = [item['properties']['geoid'] for item in geometry['features']]

    assert len(ids) == expected, f'{city}: expected {expected} tracts'
    assert len(set(ids)) == expected, f'{city}: duplicate tract IDs'
    assert all(len(geoid) == 11 and geoid.isdigit() for geoid in ids)
    assert set(ids) == set(seasons) == set(reviews), f'{city}: IDs do not join'
    assert all(feature.get('geometry') for feature in geometry['features'])
    assert all(len(row.get('monthly', [])) == 12 for row in seasons.values())
    assert all(set(row) == {'monthly'} for row in seasons.values()), 'Extra model fields in seasons'
    assert all('predicted' not in feature['properties'] for feature in geometry['features'])

    review_tracts = sum(item.get('n_sentences', 0) > 0 for item in reviews.values())
    calendar_tracts = sum(any(m.get('total', 0) > 0 for m in row['monthly'])
                          for row in seasons.values())
    print(f'{city.title()}: {expected} tracts, {review_tracts} with review evidence, '
          f'{calendar_tracts} with calendar observations')

print('All data checks passed.')
