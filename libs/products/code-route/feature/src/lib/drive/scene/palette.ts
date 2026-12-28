/** What the road is painted with. The sky and light are in the scene. */
export const PAINT = {
  asphalt: '#5b6069',
  wetAsphalt: '#3c4048',
  yard: '#8b9099',
  line: '#f4f4ef',
  pavement: '#c9c4b8',
  kerb: '#eceae2',
  dust: '#d8c69c',
  grass: '#a8b06f',
  hill: '#b59f6b',
  trunk: '#7b5b3a',
  olive: '#6f8351',
  palm: '#4f7a45',
  steel: '#9aa3ad',
  dark: '#23272e',
  rubber: '#1d1f23',
  glass: '#2a3a48',
  chrome: '#d6dade',
  lamp: '#fff4cf',
  brakeLamp: '#8f1f1f',
  brakeLampOn: '#ff3b30',
  cone: '#f06a1e',
  skip: '#c9a227',
  wall: '#cfc7b6',
  sea: '#2f6f9f',
} as const;

/** The cars' own colours, by `paint`. */
export const CAR_PAINTS = [
  '#f3f3ef',
  '#2f6fb3',
  '#c23b34',
  '#d9d9d4',
  '#3c8a5b',
  '#e0a32e',
] as const;

/** Whitewashed walls, with a sand-coloured one now and then. */
export const HOUSE_WALLS = [
  '#f6f2e8',
  '#fbf8f1',
  '#efe5cf',
  '#f4eee0',
  '#e8d9bb',
] as const;
export const HOUSE_DOORS = [
  '#2c6db0',
  '#3d86c4',
  '#2f7d6b',
  '#8a5a34',
] as const;

/** A sign's inks, as the law has them. */
export const SIGN_INKS = {
  black: '#101214',
  white: '#ffffff',
  red: '#d0231f',
  blue: '#1d5fb8',
  green: '#1f8a4c',
  yellow: '#f8c22b',
  orange: '#e8801f',
} as const;
