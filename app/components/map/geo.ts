import { LngLatBounds } from 'mapbox-gl';
import type { FillLayerSpecification, Map as MapboxMap } from 'mapbox-gl';
import {
  COUNTRY_FOCUS_MAX_ZOOM,
  COUNTRY_FOCUS_ZOOM,
  FOCUS_BOUNDS_OVERRIDES,
  FOCUS_DURATION_MS,
  FOCUS_EDGE_FRAC,
} from './constants';

export const isCountryCode = (code: string) => !code.includes('-');
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const countryFilterFor = (code: string): FillLayerSpecification['filter'] => [
  'all',
  ['==', ['get', 'iso_3166_1'], code],
  ['any', ['==', ['get', 'worldview'], 'all'], ['in', 'US', ['get', 'worldview']]],
];

export const extendBounds = (bounds: LngLatBounds, coordinates: unknown): void => {
  if (!Array.isArray(coordinates) || coordinates.length === 0) return;
  if (typeof coordinates[0] === 'number') {
    bounds.extend(coordinates as [number, number]);
    return;
  }
  for (const part of coordinates) extendBounds(bounds, part);
};

export const boundsCenter = (bounds: [[number, number], [number, number]]): [number, number] => [
  (bounds[0][0] + bounds[1][0]) / 2,
  (bounds[0][1] + bounds[1][1]) / 2,
];

const focusLayout = (map: MapboxMap) => {
  const w = map.getContainer().clientWidth;
  const h = map.getContainer().clientHeight;
  const edgeX = Math.round(w * FOCUS_EDGE_FRAC);
  const edgeY = Math.round(h * FOCUS_EDGE_FRAC);
  return {
    offset: [0, 0] as [number, number],
    padding: { top: edgeY, bottom: edgeY, left: edgeX, right: edgeX },
  };
};

export const focusLocation = (
  map: MapboxMap,
  code: string,
  isCountry: boolean,
  fallback: { lng: number; lat: number },
): [number, number] => {
  map.stop();
  const { offset, padding } = focusLayout(map);
  const easeOpts = { duration: FOCUS_DURATION_MS, easing: easeOutCubic, essential: true };

  const boundsOverride = FOCUS_BOUNDS_OVERRIDES[code];
  if (boundsOverride) {
    map.fitBounds(boundsOverride, { padding, maxZoom: COUNTRY_FOCUS_MAX_ZOOM, ...easeOpts });
    return boundsCenter(boundsOverride);
  }

  const features = isCountry
    ? map.querySourceFeatures('country-boundaries', {
        sourceLayer: 'country_boundaries',
        filter: countryFilterFor(code),
      })
    : map.querySourceFeatures('states', {
        sourceLayer: 'regions',
        filter: ['==', ['get', 'iso_3166_2'], code],
      });

  const bounds = new LngLatBounds();
  for (const feature of features) {
    if (feature.geometry.type !== 'Point' && 'coordinates' in feature.geometry) {
      extendBounds(bounds, feature.geometry.coordinates);
    }
  }

  if (!bounds.isEmpty()) {
    map.fitBounds(bounds, {
      padding,
      maxZoom: isCountry ? COUNTRY_FOCUS_MAX_ZOOM : 6.0,
      ...easeOpts,
    });
    const c = bounds.getCenter();
    return [c.lng, c.lat];
  }

  const center: [number, number] = [fallback.lng, fallback.lat];
  map.easeTo({
    center,
    zoom: Math.max(map.getZoom(), isCountry ? COUNTRY_FOCUS_ZOOM : 5.8),
    offset,
    ...easeOpts,
  });
  return center;
};
