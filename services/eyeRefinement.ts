type Point = { x: number; y: number };

export function eyeRefiner(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return (points: Point[]) => points;
  ctx.drawImage(image, 0, 0, width, height);
  const {data} = ctx.getImageData(0, 0, width, height);
  return (points: Point[]) => refineEyeFromPixels(points, width, height, data);
}

export function refineEyeFromPixels(points: Point[], width: number, height: number, rgba: Uint8ClampedArray) {
  const eye = points.map(({x,y}) => ({x:x*width,y:y*height}));
  const first = eye[0], other = eye[eye.length / 2];
  const span = Math.hypot(other.x-first.x, other.y-first.y);
  if (span < 12) return points;
  const origin = { x:(first.x+other.x)/2, y:(first.y+other.y)/2 };
  const axis = { x:(other.x-first.x)/span, y:(other.y-first.y)/span };
  const normal = { x:-axis.y, y:axis.x };
  const local = eye.map(p => ({
    u:(p.x-origin.x)*axis.x+(p.y-origin.y)*axis.y,
    v:(p.x-origin.x)*normal.x+(p.y-origin.y)*normal.y,
  }));
  const gray = (x:number, y:number) => {
    const ix = Math.max(0, Math.min(width-1, Math.round(x)));
    const iy = Math.max(0, Math.min(height-1, Math.round(y)));
    const at = (iy*width+ix)*4;
    return .2126*rgba[at]+.7152*rgba[at+1]+.0722*rgba[at+2];
  };
  const probe = Math.max(1.4, span*.029);
  const project = (u:number,v:number) => ({
    x:origin.x+u*axis.x+v*normal.x, y:origin.y+u*axis.y+v*normal.y,
  });
  const grade = (du:number,dv:number,sx:number,sy:number) => {
    const halves = [0,0];
    const half = local.length / 2;
    for (let i=0; i<local.length; i++) {
      const a=local[i], b=local[(i+1)%local.length];
      const u=(a.u+b.u)*.5*sx+du, v=(a.v+b.v)*.5*sy+dv;
      const before=project(u,v-probe), after=project(u,v+probe);
      halves[i<half ? 0 : 1]+=Math.abs(gray(after.x,after.y)-gray(before.x,before.y));
    }
    return (Math.min(...halves)*.65 + Math.max(...halves)*.35)/half;
  };
  const base = grade(0,0,1,1);
  let best = {du:0,dv:0,sx:1,sy:1,score:base};
  for (const u of [-.065,-.032,0,.032,.065]) {
    for (const v of [-.085,-.055,-.027,0,.027,.055,.085]) {
      for (const sx of [.94,1,1.08]) for (const sy of [.85,1,1.19]) {
        const du=u*span, dv=v*span;
        const score=grade(du,dv,sx,sy) - (Math.abs(u)+Math.abs(v))*35
          - (Math.abs(sx-1)+Math.abs(sy-1))*8;
        if (score>best.score) best={du,dv,sx,sy,score};
      }
    }
  }
  if (best.score < base + Math.max(3.5, base*.23)) return points;
  return local.map(({u,v}) => {
    const p=project(u*best.sx+best.du,v*best.sy+best.dv);
    return {x:p.x/width,y:p.y/height};
  });
}
