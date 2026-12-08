import { IDLE_EXPAND, type ExpandVisual } from './types';

export const OPENED: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  collapsing: false,
  shift: 0,
  instant: false,
};

export const mounting = (shift: number): ExpandVisual => ({
  ...OPENED,
  detailsVisible: false,
  shift: -shift,
  instant: shift !== 0,
});

export const EXPANDING_LAYOUT: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: false,
  readMoreFaded: true,
  collapsing: false,
  shift: 0,
  instant: false,
};

export const COLLAPSING: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: false,
  readMoreFaded: false,
  collapsing: true,
  shift: 0,
  instant: false,
};

export const COLLAPSING_PREVIEW: ExpandVisual = {
  ...COLLAPSING,
  detailsMounted: false,
};

export { IDLE_EXPAND };