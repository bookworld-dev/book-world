import { Layer, Source } from 'react-map-gl/mapbox';
import { REGIONS_TILESET } from './constants';
import type { MapLayers } from './layers';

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
