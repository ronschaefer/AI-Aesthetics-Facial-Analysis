import canonical from './canonicalFace.json';

type Point = {x: number; y: number};
type Attachment = { indices: number[]; a: number; b: number };
type Cell = { perimeter: Attachment[]; phase: number };

// UV coordinates and connectivity derive from MediaPipe's canonical_face_model.obj.
// https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj
// Apache-2.0, see MediaPipe-LICENSE.txt.
const triangles = canonical.triangles.map(face => {
  const [[ax, ay], [bx, by], [cx, cy]] = face.map(([, uv]) => canonical.uv[uv]);
  return {indices: face.map(([vertex]) => vertex), ax, ay, bx, by, cx, cy,
    denominator: (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)};
});

function attach(x: number, y: number): Attachment | undefined {
  for (const {indices, ax, ay, bx, by, cx, cy, denominator} of triangles) {
    if (Math.abs(denominator) < 1e-10) continue;
    const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / denominator;
    const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / denominator;
    if (a >= -1e-7 && b >= -1e-7 && a + b <= 1 + 1e-7) return {indices, a, b};
  }
}

let cells: Cell[] | undefined;
function createCells(): Cell[] {
  const result: Cell[] = [];
  const radius = .023;
  const stepX = Math.sqrt(3) * radius, stepY = 1.5 * radius;
  for (let row = 0; row * stepY < 1; row++) {
    const y = row * stepY;
    for (let x = row % 2 * stepX / 2; x < 1; x += stepX) {
      const corners = Array.from({length: 6}, (_, i) => {
        const angle = Math.PI / 6 + i * Math.PI / 3;
        return {x: x + Math.cos(angle) * radius * .86, y: y + Math.sin(angle) * radius * .86};
      });
      // Intermediate samples follow bends where a cell crosses multiple surface triangles.
      const perimeter = corners.flatMap((corner, i) => {
        const next = corners[(i + 1) % corners.length];
        return [attach(corner.x, corner.y), attach((corner.x + next.x) / 2, (corner.y + next.y) / 2)];
      });
      if (perimeter.every(sample => sample !== undefined)) {
        result.push({perimeter, phase: Math.hypot((x - .50) * 1.15, y - .55) * 3});
      }
    }
  }
  return result;
}

export function projectFaceCells(points: Point[]) {
  cells ??= createCells();
  return cells.map(({perimeter, phase}) => ({
    phase,
    points: perimeter.map(({indices: [i, j, k], a, b}) => ({
      x: points[i].x * a + points[j].x * b + points[k].x * (1 - a - b),
      y: points[i].y * a + points[j].y * b + points[k].y * (1 - a - b),
    })),
  }));
}

const uvByLandmark: Point[] = [];
for (const triangle of canonical.triangles) {
  for (const [landmark, uv] of triangle) {
    const [x, y] = canonical.uv[uv];
    uvByLandmark[landmark] = {x, y};
  }
}

export function getCanonicalFacePoints(): Point[] {
  return uvByLandmark.map(({x, y}) => ({x, y: 1 - y}));
}

export function getCanonicalTriangles(): [number, number, number][] {
  return canonical.triangles.map((face) => [face[0][0], face[1][0], face[2][0]]);
}

// Corresponding vertices on the same features in the 468- and 68-point models.
const rim468 = [127, 234, 132, 58, 172, 136, 150, 176, 152, 400, 379, 365, 397, 288, 361, 454, 356];
const bridge468 = [168, 6, 197, 1, 98, 97, 2, 326, 327];
const eyes468 = [33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380];
const mouth468 = [61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91];
const brow468 = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300];

export function projectSparseFaceCells(landmarks: Point[], forehead: Point[]) {
  const indices = [...rim468, ...brow468, ...bridge468, ...eyes468, ...mouth468, 338, 10, 109];
  const targets = [...landmarks.slice(0,60), forehead[4], forehead[6], forehead[8]];
  const [a,b,c] = [33,263,17].map(index => uvByLandmark[index]);
  const [left,right,bottom] = [36,45,57].map(index => landmarks[index]);
  const determinant = (b.x-a.x)*(c.y-a.y) - (c.x-a.x)*(b.y-a.y);
  const affine = ({x,y}: Point) => {
    const u = ((x-a.x)*(c.y-a.y) - (c.x-a.x)*(y-a.y)) / determinant;
    const v = ((b.x-a.x)*(y-a.y) - (x-a.x)*(b.y-a.y)) / determinant;
    return {x:left.x+u*(right.x-left.x)+v*(bottom.x-left.x),
      y:left.y+u*(right.y-left.y)+v*(bottom.y-left.y)};
  };
  const controls = indices.map((index,i) => {
    const uv = uvByLandmark[index], flat = affine(uv);
    return {uv, dx:targets[i].x-flat.x, dy:targets[i].y-flat.y};
  });
  const surface = uvByLandmark.map(uv => {
    const flat = affine(uv);
    let dx=0,dy=0,total=0;
    for (const control of controls) {
      const weight = 1 / (1e-7 + (uv.x-control.uv.x)**2 + (uv.y-control.uv.y)**2);
      dx += weight*control.dx;
      dy += weight*control.dy;
      total += weight;
    }
    return {x:flat.x+dx/total, y:flat.y+dy/total};
  });
  return projectFaceCells(surface);
}
