import type {
  PieceKind,
  StructureTemplateId,
} from '@ah/products/gabes/domain/scene';

/**
 * A line drawing for each paintball piece (ADR-0037, paintball addendum),
 * on the same 24-unit grid as the course's kind icons, for the add tray
 * and the list of pieces.
 */
export const PIECE_ICONS: Readonly<Record<PieceKind, string>> = {
  solid: 'M3 6h18v12H3z',
  door: 'M3 6h18v12H3zM10 18v-8h4v8',
  window: 'M3 6h18v12H3zM9 9h6v4H9z',
  'door-window': 'M3 6h18v12H3zM5 18v-8h4v8M13 9h5v4h-5z',
  slot: 'M3 6h18v12H3zM6 10h12v2H6z',
  half: 'M3 12h18v6H3z',
  mesh: 'M3 6h18v12H3zM3 10h18M3 14h18M7.5 6v12M12 6v12M16.5 6v12',
  barrels: 'M5 6h6v12H5zM13 6h6v12h-6zM5 10h6M5 14h6M13 10h6M13 14h6',
  tyres:
    'M4 8a8 3 0 1 0 16 0a8 3 0 1 0-16 0M4 12a8 3 0 0 0 16 0M4 16a8 3 0 0 0 16 0M4 8v8M20 8v8',
  pallets:
    'M3 7h18v3H3zM3 12h18v3H3zM3 17h18v3H3zM6 10v2M12 10v2M18 10v2M6 15v2M12 15v2M18 15v2',
  spool: 'M6 4v16M18 4v16M6 12h12M4 4h4M16 4h4M4 20h4M16 20h4',
  can: 'M7 6a5 2 0 1 0 10 0a5 2 0 1 0-10 0M7 6v12a5 2 0 0 0 10 0V6',
  dorito: 'M12 4 21 20H3z',
  snake: 'M3 12a3 3 0 0 1 3-3h12a3 3 0 0 1 0 6H6a3 3 0 0 1-3-3z',
  tower: 'M6 21V9h12v12M4 9h16M6 5h12v4H6zM9 21v-6h6v6',
  flag: 'M6 21V3M6 4h11l-3 4 3 4H6',
  'start-box': 'M3 8h18v10H3zM7 8V5h10v3M8 13h8',
};

export const STRUCTURE_ICONS: Readonly<Record<StructureTemplateId, string>> = {
  room: 'M4 4h16v16H4zM10 20v-5h4v5M4 9h0M9 4v0M20 11v2',
  corner: 'M4 4v16h16M4 10h3M14 20v-3',
  corridor: 'M3 7h18M3 17h18M10 7v2M14 17v-2',
  'bunker-line': 'M3 14h5v5H3zM10 14h5v5h-5zM17 14h4v5h-4z',
  fort: 'M4 6h16v14H4zM4 6V3h3v3M17 6V3h3v3M10 20v-5h4v5M10 6v5h4V6',
  'house-room': 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5M7 13h2M15 13h2',
  partition: 'M4 4h16v16H4zM12 4v6M12 14v6',
};
