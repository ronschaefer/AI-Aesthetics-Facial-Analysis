import Delaunator from 'delaunator';

export interface NormalizedPoint {
  x: number;
  y: number;
}

function pointInPolygon(x: number, y: number, poly: NormalizedPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function projectSparseFaceCells(
  fitted68: NormalizedPoint[],
  forehead: NormalizedPoint[]
): NormalizedPoint[][] {
  if (!fitted68 || fitted68.length < 68) return [];

  const points: NormalizedPoint[] = [...fitted68, ...forehead];
  const coords = new Float64Array(points.length * 2);
  for (let i = 0; i < points.length; i++) {
    coords[i * 2] = points[i].x;
    coords[i * 2 + 1] = points[i].y;
  }

  const delaunay = new Delaunator(coords);
  const { triangles } = delaunay;

  const leftEyePoly = fitted68.slice(36, 42);
  const rightEyePoly = fitted68.slice(42, 48);
  const mouthPoly = fitted68.slice(48, 60);
  const faceHull = [...fitted68.slice(0, 17), ...forehead];

  const cells: NormalizedPoint[][] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const a = points[triangles[i]];
    const b = points[triangles[i + 1]];
    const c = points[triangles[i + 2]];
    if (!a || !b || !c) continue;

    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;

    if (
      pointInPolygon(cx, cy, leftEyePoly) ||
      pointInPolygon(cx, cy, rightEyePoly) ||
      pointInPolygon(cx, cy, mouthPoly)
    ) {
      continue;
    }

    if (faceHull.length >= 3 && !pointInPolygon(cx, cy, faceHull)) {
      continue;
    }

    cells.push([a, b, c]);
  }

  return cells;
}
