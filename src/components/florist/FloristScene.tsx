// Canvas setup and frame loop. This connects the pure stage state to the 3D renderer.
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PerspectiveCamera } from "three";
import { createRig } from "../../florist/rig";
import { advanceDirector, type Director } from "../../florist/stages";

type Props = { director: Director; onReady: () => void };

function Stage({ director, onReady }: Props) {
  const rig = useMemo(() => createRig(), []);
  const ready = useRef(false);
  // The canvas sits under the page's buttons and takes no pointer events, so the pointer is read from the window.
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => () => rig.dispose(), [rig]);
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = 1 - (event.clientY / window.innerHeight) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    advanceDirector(director, dt);
    const still = director.reduced;
    rig.update(
      dt,
      director,
      state.camera as PerspectiveCamera,
      state.size.width / state.size.height,
      still ? 0 : pointer.current.x,
      still ? 0 : pointer.current.y,
    );
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });
  return (
    <>
      <hemisphereLight args={["#fff6ec", "#f0c9c0", 1.6]} />
      <directionalLight position={[-4, 6, 5]} intensity={2.1} color="#fff3e4" />
      <directionalLight position={[5, -2, 3]} intensity={0.5} color="#ffd9e0" />
      <Environment resolution={32} frames={1}>
        <Lightformer intensity={2.2} position={[0, 5, 2]} scale={[10, 10, 1]} color="#fff7ee" />
        <Lightformer
          intensity={1.1}
          color="#ffd6dc"
          position={[-5, 1, -1]}
          rotation-y={Math.PI / 2}
          scale={[20, 2, 1]}
        />
        <Lightformer
          intensity={0.9}
          color="#fdebc8"
          position={[5, 0, 1]}
          rotation-y={-Math.PI / 2}
          scale={[20, 2, 1]}
        />
      </Environment>
      <primitive object={rig.root} />
    </>
  );
}

export default function FloristScene(props: Props) {
  // Sharpness follows the device: start modest, drop when frames fall behind, rise again when there is room.
  const [dpr, setDpr] = useState(1.25);
  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 38, near: 0.1, far: 60, position: [0, 0.1, 7.5] }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      style={{ pointerEvents: "none" }}
    >
      <PerformanceMonitor
        bounds={() => [40, 58]}
        onDecline={() => setDpr((d) => Math.max(0.7, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(1.5, d + 0.25))}
      />
      <Stage {...props} />
    </Canvas>
  );
}
