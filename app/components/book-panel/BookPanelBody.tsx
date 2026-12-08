import type { RefObject } from 'react';
import type { Book } from '@/app/lib/types';
import { generateCoverUrl } from '@/app/lib/utils/cover';
import { RetryIcon } from './BookPanelIcons';
import BookPanelDescription from './BookPanelDescription';
import BookPanelLocationTags from './BookPanelLocationTags';
import { useDescriptionTruncation } from './hooks/useDescriptionTruncation';
import { useEnterAnimation } from './hooks/useEnterAnimation';
import type { ExpandVisual } from './types';
import { cx } from '@/app/lib/utils/cx';

type Props = {
  book: Book;
  locationCode: string;
  locationNames: Record<string, string>;
  canShuffle: boolean;
  exiting: boolean;
  expand: ExpandVisual;
  expanded: boolean;
  previewRef: RefObject<HTMLDivElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onShuffle: () => void;
  onReadMore: () => void;
};

const BookPanelBody = ({
  book,
  locationCode,
  locationNames,
  canShuffle,
  exiting,
  expand,
  expanded,
  previewRef,
  detailsInnerRef,
  onShuffle,
  onReadMore,
}: Props) => {
  const entering = useEnterAnimation();
  const { truncated, previewTextRef } = useDescriptionTruncation();
  const expandBusy = exiting || expanded || expand.detailsMounted || expand.shift > 0;

  return (
    <div className={cx('book-panel-body', entering && 'is-entering')}>
      <div className="book-panel-hero">
        <div className="book-panel-hero-main book-fade book-fade-title">
          <div className="book-panel-meta">
            <div className="book-panel-meta-text">
              <p className="book-title">{book.title}</p>
              <p className="book-author">{book.author}</p>
            </div>
            {canShuffle && (
              <div className="book-panel-actions">
                <button
                  type="button"
                  className="book-panel-icon-btn"
                  onClick={onShuffle}
                  aria-label="Show another book"
                  disabled={exiting}
                >
                  <RetryIcon />
                </button>
              </div>
            )}
          </div>
          <BookPanelLocationTags locationCode={locationCode} locationNames={locationNames} />
        </div>
        <img
          className="book-panel-cover book-fade book-fade-cover"
          src={generateCoverUrl(book.id)}
          alt={book.title}
        />
      </div>
      {book.description && (
        <div className="book-panel-description-slot book-fade book-fade-desc">
          <BookPanelDescription
            description={book.description}
            truncated={truncated}
            expand={expand}
            expandBusy={expandBusy}
            previewTextRef={previewTextRef}
            previewRef={previewRef}
            detailsInnerRef={detailsInnerRef}
            onReadMore={onReadMore}
          />
        </div>
      )}
    </div>
  );
};

export default BookPanelBody;
