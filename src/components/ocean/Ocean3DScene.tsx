import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Html, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { ChatRoom, DirectConversation } from '../../types/chat.types';

interface Ocean3DSceneProps {
  theme: 'dark' | 'light';
  pulseSignal: number;
  rooms?: ChatRoom[];
  directConversations?: DirectConversation[];
  onSelectRoom?: (roomId: string) => void;
  onSelectDirectConversation?: (conv: DirectConversation) => void;
  interactiveReef?: boolean;
}

const CAUSTICS_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CAUSTICS_FRAGMENT = `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 8.0;
    float c1 = sin(p.x * 1.4 + uTime * 0.9) * cos(p.y * 1.3 - uTime * 0.7);
    float c2 = sin((p.x + p.y) * 1.1 - uTime * 0.6) * cos((p.x - p.y) * 1.2 + uTime * 0.8);
    float caustic = pow(max(0.0, (c1 + c2) * 0.5 + 0.5), 3.0);
    float dist = length(vUv - 0.5) * 1.8;
    float fade = clamp(1.0 - dist, 0.0, 1.0);
    vec3 col = mix(uColorA, uColorB, caustic * 0.75);
    gl_FragColor = vec4(col, fade * (0.28 + caustic * 0.35));
  }
`;

const SeafloorCaustics: React.FC<{ theme: 'dark' | 'light' }> = ({ theme }) => {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(theme === 'light' ? '#0369a1' : '#020B18') },
      uColorB: { value: new THREE.Color('#71EDDF') }
    }),
    [theme]
  );

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.4, 0]}>
      <planeGeometry args={[32, 32]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={CAUSTICS_VERTEX}
        fragmentShader={CAUSTICS_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
};

// Expressive 3D Bioluminescent Jellyfish Companion (JNU's "Duolingo-style" Mascot)
const JellyfishMascot: React.FC<{ pulseSignal: number; interactive: boolean }> = ({
  pulseSignal,
  interactive
}) => {
  const groupRef = useRef<THREE.Group | null>(null);
  const bellRef = useRef<THREE.Mesh | null>(null);
  const boostRef = useRef(0);
  const lastSignalRef = useRef(pulseSignal);
  const [happy, setHappy] = useState(false);

  useFrame((state, delta) => {
    if (pulseSignal !== lastSignalRef.current) {
      lastSignalRef.current = pulseSignal;
      boostRef.current = 1;
    }
    if (boostRef.current > 0) {
      boostRef.current = Math.max(0, boostRef.current - delta * 1.4);
    }

    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = 0.6 + Math.sin(t * 1.3) * 0.25 + boostRef.current * 0.45;
      groupRef.current.rotation.y = Math.sin(t * 0.45) * 0.25 + boostRef.current * Math.PI * 0.5;
      groupRef.current.rotation.z = Math.sin(t * 0.9) * 0.06;
    }
    if (bellRef.current) {
      const pulse = 1 + Math.sin(t * 2.4) * 0.06 + boostRef.current * 0.14;
      bellRef.current.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
    }
  });

  return (
    <Float speed={1.8} rotationIntensity={0.2} floatIntensity={0.5}>
      <group
        ref={groupRef}
        position={[2.2, 0.6, -1.2]}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          boostRef.current = 1;
          setHappy(true);
          setTimeout(() => setHappy(false), 1600);
        }}
      >
        {/* Translucent Glowing Bell */}
        <mesh ref={bellRef}>
          <sphereGeometry args={[0.72, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshPhysicalMaterial
            color="#71EDDF"
            emissive="#71EDDF"
            emissiveIntensity={happy ? 0.95 : 0.45}
            roughness={0.15}
            transmission={0.55}
            transparent
            opacity={0.82}
          />
        </mesh>

        {/* Inner Bioluminescent Core */}
        <mesh position={[0, 0.08, 0]}>
          <sphereGeometry args={[0.35, 16, 16]} />
          <meshBasicMaterial color="#B19CFF" transparent opacity={0.65} />
        </mesh>

        {/* Expressive Eyes */}
        <mesh position={[-0.2, 0.08, 0.62]}>
          <sphereGeometry args={[0.065, 12, 12]} />
          <meshBasicMaterial color="#020B18" />
        </mesh>
        <mesh position={[0.2, 0.08, 0.62]}>
          <sphereGeometry args={[0.065, 12, 12]} />
          <meshBasicMaterial color="#020B18" />
        </mesh>

        {/* Glowing Tentacles */}
        {[-0.32, -0.16, 0, 0.16, 0.32].map((x, idx) => (
          <mesh key={idx} position={[x, -0.52, (idx % 2 === 0 ? 0.08 : -0.08)]}>
            <cylinderGeometry args={[0.025, 0.008, 1.05, 8]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#71EDDF' : '#B19CFF'} transparent opacity={0.7} />
          </mesh>
        ))}

        {interactive && happy && (
          <Html position={[0, 1.05, 0]} center>
            <div className="px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap" style={{ background: 'rgba(9,36,61,0.88)', color: '#71EDDF', border: '1px solid rgba(113,237,223,0.4)' }}>
              ✨ Blub! Ready to dive!
            </div>
          </Html>
        )}
      </group>
    </Float>
  );
};

// Interactive 3D Coral Cluster for JNU Channels
const CoralNode: React.FC<{
  room: ChatRoom;
  position: [number, number, number];
  color: string;
  interactive: boolean;
  onSelect?: (roomId: string) => void;
}> = ({ room, position, color, interactive, onSelect }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.35}>
      <group
        position={position}
        onPointerOver={() => interactive && setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          if (!interactive || !onSelect) return;
          e.stopPropagation();
          onSelect(room.id);
        }}
      >
        {/* Stylized Coral Branches */}
        <mesh position={[0, 0.25, 0]}>
          <dodecahedronGeometry args={[hovered ? 0.54 : 0.46, 0]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={hovered ? 0.75 : 0.32}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[-0.3, 0.05, 0.15]} rotation={[0.2, 0, 0.5]}>
          <capsuleGeometry args={[0.14, 0.35, 6, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} roughness={0.4} />
        </mesh>
        <mesh position={[0.28, 0.08, -0.12]} rotation={[-0.2, 0, -0.45]}>
          <capsuleGeometry args={[0.12, 0.3, 6, 12]} />
          <meshStandardMaterial color="#B19CFF" emissive="#B19CFF" emissiveIntensity={0.25} roughness={0.4} />
        </mesh>

        {interactive && (
          <Html position={[0, 0.95, 0]} center distanceFactor={9}>
            <button
              type="button"
              onClick={() => onSelect?.(room.id)}
              style={{
                padding: '5px 12px',
                borderRadius: '9999px',
                border: `1px solid ${color}`,
                background: 'rgba(2, 11, 24, 0.82)',
                color: '#E5F7FF',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: hovered ? `0 0 16px ${color}` : 'none'
              }}
            >
              {room.icon && room.icon !== '#' ? `${room.icon} ` : '# '}
              {room.name}
            </button>
          </Html>
        )}
      </group>
    </Float>
  );
};

// Orbiting 3D Pearl for Active DMs
const PearlNode: React.FC<{
  conv: DirectConversation;
  position: [number, number, number];
  interactive: boolean;
  onSelect?: (conv: DirectConversation) => void;
}> = ({ conv, position, interactive, onSelect }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <Float speed={2} rotationIntensity={0.3} floatIntensity={0.6}>
      <group
        position={position}
        onPointerOver={() => interactive && setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          if (!interactive || !onSelect) return;
          e.stopPropagation();
          onSelect(conv);
        }}
      >
        <mesh>
          <sphereGeometry args={[hovered ? 0.34 : 0.28, 24, 24]} />
          <meshPhysicalMaterial
            color="#E5F7FF"
            emissive="#71EDDF"
            emissiveIntensity={hovered ? 0.65 : 0.25}
            roughness={0.1}
            metalness={0.15}
          />
        </mesh>
        {interactive && (
          <Html position={[0, 0.55, 0]} center distanceFactor={10}>
            <button
              type="button"
              onClick={() => onSelect?.(conv)}
              style={{
                padding: '3px 10px',
                borderRadius: '9999px',
                border: '1px solid rgba(113,237,223,0.45)',
                background: 'rgba(9, 36, 61, 0.85)',
                color: '#E5F7FF',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {conv.peer.displayName.split(' ')[0]}
            </button>
          </Html>
        )}
      </group>
    </Float>
  );
};

const CORAL_COLORS = ['#FF7597', '#71EDDF', '#B19CFF', '#38BDF8', '#F59E0B'];

const Ocean3DScene: React.FC<Ocean3DSceneProps> = ({
  theme,
  pulseSignal,
  rooms = [],
  directConversations = [],
  onSelectRoom,
  onSelectDirectConversation,
  interactiveReef = false
}) => {
  const bgColor = theme === 'light' ? '#0369a1' : '#020B18';

  const coralPositions: Array<[number, number, number]> = [
    [-3.2, -1.5, -1.8],
    [-1.4, -1.8, -3.2],
    [0.5, -1.7, -2.5],
    [-2.4, -1.4, 0.6],
    [3.1, -1.6, -2.6]
  ];

  const pearlPositions: Array<[number, number, number]> = [
    [-2.2, 1.5, -0.5],
    [-0.6, 2.0, -1.6],
    [0.9, 1.7, 0.4],
    [-3.4, 0.9, -2.4]
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: interactiveReef ? 5 : 0,
        pointerEvents: interactiveReef ? 'auto' : 'none'
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.6, 6.2], fov: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 5, 19]} />

        <ambientLight intensity={theme === 'light' ? 0.9 : 0.45} />
        <directionalLight position={[4, 8, 4]} intensity={1.15} color="#71EDDF" />
        <pointLight position={[-4, 2, 2]} intensity={0.9} color="#B19CFF" />

        <SeafloorCaustics theme={theme} />

        {/* Bioluminescent Underwater Particles */}
        <Sparkles count={80} scale={[14, 8, 10]} size={2.2} speed={0.35} color="#71EDDF" opacity={0.55} />
        <Sparkles count={40} scale={[12, 7, 8]} size={1.8} speed={0.25} color="#B19CFF" opacity={0.45} />

        {/* Expressive 3D Jellyfish Companion */}
        <JellyfishMascot pulseSignal={pulseSignal} interactive={interactiveReef} />

        {/* Interactive 3D Coral Communities */}
        {rooms.slice(0, 5).map((room, idx) => (
          <CoralNode
            key={room.id}
            room={room}
            position={coralPositions[idx % coralPositions.length]}
            color={CORAL_COLORS[idx % CORAL_COLORS.length]}
            interactive={interactiveReef}
            onSelect={onSelectRoom}
          />
        ))}

        {/* Interactive 3D Floating Pearls */}
        {directConversations.slice(0, 4).map((conv, idx) => (
          <PearlNode
            key={conv.id}
            conv={conv}
            position={pearlPositions[idx % pearlPositions.length]}
            interactive={interactiveReef}
            onSelect={onSelectDirectConversation}
          />
        ))}

        {interactiveReef && (
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI * 0.28}
            maxPolarAngle={Math.PI * 0.58}
            rotateSpeed={0.55}
            dampingFactor={0.08}
          />
        )}
      </Canvas>
    </div>
  );
};

export default Ocean3DScene;
