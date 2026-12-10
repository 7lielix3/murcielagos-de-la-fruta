import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GameState, NormalFruitType, PlayerState } from '../engine/types.ts';

const INK = '#160d07';

// Caché global para modelos .glb opcionales en /public/models/
const glbTemplateCache = new Map<string, THREE.Group | null>();
const glbPendingPromises = new Map<string, Promise<THREE.Group | null>>();
const sharedGltfLoader = new GLTFLoader();

function loadOptionalGlb(modelName: string): Promise<THREE.Group | null> {
  if (glbTemplateCache.has(modelName)) {
    return Promise.resolve(glbTemplateCache.get(modelName) ?? null);
  }
  const existing = glbPendingPromises.get(modelName);
  if (existing) return existing;

  const url = `./models/${modelName}.glb`;
  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) return null;
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 12) return null;

      return await new Promise<THREE.Group | null>((resolve) => {
        sharedGltfLoader.parse(
          buffer,
          '',
          (gltf) => resolve(gltf.scene),
          () => resolve(null),
        );
      });
    })
    .catch(() => null)
    .then((scene) => {
      glbTemplateCache.set(modelName, scene);
      glbPendingPromises.delete(modelName);
      return scene;
    });

  glbPendingPromises.set(modelName, promise);
  return promise;
}

/**
 * Busca opcionalmente `/public/models/<name>.glb` (exportado de Blender).
 * Si no existe, devuelve null en silencio para usar el modelo procedural.
 */
function useOptionalGlbModel(modelName: string): THREE.Group | null {
  const [template, setTemplate] = useState<THREE.Group | null>(() =>
    glbTemplateCache.get(modelName) ?? null,
  );

  useEffect(() => {
    let active = true;
    if (glbTemplateCache.has(modelName)) {
      setTemplate(glbTemplateCache.get(modelName) ?? null);
      return () => {
        active = false;
      };
    }

    void loadOptionalGlb(modelName).then((loaded) => {
      if (active && loaded) setTemplate(loaded);
    });

    return () => {
      active = false;
    };
  }, [modelName]);

  return useMemo(() => (template ? template.clone(true) : null), [template]);
}

function getBaseFruit(fruitType: string): NormalFruitType {
  return fruitType.replace(/^mega_/, '') as NormalFruitType;
}

/** Cámara fija inclinada enfocando la mesa de madera con parallax muy suave */
const FixedTiltedCamera: React.FC = () => {
  const { camera, pointer } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 6.8, 8.6));

  useFrame(() => {
    targetPos.current.set(pointer.x * 0.35, 6.8 + pointer.y * 0.2, 8.6);
    camera.position.lerp(targetPos.current, 0.05);
    camera.lookAt(0, 0.15, -0.55);
  });

  return null;
};

/** Mesa de madera cálida low-poly iluminada desde el centro */
const WarmWoodTable: React.FC = () => {
  return (
    <group position={[0, -0.35, 0.3]}>
      {/* Tablero principal de madera cálida */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[5.5, 5.25, 0.45, 10]} />
        <meshStandardMaterial color="#6e4222" roughness={0.82} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Marco exterior más oscuro */}
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[5.78, 5.55, 0.32, 10]} />
        <meshStandardMaterial color="#442713" roughness={0.9} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Tapete circular central iluminado */}
      <mesh position={[0, 0.235, -0.1]}>
        <cylinderGeometry args={[2.15, 2.25, 0.04, 12]} />
        <meshStandardMaterial color="#27472d" roughness={0.92} flatShading />
        <Edges threshold={15} color="#172c1b" />
      </mesh>

      {/* Base del bosque alrededor de la mesa */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, -1.5]}>
        <circleGeometry args={[18, 16]} />
        <meshStandardMaterial color="#16291c" roughness={1} />
      </mesh>
    </group>
  );
};

/** Árbol Mágico frondoso al fondo (soporta /public/models/arbol.glb) */
const MagicTree3D: React.FC = () => {
  const glb = useOptionalGlbModel('arbol');
  const firefliesRef = useRef<THREE.Group>(null);
  const canopyRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (canopyRef.current) {
      canopyRef.current.rotation.y = Math.sin(t * 0.35) * 0.04;
    }
    if (firefliesRef.current) {
      firefliesRef.current.position.y = Math.sin(t * 1.4) * 0.14;
      firefliesRef.current.rotation.y = t * 0.22;
    }
  });

  if (glb) {
    return <primitive object={glb} position={[0, -1.1, -5.8]} scale={1.5} />;
  }

  return (
    <group position={[0, -1.1, -5.8]}>
      {/* Tronco robusto low-poly */}
      <mesh position={[0, 1.85, 0]}>
        <cylinderGeometry args={[0.72, 1.25, 3.8, 7]} />
        <meshStandardMaterial color="#4c2d17" roughness={0.92} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Raíces visibles */}
      <mesh position={[-1.0, 0.3, 0.65]} rotation={[0.3, 0.4, 0.7]}>
        <coneGeometry args={[0.45, 1.5, 5]} />
        <meshStandardMaterial color="#3d2311" roughness={0.95} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>
      <mesh position={[1.0, 0.3, 0.6]} rotation={[0.3, -0.4, -0.7]}>
        <coneGeometry args={[0.45, 1.5, 5]} />
        <meshStandardMaterial color="#3d2311" roughness={0.95} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Copa frondosa en bloques low-poly estilizados */}
      <group ref={canopyRef} position={[0, 4.2, 0]}>
        <mesh position={[0, 0.45, 0]}>
          <dodecahedronGeometry args={[2.35, 0]} />
          <meshStandardMaterial color="#23542d" roughness={0.85} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[-1.95, -0.25, 0.55]}>
          <dodecahedronGeometry args={[1.65, 0]} />
          <meshStandardMaterial color="#2d6a37" roughness={0.85} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[1.95, -0.2, 0.5]}>
          <dodecahedronGeometry args={[1.7, 0]} />
          <meshStandardMaterial color="#1f4926" roughness={0.85} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[0, 1.55, -0.2]}>
          <icosahedronGeometry args={[1.55, 0]} />
          <meshStandardMaterial color="#357a3f" roughness={0.8} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
      </group>

      {/* Luciérnagas / frutos mágicos dorados */}
      <group ref={firefliesRef} position={[0, 3.6, 0.8]}>
        {[
          [-1.8, 0.6, 0.9],
          [1.6, 0.9, 1.0],
          [0.1, 1.8, 1.3],
          [-0.9, -0.2, 1.2],
          [1.1, -0.1, 1.15],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

interface Blender3DProps {
  position: [number, number, number];
  isBlending: boolean;
  isPaused: boolean;
  hasPesticide: boolean;
  isActiveTurn: boolean;
}

/** Licuadora low-poly estilizada (soporta /public/models/licuadora.glb) */
const Blender3D: React.FC<Blender3DProps> = ({
  position,
  isBlending,
  isPaused,
  hasPesticide,
  isActiveTurn,
}) => {
  const glb = useOptionalGlbModel('licuadora');
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    if (isBlending && !isPaused) {
      groupRef.current.position.x = position[0] + Math.sin(t * 28) * 0.025;
      groupRef.current.position.y = position[1] + Math.abs(Math.sin(t * 14)) * 0.03;
    } else {
      groupRef.current.position.x = position[0];
      groupRef.current.position.y = position[1];
    }
  });

  const liquidColor = isPaused ? '#38bdf8' : '#f59e0b';

  return (
    <group ref={groupRef} position={position}>
      {glb ? (
        <primitive object={glb} scale={0.75} />
      ) : (
        <>
          {/* Base de la licuadora */}
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.34, 0.42, 0.44, 7]} />
            <meshStandardMaterial
              color={isActiveTurn ? '#b45309' : '#7c4a26'}
              roughness={0.65}
              flatShading
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          {/* Botón frontal */}
          <mesh position={[0, 0.22, 0.37]}>
            <boxGeometry args={[0.14, 0.12, 0.06]} />
            <meshStandardMaterial
              color={isBlending ? '#22c55e' : '#fbbf24'}
              emissive={isBlending ? '#16a34a' : '#000000'}
              emissiveIntensity={0.8}
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          {/* Vaso translúcido */}
          <mesh position={[0, 0.78, 0]}>
            <cylinderGeometry args={[0.38, 0.28, 0.72, 7]} />
            <meshStandardMaterial
              color="#d1fae5"
              transparent
              opacity={0.45}
              roughness={0.2}
              flatShading
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          {/* Líquido interior cuando está preparando bebida */}
          {isBlending && (
            <mesh position={[0, 0.68, 0]}>
              <cylinderGeometry args={[0.31, 0.24, 0.46, 7]} />
              <meshStandardMaterial
                color={liquidColor}
                emissive={liquidColor}
                emissiveIntensity={0.65}
                flatShading
              />
            </mesh>
          )}

          {/* Tapa superior */}
          <mesh position={[0, 1.18, 0]}>
            <cylinderGeometry args={[0.35, 0.4, 0.12, 7]} />
            <meshStandardMaterial color="#3b2313" roughness={0.7} flatShading />
            <Edges threshold={15} color={INK} />
          </mesh>
        </>
      )}

      {/* Aro protector de Pesticida */}
      {hasPesticide && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[0.52, 0.62, 16]} />
          <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} transparent opacity={0.8} />
        </mesh>
      )}
    </group>
  );
};

interface Fruit3DProps {
  fruitType: string;
  position: [number, number, number];
}

/** Modelo 3D estilizado de cada una de las 8 frutas + versión Mega brillante */
const Fruit3D: React.FC<Fruit3DProps> = ({ fruitType, position }) => {
  const isMega = fruitType.startsWith('mega_');
  const baseFruit = getBaseFruit(fruitType);
  const glb = useOptionalGlbModel(baseFruit);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    if (isMega) {
      groupRef.current.position.y = position[1] + 0.1 + Math.sin(t * 2.6 + position[0]) * 0.08;
      groupRef.current.rotation.y = t * 0.9;
    }
  });

  const scale = isMega ? 1.48 : 1;
  const emissiveIntensity = isMega ? 0.55 : 0.06;

  const renderProceduralFruit = () => {
    switch (baseFruit) {
      case 'ciruela':
        return (
          <group>
            <mesh scale={[0.92, 1.12, 0.92]}>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#7e22ce"
                emissive={isMega ? '#a855f7' : '#3b0764'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.12, 5]} />
              <meshStandardMaterial color="#4a2c16" flatShading />
            </mesh>
          </group>
        );

      case 'durazno':
        return (
          <group>
            <mesh>
              <icosahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial
                color="#fb923c"
                emissive={isMega ? '#fdba74' : '#7c2d12'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0.1, 0.24, 0]} rotation={[0, 0, -0.5]}>
              <coneGeometry args={[0.07, 0.16, 4]} />
              <meshStandardMaterial color="#22c55e" flatShading />
              <Edges threshold={15} color={INK} />
            </mesh>
          </group>
        );

      case 'manzana':
        return (
          <group>
            <mesh scale={[1.05, 0.92, 1.05]}>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#dc2626"
                emissive={isMega ? '#f87171' : '#7f1d1d'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.13, 5]} />
              <meshStandardMaterial color="#4a2c16" flatShading />
            </mesh>
            <mesh position={[0.09, 0.26, 0]} rotation={[0, 0, -0.6]}>
              <coneGeometry args={[0.06, 0.14, 4]} />
              <meshStandardMaterial color="#16a34a" flatShading />
            </mesh>
          </group>
        );

      case 'kiwi':
        return (
          <group>
            <mesh scale={[1.18, 0.85, 0.88]}>
              <dodecahedronGeometry args={[0.23, 0]} />
              <meshStandardMaterial
                color="#855b2f"
                emissive={isMega ? '#a3e635' : '#3f2e17'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0, 0.16, 0.08]} rotation={[0.4, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.12, 0.04, 7]} />
              <meshStandardMaterial color="#84cc16" flatShading />
            </mesh>
          </group>
        );

      case 'uva':
        return (
          <group>
            {[
              [-0.1, 0.08, 0],
              [0.1, 0.08, 0],
              [0, 0.12, 0.09],
              [-0.06, -0.05, 0.04],
              [0.06, -0.05, 0.04],
              [0, -0.14, 0],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]}>
                <icosahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial
                  color="#9333ea"
                  emissive={isMega ? '#c084fc' : '#3b0764'}
                  emissiveIntensity={emissiveIntensity}
                  flatShading
                />
                <Edges threshold={15} color={INK} />
              </mesh>
            ))}
          </group>
        );

      case 'mango':
        return (
          <group>
            <mesh scale={[0.85, 1.32, 0.85]} rotation={[0, 0, 0.25]}>
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial
                color="#f59e0b"
                emissive={isMega ? '#fde047' : '#78350f'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[-0.04, 0.29, 0]} rotation={[0, 0, 0.4]}>
              <coneGeometry args={[0.06, 0.14, 4]} />
              <meshStandardMaterial color="#22c55e" flatShading />
            </mesh>
          </group>
        );

      case 'fresa':
        return (
          <group>
            <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.04, 0]}>
              <coneGeometry args={[0.22, 0.38, 6]} />
              <meshStandardMaterial
                color="#ef4444"
                emissive={isMega ? '#fca5a5' : '#7f1d1d'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.16, 0.04, 0.08, 6]} />
              <meshStandardMaterial color="#22c55e" flatShading />
              <Edges threshold={15} color={INK} />
            </mesh>
          </group>
        );

      case 'naranja':
      default:
        return (
          <group>
            <mesh>
              <icosahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial
                color="#f97316"
                emissive={isMega ? '#fdba74' : '#7c2d12'}
                emissiveIntensity={emissiveIntensity}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.05, 0.07, 0.05, 5]} />
              <meshStandardMaterial color="#16a34a" flatShading />
            </mesh>
          </group>
        );
    }
  };

  return (
    <group ref={groupRef} position={position} scale={scale}>
      {glb ? <primitive object={glb} scale={0.45} /> : renderProceduralFruit()}
      {isMega && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]}>
          <ringGeometry args={[0.26, 0.34, 12]} />
          <meshBasicMaterial color="#fde047" side={THREE.DoubleSide} transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
};

/** Calcula posiciones en la mesa 3D para cada jugador (1 humano + 2 o 3 bots) */
function getPlayerAreaLayout(
  player: PlayerState,
  botIndex: number,
  totalBots: number,
): { blenderPos: [number, number, number]; fruitOrigin: [number, number, number]; dirX: number } {
  if (!player.isBot) {
    return {
      blenderPos: [-1.45, -0.1, 2.75],
      fruitOrigin: [-0.45, 0.14, 2.65],
      dirX: 1,
    };
  }

  if (totalBots === 3) {
    const slots: [number, number, number][] = [
      [-3.0, -0.1, -1.6],
      [0.0, -0.1, -2.5],
      [3.0, -0.1, -1.6],
    ];
    const pos = slots[botIndex] ?? slots[0];
    return {
      blenderPos: pos,
      fruitOrigin: [pos[0] - 0.65, 0.14, pos[2] + 0.85],
      dirX: 1,
    };
  }

  // Modo clásico 2 bots
  if (botIndex === 0) {
    return {
      blenderPos: [-2.6, -0.1, -1.65],
      fruitOrigin: [-1.75, 0.14, -1.35],
      dirX: 1,
    };
  }
  return {
    blenderPos: [2.6, -0.1, -1.65],
    fruitOrigin: [1.75, 0.14, -1.35],
    dirX: -1,
  };
}

interface TableSceneContentProps {
  state: GameState;
}

const TableSceneContent: React.FC<TableSceneContentProps> = ({ state }) => {
  const bots = state.players.filter((p) => p.isBot);
  const activePlayerId = state.players[state.currentPlayerIndex]?.id;

  return (
    <>
      <color attach="background" args={['#131e15']} />
      <fog attach="fog" args={['#131e15', 11, 24]} />

      <FixedTiltedCamera />

      {/* Iluminación cálida desde el centro de la mesa + luz lunar del bosque */}
      <ambientLight intensity={0.62} color="#fff1dc" />
      <pointLight
        position={[0, 4.6, 0.6]}
        intensity={28}
        distance={16}
        decay={1.8}
        color="#ffd28a"
      />
      <directionalLight position={[-4, 8, -6]} intensity={0.75} color="#86efac" />

      <WarmWoodTable />
      <MagicTree3D />

      {/* Licuadoras y frutas visibles de cada jugador */}
      {state.players.map((player) => {
        const botIdx = bots.findIndex((b) => b.id === player.id);
        const layout = getPlayerAreaLayout(player, botIdx, bots.length);
        const visibleFruits = player.tableFruits.slice(0, 6);

        return (
          <group key={player.id}>
            <Blender3D
              position={layout.blenderPos}
              isBlending={player.blender.inProgress !== null}
              isPaused={player.blender.isPaused}
              hasPesticide={player.hasPesticide}
              isActiveTurn={activePlayerId === player.id}
            />

            {visibleFruits.map((fruit, fIdx) => {
              const col = fIdx % 3;
              const row = Math.floor(fIdx / 3);
              const fx = layout.fruitOrigin[0] + col * 0.62 * layout.dirX;
              const fz = layout.fruitOrigin[2] + row * 0.62;
              return (
                <Fruit3D
                  key={fruit.instanceId}
                  fruitType={fruit.type}
                  position={[fx, layout.fruitOrigin[1], fz]}
                />
              );
            })}
          </group>
        );
      })}
    </>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <div className="wood-forest-surface fixed inset-0 z-0" aria-hidden="true" />;
    }
    return this.props.children;
  }
}

interface TableScene3DProps {
  state: GameState;
}

export const TableScene3D: React.FC<TableScene3DProps> = ({ state }) => {
  return (
    <WebGLErrorBoundary>
      <div
        className="fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
        data-scene-mode="3d"
      >
        <Canvas
          dpr={[1, 1.5]}
          shadows={false}
          gl={{ antialias: true, powerPreference: 'low-power' }}
          camera={{ position: [0, 6.8, 8.6], fov: 42, near: 0.1, far: 50 }}
        >
          <TableSceneContent state={state} />
        </Canvas>
        {/* Viñeta cálida sutil para legibilidad del HUD */}
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/55" />
      </div>
    </WebGLErrorBoundary>
  );
};
