// Procedural shapes: petals, flower heads, stems, paper wrapping and bows.
// No external model files are needed; flower recipes come from data/bouquets.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bouquets, heroFlower, type FlowerRecipe } from "../data/bouquets";

export function mulberry32(seedInit: number) {
  let seed = seedInit;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PetalSet = {
  count: number;
  pos: Float32Array;
  quat: Float32Array;
  scale: Float32Array;
  color: Float32Array;
  stemCount: number;
  stems: Float32Array;
  centreCount: number;
  centres: Float32Array;
  centreColors: Float32Array;
};

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One cupped petal with a rounded tip: base at the origin, growing along +Y, hollow side facing -Z. */
export function makePetalGeometry() {
  // Kept to a few triangles: thousands of these are drawn at once.
  const g = new THREE.PlaneGeometry(1, 1, 2, 5);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    // Rows bunch up towards the tip so its outline is a curve, not a point.
    const v = 1 - Math.pow(0.5 - p.getY(i), 1.8);
    const w =
      v <= 0.6
        ? 0.3 + 0.7 * Math.sin((Math.PI / 2) * (v / 0.6))
        : Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2));
    const z = -0.3 * (2 * x) * (2 * x) * w - 0.24 * Math.pow(v, 2.2);
    p.setXYZ(i, x * w, v, z);
    const shade = 0.55 + 0.45 * v;
    colors.set([shade, shade, shade], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

class Builder {
  pos: number[] = [];
  quat: number[] = [];
  scale: number[] = [];
  color: number[] = [];
  stems: number[] = [];
  centres: number[] = [];
  centreColors: number[] = [];

  petal(p: THREE.Vector3, q: THREE.Quaternion, s: THREE.Vector3, c: THREE.Color) {
    this.pos.push(p.x, p.y, p.z);
    this.quat.push(q.x, q.y, q.z, q.w);
    this.scale.push(s.x, s.y, s.z);
    this.color.push(c.r, c.g, c.b);
  }
  stem(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      q,
      new THREE.Vector3(radius, len, radius),
    );
    this.stems.push(...m.elements);
  }
  centre(p: THREE.Vector3, q: THREE.Quaternion, size: number, c: THREE.Color) {
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(size, size * 0.5, size));
    this.centres.push(...m.elements);
    this.centreColors.push(c.r, c.g, c.b);
  }
  /** A plain rounded mass, used for the foliage that fills the gaps between flower heads. */
  blob(p: THREE.Vector3, s: THREE.Vector3, c: THREE.Color) {
    this.centres.push(...new THREE.Matrix4().compose(p, new THREE.Quaternion(), s).elements);
    this.centreColors.push(c.r, c.g, c.b);
  }
  done(): PetalSet {
    return {
      count: this.pos.length / 3,
      pos: new Float32Array(this.pos),
      quat: new Float32Array(this.quat),
      scale: new Float32Array(this.scale),
      color: new Float32Array(this.color),
      stemCount: this.stems.length / 16,
      stems: new Float32Array(this.stems),
      centreCount: this.centres.length / 16,
      centres: new Float32Array(this.centres),
      centreColors: new Float32Array(this.centreColors),
    };
  }
}

function addFlower(
  b: Builder,
  centre: THREE.Vector3,
  axis: THREE.Vector3,
  r: FlowerRecipe,
  size: number,
  rng: () => number,
  maxPetals = Infinity,
) {
  const qAxis = new THREE.Quaternion().setFromUnitVectors(UP, axis.clone().normalize());
  qAxis.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng() * Math.PI * 2));
  const inner = new THREE.Color(r.inner);
  const outer = new THREE.Color(r.outer);
  const put = (phi: number, tilt: number, rad: number, h: number, w: number, l: number, t: number) => {
    const ql = new THREE.Quaternion()
      .setFromAxisAngle(UP, phi)
      .multiply(new THREE.Quaternion().setFromAxisAngle(X, tilt));
    const pl = new THREE.Vector3(Math.sin(phi) * rad, h, Math.cos(phi) * rad)
      .multiplyScalar(size)
      .applyQuaternion(qAxis)
      .add(centre);
    const c = inner
      .clone()
      .lerp(outer, t)
      .offsetHSL(0, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.06);
    b.petal(pl, qAxis.clone().multiply(ql), new THREE.Vector3(w * size, l * size, w * size), c);
  };
  if (r.kind === "cup") {
    const n = Math.min(r.petals ?? 40, maxPetals);
    const open = r.open ?? 1.2;
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1);
      put(
        i * 2.39996,
        lerp(0.06, open, Math.pow(t, 1.25)) + (rng() - 0.5) * 0.05,
        0.03 + 0.3 * t,
        0.1 * (1 - t),
        lerp(0.42, 0.9, t),
        lerp(0.36, 0.74, t),
        t,
      );
    }
  } else if (r.kind === "tulip") {
    for (let i = 0; i < 6; i++) {
      const ring = i % 2;
      put((i * Math.PI) / 3, 0.16 + ring * 0.12, 0.1, 0, 0.62, 0.95, ring * 0.6 + rng() * 0.3);
    }
  } else if (r.kind === "daisy") {
    const n = 17;
    for (let i = 0; i < n; i++) {
      put((i / n) * Math.PI * 2, 1.32 + (rng() - 0.5) * 0.12, 0.1, 0, 0.2, 0.72, rng());
    }
  } else {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ring = i % 2;
      put((i / n) * Math.PI * 2, 1.1 + ring * 0.12, 0.07, 0, 0.72, 0.68, ring);
    }
  }
  if (r.centre) {
    const up = axis
      .clone()
      .normalize()
      .multiplyScalar(0.05 * size);
    b.centre(
      centre.clone().add(up),
      qAxis,
      size * (r.kind === "daisy" ? 0.17 : 0.13),
      new THREE.Color(r.centre),
    );
  }
}

const GREENS = ["#6f9a52", "#86ab64", "#5c8a4a", "#9bb97a"];

function addLeaf(
  b: Builder,
  base: THREE.Vector3,
  dir: THREE.Vector3,
  w: number,
  l: number,
  rng: () => number,
) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng() * Math.PI * 2));
  const c = new THREE.Color(GREENS[Math.floor(rng() * GREENS.length)] ?? "#55793f");
  b.petal(base, q, new THREE.Vector3(w, l, w * 0.6), c);
}

const DOME = new THREE.Vector3(0, -0.35, 0);
const DOME_RADIUS = 1.2;
const DOME_SPREAD = 1.3;

/** A hand-tied bouquet: a tight dome of heads over foliage, stems gathered at the tie and showing below it. */
function buildBouquet(index: number, maxPetals = Infinity): PetalSet {
  const recipe = bouquets[index];
  const b = new Builder();
  if (!recipe) return b.done();
  const rng = mulberry32(101 + index * 37);
  const tie = new THREE.Vector3(0, -1.2, 0);
  b.blob(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.92, 0.72, 0.92), new THREE.Color("#2f5230"));
  const heads: FlowerRecipe[] = [];
  for (const f of recipe.flowers) for (let i = 0; i < f.count; i++) heads.push(f);
  heads.sort(() => rng() - 0.5);
  const m = heads.length;
  heads.forEach((f, k) => {
    const u = (k + 0.5) / m;
    const polar = Math.acos(1 - u * (1 - Math.cos(DOME_SPREAD)));
    const az = k * 2.39996;
    const dir = new THREE.Vector3(
      Math.sin(polar) * Math.cos(az),
      Math.cos(polar),
      Math.sin(polar) * Math.sin(az),
    );
    const centre = dir
      .clone()
      .multiplyScalar(DOME_RADIUS + (rng() - 0.5) * 0.1)
      .add(DOME);
    const axis = dir.clone().lerp(UP, 0.2).normalize();
    addFlower(b, centre, axis, f, f.size * (1.18 + rng() * 0.15), rng, maxPetals);
    b.stem(centre, tie, 0.018);
  });
  for (let i = 0; i < 12; i++) {
    const az = (i / 12) * Math.PI * 2 + rng() * 0.3;
    const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    addLeaf(
      b,
      out.clone().multiplyScalar(1.02).setY(-0.02),
      out.clone().setY(0.25 + rng() * 0.5),
      0.3,
      0.62 + rng() * 0.2,
      rng,
    );
  }
  for (let i = 0; i < 9; i++) {
    const az = (i / 9) * Math.PI * 2;
    const r = i % 3 === 0 ? 0.07 : 0.16;
    b.stem(tie, new THREE.Vector3(Math.cos(az) * r, -2.0 - rng() * 0.16, Math.sin(az) * r), 0.024);
  }
  return b.done();
}

/** Which bouquet stands in each place of the finale row, so warm and cool colours alternate. */
export const LINEUP_ORDER = [2, 4, 0, 5, 1, 3];

/** Places for the six bouquets: one overlapping row on wide screens, two rows of three on tall ones. */
export function lineupSlots(tall: boolean) {
  return LINEUP_ORDER.map((_, i) =>
    tall
      ? new THREE.Vector3(((i % 3) - 1) * 2.15, i < 3 ? 1.55 : -1.15, i < 3 ? -1.2 : 0.7)
      : new THREE.Vector3((i - 2.5) * 1.95, (i % 2) * 0.14, 0.75 - Math.abs(i - 2.5) * 0.3),
  );
}

function buildLineup(parts: PetalSet[], tall: boolean): PetalSet {
  const b = new Builder();
  lineupSlots(tall).forEach((o, slot) => {
    const part = parts[LINEUP_ORDER[slot] ?? 0];
    if (!part) return;
    for (let i = 0; i < part.count; i++) {
      b.pos.push(
        (part.pos[i * 3] ?? 0) + o.x,
        (part.pos[i * 3 + 1] ?? 0) + o.y,
        (part.pos[i * 3 + 2] ?? 0) + o.z,
      );
    }
    b.quat.push(...part.quat);
    b.scale.push(...part.scale);
    b.color.push(...part.color);
    for (const [src, dst] of [
      [part.stems, b.stems],
      [part.centres, b.centres],
    ] as const) {
      for (let i = 0; i < src.length; i += 16) {
        const e = Array.from(src.subarray(i, i + 16));
        e[12] = (e[12] ?? 0) + o.x;
        e[13] = (e[13] ?? 0) + o.y;
        e[14] = (e[14] ?? 0) + o.z;
        dst.push(...e);
      }
    }
    b.centreColors.push(...part.centreColors);
  });
  return b.done();
}

function buildHero(): PetalSet {
  const b = new Builder();
  addFlower(
    b,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 1),
    heroFlower,
    heroFlower.size,
    mulberry32(7),
  );
  return b.done();
}

/** Index 0 = ranunculus, 1-6 = bouquets, 7 = all six in a row (wide screens), 8 = all six in two rows (tall screens). */
export function buildSets(): PetalSet[] {
  const singles = bouquets.map((_, i) => buildBouquet(i));
  // The finale shows all six small, so each flower gets fewer petals there to keep phones smooth.
  const small = bouquets.map((_, i) => buildBouquet(i, 14));
  return [buildHero(), ...singles, buildLineup(small, false), buildLineup(small, true)];
}

/** Folded paper around the bouquet: narrow at the tie, flaring past the flowers, low in front and tall behind. */
export function makeWrapGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 40, 5);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const th = uv.getX(i) * Math.PI * 2;
    const v = uv.getY(i);
    const back = (1 - Math.sin(th)) / 2; // the front faces +Z
    const fold = Math.abs(Math.sin(th * 3.5 + 0.6));
    const top = -0.12 + 0.6 * back + 0.2 * fold;
    const r = 0.19 + (1.32 + 0.1 * back + 0.12 * fold) * Math.pow(v, 1.3);
    p.setXYZ(i, Math.cos(th) * r, lerp(-1.3, top, v), Math.sin(th) * r);
  }
  g.computeVertexNormals();
  return g;
}

/** The bow at the tie: a knot, two loops, two notched tails and the band around the stems, as one mesh. */
export function makeBowGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const knot = new THREE.SphereGeometry(1, 12, 10);
  knot.scale(0.11, 0.095, 0.085);
  parts.push(knot);
  const band = new THREE.TorusGeometry(0.215, 0.05, 8, 28);
  band.rotateX(Math.PI / 2);
  band.scale(1, 1.8, 1);
  band.translate(0, 0, -0.24);
  parts.push(band);
  for (const side of [-1, 1]) {
    const loop = new THREE.TorusGeometry(0.15, 0.088, 10, 28);
    loop.scale(1.6, 0.95, 0.5);
    loop.rotateY(side * -0.3);
    loop.rotateZ(side * 0.32);
    loop.translate(side * 0.28, 0.08, 0.02);
    parts.push(loop);
    const tail = new THREE.PlaneGeometry(1, 1, 2, 8);
    const p = tail.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const v = 0.5 - p.getY(i);
      const w = 0.085 + 0.07 * v;
      const notch = Math.abs(x) < 0.01 && v > 0.99 ? 0.1 : 0;
      p.setXYZ(
        i,
        x * 2 * w + side * (0.04 + 0.3 * v + 0.04 * Math.sin(v * 4)),
        -v * 1.0 + notch,
        0.03 + 0.05 * Math.sin(v * 6 + side),
      );
    }
    tail.computeVertexNormals();
    parts.push(tail);
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/** A soft round smudge, drawn on the petals that pass right in front of the lens so they read as out of focus. */
export function makeBlurTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.8)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

export function makeLetterTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fffaf2";
    ctx.fillRect(0, 0, 512, 512);
    const rng = mulberry32(42);
    ctx.strokeStyle = "rgba(74, 44, 58, 0.22)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let row = 0; row < 15; row++) {
      const y = 40 + row * 31;
      let x = 14 + rng() * 20;
      while (x < 490) {
        const word = 26 + rng() * 60;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s <= word; s += 3) {
          ctx.lineTo(
            x + s,
            y + Math.sin(s * 0.55 + row) * 5 * (0.5 + rng() * 0.6) - Math.abs(Math.sin(s * 0.17)) * 4,
          );
        }
        ctx.stroke();
        x += word + 12 + rng() * 10;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 4;
  return tex;
}
