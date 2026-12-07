import { LngLatBounds } from 'mapbox-gl';
import type { ExpressionSpecification, Map as MapboxMap } from 'mapbox-gl';
import { isNarrowView } from '@/app/components/narrow';
import { getCountryCenter } from '@/app/lib/countries';
import type { BoundsTuple, LngLatTuple } from './types';

const FOCUS_DURATION_MS = 1400;
const FOCUS_EDGE_FRAC = 0.14;
const COUNTRY_FOCUS_ZOOM = 5.2;
const COUNTRY_FOCUS_MAX_ZOOM = 5.8;
const STATE_FOCUS_ZOOM = 5.8;
const STATE_FOCUS_MAX_ZOOM = 6;
const PREVIEW_ZOOM = 2.55;
const PREVIEW_DURATION_MS = 750;
const FOCUS_BOUNDS_OVERRIDES: Record<string, BoundsTuple> = {
  US: [[-124.8, 24.4], [-66.9, 49.4]],
};

export const isCountryCode = (code: string) => !code.includes('-');

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const FOCUS_EASE = { duration: FOCUS_DURATION_MS, easing: easeOutCubic, essential: true };
const NO_PADDING = { top: 0, bottom: 0, left: 0, right: 0 };

export const WORLDVIEW_FILTER: ExpressionSpecification = [
  'any',
  ['==', ['get', 'worldview'], 'all'],
  ['in', 'US', ['get', 'worldview']],
];

export const countryFilterFor = (code: string): ExpressionSpecification => [
  'all',
  ['==', ['get', 'iso_3166_1'], code],
  WORLDVIEW_FILTER,
];

export const stateFilterFor = (code: string): ExpressionSpecification => [
  '==',
  ['get', 'iso_3166_2'],
  code,
];

export const boundsCenter = ([[west, south], [east, north]]: BoundsTuple): LngLatTuple => [
  (west + east) / 2,
  (south + north) / 2,
];

const extendBounds = (bounds: LngLatBounds, coordinates: unknown): void => {
  if (!Array.isArray(coordinates) || coordinates.length === 0) return;
  if (typeof coordinates[0] === 'number') {
    bounds.extend(coordinates as LngLatTuple);
    return;
  }
  coordinates.forEach((part) => extendBounds(bounds, part));
};

const sourceBounds = (map: MapboxMap, code: string, isCountry: boolean): BoundsTuple | null => {
  const features = isCountry
    ? map.querySourceFeatures('country-boundaries', {
        sourceLayer: 'country_boundaries',
        filter: countryFilterFor(code),
      })
    : map.querySourceFeatures('states', {
        sourceLayer: 'regions',
        filter: stateFilterFor(code),
      });

  const bounds = new LngLatBounds();
  features.forEach(({ geometry }) => {
    if (geometry.type !== 'Point' && 'coordinates' in geometry) {
      extendBounds(bounds, geometry.coordinates);
    }
  });
  return bounds.isEmpty() ? null : (bounds.toArray() as BoundsTuple);
};

export const hasFocusBounds = (map: MapboxMap, code: string, isCountry: boolean) =>
  Boolean(FOCUS_BOUNDS_OVERRIDES[code] ?? sourceBounds(map, code, isCountry));

export const countryCenter = (code: string): LngLatTuple | null => {
  const override = FOCUS_BOUNDS_OVERRIDES[code];
  return override ? boundsCenter(override) : getCountryCenter(code);
};

export const previewCountry = (map: MapboxMap, code: string) => {
  const center = countryCenter(code);
  if (!center) return;
  map.stop();
  map.easeTo({
    center,
    zoom: PREVIEW_ZOOM,
    padding: NO_PADDING,
    duration: PREVIEW_DURATION_MS,
    easing: easeOutCubic,
    essential: true,
  });
};

const focusPadding = (map: MapboxMap) => {
  const { clientWidth, clientHeight } = map.getContainer();
  const x = Math.round(clientWidth * FOCUS_EDGE_FRAC);
  const y = Math.round(clientHeight * FOCUS_EDGE_FRAC);
  return { top: y, bottom: y, left: x, right: x };
};

export type FocusFrame = { center: LngLatTuple; zoomCap: number | null };

const GLOBE_TILE_SIZE = 512;

// Globe diameter is worldSize / π - 2. Solve for the zoom whose disk fits
// inside the shorter screen edge with the same inset used for country bounds.
const globeFitZoom = (map: MapboxMap) => {
  const { clientWidth, clientHeight } = map.getContainer();
  const limit = Math.min(clientWidth, clientHeight) * (1 - 2 * FOCUS_EDGE_FRAC);
  return Math.log2(Math.max(limit + 2, 1) * Math.PI / GLOBE_TILE_SIZE);
};

const holdNarrowZoom = (map: MapboxMap, center: LngLatTuple, zoom: number) => {
  const floor = Math.min(map.getMinZoom(), zoom - 0.01);
  if (map.getMinZoom() > floor) map.setMinZoom(floor);
  map.setMaxZoom(Math.max(zoom, map.getMinZoom() + 0.01));
  map.easeTo({
    center,
    zoom,
    padding: NO_PADDING,
    ...FOCUS_EASE,
  });
};

const focusNarrow = (map: MapboxMap, bounds: BoundsTuple): FocusFrame => {
  const padding = focusPadding(map);
  const cap = globeFitZoom(map);
  if (map.getMinZoom() > cap) map.setMinZoom(cap - 0.01);

  const camera = map.cameraForBounds(bounds, { padding, maxZoom: cap });
  const center = boundsCenter(bounds);
  const zoom = Math.min(camera?.zoom ?? cap, cap);
  holdNarrowZoom(map, center, zoom);
  return { center, zoomCap: zoom };
};

export const focusLocation = (
  map: MapboxMap,
  code: string,
  isCountry: boolean,
  fallback: { lng: number; lat: number },
): FocusFrame => {
  map.stop();
  const bounds = FOCUS_BOUNDS_OVERRIDES[code] ?? sourceBounds(map, code, isCountry);
  const narrow = isNarrowView();

  if (bounds && narrow) return focusNarrow(map, bounds);

  if (bounds) {
    map.fitBounds(bounds, {
      padding: focusPadding(map),
      maxZoom: isCountry ? COUNTRY_FOCUS_MAX_ZOOM : STATE_FOCUS_MAX_ZOOM,
      ...FOCUS_EASE,
    });
    return { center: boundsCenter(bounds), zoomCap: null };
  }

  const center: LngLatTuple = [fallback.lng, fallback.lat];
  if (narrow) {
    const zoom = globeFitZoom(map);
    holdNarrowZoom(map, center, zoom);
    return { center, zoomCap: zoom };
  }

  map.easeTo({
    center,
    zoom: Math.max(map.getZoom(), isCountry ? COUNTRY_FOCUS_ZOOM : STATE_FOCUS_ZOOM),
    ...FOCUS_EASE,
  });
  return { center, zoomCap: null };
};

export const recenterGlobe = (map: MapboxMap, center: LngLatTuple | null, zoom: number | null) => {
  map.stop();
  map.easeTo({
    center: center ?? map.getCenter(),
    zoom: zoom ?? map.getZoom(),
    padding: NO_PADDING,
    ...FOCUS_EASE,
  });
};
