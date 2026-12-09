import { isNarrowView } from './narrow';

export const VIEWPORT_HEIGHT_VAR = '--viewport-height';
export const VIEWPORT_TOP_VAR = '--viewport-top';

export const measureAppViewport = () => {
  const viewport = window.visualViewport;
  if (viewport) {
    return {
      height: Math.round(viewport.height),
      top: Math.round(viewport.offsetTop),
    };
  }
  return {
    height: Math.round(window.innerHeight),
    top: 0,
  };
};

export const syncAppViewportCss = (narrow = isNarrowView()) => {
  const root = document.documentElement;
  if (!narrow) {
    root.style.removeProperty(VIEWPORT_HEIGHT_VAR);
    root.style.removeProperty(VIEWPORT_TOP_VAR);
    return;
  }
  const { height, top } = measureAppViewport();
  root.style.setProperty(VIEWPORT_HEIGHT_VAR, `${height}px`);
  root.style.setProperty(VIEWPORT_TOP_VAR, `${top}px`);
};