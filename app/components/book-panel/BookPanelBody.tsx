import type { RefObject } from 'react';
import type { Book } from '@/app/lib/types';
import { generateCoverUrl } from '@/app/lib/utils/cover';
import { PlusIcon, RetryIcon } from './BookPanelIcons';
import BookPanelDescription from './BookPanelDescription';
import { useDescriptionTruncation } from './hooks/useDescriptionTruncation';
import { useEnterAnimation } from './hooks/useEnterAnimation';
import type { ExpandVisual } from './types';
import { cx } from './utils';

type Props = {
  book: Book;
  canShuffle: boolean;
  exiting: boolean;
  expand: ExpandVisual;
  expanded: boolean;
  previewRef: RefObject<HTMLDivElement | null>;
  readMoreRef: RefObject<HTMLButtonElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onShuffle: () => void;
  onReadMore: () => void;
};

export default function BookPanelBody({
  book,
  canShuffle,
  exiting,
  expand,
  expanded,
  previewRef,
  readMoreRef,
  detailsInnerRef,
  onShuffle,
  onReadMore,
}: Props) {
  const entering = useEnterAnimation();
  const { truncated, previewTextRef } = useDescriptionTruncation(book.description, book.id);
  const expandBusy = exiting || expanded || expand.detailsMounted || expand.shift > 0;
  const hasDescription = Boolean(book.description);

  return (
    <div className={cx('book-panel-body', entering && 'is-entering')}>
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
      {hasDescription && book.description && (
        <BookPanelDescription
          description={book.description}
          truncated={truncated}
          expand={expand}
          expandBusy={expandBusy}
          previewTextRef={previewTextRef}
          previewRef={previewRef}
          readMoreRef={readMoreRef}
          detailsInnerRef={detailsInnerRef}
          onReadMore={onReadMore}
        />
      )}
    </div>
  );
}
