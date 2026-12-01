import type { Map as MapboxMap } from 'mapbox-gl';

const OCEAN_COLOR = '#b8d8e8';
const LAND_COLOR = '#e8f2e0';
const LAND_DIM_COLOR = '#f3f6f0';

const WATER_LAYERS = ['water', 'water-shadow'];

const TRANSPARENT_FOG = {
  color: 'rgba(255, 255, 255, 0)',
  'high-color': 'rgba(255, 255, 255, 0)',
  'horizon-blend': 0.015,
  'space-color': 'rgba(255, 255, 255, 0)',
  'star-intensity': 0,
};

const hideBasemapLabels = (map: MapboxMap) =>
  map.getStyle()?.layers
    ?.filter((layer) => layer.type === 'symbol')
    .forEach((layer) => map.setLayoutProperty(layer.id, 'visibility', 'none'));

const paintBasemapLayer = (map: MapboxMap, { id, type }: { id: string; type: string }) => {
  if (type === 'background') map.setPaintProperty(id, 'background-opacity', 0);
  if (type === 'fill' && id === 'land') map.setPaintProperty(id, 'fill-color', LAND_COLOR);
  if (type === 'fill' && WATER_LAYERS.includes(id)) map.setPaintProperty(id, 'fill-color', OCEAN_COLOR);
};

export const configureGlobeBasemap = (map: MapboxMap) => {
  map.setProjection('globe');
  map.setFog(TRANSPARENT_FOG);
  hideBasemapLabels(map);
  map.on('styledata', () => hideBasemapLabels(map));
  map.getStyle().layers.forEach((layer) => paintBasemapLayer(map, layer));
};

export const tintLand = (map: MapboxMap, dimmed: boolean) => {
  if (!map.isStyleLoaded() || !map.getLayer('land')) return;
  try {
    map.setPaintProperty('land', 'fill-color', dimmed ? LAND_DIM_COLOR : LAND_COLOR);
  } catch {
  }
};
