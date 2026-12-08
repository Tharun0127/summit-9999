import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import Stage, { reducedMotion } from './Stage.jsx';

function labelTexture(phase, target, progress) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 560;
  const g = c.getContext('2d');
  g.fillStyle = '#f3ecd9';
  g.fillRect(0, 0, 1024, 560);
  [['#ff5a1f', 392], ['#ffb000', 436], ['#1f8a80', 480]].forEach(([color, y]) => {
    g.fillStyle = color;
    g.fillRect(0, y, 1024, 40);
  });
  g.fillStyle = '#1b1a17';
  g.font = '900 92px Archivo, Arial Black, sans-serif';
  g.fillText(`SUMMIT ${target}`, 48, 112);
  g.font = '700 34px "Space Mono", monospace';
  g.fillText(`SIDE A · ${phase.toUpperCase()}`, 52, 164);
  g.textAlign = 'right';
  g.fillText(`${progress}% RECORDED`, 976, 164);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function Reel({ x, tape, speed }) {
  const hub = useRef();
  useFrame((_, dt) => {
    if (!reducedMotion()) hub.current.rotation.z -= dt * speed;
  });
  return (
    <group position={[x, -0.12, 0.34]}>
      <mesh>
        <circleGeometry args={[tape, 48]} />
        <meshStandardMaterial color="#4a2a16" roughness={0.4} metalness={0.3} />
      </mesh>
      <group ref={hub} position={[0, 0, 0.02]}>
        <mesh>
          <ringGeometry args={[0.17, 0.27, 40]} />
          <meshStandardMaterial color="#f3ecd9" />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]} position={[Math.cos((i * Math.PI) / 3) * 0.15, Math.sin((i * Math.PI) / 3) * 0.15, 0]}>
            <planeGeometry args={[0.11, 0.045]} />
            <meshStandardMaterial color="#f3ecd9" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Deck({ progress, phase, target }) {
  const ref = useRef();
  const texture = useMemo(() => labelTexture(phase, target, Math.round(progress * 100)), [phase, target, progress]);
  useFrame(({ clock, pointer }, dt) => {
    const still = reducedMotion();
    const t = clock.elapsedTime;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, pointer.x * 0.5 + (still ? 0 : Math.sin(t * 0.5) * 0.16), 3, dt);
    ref.current.rotation.x = THREE.MathUtils.damp(ref.current.rotation.x, -pointer.y * 0.3 - 0.08, 3, dt);
    ref.current.position.y = still ? 0 : Math.sin(t * 1.1) * 0.06;
  });
  // Tape area moves from the left reel to the right one as readiness grows.
  const radius = (share) => Math.sqrt(0.29 ** 2 + share * (0.46 ** 2 - 0.29 ** 2));
  const screws = [[-1.82, 1.1], [1.82, 1.1], [-1.82, -1.1], [1.82, -1.1]];
  return (
    <group ref={ref}>
      <RoundedBox args={[4, 2.55, 0.5]} radius={0.12}>
        <meshStandardMaterial color="#25231f" roughness={0.45} metalness={0.35} />
      </RoundedBox>
      <mesh position={[0, 0.12, 0.256]}>
        <planeGeometry args={[3.5, 1.92]} />
        <meshStandardMaterial map={texture} roughness={0.8} />
      </mesh>
      <RoundedBox args={[2.5, 0.98, 0.1]} radius={0.05} position={[0, -0.12, 0.27]}>
        <meshStandardMaterial color="#0e0d0b" roughness={0.15} metalness={0.5} />
      </RoundedBox>
      <Reel x={-0.65} tape={radius(1 - progress)} speed={1.8} />
      <Reel x={0.65} tape={radius(progress)} speed={1.2} />
      <RoundedBox args={[2.4, 0.36, 0.58]} radius={0.05} position={[0, -1.08, 0]}>
        <meshStandardMaterial color="#34312b" roughness={0.5} metalness={0.4} />
      </RoundedBox>
      {screws.map(([x, y]) => (
        <mesh key={`${x}${y}`} position={[x, y, 0.27]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.05, 20]} />
          <meshStandardMaterial color="#c9c2b0" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

export default function Cassette({ progress, phase, target }) {
  return (
    <Stage height="100%" camera={{ position: [0, 0, 6.4], fov: 38 }} label={`3D cassette. Exam readiness ${Math.round(progress * 100)} percent.`}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={1.8} />
      <pointLight position={[-4, -1, 3]} intensity={20} color="#ff5a1f" />
      <Deck progress={progress} phase={phase} target={target} />
    </Stage>
  );
}
