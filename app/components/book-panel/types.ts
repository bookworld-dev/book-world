export type ExpandVisual = {
  detailsMounted: boolean;
  detailsVisible: boolean;
  readMoreFaded: boolean;
  readMoreCollapsed: boolean;
  overlayFading: boolean;
  shift: number;
  instant: boolean;
};

export const IDLE_EXPAND: ExpandVisual = {
  detailsMounted: false,
  detailsVisible: false,
  readMoreFaded: false,
  readMoreCollapsed: false,
  overlayFading: false,
  shift: 0,
  instant: false,
};
