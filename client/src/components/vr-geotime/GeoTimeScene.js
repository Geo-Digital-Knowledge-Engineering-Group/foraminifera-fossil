import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { VRButton } from "three/addons/webxr/VRButton.js";

const SCENE_PALETTES = {
  cambrian: { sky: "#a9e3ed", ground: "#246d72", accent: "#56b9a2", distant: "#246c86" },
  carboniferous: { sky: "#d0e7ce", ground: "#405f49", accent: "#71924f", distant: "#375d56" },
  jurassic: { sky: "#b9dbe5", ground: "#52704a", accent: "#78a35b", distant: "#537b78" },
  quaternary: { sky: "#c7e4f1", ground: "#d6e5e8", accent: "#83c6df", distant: "#8bb6ce" },
};

function XRButtonSlot({ target }) {
  const { gl } = useThree();

  useEffect(() => {
    gl.xr.enabled = true;
    const button = VRButton.createButton(gl, {
      optionalFeatures: ["local-floor", "bounded-floor"],
    });
    target.current?.replaceChildren(button);
    return () => {
      button.remove();
      target.current?.replaceChildren();
    };
  }, [gl, target]);

  return null;
}

function Plant({ position, height = 2, color, type = "fern" }) {
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.1, height, 7]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      {type === "fern" ? (
        [-1, 0, 1].map((side) => (
          <mesh key={side} position={[side * 0.27, height * 0.68, 0]} rotation={[0, 0, side * -0.5]}>
            <sphereGeometry args={[0.35, 7, 5]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
        ))
      ) : (
        <mesh position={[0, height + 0.35, 0]}>
          <coneGeometry args={[0.62, 1.15, 7]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function Trilobite({ position, color }) {
  return (
    <group position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <sphereGeometry args={[0.45, 12, 8]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      {[-0.36, -0.12, 0.12, 0.36].map((offset) => (
        <mesh key={offset} position={[0, offset, 0.08]} scale={[0.68, 0.18, 0.18]}>
          <sphereGeometry args={[0.45, 10, 7]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
      ))}
    </group>
  );
}

function Dinosaur({ position }) {
  return (
    <group position={position} scale={1.65}>
      <mesh position={[0, 1.1, 0]} scale={[1.25, 0.62, 0.58]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshStandardMaterial color="#64834f" roughness={0.85} />
      </mesh>
      <mesh position={[0.72, 1.9, 0]} rotation={[0, 0, -0.36]}>
        <cylinderGeometry args={[0.24, 0.34, 1.25, 8]} />
        <meshStandardMaterial color="#64834f" roughness={0.85} />
      </mesh>
      <mesh position={[1.12, 2.55, 0]} scale={[0.44, 0.3, 0.34]}>
        <sphereGeometry args={[1, 10, 7]} />
        <meshStandardMaterial color="#76945c" roughness={0.85} />
      </mesh>
      <mesh position={[1.35, 2.63, 0.26]}>
        <sphereGeometry args={[0.055, 8, 6]} />
        <meshStandardMaterial color="#152d28" roughness={0.5} />
      </mesh>
      <mesh position={[-1.26, 1.34, 0]} rotation={[0, 0, 0.36]} scale={[0.95, 0.13, 0.15]}>
        <coneGeometry args={[0.8, 1.6, 7]} />
        <meshStandardMaterial color="#526f43" roughness={0.85} />
      </mesh>
      {[-0.7, 0.66].flatMap((x) => [-0.3, 0.3].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 0.47, z]} rotation={[0, 0, x < 0 ? 0.12 : -0.12]}>
          <cylinderGeometry args={[0.13, 0.17, 0.92, 7]} />
          <meshStandardMaterial color="#526f43" roughness={0.85} />
        </mesh>
      )))}
    </group>
  );
}

function Mammoth({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.45, 0]} scale={[1.15, 0.88, 0.72]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshStandardMaterial color="#8c7862" roughness={0.95} />
      </mesh>
      <mesh position={[0.92, 1.55, 0]} scale={[0.5, 0.62, 0.48]}>
        <sphereGeometry args={[1, 10, 7]} />
        <meshStandardMaterial color="#8c7862" roughness={0.95} />
      </mesh>
      <mesh position={[1.18, 1.1, 0.3]} rotation={[0, 0, 0.25]}>
        <cylinderGeometry args={[0.025, 0.09, 0.8, 8]} />
        <meshStandardMaterial color="#eee0bf" roughness={0.65} />
      </mesh>
      {[-0.7, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.48, 0]}>
          <cylinderGeometry args={[0.15, 0.18, 0.92, 7]} />
          <meshStandardMaterial color="#786953" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Rocks({ color, positions }) {
  return positions.map(([x, y, z, size], index) => (
    <mesh key={index} position={[x, y, z]} scale={[size * 1.25, size, size]} rotation={[0.2 * index, 0.3 * index, 0]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  ));
}

function SceneWorld({ sceneId }) {
  const palette = SCENE_PALETTES[sceneId];
  const underwater = sceneId === "cambrian";
  const snowy = sceneId === "quaternary";
  const plants = sceneId === "carboniferous"
    ? [[-5, 0, -2, 3.2], [-3, 0, 3, 4], [4, 0, -3, 3.6], [6, 0, 2, 2.8], [0, 0, -5, 3.4]]
    : [[-5, 0, -2, 2.8], [-3, 0, 3, 3.5], [4, 0, -3, 3], [6, 0, 2, 2.5], [0, 0, -5, 3.2]];

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.sky, 18, 42]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 12, 7]} intensity={2} castShadow />
      <hemisphereLight args={["#e8f7ff", palette.ground, 0.7]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} receiveShadow>
        <planeGeometry args={[70, 70, 1, 1]} />
        <meshStandardMaterial color={palette.ground} roughness={underwater ? 0.38 : 0.96} />
      </mesh>

      <Rocks
        color={snowy ? "#eef7f7" : underwater ? "#438e8d" : "#786d59"}
        positions={[
          [-7, 0.35, -4, 1.3], [-5, 0.25, 4, 0.8], [7, 0.3, -5, 1.1],
          [6, 0.35, 4, 1.4], [-1, 0.18, -7, 0.8], [2, 0.2, 6, 0.75],
        ]}
      />

      {underwater && (
        <>
          {plants.slice(0, 4).map(([x, y, z, height], index) => (
            <Plant key={index} position={[x, y, z]} height={height} color={index % 2 ? "#50a88a" : "#80b85c"} />
          ))}
          <Trilobite position={[0, 0.44, 1]} color="#bd9b67" />
          <mesh position={[0, 5, -12]}>
            <sphereGeometry args={[3, 24, 16]} />
            <meshBasicMaterial color="#c0f1ee" transparent opacity={0.23} />
          </mesh>
        </>
      )}

      {sceneId === "carboniferous" && (
        <>
          {plants.map(([x, y, z, height], index) => (
            <Plant key={index} position={[x, y, z]} height={height} color={index % 2 ? "#547e49" : "#739052"} type="fern" />
          ))}
          {[-5, 1, 5].map((x) => (
            <mesh key={x} position={[x, 0.03, 1.7]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[1.05, 24]} />
              <meshStandardMaterial color="#294d47" roughness={0.3} />
            </mesh>
          ))}
        </>
      )}

      {sceneId === "jurassic" && (
        <>
          {plants.map(([x, y, z, height], index) => (
            <Plant key={index} position={[x, y, z]} height={height} color={index % 2 ? "#4f8152" : "#628f57"} type={index % 2 ? "fern" : "conifer"} />
          ))}
          <Dinosaur position={[-0.4, 0, 3.2]} />
        </>
      )}

      {snowy && (
        <>
          {[-6, -2, 3, 7].map((x, index) => (
            <mesh key={x} position={[x, 1.8 + (index % 2), -8 - (index % 3)]} rotation={[0, 0, index % 2 ? 0.16 : -0.12]}>
              <coneGeometry args={[2.8, 6 + (index % 2), 5]} />
              <meshStandardMaterial color={index % 2 ? "#9dcde0" : "#d9eff6"} roughness={0.82} />
            </mesh>
          ))}
          <Mammoth position={[-0.5, 0, 1.8]} />
        </>
      )}

      {!underwater && !snowy && (
        <>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 11, 1.8, -9]} rotation={[0, 0, side * -0.18]}>
              <coneGeometry args={[5, 5, 5]} />
              <meshStandardMaterial color={palette.distant} roughness={1} />
            </mesh>
          ))}
        </>
      )}
    </>
  );
}

export default function GeoTimeScene({ sceneId, buttonTarget, fallbackLabel }) {
  return (
    <Canvas
      camera={{ position: [10, 8, 13], fov: 43 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      fallback={<div className="vr-geotime-canvas-fallback">{fallbackLabel}</div>}
    >
      <SceneWorld sceneId={sceneId} />
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2.08} minDistance={6} maxDistance={25} />
      <XRButtonSlot target={buttonTarget} />
    </Canvas>
  );
}
