// 3D renderer: build the objects once, then position them from the Director state each frame.
// Edit particle counts for performance; edit geometry.ts to change the shapes themselves.
import * as THREE from "three";
import { bouquets } from "../data/bouquets";
import {
  buildSets,
  LINEUP_ORDER,
  lineupSlots,
  makeBlurTexture,
  makeBowGeometry,
  makeLetterTexture,
  makePetalGeometry,
  makeWrapGeometry,
  mulberry32,
} from "./geometry";
import { clamp01, ease, frameState, lerp, LINEUP_SET, type Director } from "./stages";

const TAN = Math.tan((19 * Math.PI) / 180); // half of the 38 degree camera
const STORM = 170;
const BLUR = 16;
const SEG = 96;
const LEAN = 0.4; // how far a bouquet leans towards the viewer, so its dome of flowers shows
const WIDE_SET = 7;
const TALL_SET = 8;
const at = (a: Float32Array, i: number) => a[i] as number;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const wrap = (v: number, lo: number, hi: number) => lo + ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));

/** Builds every mesh once and exposes update(), which draws the stage logic's current frame. */
export function createRig() {
  const sets = buildSets();
  const cap = Math.max(...sets.map((s) => s.count));
  const stemCap = Math.max(1, ...sets.map((s) => s.stemCount));
  const centreCap = Math.max(1, ...sets.map((s) => s.centreCount));
  const rng = mulberry32(2026);
  const slots = { [WIDE_SET]: lineupSlots(false), [TALL_SET]: lineupSlots(true) } as Record<
    number,
    THREE.Vector3[]
  >;

  const root = new THREE.Group();
  const group = new THREE.Group();
  const props = new THREE.Group();
  root.add(group);
  group.add(props);

  const petalGeo = makePetalGeometry();
  // Simple matte shading everywhere but the silk: petals overlap heavily, so each pixel is shaded many times.
  const petalMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, cap);
  petals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  petals.frustumCulled = false;
  group.add(petals);
  const seeds = new Float32Array(cap * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng();

  const stemGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
  const stemMat = new THREE.MeshLambertMaterial({ color: "#6a8f4e" });
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, stemCap);
  stems.frustumCulled = false;
  props.add(stems);

  const centreGeo = new THREE.SphereGeometry(1, 10, 8);
  const centreMat = new THREE.MeshLambertMaterial();
  const centres = new THREE.InstancedMesh(centreGeo, centreMat, centreCap);
  centres.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(centreCap * 3), 3);
  centres.frustumCulled = false;
  props.add(centres);

  // Paper and bow, one pair per bouquet so the finale can show all six at once.
  const letterTex = makeLetterTexture();
  const wrapGeo = makeWrapGeometry();
  const bowGeo = makeBowGeometry();
  const owned: THREE.Material[] = [];
  const silk = (color: string) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      side: THREE.DoubleSide,
      roughness: 0.42,
      metalness: 0,
    });
    owned.push(mat);
    return mat;
  };
  const dressings = bouquets.map((bouquet) => {
    const g = new THREE.Group();
    const paper = new THREE.MeshLambertMaterial({
      map: letterTex,
      color: bouquet.paper,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    owned.push(paper);
    g.add(new THREE.Mesh(wrapGeo, paper));
    const bow = new THREE.Mesh(bowGeo, silk(bouquet.ribbon));
    bow.position.set(0, -1.25, 0.24);
    bow.scale.setScalar(1.35);
    g.add(bow);
    props.add(g);
    return g;
  });

  // Silk ribbon: a strip rebuilt every frame along an orbiting, twisting path.
  const ribbonMat = silk("#d9667a");
  const ribbonGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array((SEG + 1) * 2 * 3);
  const rNor = new Float32Array((SEG + 1) * 2 * 3);
  const rIdx: number[] = [];
  for (let j = 0; j < SEG; j++) {
    const a = j * 2;
    rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  ribbonGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
  ribbonGeo.setAttribute("normal", new THREE.BufferAttribute(rNor, 3));
  ribbonGeo.setIndex(rIdx);
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.frustumCulled = false;
  group.add(ribbon);
  const spine = new Float32Array((SEG + 1) * 3);
  const ribbonTarget = new THREE.Color("#d9667a");

  const storm = new THREE.InstancedMesh(petalGeo, petalMat, STORM);
  storm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(STORM * 3), 3);
  storm.frustumCulled = false;
  root.add(storm);
  const stormSeeds = new Float32Array(STORM * 4);
  for (let i = 0; i < stormSeeds.length; i++) stormSeeds[i] = rng();

  // Petals right in front of the lens, drawn as soft smudges so the storm has depth.
  const blurTex = makeBlurTexture();
  const blurGeo = new THREE.PlaneGeometry(1, 1);
  const blurMat = new THREE.MeshBasicMaterial({
    map: blurTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const blur = new THREE.InstancedMesh(blurGeo, blurMat, BLUR);
  blur.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BLUR * 3), 3);
  blur.frustumCulled = false;
  blur.renderOrder = 5;
  root.add(blur);

  let loaded = -1;
  let settled = -1; // the set whose petals are already written in their resting places
  let clock = 0;
  let windX = 0;
  let fall = 0;
  let flat = 0;
  let camX = 0;
  let camY = 0;

  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const qh = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tan = new THREE.Vector3();
  const ref = new THREE.Vector3(0, 1, 0);
  const bin = new THREE.Vector3();
  const upv = new THREE.Vector3();
  const wv = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  function load(index: number) {
    const set = sets[index];
    if (!set) return;
    loaded = index;
    petals.count = set.count;
    (petals.instanceColor as THREE.InstancedBufferAttribute).array.set(set.color);
    (petals.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
    stems.count = set.stemCount;
    stems.instanceMatrix.array.set(set.stems);
    stems.instanceMatrix.needsUpdate = true;
    centres.count = set.centreCount;
    centres.instanceMatrix.array.set(set.centres);
    centres.instanceMatrix.needsUpdate = true;
    (centres.instanceColor as THREE.InstancedBufferAttribute).array.set(set.centreColors);
    (centres.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;

    const places = slots[index];
    dressings.forEach((g, i) => {
      const slot = places ? places[LINEUP_ORDER.indexOf(i)] : undefined;
      g.visible = slot !== undefined || index === i + 1;
      if (slot) g.position.copy(slot);
      else g.position.set(0, 0, 0);
    });
    ribbonTarget.set(bouquets[index - 1]?.ribbon ?? "#e8d6ae");

    const stormColors = (storm.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array;
    const blurColors = (blur.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array;
    for (let i = 0; i < STORM; i++) {
      const src = Math.floor(at(stormSeeds, i * 4) * set.count) * 3;
      for (let c = 0; c < 3; c++) {
        stormColors[i * 3 + c] = at(set.color, src + c);
        if (i < BLUR) blurColors[i * 3 + c] = at(set.color, src + c);
      }
    }
    (storm.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
    (blur.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true;
  }

  function update(
    dt: number,
    d: Director,
    camera: THREE.PerspectiveCamera,
    aspect: number,
    px: number,
    py: number,
  ) {
    clock += dt;
    const f = frameState(d.from, d.to, d.active ? d.t : 1, d.intro);
    const wide = aspect > 1.25;
    const want = f.set === LINEUP_SET ? (wide ? WIDE_SET : TALL_SET) : f.set;
    if (want !== loaded) load(want);
    const set = sets[loaded];
    if (!set) return;

    // Where the arrangement sits: centred between the text columns on wide screens, above the text on tall ones.
    const halfW = TAN * 6 * aspect;
    let gx = 0;
    let gy = 0;
    let gz = 0;
    let gs = 1;
    let rx = 0;
    let ry = 0;
    let rz = 0;
    if (loaded === 0) {
      const heroHalfW = TAN * 7.5 * aspect;
      gs = wide ? 0.55 : clamp(heroHalfW / 2.6, 0.34, 0.5);
      gy = lerp(wide ? 0.5 : 0.7, 0.1, f.open);
      rz = clock * 0.05;
    } else if (loaded <= 6) {
      gz = -12;
      gx = wide ? halfW * 0.03 : 0;
      gy = wide ? 0.42 : 1.05;
      gs = wide ? clamp(halfW / 3.9, 0.62, 0.86) : clamp(halfW / 2.05, 0.36, 0.6);
      rx = LEAN;
      ry = Math.sin(clock * 0.35) * 0.2 + px * 0.12;
    } else {
      gz = -12;
      gs = (wide ? (halfW * 2) / 13 : (halfW * 2) / 7.4) * (1 + 0.03 * ease(f.finale));
      gy = wide ? -2.02 + 2.5 * gs : -0.75;
      rx = LEAN * 0.8;
      ry = Math.sin(clock * 0.25) * 0.04 + px * 0.05;
    }
    group.position.set(gx, gy, gz);
    group.scale.setScalar(gs);
    group.rotation.set(rx, ry, rz);

    // Wind blows along the screen's x axis whatever way the bouquet has turned.
    const wxl = f.wind * Math.cos(ry);
    const wzl = f.wind * Math.sin(ry);
    // A bouquet standing still needs no per-petal work: write it once, then leave it until something moves.
    const still = f.assemble >= 1 && f.open === 0;
    const count = still && settled === loaded ? 0 : set.count;
    settled = still ? loaded : -1;
    for (let i = 0; i < count; i++) {
      const r1 = at(seeds, i * 4);
      const r2 = at(seeds, i * 4 + 1);
      const r3 = at(seeds, i * 4 + 2);
      const r4 = at(seeds, i * 4 + 3);
      const e = ease(clamp01(f.assemble * 1.6 - r1 * 0.6));
      let hx = at(set.pos, i * 3);
      let hy = at(set.pos, i * 3 + 1);
      const hz = at(set.pos, i * 3 + 2);
      if (loaded === 0 && f.open > 0) {
        const len = Math.hypot(hx, hy) || 1;
        const push = f.open * (1.4 + 2.2 * r3);
        hx += (hx / len) * push;
        hy += (hy / len) * push;
      }
      qh.set(at(set.quat, i * 4), at(set.quat, i * 4 + 1), at(set.quat, i * 4 + 2), at(set.quat, i * 4 + 3));
      let k = 1;
      if (e >= 1) {
        pos.set(hx, hy, hz);
      } else {
        const ang = r2 * 6.283 + clock * (0.25 + 0.55 * r3);
        let sx: number;
        let sy: number;
        let sz: number;
        if (f.swirl) {
          // The intro: loose petals circling in a ring that faces the viewer.
          const rad = 2.9 + 1.7 * r3;
          sx = Math.cos(ang) * rad;
          sy = Math.sin(ang) * rad * 0.92;
          sz = (r4 - 0.5) * 1.8;
        } else {
          const rad = 0.6 + 1.4 * r3;
          const reach = (5 + 6 * r1) / gs;
          sx = Math.cos(ang) * rad + wxl * reach;
          sy = (r4 - 0.5) * 3 + Math.sin(clock * 0.7 + r1 * 6) * 0.3;
          sz = Math.sin(ang) * rad + wzl * reach;
        }
        pos.set(lerp(sx, hx, e), lerp(sy, hy, e), lerp(sz, hz, e));
        euler.set(clock * (0.6 + r1) + r2 * 6, clock * (0.4 + r3) + r4 * 6, r1 * 6);
        qa.setFromEuler(euler);
        qh.copy(qa.slerp(qh, e));
        k = f.swirl ? lerp(0.45, 1, e) : Math.min(1, e * 3);
      }
      scl.set(at(set.scale, i * 3) * k, at(set.scale, i * 3 + 1) * k, at(set.scale, i * 3 + 2) * k);
      m.compose(pos, qh, scl);
      petals.setMatrixAt(i, m);
    }
    if (count > 0) petals.instanceMatrix.needsUpdate = true;

    // Stems, paper and bow leave and return with the petals.
    const pk = ease(f.assemble);
    props.visible = pk > 0.001 && loaded !== 0;
    props.scale.setScalar(Math.max(pk, 0.0001));
    props.position.set(wxl * (1 - pk) * 3, -(1 - pk) * 1.2, wzl * (1 - pk) * 3);
    props.rotation.z = (1 - pk) * f.wind * 0.9;

    // Ribbon: a tilted orbit around one bouquet, a wide loop around all six in the finale.
    const lineup = loaded >= WIDE_SET;
    flat += ((lineup ? 1 : 0) - flat) * (1 - Math.exp(-3 * dt));
    ribbonMat.color.lerp(ribbonTarget, 1 - Math.exp(-2.5 * dt));
    ribbon.visible = f.ribbon > 0.01;
    if (ribbon.visible) {
      const tall = loaded === TALL_SET;
      const radX = lerp(2.5, tall ? 4.3 : 6.9, flat);
      const radZ = lerp(2.5, tall ? 3.2 : 2.7, flat);
      const y0 = lerp(-0.2, tall ? 0.2 : 0.7, flat);
      const sway = lerp(0.5, 0.3, flat);
      const halfWidth = lerp(0.055, 0.12, flat);
      const span = Math.PI * 2 * 1.3;
      const head = clock * 0.8;
      for (let j = 0; j <= SEG; j++) {
        const s = j / SEG;
        const ang = head - s * span;
        const wobble = 1 + 0.05 * Math.sin(s * 7 + clock * 0.9);
        spine[j * 3] = Math.cos(ang) * radX * wobble;
        spine[j * 3 + 1] = y0 + sway * Math.sin(ang + 0.6) + 0.08 * Math.sin(s * 9 + clock);
        spine[j * 3 + 2] = Math.sin(ang) * radZ * wobble;
      }
      for (let j = 0; j <= SEG; j++) {
        const s = j / SEG;
        const a = Math.max(0, j - 1) * 3;
        const b = Math.min(SEG, j + 1) * 3;
        tan
          .set(
            at(spine, b) - at(spine, a),
            at(spine, b + 1) - at(spine, a + 1),
            at(spine, b + 2) - at(spine, a + 2),
          )
          .normalize();
        bin.crossVectors(ref, tan).normalize();
        upv.crossVectors(tan, bin);
        const tw = s * 6 + clock * 0.7;
        wv.copy(upv).multiplyScalar(Math.cos(tw)).addScaledVector(bin, Math.sin(tw));
        nrm.crossVectors(wv, tan).normalize();
        const hw = halfWidth * Math.sqrt(Math.sin(Math.PI * s));
        const cx = at(spine, j * 3);
        const cy = at(spine, j * 3 + 1);
        const cz = at(spine, j * 3 + 2);
        const o = j * 6;
        rPos[o] = cx + wv.x * hw;
        rPos[o + 1] = cy + wv.y * hw;
        rPos[o + 2] = cz + wv.z * hw;
        rPos[o + 3] = cx - wv.x * hw;
        rPos[o + 4] = cy - wv.y * hw;
        rPos[o + 5] = cz - wv.z * hw;
        rNor[o] = rNor[o + 3] = nrm.x;
        rNor[o + 1] = rNor[o + 4] = nrm.y;
        rNor[o + 2] = rNor[o + 5] = nrm.z;
      }
      (ribbonGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      (ribbonGeo.getAttribute("normal") as THREE.BufferAttribute).needsUpdate = true;
      ribbonGeo.setDrawRange(0, Math.floor(SEG * clamp01(f.ribbon)) * 6);
    }

    // Loose petals: a storm during each change of bouquet, a gentle fall in the last step.
    const rain = f.finale * 0.6;
    const amount = Math.max(f.gust, rain);
    windX += dt * f.gust * f.gustDir * 16;
    fall += dt * (0.3 + rain * 0.5 + f.gust * 0.4);
    storm.visible = amount > 0.01;
    blur.visible = f.gust > 0.01;
    if (storm.visible) {
      for (let i = 0; i < STORM; i++) {
        const r1 = at(stormSeeds, i * 4);
        const r2 = at(stormSeeds, i * 4 + 1);
        const r3 = at(stormSeeds, i * 4 + 2);
        const r4 = at(stormSeeds, i * 4 + 3);
        pos.set(
          wrap((r2 - 0.5) * 16 + windX * (0.5 + r1), -8, 8),
          wrap((r3 - 0.5) * 8 - fall * (0.5 + r4), -4, 4),
          -13.5 + r4 * 5.2,
        );
        euler.set(clock * (0.8 + r1) + r2 * 6, clock * (0.5 + r3) + r4 * 6, r1 * 6);
        qa.setFromEuler(euler);
        const s = amount * (0.2 + 0.22 * r1);
        scl.set(s, s, s);
        m.compose(pos, qa, scl);
        storm.setMatrixAt(i, m);
        if (i < BLUR && blur.visible) {
          pos.set(
            wrap((r2 - 0.5) * 5 + windX * (0.2 + 0.15 * r1), -2.6, 2.6),
            wrap((r3 - 0.5) * 3 - fall * 0.4, -1.5, 1.5),
            -7.7 - r4,
          );
          euler.set(0, 0, clock * (0.4 + r1) + r2 * 6);
          qa.setFromEuler(euler);
          const b = f.gust * (0.28 + 0.4 * r1);
          scl.set(b, b * (0.55 + 0.3 * r3), b);
          m.compose(pos, qa, scl);
          blur.setMatrixAt(i, m);
        }
      }
      storm.instanceMatrix.needsUpdate = true;
      blur.instanceMatrix.needsUpdate = true;
    }

    const follow = 1 - Math.exp(-3 * dt);
    camX += (px - camX) * follow;
    camY += (py - camY) * follow;
    camera.position.set(camX * 0.3, 0.1 + camY * 0.2, f.camZ);
    camera.lookAt(camX * 0.05, 0, f.camZ - 9);
  }

  function dispose() {
    for (const g of [petalGeo, stemGeo, centreGeo, wrapGeo, bowGeo, ribbonGeo, blurGeo]) g.dispose();
    for (const mat of [petalMat, stemMat, centreMat, blurMat, ...owned]) mat.dispose();
    letterTex.dispose();
    blurTex.dispose();
  }

  return { root, update, dispose };
}
