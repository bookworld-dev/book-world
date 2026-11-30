"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Book, RandomBook } from '@/app/lib/types';
import { getRandomBookByLocation } from '@/app/lib/api/book.api';
import { generateCoverUrl } from '@/app/lib/utils/cover';

type Props = {
  locationCode: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const EXIT_MS = 420;
const SHIFT_MS = 550;
const DESC_FADE_MS = 400;
const DETAILS_MARGIN = 14;

function RetryIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.6-6.3" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

type BookPanelBodyProps = {
  book: Book;
  canShuffle: boolean;
  exiting: boolean;
  readMoreFaded: boolean;
  readMoreCollapsed: boolean;
  detailsMounted: boolean;
  detailsVisible: boolean;
  expandShift: number;
  expanded: boolean;
  previewRef: RefObject<HTMLDivElement | null>;
  readMoreRef: RefObject<HTMLButtonElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onShuffle: () => void;
  onReadMore: () => void;
};

function BookPanelBody({
  book,
  canShuffle,
  exiting,
  readMoreFaded,
  readMoreCollapsed,
  detailsMounted,
  detailsVisible,
  expandShift,
  expanded,
  previewRef,
  readMoreRef,
  detailsInnerRef,
  onShuffle,
  onReadMore,
}: BookPanelBodyProps) {
  const [entering, setEntering] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const previewTextRef = useRef<HTMLParagraphElement>(null);
  const expandBusy = exiting || expanded || detailsMounted || expandShift > 0;
  const hasDescription = Boolean(book.description);

  // Start fade only after mount so the animation can't get stuck at opacity 0
  // when exit styles and enter styles race in the same commit.
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const el = previewTextRef.current;
    if (!el) {
      setTruncated(false);
      return;
    }

    const measure = () => {
      // Ellipsis from line-clamp only appears when content overflows.
      setTruncated(el.scrollHeight > el.clientHeight + 1);
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [book.description, book.id]);

  return (
    <div className={`book-panel-body${entering ? ' is-entering' : ''}`}>
      <img
        className="book-panel-cover book-fade book-fade-cover"
        src={generateCoverUrl(book.id)}
        alt={book.title}
      />
      <div className="book-panel-meta book-fade book-fade-title">
        <div className="book-panel-meta-text">
          <p className="book-title">{book.title}</p>
          <p className="book-author">{book.author}</p>
        </div>
        {(truncated || canShuffle) && (
          <div className="book-panel-actions">
            {truncated && (
              <button
                type="button"
                className="book-panel-icon-btn"
                onClick={onReadMore}
                aria-label="Read more"
                disabled={expandBusy}
              >
                <PlusIcon />
              </button>
            )}
            {canShuffle && (
              <button
                type="button"
                className="book-panel-icon-btn"
                onClick={onShuffle}
                aria-label="Show another book"
                disabled={exiting}
              >
                <RetryIcon />
              </button>
            )}
          </div>
        )}
      </div>
      {hasDescription && (
        <>
          <div
            ref={previewRef}
            className={[
              'book-desc-preview',
              'book-fade',
              'book-fade-desc',
              readMoreFaded ? 'is-faded' : '',
              readMoreCollapsed ? 'is-collapsed' : '',
            ].filter(Boolean).join(' ')}
            aria-hidden={readMoreFaded}
          >
            <p ref={previewTextRef} className="book-description is-preview">
              {book.description}
            </p>
            {truncated && (
              <button
                ref={readMoreRef}
                type="button"
                className="book-read-more"
                onClick={onReadMore}
                disabled={expandBusy}
                tabIndex={readMoreFaded ? -1 : 0}
              >
                Read more
              </button>
            )}
          </div>
          <div
            className={[
              'book-panel-details',
              detailsMounted ? 'is-open' : '',
              detailsVisible ? 'is-visible' : '',
            ].filter(Boolean).join(' ')}
            aria-hidden={!detailsVisible}
          >
            <div ref={detailsInnerRef} className="book-panel-details-inner">
              <p className="book-description">{book.description}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => {
  window.setTimeout(resolve, ms);
});

const preloadCover = async (bookId: string) => {
  try {
    const img = new Image();
    img.src = generateCoverUrl(bookId);
    if (typeof img.decode === 'function') await img.decode();
    else await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
    });
  } catch {
    // Cover may 404 locally; enter animation still proceeds.
  }
};

export default function BookDetails({ locationCode, expanded, onExpandedChange }: Props) {
  const [book, setBook] = useState<Book | null>(null);
  const [canShuffle, setCanShuffle] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [detailsMounted, setDetailsMounted] = useState(false);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [readMoreFaded, setReadMoreFaded] = useState(false);
  const [readMoreCollapsed, setReadMoreCollapsed] = useState(false);
  const [expandShift, setExpandShift] = useState(0);
  const [shiftInstant, setShiftInstant] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const bookRef = useRef<Book | null>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const readMoreRef = useRef<HTMLButtonElement>(null);
  const lastShiftRef = useRef(0);
  const transitionId = useRef(0);
  const expandVisualRef = useRef({
    detailsMounted: false,
    detailsVisible: false,
    expandShift: 0,
    readMoreFaded: false,
  });

  bookRef.current = book;
  expandVisualRef.current = {
    detailsMounted,
    detailsVisible,
    expandShift,
    readMoreFaded,
  };

  const measureShift = useCallback(() => {
    const fullHeight = detailsInnerRef.current?.scrollHeight ?? 120;
    const preview = previewRef.current;
    const previewHeight = preview?.offsetHeight || 72;
    const previewMargin = preview ? parseFloat(getComputedStyle(preview).marginTop) || 0 : 12;
    const blockHeight = previewHeight > 0 ? previewHeight : 72;
    const blockMargin = previewHeight > 0 ? previewMargin : 12;
    return Math.max(0, fullHeight + DETAILS_MARGIN - blockHeight - blockMargin);
  }, []);

  const resetExpand = useCallback(() => {
    setDetailsMounted(false);
    setDetailsVisible(false);
    setReadMoreFaded(false);
    setReadMoreCollapsed(false);
    setExpandShift(0);
    setShiftInstant(false);
    lastShiftRef.current = 0;
  }, []);

  const presentBook = useCallback((next: RandomBook) => {
    const { canShuffle: nextCanShuffle, ...bookOnly } = next;
    onExpandedChange(false);
    resetExpand();
    setExiting(false);
    setError(false);
    setCanShuffle(nextCanShuffle);
    setBook(bookOnly);
    setAnimKey((key) => key + 1);
    setLoading(false);
  }, [onExpandedChange, resetExpand]);

  const transitionToBook = useCallback(async (
    fetchNext: () => Promise<RandomBook>,
    { exitFirst }: { exitFirst: boolean },
  ) => {
    const id = ++transitionId.current;
    setError(false);
    onExpandedChange(false);
    resetExpand();

    if (exitFirst && bookRef.current) {
      setExiting(true);
      let next: RandomBook | null = null;
      let failed = false;
      try {
        const [fetched] = await Promise.all([fetchNext(), wait(EXIT_MS)]);
        next = fetched;
        await preloadCover(fetched.id);
      } catch {
        failed = true;
        await wait(EXIT_MS);
      }
      if (id !== transitionId.current) return;
      if (failed || !next) {
        setBook(null);
        setCanShuffle(false);
        setError(true);
        setExiting(false);
        setLoading(false);
        return;
      }
      presentBook(next);
      return;
    }

    setLoading(true);
    setExiting(false);
    try {
      const next = await fetchNext();
      if (id !== transitionId.current) return;
      await preloadCover(next.id);
      if (id !== transitionId.current) return;
      presentBook(next);
    } catch {
      if (id !== transitionId.current) return;
      setBook(null);
      setCanShuffle(false);
      setError(true);
      setLoading(false);
    }
  }, [onExpandedChange, presentBook, resetExpand]);

  const shuffleBook = useCallback(async () => {
    const current = bookRef.current;
    if (!current || exiting) return;
    await transitionToBook(
      async () => {
        try {
          return await getRandomBookByLocation(locationCode, current.id);
        } catch {
          return getRandomBookByLocation(locationCode);
        }
      },
      { exitFirst: true },
    );
  }, [exiting, locationCode, transitionToBook]);

  useEffect(() => {
    void transitionToBook(
      () => getRandomBookByLocation(locationCode),
      { exitFirst: !!bookRef.current },
    );
  }, [locationCode]); // eslint-disable-line react-hooks/exhaustive-deps -- only re-run on location change

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    let raf = 0;

    if (expanded) {
      setShiftInstant(false);
      setDetailsMounted(false);
      setDetailsVisible(false);
      setReadMoreCollapsed(false);
      setReadMoreFaded(true);
      setExpandShift(0);

      raf = window.requestAnimationFrame(() => {
        if (cancelled) return;
        const shift = measureShift();
        lastShiftRef.current = shift;
        setExpandShift(shift);
        timers.push(window.setTimeout(() => {
          if (cancelled) return;
          setShiftInstant(true);
          setDetailsMounted(true);
          setReadMoreCollapsed(true);
          setExpandShift(0);
          requestAnimationFrame(() => {
            if (cancelled) return;
            setShiftInstant(false);
            setDetailsVisible(true);
          });
        }, SHIFT_MS));
      });
    } else {
      const visual = expandVisualRef.current;
      const needsClose =
        visual.detailsMounted ||
        visual.detailsVisible ||
        visual.expandShift > 0 ||
        visual.readMoreFaded;

      if (!needsClose) {
        return () => undefined;
      }

      if (visual.detailsMounted || visual.detailsVisible) {
        // Reverse: fade description out, swap to transform, slide down, fade Read more in.
        setDetailsVisible(false);
        timers.push(window.setTimeout(() => {
          if (cancelled) return;
          const shift = lastShiftRef.current || measureShift();
          setShiftInstant(true);
          setDetailsMounted(false);
          setReadMoreCollapsed(false);
          setExpandShift(shift);
          requestAnimationFrame(() => {
            if (cancelled) return;
            setShiftInstant(false);
            setExpandShift(0);
            setReadMoreFaded(false);
          });
        }, DESC_FADE_MS));
      } else {
        // Mid-open (shifted only): slide back down and restore Read more.
        setExpandShift(0);
        setReadMoreFaded(false);
        setReadMoreCollapsed(false);
      }
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [expanded, book?.id, book?.description, measureShift]);

  return (
    <div
      className={[
        'book-panel',
        expanded || expandShift > 0 || detailsMounted ? 'is-expanded' : '',
        exiting ? 'is-exiting' : '',
        shiftInstant ? 'is-shift-instant' : '',
      ].filter(Boolean).join(' ')}
      style={{ ['--book-expand-shift' as string]: `${expandShift}px` }}
    >
      {loading && !book && <p className="book-fade book-fade-cover">Loading...</p>}
      {error && !book && <p className="book-fade book-fade-cover">No books found here.</p>}
      {book && (
        <BookPanelBody
          key={animKey}
          book={book}
          canShuffle={canShuffle}
          exiting={exiting}
          readMoreFaded={readMoreFaded}
          readMoreCollapsed={readMoreCollapsed}
          detailsMounted={detailsMounted}
          detailsVisible={detailsVisible}
          expandShift={expandShift}
          expanded={expanded}
          previewRef={previewRef}
          readMoreRef={readMoreRef}
          detailsInnerRef={detailsInnerRef}
          onShuffle={() => void shuffleBook()}
          onReadMore={() => onExpandedChange(true)}
        />
      )}
    </div>
  );
}
