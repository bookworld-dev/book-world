import '../location-tag.css';
import { cx } from '@/app/lib/utils/cx';
import './book-panel-location-tags.css';
import { locationTags } from './locationTags';

type Props = {
  locationCode: string;
  locationNames: Record<string, string>;
};

const BookPanelLocationTags = ({ locationCode, locationNames }: Props) => {
  const tags = locationTags(locationCode, locationNames);
  if (tags.length === 0) return null;

  return (
    <div className={cx('book-panel-location-tags', 'book-fade', 'book-fade-tags')}>
      {tags.map((label, index) => (
        <span key={`${locationCode}-${index}`} className="location-tag">
          {label}
        </span>
      ))}
    </div>
  );
};

export default BookPanelLocationTags;