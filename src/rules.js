// Grading and hearing rules. Pure functions, shared by the data build (Node) and the game (browser).
import { distToLine } from './geo.js';

export const GRADES = ['trap', 'inferred', 'cited', 'observed']; // weakest first
export const NEAR_M = 250;
export const PRECISE_M = 100;
const NON_NATIVE = new Set(['introduced', 'invasive', 'cultivated']);
const OK_LICENCE = /creativecommons\.org\/(licenses\/by(-nc)?\/|publicdomain\/)/;

// First photo whose licence lets a non-commercial game show it with credit. No ND, no unlicensed.
export function usablePhoto(media = []) {
  const m = media.find((x) => x.type === 'StillImage' && x.identifier && OK_LICENCE.test(x.license || ''));
  return m ? { url: m.identifier, licence: m.license, creator: m.rightsHolder || m.creator || 'unknown' } : null;
}

// One card per GBIF record. role = entry from data/roles.json or undefined.
export function gradeRecord(rec, corridor, role) {
  const p = [rec.decimalLongitude, rec.decimalLatitude];
  const distanceM = Math.round(distToLine(p, corridor));
  const uncertaintyM = rec.coordinateUncertaintyInMeters ?? null;
  const photo = usablePhoto(rec.media);
  const sourced = Boolean(role && role.sourceUrl && role.status !== 'unknown');
  const precise = uncertaintyM !== null && uncertaintyM <= PRECISE_M;

  let grade, reason;
  if (role && NON_NATIVE.has(role.status)) {
    grade = 'trap';
    reason = `${role.status} species, so it says nothing about the native forest`;
  } else if (!sourced) {
    grade = 'inferred';
    reason = 'no published source for its role here';
  } else if (!precise) {
    grade = 'inferred';
    reason = uncertaintyM === null ? 'location uncertainty not recorded' : `location only good to ${uncertaintyM} m`;
  } else if (photo && distanceM <= NEAR_M) {
    grade = 'observed';
    reason = `photographed ${distanceM} m from the road, role sourced`;
  } else {
    grade = 'cited';
    reason = photo ? `role sourced, but ${distanceM} m from the road` : 'role sourced, no usable photo';
  }
  return { distanceM, uncertaintyM, photo, grade, reason };
}

// The developer attacks the weakest card: lowest grade, then farthest from the road.
export function pickAttack(cards) {
  return [...cards].sort(
    (a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade) || b.distanceM - a.distanceM,
  )[0];
}

export const breaks = (card) => card.grade === 'trap' || card.grade === 'inferred';

// Play a hand against a claim. Returns which card was attacked, whether it broke, and the verdict.
export function resolveHearing(claim, hand) {
  if (!hand.length) return { attacked: null, broke: false, won: false, missing: claim.needs };
  const attacked = pickAttack(hand);
  const broke = breaks(attacked);
  const standing = broke ? hand.filter((c) => c !== attacked) : hand;
  const covered = new Set(standing.flatMap((c) => c.tags || []));
  const missing = claim.needs.filter((t) => !covered.has(t));
  return { attacked, broke, won: missing.length === 0, missing };
}
