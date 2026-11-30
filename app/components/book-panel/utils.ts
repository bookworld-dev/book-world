import { generateCoverUrl } from '@/app/lib/utils/cover';

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

export const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

export const preloadCover = async (bookId: string) => {
  try {
    const img = new Image();
    img.src = generateCoverUrl(bookId);
    if (typeof img.decode === 'function') await img.decode();
    else await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
    });
  } catch {
  }
};
