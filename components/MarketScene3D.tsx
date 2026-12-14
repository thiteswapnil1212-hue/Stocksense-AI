'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';

const candles = [
  { height: 1.05, up: true },
  { height: 1.55, up: false },
  { height: 1.28, up: true },
  { height: 2.05, up: true },
  { height: 1.72, up: false },
  { height: 2.42, up: true },
  { height: 1.98, up: false },
  { height: 2.82, up: true },
];

function Candle({
  position,
  height,
  up,
  index,
}: {
  position: [number, number, number];
  height: number;
  up: boolean;
  index: number;
}) {
  const group = useRef<THREE.Group>(null);
  const color = up ? '#1ad96b' : '#ff4d47';
  const emissive = up ? '#063d1d' : '#4a100e';

  useFrame(({ clock }) => {
    if (!group.current) return;
    const t = clock.getElapsedTime();
    group.current.position.y = position[1] + Math.sin(t * 1.15 + index * 0.72) * 0.055;
    group.current.rotation.y = Math.sin(t * 0.45 + index) * 0.08;
  });

  return (
    <group ref={group} position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.42, height, 0.42]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={0.72}
          metalness={0.18}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, height + 0.72, 10]} />
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, -height / 2 - 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.34, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.13} />
      </mesh>
    </group>
  );
}

function MarketSculpture() {
  const root = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const particles = useMemo(() => {
    const positions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.6;
      positions[i * 3 + 2] = -1.8 - Math.random() * 2.4;
    }
    return positions;
  }, []);

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    if (root.current) {
      root.current.rotation.y = THREE.MathUtils.lerp(
        root.current.rotation.y,
        -0.18 + pointer.x * 0.34,
        0.045
      );
      root.current.rotation.x = THREE.MathUtils.lerp(
        root.current.rotation.x,
        0.08 - pointer.y * 0.16,
        0.045
      );
      root.current.position.y = Math.sin(t * 0.75) * 0.06;
    }
    if (ringA.current) ringA.current.rotation.z = t * 0.16;
    if (ringB.current) ringB.current.rotation.z = -t * 0.11;
  });

  return (
    <group ref={root} position={[0, -0.15, 0]}>
      <mesh ref={ringA} position={[0, 0.25, -0.85]} rotation={[1.18, 0.12, 0]}>
        <torusGeometry args={[3.25, 0.018, 12, 160]} />
        <meshBasicMaterial color="#1ad96b" transparent opacity={0.58} />
      </mesh>
      <mesh ref={ringB} position={[0, 0.25, -1.05]} rotation={[1.34, -0.18, 0]}>
        <torusGeometry args={[3.62, 0.014, 12, 160]} />
        <meshBasicMaterial color="#ff4d47" transparent opacity={0.42} />
      </mesh>

      {candles.map((candle, index) => (
        <Candle
          key={index}
          index={index}
          height={candle.height}
          up={candle.up}
          position={[-2.72 + index * 0.78, -1.32 + candle.height / 2, Math.sin(index * 0.9) * 0.34]}
        />
      ))}

      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#b7c6b8" size={0.025} transparent opacity={0.55} />
      </points>

      <mesh position={[0, -1.72, -0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.4, 3.4, 24, 10]} />
        <meshBasicMaterial color="#17301f" wireframe transparent opacity={0.34} />
      </mesh>
    </group>
  );
}

function MarketSceneFallback() {
  return (
    <div className="absolute inset-0 flex items-end justify-center gap-3 px-10 pb-16 pt-16" aria-hidden="true">
      {candles.map((candle, index) => (
        <div key={index} className="relative flex w-8 items-end justify-center sm:w-12" style={{ height: `${candle.height * 34}%` }}>
          <span className={`absolute bottom-[-18%] top-[-18%] w-px ${candle.up ? 'bg-[#1ad96b]/70' : 'bg-[#ff4d47]/70'}`} />
          <span className={`block h-full w-full ${candle.up ? 'bg-[#1ad96b]' : 'bg-[#ff4d47]'} shadow-[0_0_28px_rgba(26,217,107,0.18)]`} />
        </div>
      ))}
    </div>
  );
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <MarketSceneFallback /> : this.props.children; }
}

export function MarketScene3D({ compact = false }: { compact?: boolean }) {
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setWebglReady(Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch {
      setWebglReady(false);
    }
  }, []);

  return (
    <div
      className={`relative overflow-hidden border border-[#17301f] bg-[radial-gradient(circle_at_22%_18%,rgba(26,217,107,0.16),transparent_34%),radial-gradient(circle_at_82%_12%,rgba(255,77,71,0.13),transparent_32%),#020805] ${
        compact ? 'h-64 sm:h-72' : 'h-80 sm:h-96'
      }`}
      aria-label="Interactive 3D green and red candlestick market sculpture"
    >
      {webglReady ? (
      <SceneErrorBoundary>
      <Canvas
        camera={{ position: [0, 0.65, 7.4], fov: 42 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.72} />
        <directionalLight position={[4, 6, 5]} intensity={2.1} color="#edf5e8" />
        <pointLight position={[-4, 2, 3]} intensity={18} color="#1ad96b" />
        <pointLight position={[4, 1, 3]} intensity={13} color="#ff4d47" />
        <MarketSculpture />
      </Canvas>
      </SceneErrorBoundary>
      ) : (
        <MarketSceneFallback />
      )}
      <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8aa391]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#1ad96b]" />
        Interactive 3D market
      </div>
      <div className="pointer-events-none absolute bottom-4 right-4 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-[#718474] sm:block">
        Move pointer · Green / red tape
      </div>
    </div>
  );
}
