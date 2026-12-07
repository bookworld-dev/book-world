import type { ExpressionSpecification, FillLayerSpecification, LineLayerSpecification } from 'mapbox-gl';
import { COUNTRY_LAYER_ID, DIM_TRANSITION_MS, STATE_LAYER_ID } from './constants';
import { WORLDVIEW_FILTER, countryFilterFor, isCountryCode, stateFilterFor } from './geo';
import type { HighlightSlot } from './types';

const ZOOM_THRESHOLD = 4;
const DIM_FILL_OPACITY = 0.22;
const COUNTRY_COLOR = '#c5ddb0';
const STATE_COLOR = '#9ec887';
const HIGHLIGHT_COLOR = '#72a85a';
const OUTLINE_COLOR = 'rgba(100, 140, 80, 0.2)';
const HIGHLIGHT_OUTLINE_COLOR = '#000000';
const HIGHLIGHT_OUTLINE_WIDTH: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  1.8, 0,
  3, 0.6,
  5, 1,
];

type FillPaint = NonNullable<FillLayerSpecification['paint']>;
type LinePaint = NonNullable<LineLayerSpecification['paint']>;
type HighlightLayer = FillLayerSpecification | LineLayerSpecification;

export type LayerGroup = { countries: HighlightLayer[]; states: HighlightLayer[] };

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

const lineLayer = (
  id: string,
  source: keyof typeof SOURCES,
  filter: ExpressionSpecification,
  paint: LinePaint,
  zoom: { maxzoom?: number } = {},
): LineLayerSpecification => ({
  id,
  type: 'line',
  ...SOURCES[source],
  filter,
  layout: { 'line-join': 'round' },
  paint,
  ...zoom,
});

const NARROW_OUTLINE_WIDTH = 1;
const NARROW_FILL_DELAY_MS = 220;

const outlinePaint = (
  opacity: number,
  fadeMs: number,
  width: LinePaint['line-width'] = HIGHLIGHT_OUTLINE_WIDTH,
): LinePaint => ({
  'line-color': HIGHLIGHT_OUTLINE_COLOR,
  'line-width': width,
  'line-opacity': opacity,
  'line-opacity-transition': { duration: fadeMs, delay: 0 },
});

const fillPaint = (
  color: string,
  opacity: number,
  fadeMs: number,
  outline: string,
  delay = 0,
): FillPaint => ({
  'fill-color': color,
  'fill-opacity': opacity,
  'fill-opacity-transition': { duration: fadeMs, delay },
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
  narrow = false,
): LayerGroup => {
  const fillDelay = narrow ? NARROW_FILL_DELAY_MS : 0;
  const lineWidth = narrow ? NARROW_OUTLINE_WIDTH : HIGHLIGHT_OUTLINE_WIDTH;
  const paint = (code: string | null, opacity: number) =>
    fillPaint(HIGHLIGHT_COLOR, code ? opacity : 0, fadeMs, OUTLINE_COLOR, fillDelay);
  const outline = (code: string | null, opacity: number) => outlinePaint(code ? opacity : 0, fadeMs, lineWidth);

  const perSlot = slots.map((slot, index) => {
    const { country, state } = splitCode(slot?.code ?? null);
    const parent = state ? state.split('-')[0] : null;
    const opacity = slot?.opacity ?? 0;
    const countryFilter = countryFilterFor(country ?? '');
    const parentFilter = countryFilterFor(parent ?? '');
    const stateFilter = stateFilterFor(state ?? '');
    const parentZoom = { maxzoom: ZOOM_THRESHOLD };

    const countryLayer = fillLayer(`${prefix}-countries-${index}`, 'countries', countryFilter, paint(country, opacity));
    const stateLayer = fillLayer(`${prefix}-states-${index}`, 'states', stateFilter, paint(state, opacity));

    const countryOutline = lineLayer(`${prefix}-countries-outline-${index}`, 'countries', countryFilter, outline(country, opacity));
    const stateOutline = lineLayer(`${prefix}-states-outline-${index}`, 'states', stateFilter, outline(state, opacity));
    const states = [stateLayer, stateOutline];

    if (!withParentCountry) return { countries: [countryLayer, countryOutline], states };

    return {
      countries: [
        countryLayer,
        fillLayer(`${prefix}-countries-parent-${index}`, 'countries', parentFilter, paint(parent, opacity), parentZoom),
        countryOutline,
        lineLayer(`${prefix}-countries-parent-outline-${index}`, 'countries', parentFilter, outline(parent, opacity), parentZoom),
      ],
      states,
    };
  });

  return {
    countries: perSlot.flatMap((group) => group.countries),
    states: perSlot.flatMap((group) => group.states),
  };
};
