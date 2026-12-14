// Pure stage logic for the florist page: no React, no three.js.
// Stage 0 = ranunculus intro, 1-6 = bouquets, 7 = all six in a row (finale step one), 8 = choose a letter (finale step two).
export const LAST_STAGE = 8;
export const LINEUP_SET = 7;
export const HERO_CAM_Z = 7.5;
export const STAGE_CAM_Z = -6;
export const INTRO_SECONDS = 2.4;
export const GESTURE_GAP_MS = 160;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (x: number) => x * x * (3 - 2 * x);
export const smoothstep = (a: number, b: number, x: number) => ease(clamp01((x - a) / (b - a)));

export const clampStage = (n: number) =>
  Number.isFinite(n) ? Math.min(LAST_STAGE, Math.max(0, Math.round(n))) : 0;
export const stepStage = (current: number, dir: 1 | -1) => clampStage(current + dir);
/** Which petal arrangement a stage shows. Both finale steps share the row of six. */
export const setForStage = (stage: number) => Math.min(stage, LINEUP_SET);

/** A wheel or trackpad burst counts as one gesture: only an event after a quiet gap, while idle, moves on. */
export function acceptsGesture(input: { busy: boolean; now: number; lastWheelAt: number }) {
  return !input.busy && input.now - input.lastWheelAt > GESTURE_GAP_MS;
}

export type WheelGesture = { lastAt: number; distance: number; consumed: boolean };
export function createWheelGesture(): WheelGesture {
  return { lastAt: -Infinity, distance: 0, consumed: false };
}

/** Accumulate gentle trackpad events; momentum must not skip another letter. */
export function consumeWheel(
  gesture: WheelGesture,
  input: { now: number; deltaY: number; deltaX: number; deltaMode: number; busy: boolean; ctrlKey: boolean },
): 1 | -1 | 0 {
  if (
    input.ctrlKey ||
    !Number.isFinite(input.deltaY) ||
    Math.abs(input.deltaX) > Math.abs(input.deltaY) ||
    input.deltaY === 0
  )
    return 0;
  if (input.now - gesture.lastAt > GESTURE_GAP_MS) {
    gesture.distance = 0;
    gesture.consumed = false;
  }
  gesture.lastAt = input.now;
  if (input.busy || gesture.consumed) {
    gesture.distance = 0;
    return 0;
  }
  const delta = input.deltaY * (input.deltaMode === 1 ? 16 : input.deltaMode === 2 ? 800 : 1);
  if (gesture.distance * delta < 0) gesture.distance = 0;
  gesture.distance += delta;
  if (Math.abs(gesture.distance) < 12) return 0;
  gesture.consumed = true;
  return gesture.distance > 0 ? 1 : -1;
}

export function transitionSeconds(from: number, to: number, reduced: boolean) {
  const base = from === 0 || to === 0 ? 3.2 : setForStage(from) === setForStage(to) ? 1.4 : 1.9;
  return reduced ? base * 0.45 : base;
}

export type Director = {
  from: number;
  to: number;
  t: number;
  active: boolean;
  duration: number;
  intro: number;
  reduced: boolean;
};

export function createDirector(stage: number): Director {
  return {
    from: stage,
    to: stage,
    t: 1,
    active: false,
    duration: 1,
    intro: stage === 0 ? 0 : 1,
    reduced: false,
  };
}

/** Starts a move to another stage. Returns false (and changes nothing) while one is already playing. */
export function startTransition(d: Director, target: number) {
  const to = clampStage(target);
  if (d.active || to === d.to) return false;
  d.from = d.to;
  d.to = to;
  d.t = 0;
  d.active = true;
  d.intro = 1;
  d.duration = transitionSeconds(d.from, to, d.reduced);
  return true;
}

export function advanceDirector(d: Director, dt: number) {
  if (d.active) {
    d.t += dt / d.duration;
    if (d.t >= 1) {
      d.t = 1;
      d.active = false;
      d.from = d.to;
    }
  } else if (d.to === 0 && d.intro < 1) {
    d.intro = Math.min(1, d.intro + dt / (d.reduced ? 1 : INTRO_SECONDS));
  }
}

export type Frame = {
  set: number; // petal arrangement on screen
  assemble: number; // 0 scattered, 1 in place
  swirl: boolean; // scattered petals stay visible and orbit (intro) instead of blowing away
  wind: number; // -1 arriving from the left, +1 blown off to the right, sign flips going backwards
  gust: number; // strength of the loose petal storm
  gustDir: number;
  camZ: number;
  open: number; // ranunculus opening for the camera dive
  finale: number; // 0 the six bouquets alone, 1 with the ribbon around them and petals falling
  ribbon: number; // how much of the ribbon is unfurled
};

export function frameState(from: number, to: number, tRaw: number, intro: number): Frame {
  const t = clamp01(tRaw);
  const rest = (s: number): Frame => ({
    set: setForStage(s),
    assemble: s === 0 ? intro : 1,
    swirl: s === 0,
    wind: 0,
    gust: 0,
    gustDir: 1,
    camZ: s === 0 ? HERO_CAM_Z : STAGE_CAM_Z,
    open: 0,
    finale: s === LAST_STAGE ? 1 : 0,
    ribbon: s === 0 || s === LINEUP_SET ? 0 : 1,
  });
  if (from === to || t >= 1) return rest(to);
  const a = setForStage(from);
  const b = setForStage(to);
  const dir = to > from ? 1 : -1;
  if (a === b) {
    const f = rest(to);
    f.finale = lerp(from === LAST_STAGE ? 1 : 0, to === LAST_STAGE ? 1 : 0, ease(t));
    f.ribbon = f.finale;
    return f;
  }
  if (from === 0) {
    const camZ = lerp(HERO_CAM_Z, STAGE_CAM_Z, ease(clamp01(t / 0.6)));
    if (t < 0.5) {
      return { ...rest(0), assemble: 1, camZ, open: smoothstep(0.04, 0.4, t) };
    }
    return {
      ...rest(to),
      assemble: smoothstep(0.5, 1, t),
      swirl: false,
      wind: -1,
      gust: Math.sin(Math.PI * t) * 0.6,
      camZ,
      finale: to === LAST_STAGE ? smoothstep(0.5, 1, t) : 0,
      ribbon: smoothstep(0.5, 0.95, t) * rest(to).ribbon,
    };
  }
  if (to === 0) {
    const camZ = lerp(STAGE_CAM_Z, HERO_CAM_Z, ease(clamp01((t - 0.3) / 0.6)));
    if (t < 0.4) {
      return {
        ...rest(from),
        assemble: 1 - smoothstep(0, 0.4, t),
        swirl: false,
        wind: 1,
        gust: Math.sin(Math.PI * t * 1.25) * 0.6,
        gustDir: -1,
        camZ,
        ribbon: (1 - smoothstep(0, 0.35, t)) * rest(from).ribbon,
      };
    }
    return { ...rest(0), assemble: smoothstep(0.55, 1, t), camZ };
  }
  const ribbonFrom = rest(from).ribbon;
  const ribbonTo = rest(to).ribbon;
  const first = t < 0.5;
  return {
    ...rest(first ? from : to),
    assemble: first ? 1 - smoothstep(0, 0.5, t) : smoothstep(0.5, 1, t),
    swirl: false,
    wind: first ? dir : -dir,
    gust: Math.sin(Math.PI * t),
    gustDir: dir,
    finale: from === LAST_STAGE ? 1 - smoothstep(0, 0.5, t) : to === LAST_STAGE ? smoothstep(0.5, 1, t) : 0,
    // The ribbon stays between two bouquets; otherwise it furls away and the next one unfurls.
    ribbon:
      ribbonFrom === 1 && ribbonTo === 1
        ? 1
        : first
          ? ribbonFrom * (1 - smoothstep(0, 0.5, t))
          : ribbonTo * smoothstep(0.5, 1, t),
  };
}
