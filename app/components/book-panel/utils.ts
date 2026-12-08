import { isNarrowView } from '@/app/components/narrow';
import { generateCoverUrl } from '@/app/lib/utils/cover';

const DETAILS_MARGIN = 12;
const DESKTOP_PANEL_HEIGHT_FALLBACK = 960;
const TOP_GAP = 24;

type Step = { after: number | 'frame'; run: () => void };

export const wait = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const preloadCover = (bookId: string) => {
  const img = new Image();
  img.src = generateCoverUrl(bookId);
  return img.decode().catch(() => undefined);
};

export const fetchWithCover = async <T extends { id: string }>(fetchBook: () => Promise<T>) => {
  const book = await fetchBook();
  await preloadCover(book.id);
  return book;
};

const schedule = (after: Step['after'], callback: () => void) => {
  if (after === 'frame') {
    const id = requestAnimationFrame(callback);
    return () => cancelAnimationFrame(id);
  }
  const id = window.setTimeout(callback, after);
  return () => window.clearTimeout(id);
};

export const runSequence = (steps: Step[]) => {
  const pending = { cancel: () => {} };

  const runFrom = (index: number) => {
    const step = steps[index];
    if (!step) return;
    pending.cancel = schedule(step.after, () => {
      step.run();
      runFrom(index + 1);
    });
  };

  runFrom(0);
  return () => pending.cancel();
};

export const fitExpandedDetails = (panel: HTMLElement, details: HTMLElement) => {
  const panelRect = panel.getBoundingClientRect();
  const detailsRect = details.getBoundingClientRect();
  const chrome = detailsRect.top - panelRect.top;
  return Math.max(0, panelRect.bottom - TOP_GAP - chrome);
};

export const desktopExpandedPanelHeight = (panel: HTMLElement | null) => {
  if (!panel) {
    return Math.min(window.innerHeight * 0.92, DESKTOP_PANEL_HEIGHT_FALLBACK);
  }

  const raw = getComputedStyle(panel).getPropertyValue('--book-panel-max-height').trim();
  if (!raw) {
    return Math.min(window.innerHeight * 0.92, DESKTOP_PANEL_HEIGHT_FALLBACK);
  }

  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;height:var(--book-panel-probe-height);';
  probe.style.setProperty('--book-panel-probe-height', raw);
  document.body.appendChild(probe);
  const height = Math.round(probe.getBoundingClientRect().height);
  document.body.removeChild(probe);
  return height > 0 ? height : Math.min(window.innerHeight * 0.92, DESKTOP_PANEL_HEIGHT_FALLBACK);
};

export const measureExpand = (
  panel: HTMLElement | null,
  details: HTMLElement | null,
  preview: HTMLElement | null,
) => {
  const fullHeight = details?.scrollHeight ?? 120;

  if (!isNarrowView()) {
    if (!panel || !details) return { shift: 0, detailsHeight: fullHeight };

    const panelTop = panel.getBoundingClientRect().top;
    const detailsTop = details.getBoundingClientRect().top;
    const expandedBottom = panelTop + desktopExpandedPanelHeight(panel);
    const detailsHeight = Math.max(
      0,
      Math.round(expandedBottom - TOP_GAP - (detailsTop - panelTop)),
    );
    return { shift: 0, detailsHeight };
  }

  const previewHeight = preview?.offsetHeight || 72;
  const previewMargin = preview ? parseFloat(getComputedStyle(preview).marginTop) || 0 : 12;
  const headroom = Math.max(0, (panel?.getBoundingClientRect().top ?? Infinity) - TOP_GAP);
  const fullShift = Math.max(0, fullHeight + DETAILS_MARGIN - previewHeight - previewMargin);
  const shift = Math.min(fullShift, headroom);
  return { shift, detailsHeight: fullHeight - (fullShift - shift) };
};
