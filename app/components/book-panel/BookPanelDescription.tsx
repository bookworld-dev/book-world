import type { RefObject } from 'react';
import type { ExpandVisual } from './types';
import { cx } from './utils';

type Props = {
  description: string;
  truncated: boolean;
  expand: ExpandVisual;
  expandBusy: boolean;
  previewTextRef: RefObject<HTMLParagraphElement | null>;
  previewRef: RefObject<HTMLDivElement | null>;
  readMoreRef: RefObject<HTMLButtonElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onReadMore: () => void;
};

export default function BookPanelDescription({
  description,
  truncated,
  expand,
  expandBusy,
  previewTextRef,
  previewRef,
  readMoreRef,
  detailsInnerRef,
  onReadMore,
}: Props) {
  return (
    <>
      <div
        ref={previewRef}
        className={cx(
          'book-desc-preview',
          'book-fade',
          'book-fade-desc',
          expand.readMoreFaded && 'is-faded',
          expand.readMoreCollapsed && 'is-collapsed',
        )}
        aria-hidden={expand.readMoreFaded}
      >
        <p ref={previewTextRef} className="book-description is-preview">
          {description}
        </p>
        {truncated && (
          <button
            ref={readMoreRef}
            type="button"
            className="book-read-more"
            onClick={onReadMore}
            disabled={expandBusy}
            tabIndex={expand.readMoreFaded ? -1 : 0}
          >
            Read more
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
          <p className="book-description">{description}</p>
        </div>
      </div>
    </>
  );
}
