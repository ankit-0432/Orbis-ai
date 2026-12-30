import * as THREE from "three";
import type { StudioEnvironmentId } from "../types";

export interface EnvironmentHandle {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  bgColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  recommendedLighting?: "showroom" | "studio" | "daylight" | "sunset" | "night";
  isLightBackdrop: boolean;
  dispose: () => void;
}

function makeSkyDome(topHex: string, midHex: string, bottomHex: string): THREE.Mesh {
  const geo = new THREE.SphereGeometry(95, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      midColor: { value: new THREE.Color(midHex) },
      bottomColor: { value: new THREE.Color(bottomHex) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = h >= 0.0
          ? mix(midColor, topColor, pow(clamp(h, 0.0, 1.0), 0.62))
          : mix(midColor, bottomColor, pow(clamp(-h * 2.2, 0.0, 1.0), 0.8));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "orbis_sky_dome";
  mesh.renderOrder = -10;
  return mesh;
}

function makeGroundPlane(
  size: number,
  colorHex: string,
  roughness: number,
  metalness = 0.02,
  receiveShadow = true
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness,
    metalness,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.02;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function buildStudioEnvironment(
  envId: StudioEnvironmentId,
  options?: { modelRadius?: number; isSoftware?: boolean }
): EnvironmentHandle {
  const group = new THREE.Group();
  group.name = `env_${envId}`;
  const isSoft = Boolean(options?.isSoftware);
  const radius = Math.max(4, options?.modelRadius ?? 6);

  let skyMesh: THREE.Mesh;
  let bgColor = "#101727";
  let fogColor = "#101727";
  let fogNear = 28;
  let fogFar = 82;
  let isLightBackdrop = false;
  let recommendedLighting: EnvironmentHandle["recommendedLighting"] = undefined;

  if (envId === "white_cyclorama") {
    bgColor = "#f1f5f9";
    fogColor = "#eef2f6";
    fogNear = 36;
    fogFar = 95;
    isLightBackdrop = true;
    recommendedLighting = "daylight";
    skyMesh = makeSkyDome("#dde6f2", "#f4f6fa", "#e2e8f0");
    group.add(skyMesh);

    const floor = makeGroundPlane(180, "#eef2f6", 0.88, 0.02, !isSoft);
    floor.position.y = -0.008;
    group.add(floor);

    // Subtle soft curved architectural studio wall behind the model
    const backdropGeo = new THREE.CylinderGeometry(42, 42, 28, 40, 1, true, Math.PI * 0.72, Math.PI * 1.56);
    const backdropMat = new THREE.MeshStandardMaterial({
      color: "#f8fafc",
      roughness: 0.94,
      metalness: 0,
      side: THREE.BackSide,
    });
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.position.y = 13.9;
    group.add(backdrop);
  } else if (envId === "architect_desk") {
    bgColor = "#e7e4de";
    fogColor = "#dedad2";
    fogNear = 34;
    fogFar = 88;
    isLightBackdrop = true;
    recommendedLighting = "daylight";
    skyMesh = makeSkyDome("#cbd5e1", "#e5e2dc", "#c7c3ba");
    group.add(skyMesh);

    // Marble/studio table top + subtle blueprint grid mat underneath plinth
    const desk = makeGroundPlane(160, "#dad5cc", 0.62, 0.06, !isSoft);
    desk.position.y = -0.015;
    group.add(desk);

    const matW = Math.max(20, radius * 3.1);
    const matD = Math.max(18, radius * 2.7);
    const matGeo = new THREE.BoxGeometry(matW, 0.018, matD);
    const matMesh = new THREE.Mesh(
      matGeo,
      new THREE.MeshStandardMaterial({ color: "#e8edf3", roughness: 0.85, metalness: 0.02 })
    );
    matMesh.position.y = -0.005;
    matMesh.receiveShadow = !isSoft;
    group.add(matMesh);

    // Blueprint accent sheet corners
    const sheetGeo = new THREE.PlaneGeometry(matW * 0.28, matD * 0.22);
    const sheetMat = new THREE.MeshStandardMaterial({ color: "#dce6f2", roughness: 0.9 });
    const s1 = new THREE.Mesh(sheetGeo, sheetMat);
    s1.rotation.set(-Math.PI / 2, 0, 0.08);
    s1.position.set(matW * 0.34, 0.006, matD * 0.32);
    group.add(s1);
    const s2 = new THREE.Mesh(sheetGeo, sheetMat);
    s2.rotation.set(-Math.PI / 2, 0, -0.11);
    s2.position.set(-matW * 0.34, 0.006, matD * 0.3);
    group.add(s2);

    // Architectural drafting studio lamp silhouette hint (far right background)
    const rimGeo = new THREE.BoxGeometry(0.14, 5.5, 0.14);
    const rimMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.6, roughness: 0.35 });
    const lampArm = new THREE.Mesh(rimGeo, rimMat);
    lampArm.position.set(matW * 0.56, 2.75, -matD * 0.42);
    group.add(lampArm);
  } else if (envId === "city_street") {
    bgColor = "#8fb4da";
    fogColor = "#c4d8ee";
    fogNear = 28;
    fogFar = 86;
    isLightBackdrop = true;
    recommendedLighting = "daylight";
    skyMesh = makeSkyDome("#3b73b9", "#b7d4ef", "#9aa5b1");
    group.add(skyMesh);

    const ground = makeGroundPlane(180, "#525c6a", 0.92, 0.04, !isSoft);
    ground.position.y = -0.025;
    group.add(ground);

    // Wide urban asphalt boulevard in front of model
    const roadGeo = new THREE.PlaneGeometry(140, 8.5);
    const roadMat = new THREE.MeshStandardMaterial({ color: "#2d3440", roughness: 0.9, metalness: 0.04 });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.012, Math.max(8, radius * 1.15));
    road.receiveShadow = !isSoft;
    group.add(road);

    // Distant minimalist architectural skyline ring (far enough never to clip model)
    const bMat = new THREE.MeshStandardMaterial({ color: "#9fb0c4", roughness: 0.85, metalness: 0.12 });
    const bMat2 = new THREE.MeshStandardMaterial({ color: "#7e92aa", roughness: 0.82, metalness: 0.18 });
    const citySlots: Array<[number, number, number, number, number]> = [
      [-28, -26, 7, 16, 6],
      [-18, -32, 9, 24, 7],
      [-6, -35, 8, 19, 8],
      [6, -34, 10, 29, 8],
      [18, -31, 8, 21, 7],
      [29, -24, 7, 15, 6],
      [-34, -10, 6, 13, 8],
      [34, -8, 6, 14, 9],
      [-30, -18, 6, 18, 6],
      [28, -16, 7, 17, 7],
      [0, -40, 12, 34, 8],
    ];
    citySlots.forEach(([x, z, w, h, d], idx) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const b = new THREE.Mesh(geo, idx % 2 === 0 ? bMat : bMat2);
      b.position.set(x, h / 2 - 0.03, z);
      group.add(b);
    });
  } else if (envId === "garden_day") {
    bgColor = "#a8d2f4";
    fogColor = "#cde6f8";
    fogNear = 30;
    fogFar = 88;
    isLightBackdrop = true;
    recommendedLighting = "daylight";
    skyMesh = makeSkyDome("#3c83cf", "#cbe6fb", "#95be8b");
    group.add(skyMesh);

    const lawn = makeGroundPlane(180, "#5c8c4c", 0.96, 0.0, !isSoft);
    lawn.position.y = -0.02;
    group.add(lawn);

    // Gentle distant rolling hills
    const hillMat1 = new THREE.MeshStandardMaterial({ color: "#4e7c44", roughness: 0.96 });
    const hillMat2 = new THREE.MeshStandardMaterial({ color: "#3f6a3b", roughness: 0.96 });
    const hills: Array<[number, number, number, number]> = [
      [-26, -34, 24, 7],
      [4, -40, 32, 9],
      [32, -32, 22, 6.5],
      [-40, -16, 20, 5.5],
      [42, -14, 20, 6],
    ];
    hills.forEach(([x, z, r, h], idx) => {
      const hGeo = new THREE.SphereGeometry(r, 20, 12);
      const hill = new THREE.Mesh(hGeo, idx % 2 === 0 ? hillMat1 : hillMat2);
      hill.scale.set(1.2, h / r, 0.85);
      hill.position.set(x, -h * 0.18, z);
      group.add(hill);
    });

    // Distant perimeter tree silhouettes
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#5c4230", roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: "#2f6636", roughness: 0.92 });
    const trees: Array<[number, number, number]> = [
      [-18, -16, 1.3],
      [-14, -22, 1.5],
      [17, -18, 1.4],
      [21, -11, 1.1],
      [-20, -4, 1.15],
      [15, -24, 1.6],
    ];
    trees.forEach(([x, z, s]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 1.8 * s, 8), trunkMat);
      trunk.position.set(x, 0.9 * s, z);
      group.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * s, 1), leafMat);
      crown.position.set(x, 2.35 * s, z);
      group.add(crown);
    });
  } else if (envId === "sunset_ridge") {
    bgColor = "#2e1f3f";
    fogColor = "#5a324e";
    fogNear = 28;
    fogFar = 86;
    recommendedLighting = "sunset";
    skyMesh = makeSkyDome("#1d1b45", "#c86d5c", "#311e33");
    group.add(skyMesh);

    const floor = makeGroundPlane(180, "#231d30", 0.86, 0.08, !isSoft);
    floor.position.y = -0.02;
    group.add(floor);

    // Distant mountain silhouettes catching twilight
    const mMat = new THREE.MeshStandardMaterial({ color: "#2b203b", roughness: 0.92 });
    const ridges: Array<[number, number, number, number]> = [
      [-28, -36, 16, 14],
      [-8, -42, 20, 19],
      [14, -38, 18, 16],
      [34, -32, 16, 13],
    ];
    ridges.forEach(([x, z, r, h]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mMat);
      cone.position.set(x, h / 2 - 0.5, z);
      cone.rotation.y = x * 0.1;
      group.add(cone);
    });

    // Subtle horizon glow sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 32),
      new THREE.MeshBasicMaterial({ color: "#ffb26b", transparent: true, opacity: 0.9 })
    );
    sunDisc.position.set(-22, 8, -62);
    group.add(sunDisc);
  } else if (envId === "ocean_horizon") {
    bgColor = "#6ea9dc";
    fogColor = "#9bc6e8";
    fogNear = 28;
    fogFar = 88;
    isLightBackdrop = true;
    recommendedLighting = "daylight";
    skyMesh = makeSkyDome("#2162a8", "#a8d2f2", "#1c5d85");
    group.add(skyMesh);

    const waterGeo = new THREE.PlaneGeometry(180, 180);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#0b6796"),
      roughness: 0.16,
      metalness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.09;
    water.receiveShadow = !isSoft;
    group.add(water);

    // Subtle floating coastal pier / deck beneath the model
    const deckRadius = Math.max(5.5, radius * 1.15);
    const deckGeo = new THREE.CylinderGeometry(deckRadius, deckRadius + 0.3, 0.2, 48);
    const deckMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.72, metalness: 0.08 });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.1;
    deck.receiveShadow = !isSoft;
    group.add(deck);
  } else {
    // Default dark studio showroom
    bgColor = "#0d1424";
    fogColor = "#0d1424";
    fogNear = 28;
    fogFar = 78;
    recommendedLighting = "showroom";
    skyMesh = makeSkyDome("#0b1224", "#18243d", "#070b14");
    group.add(skyMesh);

    const floor = makeGroundPlane(180, "#0d1424", 0.78, 0.2, !isSoft);
    floor.position.y = -0.055;
    group.add(floor);
  }

  return {
    group,
    skyMesh,
    bgColor,
    fogColor,
    fogNear,
    fogFar,
    recommendedLighting,
    isLightBackdrop,
    dispose: () => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    },
  };
}
