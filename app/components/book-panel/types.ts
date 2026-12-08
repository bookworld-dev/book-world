export type ExpandVisual = {
  detailsMounted: boolean;
  detailsVisible: boolean;
  readMoreFaded: boolean;
  readMoreCollapsed: boolean;
  collapsing: boolean;
  keepExpandedChrome: boolean;
  shift: number;
  instant: boolean;
};

export const IDLE_EXPAND: ExpandVisual = {
  detailsMounted: false,
  detailsVisible: false,
  readMoreFaded: false,
  readMoreCollapsed: false,
  collapsing: false,
  keepExpandedChrome: false,
  shift: 0,
  instant: false,
};
