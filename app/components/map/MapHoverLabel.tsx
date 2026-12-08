import type { HoverInfo } from './types';

type Props = {
  hover: NonNullable<HoverInfo>;
};

const MapHoverLabel = ({ hover }: Props) => (
  <div className="map-hover-label" style={{ left: hover.x + 12, top: hover.y - 8 }}>
    {hover.name}
  </div>
);

export default MapHoverLabel;
