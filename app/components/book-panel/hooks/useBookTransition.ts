import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { getRandomBookByLocation } from '@/app/lib/api/book.api';
import type { Book } from '@/app/lib/types';
import { fetchWithCover, wait } from '../utils';

const EXIT_MS = 420;

type Status = 'loading' | 'ready' | 'exiting' | 'error';

export const useBookTransition = (locationCode: string, onTransitionStart: () => void) => {
  const [book, setBook] = useState<Book | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [bookKey, setBookKey] = useState(0);
  const latestRequest = useRef(0);

  const present = (next: Book | null) => {
    setBook(next);
    setStatus(next ? 'ready' : 'error');
    if (next) setBookKey((key) => key + 1);
  };

  const transition = async (fetchBook: () => Promise<Book>) => {
    const request = ++latestRequest.current;
    const exitFirst = book !== null;
    onTransitionStart();
    setStatus(exitFirst ? 'exiting' : 'loading');

    const [result] = await Promise.allSettled([
      fetchWithCover(fetchBook),
      exitFirst ? wait(EXIT_MS) : undefined,
    ]);
    if (request !== latestRequest.current) return;
    present(result.status === 'fulfilled' ? result.value : null);
  };

  const loadForLocation = useEffectEvent(() => transition(() => getRandomBookByLocation(locationCode)));

  useEffect(() => {
    const id = window.setTimeout(loadForLocation, 0);
    return () => window.clearTimeout(id);
  }, [locationCode]);

  return { book, status, bookKey };
};
