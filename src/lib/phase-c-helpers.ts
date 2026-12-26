export function isValidGpsCoords(lat: unknown, lng: unknown): lat is number {
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
}

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${latitude.toFixed(6)},${longitude.toFixed(6)}`,
  )}`;
}

export function formatGpsUpdatedAgo(
  isoDate: string | null | undefined,
  nowMs = Date.now(),
): string {
  if (!isoDate) return 'No signal yet';
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'No signal yet';
  const diffSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

/**
 * Generates a self-contained Leaflet + OpenStreetMap HTML snippet for live bus
 * tracking inside WebView with zero paid API keys required.
 */
export function buildOsmMapHtml(
  latitude: number,
  longitude: number,
  label: string,
): string {
  const safeLat = Number(latitude).toFixed(6);
  const safeLng = Number(longitude).toFixed(6);
  const safeLabel = String(label || 'School Bus')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #eef2ff; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var map = L.map('map', { zoomControl: true }).setView([${safeLat}, ${safeLng}], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(map);
  var marker = L.marker([${safeLat}, ${safeLng}]).addTo(map).bindPopup('${safeLabel}').openPopup();
  window.updateBusPosition = function(lat, lng, text) {
    marker.setLatLng([lat, lng]);
    if (text) marker.setPopupContent(text);
    map.panTo([lat, lng], { animate: true });
  };
</script>
</body>
</html>`;
}

export interface PtmSlotDateLike {
  meetingDate: string;
}

export function groupPtmSlotsByDate<T extends PtmSlotDateLike>(
  slots: T[],
): Array<{ date: string; items: T[] }> {
  const map = new Map<string, T[]>();
  for (const slot of slots) {
    const key = String(slot.meetingDate).slice(0, 10);
    const list = map.get(key) ?? [];
    list.push(slot);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items }));
}
