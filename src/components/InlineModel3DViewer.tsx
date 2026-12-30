import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OBJExporter } from "three/addons/exporters/OBJExporter.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";
import { Box, Download, ExternalLink, Grid3X3, RotateCcw, Sun } from "lucide-react";
import type { CreationItem, Model3DSpec, StudioEnvironmentId } from "../types";
import { createPbrTextureCache, createSignTexture } from "../lib/pbrTextures";
import { createPartGeometry } from "../lib/studioGeometry";
import { buildStudioEnvironment, type EnvironmentHandle } from "../lib/studioEnvironments";
import { HOUSE_PRESETS } from "../lib/houseBuilder";
import { FloorPlan2D } from "./FloorPlan2D";

interface InlineModel3DViewerProps {
  spec: Model3DSpec;
  creation: CreationItem;
  isArchitecture: boolean;
  onOpenInStudio?: (creation: CreationItem) => void;
}

type LightMode = "showroom" | "daylight" | "sunset" | "night";

const LIGHT_MODES: Record<
  LightMode,
  {
    bg: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    keyColor: string;
    keyIntensity: number;
    rimColor: string;
    rimIntensity: number;
    exposure: number;
  }
> = {
  showroom: {
    bg: "#101727",
    hemiSky: "#e6f0ff",
    hemiGround: "#1e293b",
    hemiIntensity: 1.15,
    keyColor: "#fff8ee",
    keyIntensity: 2.6,
    rimColor: "#7dd3fc",
    rimIntensity: 1.35,
    exposure: 1.15,
  },
  daylight: {
    bg: "#b9d7f5",
    hemiSky: "#eef6ff",
    hemiGround: "#5a7254",
    hemiIntensity: 1.35,
    keyColor: "#fff7e8",
    keyIntensity: 2.75,
    rimColor: "#93c5fd",
    rimIntensity: 0.8,
    exposure: 1.05,
  },
  sunset: {
    bg: "#261d3a",
    hemiSky: "#f9b489",
    hemiGround: "#1f2238",
    hemiIntensity: 0.85,
    keyColor: "#ff9b57",
    keyIntensity: 2.85,
    rimColor: "#7c93ff",
    rimIntensity: 1.1,
    exposure: 1.15,
  },
  night: {
    bg: "#050916",
    hemiSky: "#5f7db8",
    hemiGround: "#0a0f1c",
    hemiIntensity: 0.5,
    keyColor: "#a5c4ff",
    keyIntensity: 1.25,
    rimColor: "#8b5cf6",
    rimIntensity: 0.95,
    exposure: 1.18,
  },
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function InlineModel3DViewer({
  spec,
  creation,
  isArchitecture,
  onOpenInStudio,
}: InlineModel3DViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const defaultViewRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 }>({
    pos: new THREE.Vector3(8, 5, 9),
    target: new THREE.Vector3(0, 1.5, 0),
  });

  const [lightMode, setLightMode] = useState<LightMode>(isArchitecture ? "daylight" : "showroom");
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [glError, setGlError] = useState(false);

  const safeSlug = useMemo(
    () => (spec.title || "orbis-3d").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "orbis-3d",
    [spec.title]
  );

  const floorPlanConfig = useMemo(() => {
    const base = HOUSE_PRESETS[2]?.config ?? HOUSE_PRESETS[0].config;
    return {
      ...base,
      name: spec.title,
      hasPool: /pool/i.test(creation.prompt + " " + (spec.description || "")),
      hasGarage: /garage|parking/i.test(creation.prompt + " " + (spec.description || "")),
      hasBalcony: /balcony|terrace/i.test(creation.prompt + " " + (spec.description || "")) || true,
    };
  }, [spec.title, spec.description, creation.prompt]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || showFloorPlan) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: "default",
      });
    } catch {
      setGlError(true);
      return;
    }

    const w = container.clientWidth || 560;
    const h = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    rendererRef.current = renderer;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const light = LIGHT_MODES[lightMode];
    renderer.toneMappingExposure = light.exposure;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(light.bg);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 220);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.495;
    controlsRef.current = controls;

    // Lights
    const hemi = new THREE.HemisphereLight(light.hemiSky, light.hemiGround, light.hemiIntensity);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(light.keyColor, light.keyIntensity);
    key.position.set(11, 14, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 48;
    const d = 14;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(light.rimColor, light.rimIntensity);
    rim.position.set(-10, 7, -10);
    scene.add(rim);

    // Environment backdrop
    const envId: StudioEnvironmentId = spec.environment ?? (isArchitecture ? "architect_desk" : "studio");
    let envHandle: EnvironmentHandle | null = null;
    try {
      envHandle = buildStudioEnvironment(envId, { modelRadius: 6 });
      scene.add(envHandle.group);
      if (lightMode === "showroom" && !envHandle.isLightBackdrop) {
        scene.background = new THREE.Color(envHandle.bgColor);
      }
    } catch {
      // keep clean background color
    }

    // Build PBR model parts
    const texCache = createPbrTextureCache(renderer.capabilities.getMaxAnisotropy());
    const modelGroup = new THREE.Group();
    modelGroup.name = safeSlug;
    modelGroupRef.current = modelGroup;

    const animEntries: Array<{ mesh: THREE.Mesh; anim: string; baseY: number; baseRotY: number; baseRotX: number }> = [];

    for (const part of spec.parts) {
      const geo = createPartGeometry(part);
      const matTag = part.material || "default";
      const isGlass = matTag === "glass" || (part.opacity !== undefined && part.opacity < 0.85 && matTag === "default");

      let mat: THREE.Material;
      if (part.signText) {
        const signTex = createSignTexture(part.signText, part.signSubtext, {
          bgColor: part.color || "#1f242c",
          icon: part.signIcon,
        });
        mat = new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.42,
          metalness: 0.15,
        });
      } else if (isGlass) {
        mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(part.color || "#93c5fd"),
          metalness: 0.08,
          roughness: 0.06,
          transmission: 0.35,
          transparent: true,
          opacity: part.opacity ?? 0.32,
          ior: 1.48,
          reflectivity: 0.8,
        });
      } else {
        const texSet = texCache.get(matTag);
        mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(part.color || "#64748b"),
          metalness: part.metalness ?? 0.3,
          roughness: part.roughness ?? 0.45,
          clearcoat: part.clearcoat ?? (matTag === "car_paint" ? 0.9 : 0),
          clearcoatRoughness: matTag === "car_paint" ? 0.08 : 0.2,
          map: texSet?.map ?? null,
          bumpMap: texSet?.bumpMap ?? null,
          bumpScale: texSet?.bumpScale ?? 0.015,
          emissive: part.emissive ? new THREE.Color(part.emissive) : new THREE.Color("#000000"),
          emissiveIntensity: part.emissiveIntensity ?? 0,
          transparent: (part.opacity ?? 1) < 0.99,
          opacity: part.opacity ?? 1,
        });
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = part.name;
      mesh.position.set(part.position[0], part.position[1], part.position[2]);
      mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
      mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
      mesh.castShadow = !isGlass;
      mesh.receiveShadow = true;
      modelGroup.add(mesh);

      if (part.animation && part.animation !== "none") {
        animEntries.push({
          mesh,
          anim: part.animation,
          baseY: part.position[1],
          baseRotY: part.rotation[1],
          baseRotX: part.rotation[0],
        });
      }
    }

    scene.add(modelGroup);

    // Auto-frame camera neatly around bounding box
    const box = new THREE.Box3().setFromObject(modelGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 2);
    const dist = maxDim * 1.48;
    const camPos = new THREE.Vector3(center.x + dist * 0.78, center.y + dist * 0.45, center.z + dist * 0.85);
    camera.position.copy(camPos);
    controls.target.copy(center);
    controls.update();
    defaultViewRef.current = { pos: camPos.clone(), target: center.clone() };

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 560;
      const nh = container.clientHeight || 340;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      for (const a of animEntries) {
        if (a.anim === "spin_y") a.mesh.rotation.y = a.baseRotY + t * 0.9;
        else if (a.anim === "spin_x") a.mesh.rotation.x = a.baseRotX + t * 1.1;
        else if (a.anim === "bob") a.mesh.position.y = a.baseY + Math.sin(t * 2.2) * 0.08;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      envHandle?.dispose();
      envTarget.dispose();
      pmrem.dispose();
      modelGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      texCache.dispose();
      renderer.dispose();
      rendererRef.current = null;
      modelGroupRef.current = null;
    };
  }, [spec, lightMode, isArchitecture, safeSlug, showFloorPlan]);

  const handleResetView = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(defaultViewRef.current.pos);
    controlsRef.current.target.copy(defaultViewRef.current.target);
    controlsRef.current.update();
  };

  const handleExport = (format: "glb" | "obj" | "stl" | "png") => {
    if (format === "png") {
      const r = rendererRef.current;
      if (!r) return;
      r.domElement.toBlob((blob) => {
        if (blob) triggerBlobDownload(blob, `${safeSlug}.png`);
      });
      setExportStatus("PNG saved");
      setTimeout(() => setExportStatus(null), 1800);
      return;
    }

    const group = modelGroupRef.current;
    if (!group) return;

    if (format === "glb") {
      const exporter = new GLTFExporter();
      exporter.parse(
        group,
        (result) => {
          if (result instanceof ArrayBuffer) {
            triggerBlobDownload(new Blob([result], { type: "model/gltf-binary" }), `${safeSlug}.glb`);
            setExportStatus("GLB saved");
          } else {
            triggerBlobDownload(
              new Blob([JSON.stringify(result, null, 2)], { type: "model/gltf+json" }),
              `${safeSlug}.gltf`
            );
            setExportStatus("GLTF saved");
          }
          setTimeout(() => setExportStatus(null), 1800);
        },
        () => setExportStatus("Export failed"),
        { binary: true }
      );
      return;
    }

    if (format === "obj") {
      const exporter = new OBJExporter();
      const txt = exporter.parse(group);
      triggerBlobDownload(new Blob([txt], { type: "text/plain;charset=utf-8" }), `${safeSlug}.obj`);
      setExportStatus("OBJ saved");
      setTimeout(() => setExportStatus(null), 1800);
      return;
    }

    if (format === "stl") {
      const exporter = new STLExporter();
      const stl = exporter.parse(group, { binary: true });
      triggerBlobDownload(new Blob([stl], { type: "application/octet-stream" }), `${safeSlug}.stl`);
      setExportStatus("STL saved");
      setTimeout(() => setExportStatus(null), 1800);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#1d2842]">
        <div className="flex items-center gap-2 min-w-0">
          <Box className="w-4 h-4 text-blue-500 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {spec.title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Interactive 3D · {spec.parts.length} parts · Drag to rotate
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {isArchitecture && (
            <button
              type="button"
              onClick={() => setShowFloorPlan((v) => !v)}
              className={`h-7 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showFloorPlan
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
              }`}
            >
              <Grid3X3 className="w-3 h-3" />
              <span>{showFloorPlan ? "3D View" : "2D Plan"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setLightMode((m) =>
                m === "showroom" ? "daylight" : m === "daylight" ? "sunset" : m === "sunset" ? "night" : "showroom"
              )
            }
            title={`Lighting: ${lightMode}`}
            className="h-7 px-2 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer capitalize"
          >
            <Sun className="w-3 h-3" />
            <span>{lightMode}</span>
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Reset camera"
            className="h-7 w-7 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          {onOpenInStudio && (
            <button
              type="button"
              onClick={() => onOpenInStudio(creation)}
              className="h-7 px-2.5 rounded-md bg-blue-600/12 text-blue-700 dark:text-blue-300 hover:bg-blue-600/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Studio</span>
            </button>
          )}
        </div>
      </div>

      {showFloorPlan ? (
        <div className="p-3 max-h-[460px] overflow-y-auto bg-slate-50 dark:bg-[#060a14]">
          <FloorPlan2D config={floorPlanConfig} />
        </div>
      ) : glError ? (
        <div className="h-[260px] flex flex-col items-center justify-center text-xs text-slate-500 gap-2 p-4">
          <Box className="w-8 h-8 opacity-40" />
          <span>WebGL preview is unavailable in this browser window. Click Studio or export GLB/OBJ below.</span>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-[340px] sm:h-[380px] relative bg-[#101727]" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-slate-200 dark:border-[#1d2842] bg-slate-50/70 dark:bg-[#090f1d]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["glb", "obj", "stl", "png"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-[#243252] bg-white dark:bg-[#0b1120] hover:border-blue-500/60 text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>{fmt}</span>
            </button>
          ))}
        </div>
        {exportStatus && (
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            {exportStatus}
          </span>
        )}
      </div>
    </div>
  );
}
