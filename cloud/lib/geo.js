'use strict';
/** Distances. Pure module. Points are { latitude, longitude }. */
const rad = (d) => (d * Math.PI) / 180;
function km(a, b) {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
const hasPoint = (p) => !!p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);
function centroid(points) {
  const n = points.length;
  return {
    latitude: points.reduce((s, p) => s + p.latitude, 0) / n,
    longitude: points.reduce((s, p) => s + p.longitude, 0) / n,
  };
}
function pathKm(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += km(points[i - 1], points[i]);
  return total;
}
/** Straight-line distance → door-to-door minutes. Walk when short, otherwise transit. */
function travelMinutes(distanceKm) {
  if (distanceKm < 0.05) return 0;
  const street = distanceKm * 1.3;
  return Math.round(street <= 1.6 ? street * 13 : 10 + street * 3.2);
}
module.exports = { km, hasPoint, centroid, pathKm, travelMinutes };
