import '../location-tag.css';
import type { HoverInfo } from './types';

type Props = {
  hover: NonNullable<HoverInfo>;
};

const MapHoverLabel = ({ hover }: Props) => (
  <div className="location-tag map-hover-label" style={{ left: hover.x + 12, top: hover.y - 8 }}>
    {hover.name}
  </div>
);

export default MapHoverLabel;
