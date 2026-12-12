import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.Parse = { Error: class extends Error {}, Object: {}, Query: class {} }; // the modules only need the name at load time
const wiki = require('../../../cloud/lib/providers/mediawiki.js');
const overpass = require('../../../cloud/lib/providers/overpass.js');

test('Wikipedia fallback: real articles land in the right category', () => {
  const cases = [
    ['Jerónimos Monastery', 'Building in Santa Maria de Belém, Lisbon District, Portugal', 'religious'],
    ['Belém Cultural Center', 'Convention center in Lisbon, Portugal', 'theatre'],
    ['Calouste Gulbenkian Museum', 'Art museum in Lisbon, Portugal', 'museum'],
    ['São Jorge Castle', 'Historic castle in Lisbon, Portugal', 'historic'],
    ['Rossio', 'Square in Lisbon, Portugal', 'landmark'],
    ['Belém, Lisbon', 'District of Lisbon, Portugal', null],
    ['Estádio da Luz', 'Football stadium in Lisbon, Portugal', null],
    ['Banco de Portugal', 'Central Bank of Portugal', null],
    ['Gare do Oriente', 'Train station in Lisbon, Portugal', null],
    ['Ribeira Palace', 'Former royal residence in Lisbon, destroyed in 1755', null],
  ];
  for (const [title, text, want] of cases) assert.equal(wiki.classify(title, text), want, title);
});
test('Wikipedia text: pronunciation is removed, long text ends at a sentence', () => {
  assert.equal(wiki.tidy('Lisbon (  LIZ-bən; Portuguese: Lisboa [liʒˈβoɐ] ) is the capital.'), 'Lisbon is the capital.');
  assert.ok(wiki.tidy('A sentence here. '.repeat(100)).endsWith('.'));
});
test('Overpass: categories, centre of ways, skips closed places', () => {
  const places = overpass.parse({ elements: [
    { type: 'way', id: 1, center: { lat: 1, lon: 2 }, tags: { name: 'Torre', 'name:en': 'Tower', historic: 'castle', wikidata: 'Q1', wikipedia: 'pt:Torre' } },
    { type: 'node', id: 2, lat: 1, lon: 2, tags: { name: 'Old', tourism: 'museum', abandoned: 'yes' } },
    { type: 'node', id: 3, lat: 1, lon: 2, tags: { tourism: 'museum' } },
    { type: 'node', id: 4, lat: 1, lon: 2, tags: { name: 'Feira', amenity: 'marketplace' } },
  ] });
  assert.deepEqual(places.map((p) => [p.sourceId, p.name, p.category]), [['osm:way/1', 'Tower', 'historic'], ['osm:node/4', 'Feira', 'market']]);
});
