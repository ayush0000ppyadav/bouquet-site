import { describe, expect, it } from "vitest";
import {
  acceptsGesture,
  advanceDirector,
  consumeWheel,
  createDirector,
  createWheelGesture,
  frameState,
  startTransition,
  stepStage,
} from "../florist/stages";

describe("florist stages", () => {
  const wheel = (deltaY: number, now: number, busy = false) => ({
    deltaY,
    now,
    busy,
    deltaX: 0,
    deltaMode: 0,
    ctrlKey: false,
  });

  it("advances on a gentle trackpad scroll even when its first event is tiny", () => {
    const gesture = createWheelGesture();
    expect(consumeWheel(gesture, wheel(1, 1000))).toBe(0);
    expect(consumeWheel(gesture, wheel(2, 1010))).toBe(0);
    expect(consumeWheel(gesture, wheel(4, 1020))).toBe(0);
    expect(consumeWheel(gesture, wheel(8, 1030))).toBe(1);
  });

  it("advances only once per scroll burst, then allows a fresh backward scroll", () => {
    const gesture = createWheelGesture();
    expect(consumeWheel(gesture, wheel(80, 1000))).toBe(1);
    expect(consumeWheel(gesture, wheel(80, 1100, true))).toBe(0);
    expect(consumeWheel(gesture, wheel(80, 1200))).toBe(0);
    expect(consumeWheel(gesture, wheel(-80, 1500))).toBe(-1);
  });

  it("handles line-mode mouse wheels without turning pinch zoom or sideways scroll into navigation", () => {
    const gesture = createWheelGesture();
    expect(consumeWheel(gesture, { ...wheel(1, 1000), deltaMode: 1 })).toBe(1);
    expect(consumeWheel(gesture, { ...wheel(80, 1500), ctrlKey: true })).toBe(0);
    expect(consumeWheel(gesture, { ...wheel(10, 1800), deltaX: 90 })).toBe(0);
  });

  it("moves one stage per gesture and stops at both ends", () => {
    expect(stepStage(0, -1)).toBe(0);
    expect(stepStage(3, 1)).toBe(4);
    expect(stepStage(8, 1)).toBe(8);
  });

  it("treats a continuous wheel burst as a single gesture", () => {
    expect(acceptsGesture({ busy: false, now: 1000, lastWheelAt: -Infinity })).toBe(true);
    expect(acceptsGesture({ busy: false, now: 1040, lastWheelAt: 1000 })).toBe(false);
    expect(acceptsGesture({ busy: true, now: 5000, lastWheelAt: 1000 })).toBe(false);
    expect(acceptsGesture({ busy: false, now: 1400, lastWheelAt: 1040 })).toBe(true);
  });

  it("ignores a new move until the current one has finished", () => {
    const d = createDirector(1);
    expect(startTransition(d, 2)).toBe(true);
    expect(startTransition(d, 3)).toBe(false);
    advanceDirector(d, d.duration + 0.1);
    expect(d.active).toBe(false);
    expect(startTransition(d, 3)).toBe(true);
  });

  it("blows the current bouquet away before the next one arrives", () => {
    expect(frameState(2, 3, 0.25, 1).set).toBe(2);
    expect(frameState(2, 3, 0.5, 1).assemble).toBe(0);
    expect(frameState(2, 3, 0.75, 1).set).toBe(3);
    expect(frameState(2, 3, 0.5, 1).gust).toBeCloseTo(1);
  });

  it("keeps the six bouquets in place between the two finale steps and only then unfurls the ribbon", () => {
    const mid = frameState(7, 8, 0.5, 1);
    expect(mid.set).toBe(7);
    expect(mid.assemble).toBe(1);
    expect(mid.finale).toBeCloseTo(0.5);
    expect(frameState(7, 7, 1, 1).ribbon).toBe(0);
    expect(frameState(8, 8, 1, 1).ribbon).toBe(1);
  });

  it("keeps the ribbon orbiting while one bouquet replaces another", () => {
    expect(frameState(2, 3, 0.5, 1).ribbon).toBe(1);
    expect(frameState(6, 7, 0.75, 1).ribbon).toBe(0);
  });
});
