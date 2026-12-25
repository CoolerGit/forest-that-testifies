import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distToLine, insideEdges } from '../src/geo.js';
import { gradeRecord, pickAttack, resolveHearing, usablePhoto } from '../src/rules.js';

const road = [[101.48, 3.13], [101.481, 3.13]]; // ~111 m east-west
const near = (dLat) => ({ decimalLongitude: 101.4805, decimalLatitude: 3.13 + dLat });
const cc = { type: 'StillImage', identifier: 'x.jpg', license: 'http://creativecommons.org/licenses/by-nc/4.0/' };
const native = { status: 'native', sourceUrl: 'https://example.org', tags: ['soil'] };

test('distance to a line in metres', () => {
  assert.ok(Math.abs(distToLine([101.4805, 3.131], road) - 110.6) < 1);
});

test('point in polygon edges', () => {
  const sq = [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]];
  assert.equal(insideEdges([0.5, 0.5], sq), true);
  assert.equal(insideEdges([1.5, 0.5], sq), false);
});

test('licences: ND and unlicensed are rejected', () => {
  assert.equal(usablePhoto([{ ...cc, license: 'http://creativecommons.org/licenses/by-nc-nd/4.0/' }]), null);
  assert.equal(usablePhoto([{ ...cc, license: '' }]), null);
  assert.ok(usablePhoto([cc]));
});

test('grades', () => {
  const g = (rec, role) => gradeRecord(rec, road, role).grade;
  assert.equal(g({ ...near(0.001), coordinateUncertaintyInMeters: 10, media: [cc] }, native), 'observed');
  assert.equal(g({ ...near(0.005), coordinateUncertaintyInMeters: 10, media: [cc] }, native), 'cited');
  assert.equal(g({ ...near(0.001), coordinateUncertaintyInMeters: 500, media: [cc] }, native), 'inferred');
  assert.equal(g({ ...near(0.001), coordinateUncertaintyInMeters: 10, media: [cc] }, undefined), 'inferred');
  assert.equal(g({ ...near(0.001), coordinateUncertaintyInMeters: 10, media: [cc] }, { ...native, status: 'invasive' }), 'trap');
});

test('developer attacks weakest first until a card holds', () => {
  const claim = { needs: ['soil', 'canopy'] };
  const obs = { grade: 'observed', distanceM: 50, tags: ['soil'] };
  const cit = { grade: 'cited', distanceM: 400, tags: ['canopy'] };
  const trap = { grade: 'trap', distanceM: 20, tags: ['canopy'] };
  const inf = { grade: 'inferred', distanceM: 900, tags: ['canopy'] };
  assert.equal(pickAttack([obs, cit, trap]), trap);

  const lost = resolveHearing(claim, [obs, trap, inf]);
  assert.deepEqual(lost.attacks.map((a) => [a.card, a.broke]), [[trap, true], [inf, true], [obs, false]]);
  assert.equal(lost.won, false);
  assert.deepEqual(lost.missing, ['canopy']);

  const won = resolveHearing(claim, [obs, cit, trap]);
  assert.deepEqual(won.attacks.map((a) => a.card), [trap, cit]);
  assert.equal(won.won, true);
  assert.equal(resolveHearing(claim, []).won, false);
});
