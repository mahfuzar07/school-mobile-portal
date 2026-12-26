import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleMapsUrl,
  buildOsmMapHtml,
  formatGpsUpdatedAgo,
  groupPtmSlotsByDate,
  isValidGpsCoords,
} from './phase-c-helpers.ts';

test('isValidGpsCoords validates latitude and longitude bounds', () => {
  assert.equal(isValidGpsCoords(23.8103, 90.4125), true);
  assert.equal(isValidGpsCoords(-90, -180), true);
  assert.equal(isValidGpsCoords(91, 90), false);
  assert.equal(isValidGpsCoords(23, 181), false);
  assert.equal(isValidGpsCoords(Number.NaN, 90), false);
});

test('buildGoogleMapsUrl and buildOsmMapHtml escape label and format coordinates', () => {
  const url = buildGoogleMapsUrl(23.8103, 90.4125);
  assert.match(url, /google\.com\/maps\/search\/\?api=1&query=23\.810300%2C90\.412500/);

  const html = buildOsmMapHtml(23.8103, 90.4125, "Bus <1> & 'Main'");
  assert.match(html, /23\.810300, 90\.412500/);
  assert.match(html, /Bus &lt;1&gt; &amp; &#39;Main&#39;/);
  assert.match(html, /tile\.openstreetmap\.org/);
});

test('formatGpsUpdatedAgo formats elapsed signal age cleanly', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  assert.equal(formatGpsUpdatedAgo(null, now), 'No signal yet');
  assert.equal(formatGpsUpdatedAgo('2026-12-26T11:59:55.000Z', now), 'Just now');
  assert.equal(formatGpsUpdatedAgo('2026-12-26T11:59:20.000Z', now), '40s ago');
  assert.equal(formatGpsUpdatedAgo('2026-12-26T11:55:00.000Z', now), '5m ago');
  assert.equal(formatGpsUpdatedAgo('2026-12-26T09:00:00.000Z', now), '3h ago');
});

test('groupPtmSlotsByDate groups and sorts ascending by YYYY-MM-DD', () => {
  const grouped = groupPtmSlotsByDate([
    { id: '2', meetingDate: '2026-12-31T00:00:00.000Z' },
    { id: '1', meetingDate: '2026-12-29T00:00:00.000Z' },
    { id: '3', meetingDate: '2026-12-29T00:00:00.000Z' },
  ]);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].date, '2026-12-29');
  assert.equal(grouped[0].items.length, 2);
  assert.equal(grouped[1].date, '2026-12-31');
  assert.equal(grouped[1].items.length, 1);
});
