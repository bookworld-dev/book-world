import { CloseIcon } from './BookPanelIcons';
import './book-panel-footer.css';

type Props = {
  onClose: () => void;
};

const BookPanelFooter = ({ onClose }: Props) => (
  <footer className="book-panel-footer">
    <button type="button" className="book-panel-close-btn" onClick={onClose} aria-label="Close book">
      <CloseIcon />
    </button>
  </footer>
);

export default BookPanelFooter;