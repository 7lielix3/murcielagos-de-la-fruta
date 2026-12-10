import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRINK_RECIPES, NORMAL_FRUITS } from '../engine/constants.ts';
import type {
  DrinkType,
  GameState,
  NormalFruitType,
  PlayerState,
} from '../engine/types.ts';

const INK = '#160d07';

const DRINK_COLORS: Record<DrinkType, { main: string; glow: string }> = {
  agua_fruta: { main: '#38bdf8', glow: '#7dd3fc' },
  batido_fruta: { main: '#f472b6', glow: '#f9a8d4' },
  pulpa_fruta: { main: '#f59e0b', glow: '#fde047' },
  jugo: { main: '#84cc16', glow: '#bef264' },
};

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
  const [template, setTemplate] = useState<THREE.Group | null>(
    () => glbTemplateCache.get(modelName) ?? null,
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

/** Cámara fija inclinada enfocando la mesa de madera y el Árbol Mágico en el área central libre */
const FixedTiltedCamera: React.FC = () => {
  const { camera, pointer } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 5.7, 9.5));

  useFrame(() => {
    targetPos.current.set(pointer.x * 0.3, 5.7 + pointer.y * 0.18, 9.5);
    camera.position.lerp(targetPos.current, 0.05);
    camera.lookAt(0, 0.35, -0.85);
  });

  return null;
};

/** Mesa de madera cálida low-poly iluminada desde el centro */
const WarmWoodTable: React.FC = () => {
  return (
    <group position={[0, -0.35, 0.3]}>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[5.5, 5.25, 0.45, 10]} />
        <meshStandardMaterial color="#6e4222" roughness={0.82} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[5.78, 5.55, 0.32, 10]} />
        <meshStandardMaterial color="#442713" roughness={0.9} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      <mesh position={[0, 0.235, -0.1]}>
        <cylinderGeometry args={[2.15, 2.25, 0.04, 12]} />
        <meshStandardMaterial color="#27472d" roughness={0.92} flatShading />
        <Edges threshold={15} color="#172c1b" />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, -1.5]}>
        <circleGeometry args={[18, 16]} />
        <meshStandardMaterial color="#16291c" roughness={1} />
      </mesh>
    </group>
  );
};

interface FallingFruitItem {
  id: number;
  fruitType: NormalFruitType;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  spawnedAt: number;
  isBonus: boolean;
}

interface FallingFruitMeshProps {
  item: FallingFruitItem;
  onDone: (id: number) => void;
}

/** Fruta 3D que cae desde la copa del Árbol Mágico y rebota sobre la mesa */
const FallingFruitMesh: React.FC<FallingFruitMeshProps> = ({ item, onDone }) => {
  const ref = useRef<THREE.Group>(null);
  const finishedRef = useRef(false);

  useFrame(() => {
    if (!ref.current || finishedRef.current) return;
    const elapsed = (performance.now() - item.spawnedAt) / 1000;
    const duration = 1.65;
    if (elapsed >= duration) {
      finishedRef.current = true;
      onDone(item.id);
      return;
    }

    const p = Math.min(1, elapsed / duration);
    // Desplazamiento horizontal suave desde el árbol hacia la mesa
    const horiz = Math.min(1, p * 1.45);
    const x = THREE.MathUtils.lerp(item.startX, item.targetX, horiz);
    const z = THREE.MathUtils.lerp(item.startZ, item.targetZ, horiz);

    // Caída parabólica + 2 rebotes breves en la superficie (y = 0.16)
    let y = 0.16;
    if (p < 0.48) {
      const f = p / 0.48;
      y = THREE.MathUtils.lerp(3.8, 0.16, f * f);
    } else if (p < 0.72) {
      const b1 = (p - 0.48) / 0.24;
      y = 0.16 + Math.sin(b1 * Math.PI) * 0.72;
    } else if (p < 0.88) {
      const b2 = (p - 0.72) / 0.16;
      y = 0.16 + Math.sin(b2 * Math.PI) * 0.26;
    }

    const fadeScale = p > 0.85 ? Math.max(0.01, (1 - p) / 0.15) : 1;
    ref.current.position.set(x, y, z);
    ref.current.rotation.x = elapsed * 4.2;
    ref.current.rotation.z = elapsed * 3.1;
    ref.current.scale.setScalar((item.isBonus ? 1.15 : 0.92) * fadeScale);
  });

  return (
    <group ref={ref} position={[item.startX, 3.8, item.startZ]}>
      <Fruit3D fruitType={item.fruitType} position={[0, 0, 0]} />
    </group>
  );
};

interface MagicTree3DProps {
  shakeTrigger: number;
  bonusFlashTrigger: number;
}

/** Árbol Mágico dinámico: se agita al robar frutas y destella verde/dorado con Abono/Fertilizante */
const MagicTree3D: React.FC<MagicTree3DProps> = ({
  shakeTrigger,
  bonusFlashTrigger,
}) => {
  const glb = useOptionalGlbModel('arbol');
  const firefliesRef = useRef<THREE.Group>(null);
  const canopyRef = useRef<THREE.Group>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);
  const flashMeshRef = useRef<THREE.Mesh>(null);

  const shakeEnergyRef = useRef(0);
  const flashEnergyRef = useRef(0);

  useEffect(() => {
    if (shakeTrigger > 0) {
      shakeEnergyRef.current = 1;
    }
  }, [shakeTrigger]);

  useEffect(() => {
    if (bonusFlashTrigger > 0) {
      shakeEnergyRef.current = 1.25;
      flashEnergyRef.current = 1;
    }
  }, [bonusFlashTrigger]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    if (shakeEnergyRef.current > 0) {
      shakeEnergyRef.current = Math.max(0, shakeEnergyRef.current - delta * 1.45);
    }
    if (flashEnergyRef.current > 0) {
      flashEnergyRef.current = Math.max(0, flashEnergyRef.current - delta * 1.05);
    }

    const shake = shakeEnergyRef.current;
    if (canopyRef.current) {
      canopyRef.current.rotation.y = Math.sin(t * 0.35) * 0.04;
      canopyRef.current.rotation.z = Math.sin(t * 22) * 0.09 * shake;
      canopyRef.current.position.x = Math.sin(t * 18) * 0.14 * shake;
    }

    if (firefliesRef.current) {
      firefliesRef.current.position.y = 3.6 + Math.sin(t * 1.4) * 0.14;
      firefliesRef.current.rotation.y = t * (0.22 + flashEnergyRef.current * 1.6);
    }

    if (flashLightRef.current) {
      flashLightRef.current.intensity = flashEnergyRef.current * 36;
    }
    if (flashMeshRef.current) {
      const f = flashEnergyRef.current;
      flashMeshRef.current.visible = f > 0.02;
      flashMeshRef.current.scale.setScalar(1 + (1 - f) * 1.4);
      const mat = flashMeshRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = f * 0.45;
    }
  });

  if (glb) {
    return <primitive object={glb} position={[0, -1.1, -5.8]} scale={1.5} />;
  }

  return (
    <group position={[0, -1.1, -5.8]}>
      {/* Luz de destello verde/dorado para Abono y Fertilizante */}
      <pointLight
        ref={flashLightRef}
        position={[0, 4.3, 1.4]}
        intensity={0}
        distance={14}
        color="#bef264"
      />
      <mesh ref={flashMeshRef} position={[0, 4.3, 0.4]} visible={false}>
        <icosahedronGeometry args={[2.5, 1]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0} wireframe />
      </mesh>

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

/** Chispas azul eléctrico para licuadoras afectadas por Desconexión o Tormenta Eléctrica */
const ElectricSparks3D: React.FC = () => {
  const sparksRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!sparksRef.current) return;
    const t = clock.getElapsedTime();
    sparksRef.current.children.forEach((child, idx) => {
      const phase = t * 9 + idx * 1.7;
      const angle = phase * 0.9;
      const radius = 0.42 + (idx % 2) * 0.14;
      child.position.set(
        Math.cos(angle) * radius,
        0.45 + ((Math.sin(phase * 1.4) + 1) * 0.42),
        Math.sin(angle) * radius,
      );
      child.rotation.set(phase, phase * 1.3, 0);
      const blink = Math.sin(t * 26 + idx * 2.3) > -0.25 ? 1 : 0.01;
      child.scale.setScalar(blink);
    });
  });

  return (
    <group ref={sparksRef}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i}>
          <octahedronGeometry args={[0.085, 0]} />
          <meshBasicMaterial color={i % 2 === 0 ? '#38bdf8' : '#e0f2fe'} />
        </mesh>
      ))}
    </group>
  );
};

/** Domo/escudo verde translúcido para jugadores con Pesticida activo */
const PesticideDome3D: React.FC = () => {
  const domeRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!domeRef.current) return;
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 2.5) * 0.03;
    domeRef.current.scale.setScalar(pulse);
  });

  return (
    <group position={[0, 0.04, 0]}>
      <mesh ref={domeRef}>
        <sphereGeometry args={[0.88, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#22c55e"
          emissive="#16a34a"
          emissiveIntensity={0.45}
          transparent
          opacity={0.26}
          side={THREE.DoubleSide}
          roughness={0.2}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.8, 0.9, 18]} />
        <meshBasicMaterial color="#4ade80" side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
    </group>
  );
};

interface Blender3DProps {
  position: [number, number, number];
  drinkType: DrinkType | null;
  turnsRemaining: number;
  isPaused: boolean;
  isBlocked: boolean;
  hasPesticide: boolean;
  isActiveTurn: boolean;
  isDangerClose: boolean;
}

/** Licuadora reactiva con vibración, giro brillante, anillo de progreso, chispas y domo de Pesticida */
const Blender3D: React.FC<Blender3DProps> = ({
  position,
  drinkType,
  turnsRemaining,
  isPaused,
  isBlocked,
  hasPesticide,
  isActiveTurn,
  isDangerClose,
}) => {
  const glb = useOptionalGlbModel('licuadora');
  const shakeRef = useRef<THREE.Group>(null);
  const pitcherRef = useRef<THREE.Group>(null);

  const isBlending = drinkType !== null;
  const isElectrified = isPaused || isBlocked;
  const drinkPalette = drinkType ? DRINK_COLORS[drinkType] : null;
  const totalTurns = drinkType ? DRINK_RECIPES[drinkType].turns : 1;
  const completedRatio = isBlending
    ? Math.max(0.2, Math.min(1, (totalTurns - turnsRemaining + 0.35) / Math.max(1, totalTurns)))
    : 0;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (shakeRef.current) {
      if (isBlending && !isElectrified) {
        shakeRef.current.position.x = position[0] + Math.sin(t * 30) * 0.022;
        shakeRef.current.position.y = position[1] + Math.abs(Math.sin(t * 15)) * 0.028;
      } else {
        shakeRef.current.position.x = position[0];
        shakeRef.current.position.y = position[1];
      }
    }

    if (pitcherRef.current) {
      if (isBlending && !isElectrified) {
        pitcherRef.current.rotation.y += delta * 2.6;
      }
    }
  });

  return (
    <group ref={shakeRef} position={position}>
      {glb ? (
        <group ref={pitcherRef}>
          <primitive object={glb} scale={0.75} />
        </group>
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
              color={isElectrified ? '#38bdf8' : isBlending ? '#22c55e' : '#fbbf24'}
              emissive={isElectrified ? '#0284c7' : isBlending ? '#16a34a' : '#000000'}
              emissiveIntensity={0.9}
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          {/* Vaso giratorio con líquido del color de la bebida */}
          <group ref={pitcherRef}>
            <mesh position={[0, 0.78, 0]}>
              <cylinderGeometry args={[0.38, 0.28, 0.72, 7]} />
              <meshStandardMaterial
                color="#d1fae5"
                transparent
                opacity={0.44}
                roughness={0.2}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>

            {isBlending && drinkPalette && (
              <mesh position={[0, 0.68, 0]}>
                <cylinderGeometry args={[0.31, 0.24, 0.48, 7]} />
                <meshStandardMaterial
                  color={isElectrified ? '#38bdf8' : drinkPalette.main}
                  emissive={isElectrified ? '#0ea5e9' : drinkPalette.glow}
                  emissiveIntensity={isElectrified ? 0.55 : 0.95}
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
          </group>
        </>
      )}

      {/* Anillo de progreso + esferas de turnos restantes */}
      {isBlending && drinkPalette && (
        <group position={[0, 0.06, 0]}>
          {/* Fondo del anillo */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.48, 0.58, 24]} />
            <meshBasicMaterial color="#1f2937" side={THREE.DoubleSide} transparent opacity={0.65} />
          </mesh>
          {/* Arco de progreso */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <ringGeometry args={[0.48, 0.58, 24, 1, 0, Math.PI * 2 * completedRatio]} />
            <meshBasicMaterial
              color={isElectrified ? '#38bdf8' : drinkPalette.glow}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Orbes flotantes indicando turnos restantes */}
          {Array.from({ length: Math.max(1, turnsRemaining) }).map((_, idx) => {
            const angle = (idx / Math.max(1, turnsRemaining)) * Math.PI * 2;
            const radius = turnsRemaining > 1 ? 0.22 : 0;
            return (
              <mesh
                key={idx}
                position={[Math.cos(angle) * radius, 1.38, Math.sin(angle) * radius]}
              >
                <octahedronGeometry args={[0.085, 0]} />
                <meshStandardMaterial
                  color={isElectrified ? '#38bdf8' : drinkPalette.glow}
                  emissive={isElectrified ? '#0ea5e9' : drinkPalette.main}
                  emissiveIntensity={1.2}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Chispas azul eléctrico (Desconexión / Tormenta Eléctrica) */}
      {isElectrified && <ElectricSparks3D />}

      {/* Domo verde translúcido (Pesticida) */}
      {hasPesticide && <PesticideDome3D />}

      {/* Aro rojo pulsante de alerta ("¡A 1 TURNO DE GANAR!") */}
      {isDangerClose && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.62, 0.76, 20]} />
          <meshBasicMaterial color="#f43f5e" side={THREE.DoubleSide} transparent opacity={0.9} />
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

  if (botIndex === 0) {
    return {
      blenderPos: [-2.6, -0.1, -1.65],
      fruitOrigin: [-1.7, 0.14, -1.35],
      dirX: 1,
    };
  }
  return {
    blenderPos: [2.6, -0.1, -1.65],
    fruitOrigin: [1.7, 0.14, -1.35],
    dirX: -1,
  };
}

interface TableSceneContentProps {
  state: GameState;
}

const TableSceneContent: React.FC<TableSceneContentProps> = ({ state }) => {
  const bots = state.players.filter((p) => p.isBot);
  const activePlayerId = state.players[state.currentPlayerIndex]?.id;

  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [bonusFlashTrigger, setBonusFlashTrigger] = useState(0);
  const [fallingFruits, setFallingFruits] = useState<FallingFruitItem[]>([]);

  const prevRoundRef = useRef<number>(state.roundNumber);
  const lastProcessedLogIdRef = useRef<string | null>(
    state.log.length > 0 ? state.log[state.log.length - 1].id : null,
  );
  const fallIdCounterRef = useRef(1);

  const spawnFallingFruits = (count: number, isBonus: boolean) => {
    const now = performance.now();
    const spawned: FallingFruitItem[] = Array.from({ length: Math.min(count, 6) }).map((_, i) => {
      const fruitType = NORMAL_FRUITS[Math.floor(Math.random() * NORMAL_FRUITS.length)];
      const spreadX = (Math.random() - 0.5) * 3.8;
      const spreadZ = -1.2 + Math.random() * 3.4;
      return {
        id: fallIdCounterRef.current++,
        fruitType,
        startX: (Math.random() - 0.5) * 2.4,
        startZ: -4.4 + (Math.random() - 0.5) * 0.8,
        targetX: spreadX,
        targetZ: spreadZ,
        spawnedAt: now + i * 95,
        isBonus,
      };
    });
    setFallingFruits((prev) => [...prev.slice(-10), ...spawned]);
  };

  // Reaccionar al inicio de nueva ronda
  useEffect(() => {
    if (state.roundNumber !== prevRoundRef.current) {
      prevRoundRef.current = state.roundNumber;
      setShakeTrigger((v) => v + 1);
      spawnFallingFruits(2, false);
    }
  }, [state.roundNumber]);

  // Reaccionar a nuevos eventos del motor en state.log (robo de fruta, Abono, Fertilizante)
  useEffect(() => {
    if (state.log.length === 0) return;
    const lastId = lastProcessedLogIdRef.current;
    const lastIndex = lastId ? state.log.findIndex((e) => e.id === lastId) : state.log.length - 1;
    const newEntries = lastIndex >= 0 ? state.log.slice(lastIndex + 1) : state.log.slice(-2);
    lastProcessedLogIdRef.current = state.log[state.log.length - 1].id;

    if (newEntries.length === 0) return;

    let shouldShake = false;
    let bonusCount = 0;

    for (const entry of newEntries) {
      const msg = entry.message.toLowerCase();
      const isFertilizerOrCompost =
        msg.includes('abono') || msg.includes('fertilizante');

      if (isFertilizerOrCompost) {
        const bonusMatch = entry.message.match(/\+(\d+)/);
        const parsed = bonusMatch ? Number.parseInt(bonusMatch[1], 10) : 2;
        bonusCount = Math.max(bonusCount, Number.isFinite(parsed) && parsed > 0 ? parsed : 2);
      } else if (
        entry.category === 'draw' ||
        (msg.includes('roba') && msg.includes('fruta'))
      ) {
        shouldShake = true;
      }
    }

    if (bonusCount > 0) {
      setBonusFlashTrigger((v) => v + 1);
      spawnFallingFruits(bonusCount, true);
    } else if (shouldShake) {
      setShakeTrigger((v) => v + 1);
      spawnFallingFruits(1, false);
    }
  }, [state.log]);

  const handleFallingFruitDone = (id: number) => {
    setFallingFruits((prev) => prev.filter((item) => item.id !== id));
  };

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
      <MagicTree3D
        shakeTrigger={shakeTrigger}
        bonusFlashTrigger={bonusFlashTrigger}
      />

      {/* Frutas 3D cayendo y rebotando desde la copa del Árbol Mágico */}
      {fallingFruits.map((item) => (
        <FallingFruitMesh
          key={item.id}
          item={item}
          onDone={handleFallingFruitDone}
        />
      ))}

      {/* Licuadoras y frutas visibles agrupadas de cada jugador */}
      {state.players.map((player) => {
        const botIdx = bots.findIndex((b) => b.id === player.id);
        const layout = getPlayerAreaLayout(player, botIdx, bots.length);
        const visibleFruits = player.tableFruits.slice(0, 8);
        const job = player.blender.inProgress;

        const isDanger =
          !state.winnerId &&
          (player.completedDrinks.reduce((acc, d) => acc + d.points, 0) >= 2 ||
            job?.drink === 'pulpa_fruta');

        return (
          <group key={player.id}>
            <Blender3D
              position={layout.blenderPos}
              drinkType={job ? job.drink : null}
              turnsRemaining={job ? job.turnsRemaining : 0}
              isPaused={player.blender.isPaused}
              isBlocked={player.blender.isBlockedFromStarting}
              hasPesticide={player.hasPesticide}
              isActiveTurn={activePlayerId === player.id}
              isDangerClose={isDanger}
            />

            {visibleFruits.map((fruit, fIdx) => {
              const col = fIdx % 4;
              const row = Math.floor(fIdx / 4);
              const fx = layout.fruitOrigin[0] + col * 0.56 * layout.dirX;
              const fz = layout.fruitOrigin[2] + row * 0.58;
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
          camera={{ position: [0, 5.7, 9.5], fov: 40, near: 0.1, far: 55 }}
        >
          <TableSceneContent state={state} />
        </Canvas>
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35" />
      </div>
    </WebGLErrorBoundary>
  );
};
