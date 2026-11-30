import type { FillLayerSpecification } from 'mapbox-gl';
import {
  COUNTRY_COLOR,
  DIM_FILL_OPACITY,
  DIM_TRANSITION_MS,
  HOVER_COLOR,
  STATE_COLOR,
  ZOOM_THRESHOLD,
} from './constants';
import { countryFilterFor, isCountryCode } from './geo';
import type { HighlightSlot } from './types';

const EMPTY_COUNTRY_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_1'], ''];
const EMPTY_STATE_FILTER: FillLayerSpecification['filter'] = ['==', ['get', 'iso_3166_2'], ''];

const highlightPaint = (opacity: number, fadeMs: number, outline: string) => ({
  'fill-color': HOVER_COLOR,
  'fill-opacity': opacity,
  'fill-opacity-transition': { duration: fadeMs, delay: 0 },
  'fill-outline-color': outline,
});

export const buildHighlightLayers = (
  prefix: string,
  slots: (HighlightSlot | null)[],
  fadeMs: number,
  includeParentCountry: boolean,
) => {
  const outline = includeParentCountry ? 'rgba(100, 140, 80, 0.35)' : 'rgba(100, 140, 80, 0.2)';
  const countries: FillLayerSpecification[] = [];
  const states: FillLayerSpecification[] = [];

  for (const index of [0, 1] as const) {
    const slot = slots[index];
    const countryCode = slot && isCountryCode(slot.code) ? slot.code : null;
    const stateCode = slot && !isCountryCode(slot.code) ? slot.code : null;
    const parentCountry = includeParentCountry && stateCode ? stateCode.split('-')[0] : null;
    const opacity = slot?.opacity ?? 0;

    countries.push({
      id: `${prefix}-countries-${index}`,
      type: 'fill',
      source: 'country-boundaries',
      'source-layer': 'country_boundaries',
      filter: countryCode ? countryFilterFor(countryCode) : EMPTY_COUNTRY_FILTER,
      paint: highlightPaint(countryCode ? opacity : 0, fadeMs, outline),
    });

    if (includeParentCountry) {
      countries.push({
        id: `${prefix}-countries-parent-${index}`,
        type: 'fill',
        source: 'country-boundaries',
        'source-layer': 'country_boundaries',
        maxzoom: ZOOM_THRESHOLD,
        filter: parentCountry ? countryFilterFor(parentCountry) : EMPTY_COUNTRY_FILTER,
        paint: highlightPaint(parentCountry ? opacity : 0, fadeMs, outline),
      });
    }

    states.push({
      id: `${prefix}-states-${index}`,
      type: 'fill',
      source: 'states',
      'source-layer': 'regions',
      minzoom: ZOOM_THRESHOLD,
      filter: stateCode ? ['==', ['get', 'iso_3166_2'], stateCode] : EMPTY_STATE_FILTER,
      paint: highlightPaint(stateCode ? opacity : 0, fadeMs, outline),
    });
  }

  return { countries, states };
};

export const buildCountryLayer = (
  countryCodes: string[],
  dimCountries: boolean,
): FillLayerSpecification => ({
  id: 'countries-fill',
  type: 'fill',
  source: 'country-boundaries',
  'source-layer': 'country_boundaries',
  filter: [
    'all',
    ['in', ['get', 'iso_3166_1'], ['literal', countryCodes]],
    ['any', ['==', ['get', 'worldview'], 'all'], ['in', 'US', ['get', 'worldview']]],
  ],
  paint: {
    'fill-color': COUNTRY_COLOR,
    'fill-opacity': dimCountries ? DIM_FILL_OPACITY : 1,
    'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
    'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
  },
});

export const buildStateLayer = (
  stateCodes: string[],
  dimStates: boolean,
): FillLayerSpecification => ({
  id: 'states-fill',
  type: 'fill',
  source: 'states',
  'source-layer': 'regions',
  minzoom: ZOOM_THRESHOLD,
  filter: ['in', ['get', 'iso_3166_2'], ['literal', stateCodes]],
  paint: {
    'fill-color': STATE_COLOR,
    'fill-opacity': dimStates ? DIM_FILL_OPACITY : 1,
    'fill-opacity-transition': { duration: DIM_TRANSITION_MS, delay: 0 },
    'fill-outline-color': 'rgba(100, 140, 80, 0.2)',
  },
});
