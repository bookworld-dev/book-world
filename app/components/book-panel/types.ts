export type ExpandVisual = {
  detailsMounted: boolean;
  detailsVisible: boolean;
  readMoreFaded: boolean;
  collapsing: boolean;
  shift: number;
  instant: boolean;
};

export const IDLE_EXPAND: ExpandVisual = {
  detailsMounted: false,
  detailsVisible: false,
  readMoreFaded: false,
  collapsing: false,
  shift: 0,
  instant: false,
};
