import { generateCoverUrl } from '@/app/lib/utils/cover';

const DETAILS_MARGIN = 14;

type Step = { after: number | 'frame'; run: () => void };

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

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

export const measureExpandShift = (details: HTMLElement | null, preview: HTMLElement | null) => {
  const fullHeight = details?.scrollHeight ?? 120;
  const previewHeight = preview?.offsetHeight || 72;
  const previewMargin = preview ? parseFloat(getComputedStyle(preview).marginTop) || 0 : 12;
  return Math.max(0, fullHeight + DETAILS_MARGIN - previewHeight - previewMargin);
};
