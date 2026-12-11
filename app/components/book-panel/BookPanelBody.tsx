import type { RefObject } from 'react';
import type { RandomBook } from '@/app/lib/types';
import { generateCoverUrl } from '@/app/lib/utils/cover';
import { CloseIcon, RetryIcon } from './BookPanelIcons';
import BookPanelDescription from './BookPanelDescription';
import BookPanelLocationTags from './BookPanelLocationTags';
import { useDescriptionTruncation } from './hooks/useDescriptionTruncation';
import { useEnterAnimation } from './hooks/useEnterAnimation';
import { useNarrowView } from '@/app/components/narrow';
import type { ExpandVisual } from './types';
import { cx } from '@/app/lib/utils/cx';

type Props = {
  bookKey: number;
  book: RandomBook;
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
  onCollapse: () => void;
  onClose: () => void;
};

const BookPanelBody = ({
  bookKey,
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
  onCollapse,
  onClose,
}: Props) => {
  const narrow = useNarrowView();
  const entering = useEnterAnimation(bookKey);
  const { truncated, previewTextRef } = useDescriptionTruncation(book.description ?? '', bookKey);
  const expandBusy = exiting || expanded || expand.detailsMounted || expand.shift > 0;
  const showDockedReadMore = narrow && truncated && !expand.readMoreFaded;
  const coverCollapseEnabled = narrow && expanded && !exiting;

  const onCoverCollapse = () => {
    if (!coverCollapseEnabled) return;
    onCollapse();
  };

  return (
    <div className="book-panel-body">
      <div className={cx('book-panel-shift', entering && 'is-entering')} key={bookKey}>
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
          <BookPanelLocationTags
            locationCode={locationCode}
            locationNames={locationNames}
            bookLocationCodes={book.locationCodes}
          />
        </div>
        <img
          className="book-panel-cover book-fade book-fade-cover"
          src={generateCoverUrl(book.id)}
          alt={book.title}
          onClick={onCoverCollapse}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            onCoverCollapse();
          }}
          tabIndex={coverCollapseEnabled ? 0 : -1}
          role={coverCollapseEnabled ? 'button' : undefined}
          aria-label={coverCollapseEnabled ? 'Show large cover' : undefined}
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
            dockReadMore={narrow}
          />
        </div>
      )}
      </div>
      {narrow && (
        <div
          className={cx(
            'book-panel-mobile-actions',
            !showDockedReadMore && 'book-panel-mobile-actions--close-only',
          )}
        >
          {showDockedReadMore && (
            <button
              type="button"
              className="book-read-more book-read-more--mobile-bar"
              onClick={onReadMore}
              disabled={expandBusy}
            >
              Read more
            </button>
          )}
          <button
            type="button"
            className="book-panel-close-btn"
            onClick={onClose}
            aria-label="Close book"
          >
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  );
};

export default BookPanelBody;
