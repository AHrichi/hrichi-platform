import { CanvasTexture, SRGBColorSpace } from 'three';
import {
  type RoadSign,
  SIGN_DRAWINGS,
  signShapes,
} from '@ah/products/code-route/domain';
import { SIGN_INKS } from './palette';

const SIZE = 192;

/** The same drawing as on the course's pages, on a small canvas. */
export function signTexture(code: RoadSign['code']): CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ink = canvas.getContext('2d');
  if (!ink) return null;
  ink.scale(SIZE / 100, SIZE / 100);
  ink.lineJoin = 'round';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  if (code.startsWith('limit-')) limit(ink, code.slice(6));
  else {
    for (const shape of signShapes(
      SIGN_DRAWINGS[code as keyof typeof SIGN_DRAWINGS],
    )) {
      ink.save();
      if (shape.at) {
        const { x, y, turn, scaleX, scaleY } = shape.at;
        ink.translate(x, y);
        ink.rotate((turn * Math.PI) / 180);
        ink.scale(scaleX, scaleY);
      }
      if (shape.kind === 'words') {
        ink.font = `700 ${shape.size}px Inter, Arial, sans-serif`;
        ink.fillStyle = SIGN_INKS[shape.ink];
        ink.fillText(shape.words, 0, 0);
      } else {
        const path = new Path2D(shape.d);
        if (shape.fill) {
          ink.fillStyle = SIGN_INKS[shape.fill];
          ink.fill(path);
        }
        if (shape.stroke) {
          ink.strokeStyle = SIGN_INKS[shape.stroke];
          ink.lineWidth = shape.width ?? 1;
          ink.stroke(path);
        }
      }
      ink.restore();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function limit(ink: CanvasRenderingContext2D, kmh: string): void {
  ink.beginPath();
  ink.arc(50, 50, 42, 0, 2 * Math.PI);
  ink.fillStyle = SIGN_INKS.white;
  ink.fill();
  ink.lineWidth = 11;
  ink.strokeStyle = SIGN_INKS.red;
  ink.stroke();
  ink.fillStyle = SIGN_INKS.black;
  ink.font = `700 ${kmh.length > 2 ? 34 : 44}px Inter, Arial, sans-serif`;
  ink.fillText(kmh, 50, 53);
}
