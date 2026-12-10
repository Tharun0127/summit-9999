import { Component, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html } from '@react-three/drei';

class Fallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div className="empty">3D view needs WebGL, which this browser has turned off.</div> : this.props.children;
  }
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Renders only while on screen, so the GPU is idle when the scene is scrolled away.
export default function Stage({ height, camera, children, label }) {
  const ref = useRef();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="stage" style={{ height }} role="img" aria-label={label}>
      <Fallback>
        {/* offsetSize: measure the layout size, not the size mid scroll-animation. */}
        <Canvas resize={{ offsetSize: true }} dpr={[1, 1.75]}camera={camera} frameloop={visible ? 'always' : 'never'} gl={{ antialias: true, alpha: true }}>
          {/* drei leaves the first Html in a scene blank, so give it an empty one. */}
          <Html><span /></Html>
          {children}
        </Canvas>
      </Fallback>
    </div>
  );
}
