const MAP_KEY = 'gabes.build.map';

/**
 * The maps that can go under the plan: free, keyless and allowed to be
 * kept for use offline. A satellite view isn't here: the free ones need a
 * paid account or an API key and forbid keeping tiles.
 */
export type MapLayer = 'osm' | 'hot' | 'topo' | 'none';
export const MAP_LAYERS: readonly MapLayer[] = ['osm', 'hot', 'topo', 'none'];
export const LAYER_TILES: Record<
  Exclude<MapLayer, 'none'>,
  {
    readonly url: string;
    readonly maxZoom: number;
    readonly credit: string;
    readonly link: string;
  }
> = {
  osm: {
    url: 'https://tile.openstreetmap.org',
    maxZoom: 19,
    credit: 'OpenStreetMap',
    link: 'https://www.openstreetmap.org/copyright',
  },
  hot: {
    url: 'https://a.tile.openstreetmap.fr/hot',
    maxZoom: 19,
    credit: 'OpenStreetMap, HOT, OSM France',
    link: 'https://www.openstreetmap.org/copyright',
  },
  topo: {
    url: 'https://a.tile.opentopomap.org',
    maxZoom: 17,
    credit: 'OpenStreetMap, SRTM, OpenTopoMap (CC-BY-SA)',
    link: 'https://opentopomap.org/about',
  },
};

/** The map this phone was left on, on the plan. */
export function readLayer(): MapLayer {
  try {
    const v = globalThis.localStorage?.getItem(MAP_KEY);
    // '0' and '1' were the old on/off switch.
    if (v === '0') return 'none';
    return MAP_LAYERS.includes(v as MapLayer) ? (v as MapLayer) : 'osm';
  } catch {
    return 'osm';
  }
}

export function keepLayer(layer: MapLayer): void {
  try {
    globalThis.localStorage?.setItem(MAP_KEY, layer);
  } catch {
    // Not remembered: the standard map next time.
  }
}
