import type { Map as MapboxMap } from 'mapbox-gl';
import { LAND_COLOR, OCEAN_COLOR } from './constants';

export const hideBasemapLabels = (map: MapboxMap) => {
  const style = map.getStyle();
  if (!style?.layers) return;
  for (const layer of style.layers) {
    if (layer.type === 'symbol') {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
  }
};

export const configureGlobeBasemap = (map: MapboxMap) => {
  map.setProjection('globe');
  map.setFog({
    color: 'rgba(255, 255, 255, 0)',
    'high-color': 'rgba(255, 255, 255, 0)',
    'horizon-blend': 0.015,
    'space-color': 'rgba(255, 255, 255, 0)',
    'star-intensity': 0,
  });

  hideBasemapLabels(map);
  map.on('styledata', () => hideBasemapLabels(map));

  map.getStyle().layers.forEach((layer) => {
    if (layer.type === 'background') {
      map.setPaintProperty(layer.id, 'background-opacity', 0);
    }
    if (layer.type === 'fill' && layer.id === 'land') {
      map.setPaintProperty(layer.id, 'fill-color', LAND_COLOR);
    }
    if (layer.type === 'fill' && (layer.id === 'water' || layer.id === 'water-shadow')) {
      map.setPaintProperty(layer.id, 'fill-color', OCEAN_COLOR);
    }
  });
};
