export const ZOOM_THRESHOLD = 4;
export const HOVER_FADE_MS = 500;
export const SPIN_DEG_PER_SEC = 3.2;
export const SPIN_STOP_LAMBDA = 2.8;
export const INTRO_START_ZOOM = 0.55;
export const INTRO_END_ZOOM = 2.1;
export const INTRO_MIN_ZOOM = 1.95;
export const INTRO_DURATION_MS = 1600;
export const FOCUS_DURATION_MS = 1400;
export const COUNTRY_FOCUS_ZOOM = 5.2;
export const COUNTRY_FOCUS_MAX_ZOOM = 5.8;
export const IDLE_RESUME_MS = 30_000;
export const IDLE_ZOOM_MS = 1400;
export const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';

export const OCEAN_COLOR = '#b8d8e8';
export const LAND_COLOR = '#e8f2e0';
export const LAND_DIM_COLOR = '#f3f6f0';
export const COUNTRY_COLOR = '#c5ddb0';
export const STATE_COLOR = '#9ec887';
export const HOVER_COLOR = '#72a85a';
export const DIM_FILL_OPACITY = 0.22;
export const DIM_TRANSITION_MS = 450;
export const FOCUS_EDGE_FRAC = 0.14;

export const FOCUS_BOUNDS_OVERRIDES: Record<string, [[number, number], [number, number]]> = {
  US: [[-124.8, 24.4], [-66.9, 49.4]],
};
