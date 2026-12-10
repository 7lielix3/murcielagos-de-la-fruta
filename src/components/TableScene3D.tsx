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

const INK = '#1a110a';

type WeatherMode = 'sunny' | 'storm' | 'heatwave';

const WEATHER_PRESETS: Record<
  WeatherMode,
  {
    skyTop: THREE.Color;
    skyBottom: THREE.Color;
    fog: THREE.Color;
    cloud: THREE.Color;
    hemiSky: THREE.Color;
    hemiGround: THREE.Color;
    hemiIntensity: number;
    sunColor: THREE.Color;
    sunIntensity: number;
    ambientIntensity: number;
    fogNear: number;
    fogFar: number;
  }
> = {
  sunny: {
    skyTop: new THREE.Color('#2596f3'),
    skyBottom: new THREE.Color('#c8ecff'),
    fog: new THREE.Color('#bae6fd'),
    cloud: new THREE.Color('#ffffff'),
    hemiSky: new THREE.Color('#9bd8ff'),
    hemiGround: new THREE.Color('#4ade80'),
    hemiIntensity: 1.0,
    sunColor: new THREE.Color('#fff4cc'),
    sunIntensity: 1.6,
    ambientIntensity: 0.55,
    fogNear: 18,
    fogFar: 44,
  },
  storm: {
    skyTop: new THREE.Color('#233044'),
    skyBottom: new THREE.Color('#516075'),
    fog: new THREE.Color('#3e4c61'),
    cloud: new THREE.Color('#4b5563'),
    hemiSky: new THREE.Color('#7c90a8'),
    hemiGround: new THREE.Color('#1f2f24'),
    hemiIntensity: 0.52,
    sunColor: new THREE.Color('#94a3b8'),
    sunIntensity: 0.45,
    ambientIntensity: 0.34,
    fogNear: 12,
    fogFar: 32,
  },
  heatwave: {
    skyTop: new THREE.Color('#ea580c'),
    skyBottom: new THREE.Color('#fde047'),
    fog: new THREE.Color('#fdba74'),
    cloud: new THREE.Color('#fed7aa'),
    hemiSky: new THREE.Color('#fb923c'),
    hemiGround: new THREE.Color('#eab308'),
    hemiIntensity: 1.15,
    sunColor: new THREE.Color('#ffedd5'),
    sunIntensity: 1.95,
    ambientIntensity: 0.65,
    fogNear: 13,
    fogFar: 34,
  },
};

const DRINK_COLORS: Record<DrinkType, { main: string; glow: string; foam: string }> = {
  agua_fruta: { main: '#fb923c', glow: '#fde047', foam: '#ffedd5' },
  batido_fruta: { main: '#f9a8d4', glow: '#fff1d6', foam: '#fffbeb' },
  pulpa_fruta: { main: '#9333ea', glow: '#fbbf24', foam: '#fef08a' },
  jugo: { main: '#a3e635', glow: '#fde047', foam: '#ecfccb' },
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

/**
 * Cielo con degradado suave + luces climáticas que interpolan en tiempo real
 * entre Soleado, Tormenta Eléctrica y Golpe de Calor.
 */
const DynamicSkyAndLights: React.FC<{ weather: WeatherMode }> = ({ weather }) => {
  const { scene } = useThree();
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const lightningLightRef = useRef<THREE.PointLight>(null);
  const lightningTimerRef = useRef(0);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: WEATHER_PRESETS.sunny.skyTop.clone() },
          uBottomColor: { value: WEATHER_PRESETS.sunny.skyBottom.clone() },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp((vWorldPos.y + 4.0) / 26.0, 0.0, 1.0);
            vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.0, 1.0, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const preset = WEATHER_PRESETS[weather];
    const step = Math.min(1, delta * 2.2);

    skyMaterial.uniforms.uTopColor.value.lerp(preset.skyTop, step);
    skyMaterial.uniforms.uBottomColor.value.lerp(preset.skyBottom, step);

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerp(preset.fog, step);
      scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, preset.fogNear, step);
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, preset.fogFar, step);
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(preset.hemiSky, step);
      hemiRef.current.groundColor.lerp(preset.hemiGround, step);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        preset.hemiIntensity,
        step,
      );
    }

    if (sunLightRef.current) {
      sunLightRef.current.color.lerp(preset.sunColor, step);
      sunLightRef.current.intensity = THREE.MathUtils.lerp(
        sunLightRef.current.intensity,
        preset.sunIntensity,
        step,
      );
    }

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        preset.ambientIntensity,
        step,
      );
    }

    // Relámpagos breves durante Tormenta Eléctrica
    if (lightningLightRef.current) {
      if (weather === 'storm') {
        lightningTimerRef.current -= delta;
        if (lightningTimerRef.current <= 0) {
          lightningTimerRef.current = 1.8 + Math.random() * 2.6;
          lightningLightRef.current.intensity = 45;
          lightningLightRef.current.position.set(
            (Math.random() - 0.5) * 10,
            8.5,
            -3 + (Math.random() - 0.5) * 4,
          );
        } else {
          lightningLightRef.current.intensity = Math.max(
            0,
            lightningLightRef.current.intensity - delta * 140,
          );
        }
      } else {
        lightningLightRef.current.intensity = 0;
      }
    }

    // Evitar variable sin uso
    void clock;
  });

  return (
    <>
      <fog attach="fog" args={['#bae6fd', 18, 44]} />

      {/* Domo de cielo con degradado */}
      <mesh material={skyMaterial}>
        <sphereGeometry args={[38, 16, 12]} />
      </mesh>

      {/* Luces alegres y cálidas */}
      <ambientLight ref={ambientRef} intensity={0.55} color="#fff7e6" />
      <hemisphereLight
        ref={hemiRef}
        args={['#9bd8ff', '#4ade80', 1.0]}
      />
      <directionalLight
        ref={sunLightRef}
        position={[7, 12, 6]}
        intensity={1.6}
        color="#fff4cc"
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.001}
      />
      {/* Luz cálida suave sobre el centro de la mesa */}
      <pointLight position={[0, 4.2, 0.8]} intensity={10} distance={14} decay={2} color="#ffe4a8" />

      {/* Relámpago dinámico para Tormenta Eléctrica */}
      <pointLight
        ref={lightningLightRef}
        position={[0, 8.5, -3]}
        intensity={0}
        distance={30}
        color="#e0f2fe"
      />
    </>
  );
};

/** Sol estilizado caricatura que crece y pulsa en Golpe de Calor */
const StylizedSun3D: React.FC<{ weather: WeatherMode }> = ({ weather }) => {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const step = Math.min(1, delta * 2.5);
    const targetScale =
      weather === 'heatwave'
        ? 1.8 + Math.sin(t * 4.5) * 0.16
        : weather === 'storm'
          ? 0.22
          : 1.0 + Math.sin(t * 1.6) * 0.04;

    if (groupRef.current) {
      const nextS = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, step);
      groupRef.current.scale.setScalar(nextS);
      groupRef.current.rotation.z = t * 0.25;
    }
    if (haloRef.current) {
      const mat = haloRef.current.material as THREE.MeshBasicMaterial;
      const targetOp = weather === 'heatwave' ? 0.42 : weather === 'storm' ? 0.0 : 0.24;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, step);
    }
    if (coreMatRef.current) {
      const targetColor =
        weather === 'heatwave'
          ? new THREE.Color('#ff7a18')
          : new THREE.Color('#fde047');
      coreMatRef.current.color.lerp(targetColor, step);
      coreMatRef.current.emissive.lerp(targetColor, step);
    }
  });

  return (
    <group ref={groupRef} position={[7.4, 8.8, -16]}>
      <mesh>
        <icosahedronGeometry args={[1.45, 0]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={1.5}
          flatShading
        />
      </mesh>
      <mesh ref={haloRef}>
        <sphereGeometry args={[2.15, 12, 10]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.24} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** Nubes low-poly caricatura flotando lentamente por el cielo */
const CartoonClouds3D: React.FC<{ weather: WeatherMode }> = ({ weather }) => {
  const cloudsRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  const cloudConfigs = useMemo(
    () => [
      { x: -11, y: 8.6, z: -15, speed: 0.32, scale: 1.15 },
      { x: -4.2, y: 9.8, z: -18, speed: 0.24, scale: 1.35 },
      { x: 3.5, y: 8.2, z: -14, speed: 0.28, scale: 0.95 },
      { x: 10.5, y: 9.6, z: -17, speed: 0.22, scale: 1.25 },
      { x: -8.0, y: 7.4, z: -12, speed: 0.36, scale: 0.85 },
    ],
    [],
  );

  useFrame((_state, delta) => {
    const preset = WEATHER_PRESETS[weather];
    if (matRef.current) {
      matRef.current.color.lerp(preset.cloud, Math.min(1, delta * 2.2));
    }
    if (cloudsRef.current) {
      const speedMult = weather === 'storm' ? 2.1 : 1.0;
      cloudsRef.current.children.forEach((child, idx) => {
        const cfg = cloudConfigs[idx];
        child.position.x += cfg.speed * speedMult * delta;
        if (child.position.x > 16) {
          child.position.x = -16;
        }
      });
    }
  });

  return (
    <group ref={cloudsRef}>
      {cloudConfigs.map((cfg, i) => (
        <group key={i} position={[cfg.x, cfg.y, cfg.z]} scale={cfg.scale}>
          <mesh position={[0, 0.25, 0]}>
            <dodecahedronGeometry args={[0.95, 0]} />
            <meshStandardMaterial
              ref={i === 0 ? matRef : undefined}
              color={weather === 'storm' ? '#4b5563' : weather === 'heatwave' ? '#fed7aa' : '#ffffff'}
              roughness={0.95}
              flatShading
            />
          </mesh>
          <mesh position={[-0.85, -0.05, 0.1]}>
            <dodecahedronGeometry args={[0.72, 0]} />
            <meshStandardMaterial
              color={weather === 'storm' ? '#4b5563' : weather === 'heatwave' ? '#fed7aa' : '#ffffff'}
              roughness={0.95}
              flatShading
            />
          </mesh>
          <mesh position={[0.88, -0.02, 0.05]}>
            <dodecahedronGeometry args={[0.76, 0]} />
            <meshStandardMaterial
              color={weather === 'storm' ? '#4b5563' : weather === 'heatwave' ? '#fed7aa' : '#ffffff'}
              roughness={0.95}
              flatShading
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Gotas de lluvia 3D para Tormenta Eléctrica */
const StormRain3D: React.FC<{ active: boolean }> = ({ active }) => {
  const rainRef = useRef<THREE.Group>(null);
  const drops = useMemo(
    () =>
      Array.from({ length: 60 }).map(() => ({
        x: (Math.random() - 0.5) * 16,
        y: Math.random() * 11,
        z: -7 + Math.random() * 13,
        speed: 13 + Math.random() * 6,
      })),
    [],
  );

  useFrame((_state, delta) => {
    if (!active || !rainRef.current) return;
    rainRef.current.children.forEach((child, i) => {
      const d = drops[i];
      child.position.y -= d.speed * delta;
      child.position.x -= 1.4 * delta;
      if (child.position.y < -1) {
        child.position.y = 10.5;
        child.position.x = d.x;
      }
    });
  });

  if (!active) return null;

  return (
    <group ref={rainRef}>
      {drops.map((d, i) => (
        <mesh key={i} position={[d.x, d.y, d.z]} rotation={[0, 0, 0.12]}>
          <cylinderGeometry args={[0.014, 0.014, 0.52, 4]} />
          <meshBasicMaterial color="#bae6fd" transparent opacity={0.68} />
        </mesh>
      ))}
    </group>
  );
};

/** Bruma cálida ondulante para Golpe de Calor */
const HeatHaze3D: React.FC<{ active: boolean }> = ({ active }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!active || !groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      child.position.y = 0.7 + Math.sin(t * 2.2 + idx * 1.5) * 0.25;
      child.position.x = Math.cos(t * 1.4 + idx) * 0.4;
    });
  });

  if (!active) return null;

  return (
    <group ref={groupRef}>
      {[
        [-2.2, 0.8, -2.2],
        [2.2, 0.9, -1.8],
        [0, 1.1, -3.5],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, 0]}>
          <planeGeometry args={[7.5, 2.8]} />
          <meshBasicMaterial
            color="#fdba74"
            transparent
            opacity={0.14}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};

/** Colinas verdes suaves y pasto estilizado rodeando la mesa y el Árbol Mágico */
const MeadowHills3D: React.FC = () => {
  const grassTufts = useMemo(
    () => [
      [-4.8, -1.18, -3.5],
      [-3.2, -1.18, -5.2],
      [3.4, -1.18, -4.8],
      [5.1, -1.18, -3.1],
      [-6.2, -1.18, -1.2],
      [6.4, -1.18, -1.0],
      [-2.1, -1.18, -6.8],
      [2.5, -1.18, -6.5],
    ],
    [],
  );

  return (
    <group>
      {/* Pradera verde base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.32, -2]} receiveShadow>
        <circleGeometry args={[28, 24]} />
        <meshStandardMaterial color="#46b956" roughness={0.95} />
      </mesh>

      {/* Colinas verdes suaves al fondo y a los lados */}
      <mesh position={[-9.5, -1.6, -10.5]} scale={[1.6, 0.72, 1.1]} receiveShadow>
        <dodecahedronGeometry args={[5.2, 1]} />
        <meshStandardMaterial color="#34a853" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[9.8, -1.5, -10.8]} scale={[1.7, 0.76, 1.1]} receiveShadow>
        <dodecahedronGeometry args={[5.4, 1]} />
        <meshStandardMaterial color="#2e994b" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[0, -2.1, -13.5]} scale={[2.2, 0.85, 1.15]} receiveShadow>
        <dodecahedronGeometry args={[6.2, 1]} />
        <meshStandardMaterial color="#58c765" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[-12.5, -1.8, -3.5]} scale={[1.2, 0.55, 1.3]} receiveShadow>
        <dodecahedronGeometry args={[4.4, 1]} />
        <meshStandardMaterial color="#4ade80" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[12.5, -1.8, -3.5]} scale={[1.2, 0.55, 1.3]} receiveShadow>
        <dodecahedronGeometry args={[4.4, 1]} />
        <meshStandardMaterial color="#4ade80" roughness={0.92} flatShading />
      </mesh>

      {/* Matas de pasto estilizado alrededor del Árbol Mágico */}
      {grassTufts.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh position={[-0.12, 0.2, 0]} rotation={[0, 0, 0.25]}>
            <coneGeometry args={[0.14, 0.52, 4]} />
            <meshStandardMaterial color="#22c55e" flatShading />
          </mesh>
          <mesh position={[0.12, 0.24, 0.06]} rotation={[0, 0.5, -0.22]}>
            <coneGeometry args={[0.13, 0.6, 4]} />
            <meshStandardMaterial color="#16a34a" flatShading />
          </mesh>
          {idx % 2 === 0 && (
            <mesh position={[0, 0.14, 0.18]}>
              <octahedronGeometry args={[0.1, 0]} />
              <meshStandardMaterial color={idx % 4 === 0 ? '#fde047' : '#f472b6'} flatShading />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
};

/** Mesa de madera cálida low-poly iluminada desde el centro */
const WarmWoodTable: React.FC = () => {
  return (
    <group position={[0, -0.35, 0.3]}>
      <mesh position={[0, 0, 0]} receiveShadow>
        <cylinderGeometry args={[5.5, 5.25, 0.45, 10]} />
        <meshStandardMaterial color="#8d5529" roughness={0.78} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      <mesh position={[0, -0.08, 0]} receiveShadow>
        <cylinderGeometry args={[5.78, 5.55, 0.32, 10]} />
        <meshStandardMaterial color="#593317" roughness={0.86} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      <mesh position={[0, 0.235, -0.1]} receiveShadow>
        <cylinderGeometry args={[2.15, 2.25, 0.04, 12]} />
        <meshStandardMaterial color="#34683d" roughness={0.88} flatShading />
        <Edges threshold={15} color="#1d3c23" />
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
    const horiz = Math.min(1, p * 1.45);
    const x = THREE.MathUtils.lerp(item.startX, item.targetX, horiz);
    const z = THREE.MathUtils.lerp(item.startZ, item.targetZ, horiz);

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
      <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 1.25, 3.8, 7]} />
        <meshStandardMaterial color="#6d3f1d" roughness={0.88} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Raíces visibles */}
      <mesh position={[-1.0, 0.3, 0.65]} rotation={[0.3, 0.4, 0.7]} castShadow>
        <coneGeometry args={[0.45, 1.5, 5]} />
        <meshStandardMaterial color="#583216" roughness={0.9} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>
      <mesh position={[1.0, 0.3, 0.6]} rotation={[0.3, -0.4, -0.7]} castShadow>
        <coneGeometry args={[0.45, 1.5, 5]} />
        <meshStandardMaterial color="#583216" roughness={0.9} flatShading />
        <Edges threshold={15} color={INK} />
      </mesh>

      {/* Copa frondosa alegre y vibrante */}
      <group ref={canopyRef} position={[0, 4.2, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <dodecahedronGeometry args={[2.35, 0]} />
          <meshStandardMaterial color="#2fa84f" roughness={0.82} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[-1.95, -0.25, 0.55]} castShadow>
          <dodecahedronGeometry args={[1.65, 0]} />
          <meshStandardMaterial color="#3cc45f" roughness={0.82} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[1.95, -0.2, 0.5]} castShadow>
          <dodecahedronGeometry args={[1.7, 0]} />
          <meshStandardMaterial color="#278f42" roughness={0.82} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
        <mesh position={[0, 1.55, -0.2]} castShadow>
          <icosahedronGeometry args={[1.55, 0]} />
          <meshStandardMaterial color="#4ade80" roughness={0.78} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
      </group>

      {/* Frutos dorados brillantes en la copa */}
      <group ref={firefliesRef} position={[0, 3.6, 0.8]}>
        {[
          [-1.8, 0.6, 0.9],
          [1.6, 0.9, 1.0],
          [0.1, 1.8, 1.3],
          [-0.9, -0.2, 1.2],
          [1.1, -0.1, 1.15],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/** Chispas amarillas y azules dibujadas estilo caricatura con borde oscuro */
const ElectricSparks3D: React.FC = () => {
  const sparksRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!sparksRef.current) return;
    const t = clock.getElapsedTime();
    sparksRef.current.children.forEach((child, idx) => {
      const phase = t * 9.5 + idx * 1.45;
      const angle = phase * 0.85;
      const radius = 0.44 + (idx % 2) * 0.16;
      child.position.set(
        Math.cos(angle) * radius,
        0.42 + (Math.sin(phase * 1.4) + 1) * 0.48,
        Math.sin(angle) * radius,
      );
      child.rotation.set(phase, phase * 1.2, (idx % 2 === 0 ? 1 : -1) * 0.6);
      const blink = Math.sin(t * 24 + idx * 2.1) > -0.3 ? 1 : 0.01;
      child.scale.setScalar(blink);
    });
  });

  return (
    <group ref={sparksRef}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i}>
          {i % 2 === 0 ? (
            <coneGeometry args={[0.075, 0.28, 4]} />
          ) : (
            <octahedronGeometry args={[0.1, 0]} />
          )}
          <meshStandardMaterial
            color={i % 2 === 0 ? '#fde047' : '#38bdf8'}
            emissive={i % 2 === 0 ? '#facc15' : '#0ea5e9'}
            emissiveIntensity={1.1}
            flatShading
          />
          <Edges threshold={12} color={INK} />
        </mesh>
      ))}
    </group>
  );
};

/** Escudo burbuja verde brillante estilo caricatura (Pesticida) */
const PesticideDome3D: React.FC = () => {
  const domeRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!domeRef.current) return;
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 2.8) * 0.035;
    domeRef.current.scale.setScalar(pulse);
  });

  return (
    <group ref={domeRef} position={[0, 0.04, 0]}>
      <mesh>
        <sphereGeometry args={[0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#22c55e"
          emissive="#4ade80"
          emissiveIntensity={0.65}
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          roughness={0.12}
        />
      </mesh>
      {/* Brillo caricatura en la burbuja */}
      <mesh position={[-0.32, 0.68, 0.42]} rotation={[-0.4, -0.5, 0.3]}>
        <circleGeometry args={[0.16, 8]} />
        <meshBasicMaterial color="#dcfce7" transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>
      {/* Aro base brillante con borde oscuro */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.82, 0.94, 20]} />
        <meshBasicMaterial color="#4ade80" side={THREE.DoubleSide} transparent opacity={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.94, 0.99, 20]} />
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/** Nubes de polvo/humo estilo caricatura con borde grueso (Moho, Plaga, Mosca) */
const CartoonSmokePuffs3D: React.FC<{ position: [number, number, number]; spawnedAt: number }> = ({
  position,
  spawnedAt,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = (performance.now() - spawnedAt) / 1000;
    const p = Math.min(1, elapsed / 1.7);
    groupRef.current.children.forEach((child, idx) => {
      const angle = (idx / 6) * Math.PI * 2;
      const dist = 0.25 + p * 0.95;
      child.position.set(
        Math.cos(angle) * dist,
        0.25 + p * (0.75 + (idx % 2) * 0.35),
        Math.sin(angle) * dist,
      );
      const s = p < 0.3 ? (p / 0.3) * 1.15 : Math.max(0.01, (1 - p) * 1.45);
      child.scale.setScalar(s);
      child.rotation.y = elapsed * 1.5 + idx;
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i}>
          <dodecahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#a3a88b' : '#cbd5c0'}
            roughness={0.95}
            flatShading
          />
          <Edges threshold={12} color={INK} />
        </mesh>
      ))}
    </group>
  );
};

/** Ondas de sonar rojas expansivas estilo caricatura (Ecolocalización) */
const RedSonarWaves3D: React.FC<{ position: [number, number, number]; spawnedAt: number }> = ({
  position,
  spawnedAt,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = (performance.now() - spawnedAt) / 1000;
    groupRef.current.children.forEach((child, idx) => {
      const localP = ((elapsed - idx * 0.24) / 1.15);
      if (localP <= 0 || localP >= 1) {
        child.visible = false;
        return;
      }
      child.visible = true;
      const s = 0.4 + localP * 2.4;
      child.scale.setScalar(s);
      child.position.y = 0.28 + localP * 0.5;
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <mesh>
            <ringGeometry args={[0.42, 0.56, 22]} />
            <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 0, -0.01]}>
            <ringGeometry args={[0.56, 0.62, 22]} />
            <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Espirales y estrellas giratorias estilo caricatura sobre jugadores con Rata Ciega */
const DizzyStars3D: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 2.6;
    ref.current.position.y = position[1] + 1.55 + Math.sin(t * 3.5) * 0.08;
  });

  return (
    <group ref={ref} position={[position[0], position[1] + 1.55, position[2]]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.45, 20]} />
        <meshBasicMaterial color="#fde047" side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42]}>
            <octahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.0}
              flatShading
            />
            <Edges threshold={12} color={INK} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Burbujas grandes caricatura subiendo dentro del vaso de la licuadora */
const BlenderBubbles3D: React.FC<{ color: string; active: boolean }> = ({ color, active }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!active || !groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      const cycle = (t * 1.15 + idx * 0.37) % 1;
      const angle = idx * 1.6 + t * 2.2;
      const r = 0.08 + (idx % 3) * 0.05;
      child.position.set(Math.cos(angle) * r, 0.48 + cycle * 0.62, Math.sin(angle) * r);
      const popScale = cycle > 0.85 ? (1 - cycle) / 0.15 : 0.75 + Math.sin(cycle * Math.PI) * 0.45;
      child.scale.setScalar(Math.max(0.01, popScale));
    });
  });

  if (!active) return null;

  return (
    <group ref={groupRef}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i}>
          <icosahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial color={color} emissive="#ffffff" emissiveIntensity={0.35} flatShading />
          <Edges threshold={15} color={INK} />
        </mesh>
      ))}
    </group>
  );
};

/** Frutas 3D cayendo dentro del vaso al iniciar una bebida */
const BlenderFruitDrop3D: React.FC<{ fruits: string[]; startedAt: number }> = ({
  fruits,
  startedAt,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = (performance.now() - startedAt) / 1000;
    groupRef.current.children.forEach((child, idx) => {
      const localT = elapsed - idx * 0.12;
      if (localT <= 0 || localT >= 0.58) {
        child.visible = false;
        return;
      }
      child.visible = true;
      const p = localT / 0.58;
      child.position.set((idx - 1) * 0.12 * (1 - p), THREE.MathUtils.lerp(2.2, 0.72, p * p), 0);
      child.rotation.x = localT * 7;
      child.scale.setScalar(0.55 * (1 - p * 0.35));
    });
  });

  return (
    <group ref={groupRef}>
      {fruits.slice(0, 3).map((ft, idx) => (
        <group key={idx} visible={false}>
          <Fruit3D fruitType={ft} position={[0, 0, 0]} />
        </group>
      ))}
    </group>
  );
};

/** Salpicadura de espuma y gotas de jugo estilo caricatura al completar una bebida */
const BlenderSplash3D: React.FC<{ color: string; foamColor: string; triggeredAt: number }> = ({
  color,
  foamColor,
  triggeredAt,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = (performance.now() - triggeredAt) / 1000;
    const duration = 1.05;
    if (elapsed >= duration) {
      groupRef.current.visible = false;
      return;
    }
    groupRef.current.visible = true;
    const p = elapsed / duration;
    groupRef.current.children.forEach((child, idx) => {
      const angle = (idx / 8) * Math.PI * 2;
      const speed = 0.75 + (idx % 3) * 0.28;
      const dist = p * speed;
      const height = 1.2 + Math.sin(p * Math.PI) * (0.85 + (idx % 2) * 0.35) - p * p * 0.35;
      child.position.set(Math.cos(angle) * dist, height, Math.sin(angle) * dist);
      child.scale.setScalar(Math.max(0.01, (1 - p * 0.85) * (idx % 2 === 0 ? 1.15 : 0.85)));
      child.rotation.z = elapsed * 5 + idx;
    });
  });

  return (
    <group ref={groupRef}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <mesh key={i}>
          {i % 2 === 0 ? (
            <dodecahedronGeometry args={[0.14, 0]} />
          ) : (
            <coneGeometry args={[0.08, 0.2, 5]} />
          )}
          <meshStandardMaterial
            color={i % 2 === 0 ? foamColor : color}
            emissive={color}
            emissiveIntensity={0.35}
            flatShading
          />
          <Edges threshold={12} color={INK} />
        </mesh>
      ))}
    </group>
  );
};

interface Blender3DProps {
  position: [number, number, number];
  drinkType: DrinkType | null;
  jobFruits: string[];
  turnsRemaining: number;
  completedCount: number;
  lastCompletedDrinkType: DrinkType | null;
  isPaused: boolean;
  isBlocked: boolean;
  hasPesticide: boolean;
  isActiveTurn: boolean;
  isDangerClose: boolean;
}

/** Licuadora reactiva con frutas cayendo, líquido girando, burbujas, salpicadura, chispas y domo de Pesticida */
const Blender3D: React.FC<Blender3DProps> = ({
  position,
  drinkType,
  jobFruits,
  turnsRemaining,
  completedCount,
  lastCompletedDrinkType,
  isPaused,
  isBlocked,
  hasPesticide,
  isActiveTurn,
  isDangerClose,
}) => {
  const glb = useOptionalGlbModel('licuadora');
  const shakeRef = useRef<THREE.Group>(null);
  const pitcherRef = useRef<THREE.Group>(null);
  const liquidRef = useRef<THREE.Mesh>(null);

  const prevDrinkRef = useRef<DrinkType | null>(drinkType);
  const prevCompletedRef = useRef<number>(completedCount);
  const [dropAnim, setDropAnim] = useState<{ fruits: string[]; at: number } | null>(null);
  const [splashAnim, setSplashAnim] = useState<{ color: string; foam: string; at: number } | null>(
    null,
  );

  // Detectar inicio de nueva bebida -> frutas 3D caen al vaso
  useEffect(() => {
    if (drinkType && prevDrinkRef.current === null) {
      const at = performance.now();
      setDropAnim({ fruits: jobFruits.length > 0 ? jobFruits : ['fresa', 'mango', 'naranja'], at });
      const timer = window.setTimeout(() => setDropAnim(null), 950);
      prevDrinkRef.current = drinkType;
      return () => window.clearTimeout(timer);
    }
    prevDrinkRef.current = drinkType;
    return undefined;
  }, [drinkType, jobFruits]);

  // Detectar bebida completada -> salpicadura de espuma y gotas de jugo
  useEffect(() => {
    if (completedCount > prevCompletedRef.current) {
      const palette = DRINK_COLORS[lastCompletedDrinkType ?? 'agua_fruta'];
      setSplashAnim({ color: palette.main, foam: palette.foam, at: performance.now() });
      const timer = window.setTimeout(() => setSplashAnim(null), 1150);
      prevCompletedRef.current = completedCount;
      return () => window.clearTimeout(timer);
    }
    prevCompletedRef.current = completedCount;
    return undefined;
  }, [completedCount, lastCompletedDrinkType]);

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

    if (pitcherRef.current && isBlending && !isElectrified) {
      pitcherRef.current.rotation.y += delta * 2.6;
    }

    if (liquidRef.current && isBlending && !isElectrified) {
      liquidRef.current.rotation.y -= delta * 5.2;
      liquidRef.current.scale.y = 1 + Math.sin(t * 11) * 0.08;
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
          <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.34, 0.42, 0.44, 7]} />
            <meshStandardMaterial
              color={isActiveTurn ? '#d97706' : '#9a5b2c'}
              roughness={0.58}
              flatShading
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          <mesh position={[0, 0.22, 0.37]}>
            <boxGeometry args={[0.14, 0.12, 0.06]} />
            <meshStandardMaterial
              color={isElectrified ? '#38bdf8' : isBlending ? '#22c55e' : '#fbbf24'}
              emissive={isElectrified ? '#0284c7' : isBlending ? '#16a34a' : '#000000'}
              emissiveIntensity={0.85}
            />
            <Edges threshold={15} color={INK} />
          </mesh>

          <group ref={pitcherRef}>
            <mesh position={[0, 0.78, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.28, 0.72, 7]} />
              <meshStandardMaterial
                color="#e0f2fe"
                transparent
                opacity={0.44}
                roughness={0.18}
                flatShading
              />
              <Edges threshold={15} color={INK} />
            </mesh>

            {isBlending && drinkPalette && (
              <mesh ref={liquidRef} position={[0, 0.68, 0]}>
                <cylinderGeometry args={[0.31, 0.24, 0.5, 7]} />
                <meshStandardMaterial
                  color={isElectrified ? '#38bdf8' : drinkPalette.main}
                  emissive={isElectrified ? '#0ea5e9' : drinkPalette.glow}
                  emissiveIntensity={isElectrified ? 0.5 : 0.78}
                  flatShading
                />
              </mesh>
            )}

            <mesh position={[0, 1.18, 0]} castShadow>
              <cylinderGeometry args={[0.35, 0.4, 0.12, 7]} />
              <meshStandardMaterial color="#4a2b16" roughness={0.68} flatShading />
              <Edges threshold={15} color={INK} />
            </mesh>
          </group>
        </>
      )}

      {/* Burbujas grandes caricatura subiendo dentro del vaso */}
      {isBlending && drinkPalette && !isElectrified && (
        <BlenderBubbles3D color={drinkPalette.foam} active />
      )}

      {/* Frutas cayendo al vaso al iniciar bebida */}
      {dropAnim && <BlenderFruitDrop3D fruits={dropAnim.fruits} startedAt={dropAnim.at} />}

      {/* Salpicadura de espuma y gotas de jugo al completarse */}
      {splashAnim && (
        <BlenderSplash3D
          color={splashAnim.color}
          foamColor={splashAnim.foam}
          triggeredAt={splashAnim.at}
        />
      )}

      {isBlending && drinkPalette && (
        <group position={[0, 0.06, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.48, 0.58, 24]} />
            <meshBasicMaterial color="#1f2937" side={THREE.DoubleSide} transparent opacity={0.55} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <ringGeometry args={[0.48, 0.58, 24, 1, 0, Math.PI * 2 * completedRatio]} />
            <meshBasicMaterial
              color={isElectrified ? '#38bdf8' : drinkPalette.glow}
              side={THREE.DoubleSide}
            />
          </mesh>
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
                  emissiveIntensity={1.1}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {isElectrified && <ElectricSparks3D />}
      {hasPesticide && <PesticideDome3D />}

      {isDangerClose && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.62, 0.76, 20]} />
          <meshBasicMaterial color="#f43f5e" side={THREE.DoubleSide} transparent opacity={0.92} />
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
  const emissiveIntensity = isMega ? 0.5 : 0.05;

  const renderProceduralFruit = () => {
    switch (baseFruit) {
      case 'ciruela':
        return (
          <group>
            <mesh scale={[0.92, 1.12, 0.92]} castShadow>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#9333ea"
                emissive={isMega ? '#c084fc' : '#3b0764'}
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
            <mesh castShadow>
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
            <mesh scale={[1.05, 0.92, 1.05]} castShadow>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#ef4444"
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
            <mesh scale={[1.18, 0.85, 0.88]} castShadow>
              <dodecahedronGeometry args={[0.23, 0]} />
              <meshStandardMaterial
                color="#96693a"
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
              <mesh key={idx} position={[x, y, z]} castShadow>
                <icosahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial
                  color="#a855f7"
                  emissive={isMega ? '#d8b4fe' : '#3b0764'}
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
            <mesh scale={[0.85, 1.32, 0.85]} rotation={[0, 0, 0.25]} castShadow>
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial
                color="#fbbf24"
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
            <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.04, 0]} castShadow>
              <coneGeometry args={[0.22, 0.38, 6]} />
              <meshStandardMaterial
                color="#f43f5e"
                emissive={isMega ? '#fda4af' : '#7f1d1d'}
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
            <mesh castShadow>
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
  weather: WeatherMode;
}

interface BurstVfx3D {
  id: number;
  kind: 'smoke' | 'sonar';
  position: [number, number, number];
  spawnedAt: number;
}

const TableSceneContent: React.FC<TableSceneContentProps> = ({ state, weather }) => {
  const bots = state.players.filter((p) => p.isBot);
  const activePlayerId = state.players[state.currentPlayerIndex]?.id;

  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [bonusFlashTrigger, setBonusFlashTrigger] = useState(0);
  const [fallingFruits, setFallingFruits] = useState<FallingFruitItem[]>([]);
  const [burstVfx, setBurstVfx] = useState<BurstVfx3D[]>([]);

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

  useEffect(() => {
    if (state.roundNumber !== prevRoundRef.current) {
      prevRoundRef.current = state.roundNumber;
      setShakeTrigger((v) => v + 1);
      spawnFallingFruits(2, false);
    }
  }, [state.roundNumber]);

  useEffect(() => {
    if (state.log.length === 0) return;
    const lastId = lastProcessedLogIdRef.current;
    const lastIndex = lastId ? state.log.findIndex((e) => e.id === lastId) : state.log.length - 1;
    const newEntries = lastIndex >= 0 ? state.log.slice(lastIndex + 1) : state.log.slice(-2);
    lastProcessedLogIdRef.current = state.log[state.log.length - 1].id;

    if (newEntries.length === 0) return;

    let shouldShake = false;
    let bonusCount = 0;
    const newBursts: BurstVfx3D[] = [];
    const now = performance.now();

    const getPlayerPosById = (playerId: string | undefined): [number, number, number] => {
      const p = state.players.find((pl) => pl.id === playerId) ?? state.players[0];
      const bIdx = bots.findIndex((b) => b.id === p.id);
      return getPlayerAreaLayout(p, bIdx, bots.length).blenderPos;
    };

    for (const entry of newEntries) {
      const msg = entry.message.toLowerCase();
      const isFertilizerOrCompost = msg.includes('abono') || msg.includes('fertilizante');

      if (isFertilizerOrCompost) {
        const bonusMatch = entry.message.match(/\+(\d+)/);
        const parsed = bonusMatch ? Number.parseInt(bonusMatch[1], 10) : 2;
        bonusCount = Math.max(bonusCount, Number.isFinite(parsed) && parsed > 0 ? parsed : 2);
      } else if (entry.category === 'draw' || (msg.includes('roba') && msg.includes('fruta'))) {
        shouldShake = true;
      }

      if (msg.includes('moho') || msg.includes('plaga') || msg.includes('mosca')) {
        const target = state.players.find(
          (pl) => pl.id !== entry.actorId && entry.message.includes(pl.name),
        );
        newBursts.push({
          id: fallIdCounterRef.current++,
          kind: 'smoke',
          position: getPlayerPosById(target?.id ?? entry.actorId),
          spawnedAt: now,
        });
      }

      if (msg.includes('ecolocalización') || msg.includes('ecolocalizacion')) {
        newBursts.push({
          id: fallIdCounterRef.current++,
          kind: 'sonar',
          position: getPlayerPosById(entry.actorId),
          spawnedAt: now,
        });
      }
    }

    if (newBursts.length > 0) {
      setBurstVfx((prev) => [...prev.slice(-4), ...newBursts]);
      const ids = new Set(newBursts.map((b) => b.id));
      window.setTimeout(() => {
        setBurstVfx((prev) => prev.filter((b) => !ids.has(b.id)));
      }, 1850);
    }

    if (bonusCount > 0) {
      setBonusFlashTrigger((v) => v + 1);
      spawnFallingFruits(bonusCount, true);
    } else if (shouldShake) {
      setShakeTrigger((v) => v + 1);
      spawnFallingFruits(1, false);
    }
  }, [state.log, state.players, bots]);

  const handleFallingFruitDone = (id: number) => {
    setFallingFruits((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <>
      <FixedTiltedCamera />
      <DynamicSkyAndLights weather={weather} />
      <StylizedSun3D weather={weather} />
      <CartoonClouds3D weather={weather} />
      <StormRain3D active={weather === 'storm'} />
      <HeatHaze3D active={weather === 'heatwave'} />

      <MeadowHills3D />
      <WarmWoodTable />
      <MagicTree3D shakeTrigger={shakeTrigger} bonusFlashTrigger={bonusFlashTrigger} />

      {fallingFruits.map((item) => (
        <FallingFruitMesh key={item.id} item={item} onDone={handleFallingFruitDone} />
      ))}

      {/* VFX caricatura transitorios: nubes de humo y ondas de sonar rojas */}
      {burstVfx.map((vfx) =>
        vfx.kind === 'smoke' ? (
          <CartoonSmokePuffs3D key={vfx.id} position={vfx.position} spawnedAt={vfx.spawnedAt} />
        ) : (
          <RedSonarWaves3D key={vfx.id} position={vfx.position} spawnedAt={vfx.spawnedAt} />
        ),
      )}

      {state.players.map((player) => {
        const botIdx = bots.findIndex((b) => b.id === player.id);
        const layout = getPlayerAreaLayout(player, botIdx, bots.length);
        const visibleFruits = player.tableFruits.slice(0, 8);
        const job = player.blender.inProgress;
        const isBlind = player.hand.some((c) => c.hiddenForOwner);
        const lastCompleted =
          player.completedDrinks.length > 0
            ? player.completedDrinks[player.completedDrinks.length - 1].type
            : null;

        const isDanger =
          !state.winnerId &&
          (player.completedDrinks.reduce((acc, d) => acc + d.points, 0) >= 2 ||
            job?.drink === 'pulpa_fruta');

        return (
          <group key={player.id}>
            <Blender3D
              position={layout.blenderPos}
              drinkType={job ? job.drink : null}
              jobFruits={job ? job.fruits.map((f) => f.type) : []}
              turnsRemaining={job ? job.turnsRemaining : 0}
              completedCount={player.completedDrinks.length}
              lastCompletedDrinkType={lastCompleted}
              isPaused={player.blender.isPaused}
              isBlocked={player.blender.isBlockedFromStarting}
              hasPesticide={player.hasPesticide}
              isActiveTurn={activePlayerId === player.id}
              isDangerClose={isDanger}
            />

            {/* Espirales/estrellas giratorias si el jugador sufre Rata Ciega */}
            {isBlind && <DizzyStars3D position={layout.blenderPos} />}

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
  const [timedWeather, setTimedWeather] = useState<WeatherMode | null>(null);
  const lastWeatherLogIdRef = useRef<string | null>(
    state.log.length > 0 ? state.log[state.log.length - 1].id : null,
  );

  // Escuchar cartas de clima en state.log para disparar transiciones suaves
  useEffect(() => {
    if (state.log.length === 0) return;
    const lastId = lastWeatherLogIdRef.current;
    const lastIdx = lastId ? state.log.findIndex((e) => e.id === lastId) : state.log.length - 1;
    const newEntries = lastIdx >= 0 ? state.log.slice(lastIdx + 1) : [];
    lastWeatherLogIdRef.current = state.log[state.log.length - 1].id;

    let detected: WeatherMode | null = null;
    for (const entry of newEntries) {
      const msg = entry.message.toLowerCase();
      if (msg.includes('tormenta eléctrica') || msg.includes('tormenta electrica')) {
        detected = 'storm';
      } else if (msg.includes('golpe de calor')) {
        detected = 'heatwave';
      }
    }

    if (detected) {
      setTimedWeather(detected);
      const timer = window.setTimeout(() => setTimedWeather(null), 5500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.log]);

  // Combinar estado en vivo (prompts / pausas activas) con el pulso temporal del clima
  const activeWeather: WeatherMode = useMemo(() => {
    if (
      state.pendingPrompt?.kind === 'HEATWAVE_DECISION' ||
      state.pendingPrompt?.kind === 'REACTION_JUICE_SHIELD'
    ) {
      return 'heatwave';
    }
    if (state.pendingPrompt?.kind === 'REACTION_BATTERY') {
      return 'storm';
    }
    if (timedWeather) return timedWeather;

    const anyStormPaused = state.players.some(
      (p) => p.blender.isPaused || p.blender.isBlockedFromStarting,
    );
    if (anyStormPaused) return 'storm';

    return 'sunny';
  }, [state.pendingPrompt, state.players, timedWeather]);

  return (
    <WebGLErrorBoundary>
      <div
        className="fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
        data-scene-mode="3d"
        data-weather={activeWeather}
      >
        <Canvas
          dpr={[1, 1.5]}
          shadows
          gl={{ antialias: true, powerPreference: 'low-power' }}
          camera={{ position: [0, 5.7, 9.5], fov: 40, near: 0.1, far: 65 }}
        >
          <TableSceneContent state={state} weather={activeWeather} />
        </Canvas>

        {/* Bruma cálida sutil en pantalla durante Golpe de Calor */}
        {activeWeather === 'heatwave' && (
          <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-orange-500/18 via-amber-400/8 to-transparent transition-opacity duration-500" />
        )}
      </div>
    </WebGLErrorBoundary>
  );
};
