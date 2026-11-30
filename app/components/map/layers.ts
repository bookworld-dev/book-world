import type { ExpressionSpecification, FillLayerSpecification } from 'mapbox-gl';
import { COUNTRY_LAYER_ID, DIM_TRANSITION_MS, STATE_LAYER_ID } from './constants';
import { WORLDVIEW_FILTER, countryFilterFor, isCountryCode, stateFilterFor } from './geo';
import type { HighlightSlot } from './types';

const ZOOM_THRESHOLD = 4;
const DIM_FILL_OPACITY = 0.22;
const COUNTRY_COLOR = '#c5ddb0';
const STATE_COLOR = '#9ec887';
const HIGHLIGHT_COLOR = '#72a85a';
const OUTLINE_COLOR = 'rgba(100, 140, 80, 0.2)';
const SELECTED_OUTLINE_COLOR = 'rgba(100, 140, 80, 0.35)';

type FillPaint = NonNullable<FillLayerSpecification['paint']>;

export type LayerGroup = { countries: FillLayerSpecification[]; states: FillLayerSpecification[] };

export type MapLayers = {
  country: FillLayerSpecification;
  state: FillLayerSpecification;
  selection: LayerGroup;
  hover: LayerGroup;
};

const SOURCES = {
  countries: { source: 'country-boundaries', 'source-layer': 'country_boundaries' },
  states: { source: 'states', 'source-layer': 'regions', minzoom: ZOOM_THRESHOLD },
};

const fillLayer = (
  id: string,
  source: keyof typeof SOURCES,
  filter: ExpressionSpecification,
  paint: FillPaint,
  zoom: { maxzoom?: number } = {},
): FillLayerSpecification => ({ id, type: 'fill', ...SOURCES[source], filter, paint, ...zoom });

const fillPaint = (color: string, opacity: number, fadeMs: number, outline: string): FillPaint => ({
  'fill-color': color,
  'fill-opacity': opacity,
  'fill-opacity-transition': { duration: fadeMs, delay: 0 },
  'fill-outline-color': outline,
});

const basePaint = (color: string, dimmed: boolean) =>
  fillPaint(color, dimmed ? DIM_FILL_OPACITY : 1, DIM_TRANSITION_MS, OUTLINE_COLOR);

export const buildCountryLayer = (codes: string[], dimmed: boolean) =>
  fillLayer(
    COUNTRY_LAYER_ID,
    'countries',
    ['all', ['in', ['get', 'iso_3166_1'], ['literal', codes]], WORLDVIEW_FILTER],
    basePaint(COUNTRY_COLOR, dimmed),
  );

export const buildStateLayer = (codes: string[], dimmed: boolean) =>
  fillLayer(
    STATE_LAYER_ID,
    'states',
    ['in', ['get', 'iso_3166_2'], ['literal', codes]],
    basePaint(STATE_COLOR, dimmed),
  );

const splitCode = (code: string | null) => ({
  country: code && isCountryCode(code) ? code : null,
  state: code && !isCountryCode(code) ? code : null,
});

export const buildHighlightLayers = (
  prefix: string,
  slots: (HighlightSlot | null)[],
  fadeMs: number,
  withParentCountry: boolean,
): LayerGroup => {
  const outline = withParentCountry ? SELECTED_OUTLINE_COLOR : OUTLINE_COLOR;
  const paint = (code: string | null, opacity: number) =>
    fillPaint(HIGHLIGHT_COLOR, code ? opacity : 0, fadeMs, outline);

  const perSlot = slots.map((slot, index) => {
    const { country, state } = splitCode(slot?.code ?? null);
    const parent = state ? state.split('-')[0] : null;
    const opacity = slot?.opacity ?? 0;

    const countryLayer = fillLayer(
      `${prefix}-countries-${index}`,
      'countries',
      countryFilterFor(country ?? ''),
      paint(country, opacity),
    );
    const parentLayer = fillLayer(
      `${prefix}-countries-parent-${index}`,
      'countries',
      countryFilterFor(parent ?? ''),
      paint(parent, opacity),
      { maxzoom: ZOOM_THRESHOLD },
    );
    const stateLayer = fillLayer(
      `${prefix}-states-${index}`,
      'states',
      stateFilterFor(state ?? ''),
      paint(state, opacity),
    );

    return {
      countries: withParentCountry ? [countryLayer, parentLayer] : [countryLayer],
      states: [stateLayer],
    };
  });

  return {
    countries: perSlot.flatMap((group) => group.countries),
    states: perSlot.flatMap((group) => group.states),
  };
};
