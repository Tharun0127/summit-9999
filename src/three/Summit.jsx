import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, Sparkles, Stars } from '@react-three/drei';
import * as THREE from 'three';
import Stage, { reducedMotion } from './Stage.jsx';

const H = 4.2; // summit height
const R = 4.6; // base radius

const radiusAt = (t) => R * Math.pow(1 - t, 1.15) + 0.06;
// Trail spirals around the mountain: t = 0 is base camp, t = 1 the summit.
const trailPoint = (t, lift = 0.16) => {
  const a = t * Math.PI * 3.4 + 0.9;
  const r = radiusAt(t) + lift;
  return new THREE.Vector3(Math.cos(a) * r, t * H, Math.sin(a) * r);
};

const noise = (x, y, z) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

function Mountain() {
  const geometry = useMemo(() => {
    const cone = new THREE.CylinderGeometry(0.02, R, H, 38, 18, true);
    const p = cone.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const low = new THREE.Color('#10234a');
    const mid = new THREE.Color('#2b5f8f');
    const snow = new THREE.Color('#eaf7ff');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (y + H / 2) / H;
      const x = p.getX(i);
      const z = p.getZ(i);
      // Round before hashing so the seam vertices stay welded.
      const n = noise(+x.toFixed(2), +y.toFixed(2), +z.toFixed(2));
      const k = (radiusAt(t) / Math.max(Math.hypot(x, z), 0.001)) * (1 + (n - 0.5) * 0.16);
      p.setXYZ(i, x * k, y + H / 2 + (t > 0.02 && t < 0.97 ? (n - 0.5) * 0.14 : 0), z * k);
      const c = t > 0.74 ? snow : low.clone().lerp(mid, Math.min(1, t / 0.74));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const flat = cone.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
  }, []);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.1} />
    </mesh>
  );
}

function Climber({ progress, color, label, ghost }) {
  const ref = useRef();
  const shown = useRef(0);
  useFrame(({ clock }, dt) => {
    shown.current = THREE.MathUtils.damp(shown.current, progress, 1.6, dt);
    const pos = trailPoint(shown.current, 0.26);
    pos.y += Math.sin(clock.elapsedTime * 2.4 + (ghost ? 2 : 0)) * 0.05 + 0.08;
    ref.current.position.copy(pos);
  });
  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[ghost ? 0.11 : 0.16, 24, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={ghost ? 0.5 : 1.6} transparent={ghost} opacity={ghost ? 0.7 : 1} />
      </mesh>
      {!ghost && <pointLight color={color} intensity={6} distance={3} />}
      <Html center position={[0, ghost ? -0.34 : 0.44, 0]} zIndexRange={[5, 0]}>
        <span className="tag3d" style={{ borderColor: color }}>{label}</span>
      </Html>
    </group>
  );
}

function Flag({ t, color, title, detail }) {
  const pos = useMemo(() => trailPoint(t, 0.2), [t]);
  const cloth = useRef();
  useFrame(({ clock }) => {
    cloth.current.rotation.y = Math.sin(clock.elapsedTime * 3 + t * 9) * 0.35;
  });
  return (
    <group position={pos}>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.56, 6]} />
        <meshStandardMaterial color="#cfd8ff" />
      </mesh>
      <group ref={cloth} position={[0, 0.46, 0]}>
        <mesh position={[0.15, 0, 0]}>
          <planeGeometry args={[0.3, 0.18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <Html center position={[0, 0.74, 0]} zIndexRange={[5, 0]}>
        <span className="flag3d" title={detail}>{title}</span>
      </Html>
    </group>
  );
}

const GATE_COLOR = { passed: '#c6ff3d', missed: '#ff4d6d', ahead: '#ffd23f' };

export default function Summit({ actual, planned, gates, target, height = 440 }) {
  const full = useMemo(() => Array.from({ length: 220 }, (_, i) => trailPoint(i / 219)), []);
  const walked = full.slice(0, Math.max(2, Math.round(actual * 219) + 1));
  return (
    <Stage height={height} camera={{ position: [0, 6.4, 13.6], fov: 40 }} label={`3D mountain. You are ${Math.round(actual * 100)}% up; the plan expects ${Math.round(planned * 100)}%.`}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 8, 4]} intensity={2.2} color="#bfe4ff" />
      <directionalLight position={[-6, 3, -5]} intensity={1.4} color="#ff7a45" />
      <Stars radius={40} depth={25} count={900} factor={2.4} fade speed={0.6} />
      <group position={[0, -1.9, 0]}>
        <Mountain />
        <gridHelper args={[16, 32, '#2a4a7a', '#14264a']} position={[0, 0.01, 0]} />
        <Line points={full} color="#6d86c9" lineWidth={1.4} dashed dashSize={0.14} gapSize={0.12} />
        <Line points={walked} color="#c6ff3d" lineWidth={4} />
        {gates.map((g) => (
          <Flag key={g.name} t={g.t} color={GATE_COLOR[g.status]} title={`${g.name} · ${g.percentile}`} detail={g.fix} />
        ))}
        <group position={[0, H, 0]}>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.02, 0.16, 2.2, 16, 1, true]} />
            <meshBasicMaterial color="#ffd23f" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <Sparkles count={50} scale={1.6} size={4} speed={0.5} color="#ffd23f" position={[0, 0.4, 0]} />
          <Html center position={[0, 1.15, 0]} zIndexRange={[5, 0]}>
            <span className="summit3d">{target}</span>
          </Html>
        </group>
        <Climber progress={planned} color="#ff8a3d" label="Plan" ghost />
        <Climber progress={actual} color="#c6ff3d" label="You" />
      </group>
      <OrbitControls enablePan={false} enableZoom={false} autoRotate={!reducedMotion()} autoRotateSpeed={0.7} minPolarAngle={0.7} maxPolarAngle={1.5} target={[0, 0.1, 0]} />
    </Stage>
  );
}
