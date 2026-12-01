import { Layer, Source } from 'react-map-gl/mapbox';
import type { MapLayers } from './layers';

const REGIONS_TILESET = process.env.NEXT_PUBLIC_MAPBOX_REGIONS_TILESET ?? 'ewansheldon.regions';

type Props = {
  layers: MapLayers;
};

const MapVectorSources = ({ layers }: Props) => (
  <>
    <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
      <Layer {...layers.country} />
      {[...layers.selection.countries, ...layers.hover.countries].map((layer) => (
        <Layer key={layer.id} {...layer} />
      ))}
    </Source>

    <Source id="states" type="vector" url={`mapbox://${REGIONS_TILESET}`}>
      <Layer {...layers.state} />
      {[...layers.selection.states, ...layers.hover.states].map((layer) => (
        <Layer key={layer.id} {...layer} />
      ))}
    </Source>
  </>
);

export default MapVectorSources;
