import type { BoundsTuple } from './types';

export const ZOOM_THRESHOLD = 4;
export const HOVER_FADE_MS = 500;
export const DIM_TRANSITION_MS = 450;
export const DIM_FILL_OPACITY = 0.22;

export const SPIN_DEG_PER_SEC = 3.2;
export const SPIN_STOP_LAMBDA = 2.8;
export const INTRO_START_ZOOM = 0.55;
export const INTRO_END_ZOOM = 2.1;
export const INTRO_MIN_ZOOM = 1.95;
export const INTRO_DURATION_MS = 1600;
export const IDLE_RESUME_MS = 30_000;
export const IDLE_ZOOM_MS = 1400;
export const IDLE_CHECK_MS = 1000;

export const FOCUS_DURATION_MS = 1400;
export const FOCUS_EDGE_FRAC = 0.14;
export const COUNTRY_FOCUS_ZOOM = 5.2;
export const COUNTRY_FOCUS_MAX_ZOOM = 5.8;
export const STATE_FOCUS_ZOOM = 5.8;
export const STATE_FOCUS_MAX_ZOOM = 6;

export const FOCUS_BOUNDS_OVERRIDES: Record<string, BoundsTuple> = {
  US: [[-124.8, 24.4], [-66.9, 49.4]],
};

export const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';
export const COUNTRY_LAYER_ID = 'countries-fill';
export const STATE_LAYER_ID = 'states-fill';
export const INTERACTIVE_LAYER_IDS = [COUNTRY_LAYER_ID, STATE_LAYER_ID];

export const INITIAL_VIEW = {
  longitude: 14.423,
  latitude: 10,
  zoom: INTRO_START_ZOOM,
  pitch: 0,
  bearing: 0,
};

export const OCEAN_COLOR = '#b8d8e8';
export const LAND_COLOR = '#e8f2e0';
export const LAND_DIM_COLOR = '#f3f6f0';
export const COUNTRY_COLOR = '#c5ddb0';
export const STATE_COLOR = '#9ec887';
export const HIGHLIGHT_COLOR = '#72a85a';
export const OUTLINE_COLOR = 'rgba(100, 140, 80, 0.2)';
export const SELECTED_OUTLINE_COLOR = 'rgba(100, 140, 80, 0.35)';
