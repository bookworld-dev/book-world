import type { HoverInfo } from './types';

type Props = {
  hoverInfo: NonNullable<HoverInfo>;
};

export default function MapHoverLabel({ hoverInfo }: Props) {
  return (
    <div className="map-hover-label" style={{ left: hoverInfo.x + 12, top: hoverInfo.y - 8 }}>
      {hoverInfo.name}
    </div>
  );
}
