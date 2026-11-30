import { Layer, Source } from 'react-map-gl/mapbox';
import type { FillLayerSpecification } from 'mapbox-gl';
import { REGIONS_TILESET } from './constants';

type LayerGroup = {
  countries: FillLayerSpecification[];
  states: FillLayerSpecification[];
};

type Props = {
  countryLayer: FillLayerSpecification;
  stateLayer: FillLayerSpecification;
  selectionLayers: LayerGroup;
  hoverLayers: LayerGroup;
};

export default function MapVectorSources({
  countryLayer,
  stateLayer,
  selectionLayers,
  hoverLayers,
}: Props) {
  return (
    <>
      <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
        <Layer {...countryLayer} />
        {selectionLayers.countries.map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
        {hoverLayers.countries.map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
      </Source>

      <Source id="states" type="vector" url={`mapbox://${REGIONS_TILESET}`}>
        <Layer {...stateLayer} />
        {selectionLayers.states.map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
        {hoverLayers.states.map((layer) => (
          <Layer key={layer.id} {...layer} />
        ))}
      </Source>
    </>
  );
}
