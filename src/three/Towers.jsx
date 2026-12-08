import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import Stage from './Stage.jsx';

function Tower({ x, z, h, ghost, color, width, selected, onClick, tip }) {
  const ref = useRef();
  const [hover, setHover] = useState(false);
  const grown = useRef(0.001);
  const height = Math.max(h, 0.05);
  useFrame((_, dt) => {
    grown.current = THREE.MathUtils.damp(grown.current, height, 5, dt);
    ref.current.scale.y = grown.current;
    ref.current.position.y = grown.current / 2;
  });
  return (
    <group position={[x, 0, z]}>
      <group ref={ref}>
        <RoundedBox
          args={[width, 1, width]}
          radius={0.05}
          onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
          onPointerOut={() => setHover(false)}
          onClick={(e) => { e.stopPropagation(); onClick?.(); }}
        >
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={hover || selected ? 0.8 : 0.25} roughness={0.35} metalness={0.3} />
        </RoundedBox>
      </group>
      {ghost > 0 && (
        <mesh position={[0, ghost / 2, 0]} raycast={() => null}>
          <boxGeometry args={[width * 1.18, ghost, width * 1.18]} />
          <meshBasicMaterial color={selected ? '#ffffff' : '#7f97d6'} wireframe transparent opacity={selected ? 0.8 : 0.35} />
        </mesh>
      )}
      {hover && (
        <Html center position={[0, Math.max(height, ghost || 0) + 0.35, 0]} zIndexRange={[8, 0]}>
          <span className="tag3d">{tip}</span>
        </Html>
      )}
    </group>
  );
}

// Shrinks the whole scene on narrow screens so no column is cut off.
function Fit({ columns, children }) {
  const { size } = useThree();
  const need = Math.max(columns, 5) * 0.36;
  return <group scale={Math.min(1, size.width / size.height / need)}>{children}</group>;
}

/**
 * columns: [{ key, label, selected?, onClick?, bars: [{ value, ghost?, color, tip }] }]
 * Multiple bars in a column are laid out front to back.
 */
export default function Towers({ columns, max, height = 300, label }) {
  const n = columns.length;
  const depth = Math.max(1, ...columns.map((c) => c.bars.length));
  const gap = 1.15;
  const scale = 2.8 / Math.max(max, 1);
  const span = Math.max(n, 5) * gap;
  return (
    <Stage height={height} camera={{ position: [span * 0.18, 3.5, span * 0.66 + depth], fov: 36 }} label={label}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 8, 6]} intensity={1.8} />
      <pointLight position={[-5, 3, 3]} intensity={25} color="#38e1ff" />
      <Fit columns={n}>
      <group position={[0, -1.2, 0]}>
        <gridHelper args={[span + 3, Math.round(span + 3) * 2, '#2a4a7a', '#14264a']} />
        {columns.map((c, i) => {
          const x = (i - (n - 1) / 2) * gap;
          return (
            <group key={c.key}>
              {c.bars.map((b, j) => (
                <Tower
                  key={j}
                  x={x}
                  z={(j - (c.bars.length - 1) / 2) * 0.8}
                  h={b.value * scale}
                  ghost={(b.ghost || 0) * scale}
                  color={b.color}
                  width={0.62}
                  selected={c.selected}
                  onClick={c.onClick}
                  tip={b.tip}
                />
              ))}
              <Html center position={[x, 0, depth * 0.4 + 0.65]} zIndexRange={[5, 0]}>
                <button className={`axis3d ${c.selected ? 'on' : ''}`} onClick={c.onClick} tabIndex={c.onClick ? 0 : -1}>{c.label}</button>
              </Html>
            </group>
          );
        })}
      </group>
      </Fit>
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.6} maxPolarAngle={1.45} minAzimuthAngle={-0.8} maxAzimuthAngle={0.8} />
    </Stage>
  );
}
