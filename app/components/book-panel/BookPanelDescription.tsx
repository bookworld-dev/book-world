import type { RefObject } from 'react';
import type { ExpandVisual } from './types';
import { cx } from '@/app/lib/utils/cx';

const toParagraphs = (text: string) =>
  text.split(/\n+/).map((line) => line.trim()).filter(Boolean);

type Props = {
  description: string;
  expand: ExpandVisual;
  expandBusy: boolean;
  previewRef: RefObject<HTMLDivElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onReadMore: () => void;
  dockReadMore?: boolean;
};

const BookPanelDescription = ({
  description,
  expand,
  expandBusy,
  previewRef,
  detailsInnerRef,
  onReadMore,
  dockReadMore = false,
}: Props) => (
  <>
    <div
      ref={previewRef}
      className={cx('book-desc-preview', expand.readMoreFaded && 'is-preview-hidden')}
      aria-hidden={expand.readMoreFaded}
    >
      <p className="book-description is-preview">
        {description}
      </p>
      {!dockReadMore && (
        <button
          type="button"
          className="book-read-more"
          onClick={onReadMore}
          disabled={expandBusy}
          tabIndex={expand.readMoreFaded ? -1 : 0}
        >
          View more
        </button>
      )}
    </div>
    <div
      className={cx(
        'book-panel-details',
        expand.detailsMounted && 'is-open',
        expand.detailsVisible && 'is-visible',
      )}
      aria-hidden={!expand.detailsVisible}
    >
      <div ref={detailsInnerRef} className="book-panel-details-inner">
        {toParagraphs(description).map((paragraph, index) => (
          <p
            key={index}
            className="book-description book-description-para"
            style={{ ['--para-index' as string]: index }}
          >
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  </>
);

export default BookPanelDescription;
