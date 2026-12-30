import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  AlertCircle,
  Check,
  Clock,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  CreationItem,
  Model3DPart,
  SearchHistoryItem,
  StudioEnvironmentId,
  Video2DSpec,
  Video3DScene,
  Video3DSpec,
} from "../types";
import { STUDIO_ENVIRONMENTS, VIDEO_3D_CATEGORIES } from "../types";
import { api } from "../lib/api";
import { createPbrTextureCache, createSignTexture } from "../lib/pbrTextures";
import { createPartGeometry } from "../lib/studioGeometry";
import { buildStudioEnvironment, type EnvironmentHandle } from "../lib/studioEnvironments";
import { HOUSE_PRESETS, buildHouseModelSpec } from "../lib/houseBuilder";
import { buildShowcaseModel } from "../lib/showcaseModels";
import { StudioAttachments } from "./StudioAttachments";

const STARTER_3D_VIDEO: Video3DSpec = (() => {
  const model = buildHouseModelSpec(HOUSE_PRESETS[0].config);
  return {
    title: "Terracotta Cantilever Townhouse — 3D Film",
    summary:
      "Cinematic 4-shot 3D architectural tour across cantilevered brick terraces, warm lit interiors, carport & streetscape.",
    aspectRatio: "16:9",
    environment: "architect_desk",
    model,
    scenes: [
      {
        title: "Hero Establishing Shot",
        caption: "4-story cantilevered terracotta brick townhouse on scale plinth",
        durationSec: 4.0,
        environment: "architect_desk",
        lighting: "daylight",
        motion: "orbit",
        camFrom: [16.5, 9.2, 17.5],
        camTo: [8.5, 7.6, 18.5],
        targetFrom: [0, 4.2, 0],
        targetTo: [0, 4.4, 0],
        fov: 38,
        explodeFrom: 0,
        explodeTo: 0,
      },
      {
        title: "Balcony & Mullion Detail",
        caption: "Warm glowing interiors behind dark steel window frames",
        durationSec: 3.8,
        environment: "white_cyclorama",
        lighting: "daylight",
        motion: "dolly",
        camFrom: [-12.5, 5.2, 14.0],
        camTo: [-15.2, 7.8, 7.2],
        targetFrom: [0, 4.0, 0.5],
        targetTo: [0, 5.1, 0],
        fov: 35,
        explodeFrom: 0,
        explodeTo: 0,
      },
      {
        title: "Structural Layer Reveal",
        caption: "Exploded architectural massing & planter terraces",
        durationSec: 4.2,
        environment: "studio",
        lighting: "showroom",
        motion: "reveal",
        camFrom: [14.5, 11.2, -13.5],
        camTo: [-12.5, 10.0, -14.5],
        targetFrom: [0, 4.2, 0],
        targetTo: [0, 4.4, 0],
        fov: 40,
        explodeFrom: 0,
        explodeTo: 0.36,
      },
      {
        title: "Twilight Finale Sweep",
        caption: "Warm evening lighting across every cantilevered level",
        durationSec: 4.0,
        environment: "sunset_ridge",
        lighting: "sunset",
        motion: "turntable",
        camFrom: [-13.5, 6.8, 15.5],
        camTo: [15.5, 8.2, 17.2],
        targetFrom: [0, 4.2, 0],
        targetTo: [0, 4.0, 0],
        fov: 38,
        explodeFrom: 0.25,
        explodeTo: 0,
      },
    ],
  };
})();

const QUICK_3D_VIDEO_PRESETS = [
  {
    label: "Kitchen Showroom Tour",
    category: "architecture",
    env: "sunset_ridge" as StudioEnvironmentId,
    prompt: "Modular Kitchen Showroom 50x50 ft dusk architectural tour with glowing signage and islands",
  },
  {
    label: "Luxury House 50×50",
    category: "architecture",
    env: "sunset_ridge" as StudioEnvironmentId,
    prompt: "Luxury Modern House 50x50 ft two-story villa with dark marble and timber fins",
  },
  {
    label: "Brick Townhouse Tour",
    category: "architecture",
    env: "architect_desk" as StudioEnvironmentId,
    prompt: "Terracotta cantilevered brick townhouse architectural tour with carport and planters",
  },
  {
    label: "Glass Villa Walkthrough",
    category: "architecture",
    env: "white_cyclorama" as StudioEnvironmentId,
    prompt: "Contemporary white stucco glass cutaway villa with furnished warm interiors",
  },
  {
    label: "Supercar Showcase",
    category: "showcase",
    env: "studio" as StudioEnvironmentId,
    prompt: "Gloss crimson red Ferrari-style mid-engine supercar dramatic showroom reveal",
  },
  {
    label: "Fighter Jet Flyby",
    category: "scifi",
    env: "sunset_ridge" as StudioEnvironmentId,
    prompt: "Stealth F-22 fighter jet twilight cinematic flyby with afterburners",
  },
  {
    label: "Guardian Mech Reveal",
    category: "scifi",
    env: "city_street" as StudioEnvironmentId,
    prompt: "Armored blue-slate sci-fi guardian mech robot cinematic turntable reveal",
  },
];

const LIGHTING_PRESET_MAP = {
  showroom: { hemiSky: "#e6f0ff", hemiGround: "#1e293b", hemiInt: 1.15, keyCol: "#fff8ee", keyInt: 2.75, keyPos: [10, 14, 11] as [number, number, number], rimCol: "#7dd3fc", rimInt: 1.35, exp: 1.14 },
  studio: { hemiSky: "#cfe0ff", hemiGround: "#1e293b", hemiInt: 0.95, keyCol: "#fff4e2", keyInt: 2.4, keyPos: [10, 14, 11] as [number, number, number], rimCol: "#60a5fa", rimInt: 1.2, exp: 1.1 },
  daylight: { hemiSky: "#eef6ff", hemiGround: "#667a62", hemiInt: 1.4, keyCol: "#fff8eb", keyInt: 2.8, keyPos: [13, 20, 11] as [number, number, number], rimCol: "#93c5fd", rimInt: 0.72, exp: 1.04 },
  sunset: { hemiSky: "#f8b489", hemiGround: "#22243a", hemiInt: 0.88, keyCol: "#ff9b57", keyInt: 2.95, keyPos: [-14, 7, 12] as [number, number, number], rimCol: "#7c93ff", rimInt: 1.15, exp: 1.15 },
  night: { hemiSky: "#5f7db8", hemiGround: "#0a0f1c", hemiInt: 0.5, keyCol: "#a5c4ff", keyInt: 1.3, keyPos: [9, 12, 8] as [number, number, number], rimCol: "#8b5cf6", rimInt: 0.95, exp: 1.18 },
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(String(gl.getParameter(param) ?? ""));
  } catch {
    return false;
  }
}

interface MeshEntry {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  explodeDir: THREE.Vector3;
  anim: string;
  baseRotY: number;
  baseRotX: number;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std?.map?.name === "orbis_sign_tex") std.map.dispose();
        if (std?.emissiveMap?.name === "orbis_sign_tex") std.emissiveMap.dispose();
        m?.dispose();
      });
    }
  });
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sceneTitle: string,
  caption: string,
  shotIndex: number,
  totalShots: number
) {
  const grad = ctx.createLinearGradient(0, h - 130, 0, h);
  grad.addColorStop(0, "rgba(6, 10, 20, 0)");
  grad.addColorStop(1, "rgba(6, 10, 20, 0.82)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, h - 130, w, 130);

  ctx.textAlign = "left";
  ctx.font = `600 ${Math.round(Math.max(12, w * 0.014))}px Inter, sans-serif`;
  ctx.fillStyle = "#67e8f9";
  ctx.fillText(`SHOT ${shotIndex + 1}/${totalShots} · ${sceneTitle.toUpperCase()}`, 26, h - 54);

  if (caption) {
    ctx.font = `600 ${Math.round(Math.max(15, w * 0.022))}px Inter, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(caption, 26, h - 24);
  }
}

interface Studio3DVideoViewProps {
  initialCreation: CreationItem | null;
  onCreationSaved: (creation: CreationItem) => void;
}

export function Studio3DVideoView({
  initialCreation,
  onCreationSaved,
}: Studio3DVideoViewProps) {
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState<string>("architecture");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [environment, setEnvironment] = useState<StudioEnvironmentId>("architect_desk");
  const [files, setFiles] = useState<File[]>([]);
  const [requirements, setRequirements] = useState("");
  const [requirementsOpen, setRequirementsOpen] = useState(false);

  const [spec, setSpec] = useState<Video3DSpec>(STARTER_3D_VIDEO);
  const [legacy2DSpec, setLegacy2DSpec] = useState<Video2DSpec | null>(null);
  const [overrideEnv, setOverrideEnv] = useState<StudioEnvironmentId | null>(null);

  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const envHandleRef = useRef<EnvironmentHandle | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const keyRef = useRef<THREE.DirectionalLight | null>(null);
  const rimRef = useRef<THREE.DirectionalLight | null>(null);
  const pbrRef = useRef<ReturnType<typeof createPbrTextureCache> | null>(null);
  const entriesRef = useRef<MeshEntry[]>([]);
  const activeEnvRef = useRef<StudioEnvironmentId | null>(null);
  const isSoftwareRef = useRef(false);
  const modelRadiusRef = useRef(8);

  const elapsedRef = useRef(0);
  const playingRef = useRef(true);
  const loopRef = useRef(true);
  const specRef = useRef<Video3DSpec>(STARTER_3D_VIDEO);
  const overrideEnvRef = useRef<StudioEnvironmentId | null>(null);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);
  useEffect(() => {
    specRef.current = spec;
  }, [spec]);
  useEffect(() => {
    overrideEnvRef.current = overrideEnv;
  }, [overrideEnv]);

  const totalDuration = useMemo(
    () => Math.max(1, spec.scenes.reduce((acc, s) => acc + s.durationSec, 0)),
    [spec]
  );

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.listSearchHistory("3d_video");
      setSearchHistory(res.history);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Open saved creation from History (supports both new 3d_video and legacy 2d_video!)
  useEffect(() => {
    if (!initialCreation) return;
    if (initialCreation.kind === "3d_video") {
      try {
        const parsed = JSON.parse(initialCreation.spec_json) as Video3DSpec;
        if (parsed?.model?.parts?.length && parsed?.scenes?.length) {
          setLegacy2DSpec(null);
          setSpec(parsed);
          setPrompt(initialCreation.prompt || "");
          setCategory(initialCreation.category || "showcase");
          setAspectRatio(parsed.aspectRatio || "16:9");
          setEnvironment(parsed.environment || "studio");
          setOverrideEnv(null);
          setElapsed(0);
          elapsedRef.current = 0;
          setPlaying(true);
          setError(null);
        }
      } catch {
        setError("Could not load saved 3D video.");
      }
    } else if (initialCreation.kind === "2d_video") {
      try {
        const parsed = JSON.parse(initialCreation.spec_json) as Video2DSpec;
        setLegacy2DSpec(parsed);
        setPrompt(initialCreation.prompt || "");
        setNotice("Viewing legacy 2D video — click Generate 3D Video to upgrade it to full 3D!");
      } catch {
        setError("Could not load saved video.");
      }
    }
  }, [initialCreation]);

  const getSceneAtTime = useCallback((t: number, targetSpec: Video3DSpec): {
    index: number;
    scene: Video3DScene;
    localT: number;
  } => {
    let acc = 0;
    for (let i = 0; i < targetSpec.scenes.length; i++) {
      const sc = targetSpec.scenes[i];
      if (t <= acc + sc.durationSec || i === targetSpec.scenes.length - 1) {
        return {
          index: i,
          scene: sc,
          localT: Math.max(0, Math.min(1, (t - acc) / Math.max(0.1, sc.durationSec))),
        };
      }
      acc += sc.durationSec;
    }
    return { index: 0, scene: targetSpec.scenes[0], localT: 0 };
  }, []);

  const currentShot = useMemo(
    () => getSceneAtTime(elapsed, spec),
    [elapsed, spec, getSceneAtTime]
  );

  // Helper to apply environment + lights synchronously inside Three.js
  const applySceneAtmosphere = useCallback((envId: StudioEnvironmentId, lightId: Video3DScene["lighting"]) => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const hemi = hemiRef.current;
    const key = keyRef.current;
    const rim = rimRef.current;
    if (!scene || !renderer || !hemi || !key || !rim) return;

    if (activeEnvRef.current !== envId) {
      if (envHandleRef.current) {
        scene.remove(envHandleRef.current.group);
        envHandleRef.current.dispose();
      }
      const handle = buildStudioEnvironment(envId, {
        modelRadius: modelRadiusRef.current,
        isSoftware: isSoftwareRef.current,
      });
      scene.add(handle.group);
      scene.background = new THREE.Color(handle.bgColor);
      scene.fog = new THREE.Fog(handle.fogColor, handle.fogNear, handle.fogFar);
      envHandleRef.current = handle;
      activeEnvRef.current = envId;
    }

    const l = LIGHTING_PRESET_MAP[lightId] || LIGHTING_PRESET_MAP.showroom;
    hemi.color.set(l.hemiSky);
    hemi.groundColor.set(l.hemiGround);
    hemi.intensity = l.hemiInt;
    key.color.set(l.keyCol);
    key.intensity = l.keyInt;
    key.position.set(...l.keyPos);
    rim.color.set(l.rimCol);
    rim.intensity = l.rimInt;
    renderer.toneMappingExposure = l.exp;
  }, []);

  const renderAtTime = useCallback(
    (t: number) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return;

      const s = specRef.current;
      const { scene: shot, localT } = getSceneAtTime(t, s);
      const e = easeInOutCubic(localT);
      const desiredEnv = overrideEnvRef.current || shot.environment || s.environment || "studio";
      applySceneAtmosphere(desiredEnv, shot.lighting);

      const cx = lerp(shot.camFrom[0], shot.camTo[0], e);
      const cy = lerp(shot.camFrom[1], shot.camTo[1], e);
      const cz = lerp(shot.camFrom[2], shot.camTo[2], e);
      const tx = lerp(shot.targetFrom[0], shot.targetTo[0], e);
      const ty = lerp(shot.targetFrom[1], shot.targetTo[1], e);
      const tz = lerp(shot.targetFrom[2], shot.targetTo[2], e);

      camera.position.set(cx, cy, cz);
      camera.lookAt(tx, ty, tz);
      const fov = shot.fov ?? 38;
      if (Math.abs(camera.fov - fov) > 0.2) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }

      const ex = lerp(shot.explodeFrom ?? 0, shot.explodeTo ?? 0, e);
      for (const entry of entriesRef.current) {
        entry.mesh.position.set(
          entry.basePos.x + entry.explodeDir.x * ex * 1.45,
          entry.basePos.y + entry.explodeDir.y * ex * 1.05,
          entry.basePos.z + entry.explodeDir.z * ex * 1.45
        );
        if (!isSoftwareRef.current) {
          if (entry.anim === "spin_y") entry.mesh.rotation.y = entry.baseRotY + t * 4.5;
          else if (entry.anim === "spin_x") entry.mesh.rotation.x = entry.baseRotX + t * 3.0;
          else if (entry.anim === "bob") entry.mesh.position.y += Math.sin(t * 2.5) * 0.1;
        }
      }

      renderer.render(scene, camera);
    },
    [applySceneAtmosphere, getSceneAtTime]
  );

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = document.createElement("canvas");
    const pCtx = probe.getContext("webgl2") || probe.getContext("webgl");
    const isSoft = pCtx ? detectSoftwareGl(pCtx) : true;
    pCtx?.getExtension("WEBGL_lose_context")?.loseContext();
    isSoftwareRef.current = isSoft;

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;
    pbrRef.current = createPbrTextureCache(renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 180);
    cameraRef.current = camera;

    const hemi = new THREE.HemisphereLight("#eef6ff", "#1e293b", 1.2);
    const key = new THREE.DirectionalLight("#fff8ee", 2.6);
    key.position.set(12, 16, 11);
    if (!isSoft) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -18;
      key.shadow.camera.right = 18;
      key.shadow.camera.top = 18;
      key.shadow.camera.bottom = -18;
    }
    const rim = new THREE.DirectionalLight("#7dd3fc", 1.1);
    rim.position.set(-14, 9, -12);
    scene.add(hemi, key, rim);
    hemiRef.current = hemi;
    keyRef.current = key;
    rimRef.current = rim;

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const rw = Math.max(200, container.clientWidth);
      const rh = Math.max(180, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
      renderAtTime(elapsedRef.current);
    });
    ro.observe(container);

    // Paced animation loop
    let active = true;
    let rafId = 0;
    let timerId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (!active) return;
      const dt = Math.min(0.12, (now - lastTs) / 1000);
      lastTs = now;
      if (playingRef.current) {
        const dur = Math.max(1, specRef.current.scenes.reduce((a, sc) => a + sc.durationSec, 0));
        let next = elapsedRef.current + dt;
        if (next >= dur) {
          if (loopRef.current) next = next % dur;
          else {
            next = dur;
            setPlaying(false);
            playingRef.current = false;
          }
        }
        elapsedRef.current = next;
        setElapsed(next);
      }
      renderAtTime(elapsedRef.current);
      if (isSoft) {
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 90);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();
      if (modelGroupRef.current) disposeGroup(modelGroupRef.current);
      if (envHandleRef.current) envHandleRef.current.dispose();
      pbrRef.current?.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [renderAtTime]);

  // Rebuild 3D hero model whenever spec.model changes
  useEffect(() => {
    const group = modelGroupRef.current;
    const pbr = pbrRef.current;
    if (!group || !pbr) return;

    disposeGroup(group);
    group.clear();
    group.position.set(0, 0, 0);
    entriesRef.current = [];

    spec.model.parts.forEach((p: Model3DPart) => {
      const geo = createPartGeometry(p);
      const tag = p.material || "default";
      const isGlass = tag === "glass" || tag === "water";
      const isPhysical = isGlass || tag === "car_paint" || tag === "carbon_fiber" || (p.clearcoat ?? 0) > 0.05;
      const tex = pbr.get(tag);
      let mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
      if (p.signText) {
        const signTex = createSignTexture(p.signText, p.signSubtext, {
          bgColor: p.signIcon === "dining" ? "#3b291d" : "#1f242c",
          accentColor: "#ffca6e",
          icon: p.signIcon,
          stripedBg: p.signIcon === "dining",
        });
        signTex.name = "orbis_sign_tex";
        mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color("#ffffff"),
          map: signTex,
          emissive: new THREE.Color("#ffffff"),
          emissiveMap: signTex,
          emissiveIntensity: 0.92,
          roughness: 0.25,
          metalness: 0.08,
        });
      } else {
        mat = isPhysical
          ? new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(p.color || "#64748b"),
              map: isGlass ? undefined : tex.map,
              bumpMap: isGlass ? undefined : tex.bumpMap,
              bumpScale: tex.bumpScale ?? 0.018,
              metalness: p.metalness ?? 0.2,
              roughness: p.roughness ?? (isGlass ? 0.06 : 0.22),
              clearcoat: p.clearcoat ?? (isGlass || tag === "car_paint" ? 1.0 : 0.7),
              clearcoatRoughness: isGlass ? 0.05 : 0.1,
              transparent: (p.opacity ?? 1) < 0.99 || isGlass,
              opacity: p.opacity ?? (isGlass ? 0.45 : 1),
              emissive: p.emissive ? new THREE.Color(p.emissive) : new THREE.Color("#000000"),
              emissiveIntensity: p.emissiveIntensity ?? 0,
              side: p.shape === "plane" || p.shape === "ring" ? THREE.DoubleSide : THREE.FrontSide,
            })
          : new THREE.MeshStandardMaterial({
              color: new THREE.Color(p.color || "#64748b"),
              map: tex.map,
              bumpMap: tex.bumpMap,
              bumpScale: tex.bumpScale ?? 0.02,
              metalness: p.metalness ?? 0.2,
              roughness: p.roughness ?? 0.72,
              emissive: p.emissive ? new THREE.Color(p.emissive) : new THREE.Color("#000000"),
              emissiveIntensity: p.emissiveIntensity ?? 0,
              transparent: (p.opacity ?? 1) < 0.99,
              opacity: p.opacity ?? 1,
              side: p.shape === "plane" || p.shape === "ring" ? THREE.DoubleSide : THREE.FrontSide,
            });
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...p.position);
      mesh.rotation.set(...p.rotation);
      mesh.scale.set(...p.scale);
      mesh.castShadow = !isSoftwareRef.current && !isGlass;
      mesh.receiveShadow = !isSoftwareRef.current;
      group.add(mesh);

      entriesRef.current.push({
        mesh,
        basePos: mesh.position.clone(),
        explodeDir: new THREE.Vector3(),
        anim: p.animation || "none",
        baseRotY: mesh.rotation.y,
        baseRotX: mesh.rotation.x,
      });
    });

    const box = new THREE.Box3().setFromObject(group);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    if (isFinite(box.min.y)) {
      box.getCenter(center);
      group.position.x -= center.x;
      group.position.z -= center.z;
      group.position.y -= box.min.y;
    }
    const fitted = new THREE.Box3().setFromObject(group);
    fitted.getSize(size);
    fitted.getCenter(center);
    modelRadiusRef.current = Math.max(4, size.length() * 0.5);

    for (const entry of entriesRef.current) {
      const worldPos = entry.basePos.clone().add(group.position);
      entry.explodeDir.copy(worldPos).sub(center);
      if (entry.explodeDir.lengthSq() < 0.01) entry.explodeDir.set(0, 0.5, 0);
      else entry.explodeDir.normalize();
    }

    activeEnvRef.current = null;
    renderAtTime(elapsedRef.current);
  }, [spec, renderAtTime]);

  const handleGenerate = async (overridePrompt?: string, overrideCat?: string, overrideEnvId?: StudioEnvironmentId) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    const finalCat = overrideCat ?? category;
    const finalEnv = overrideEnvId ?? environment;
    if (!finalPrompt && !requirements.trim() && files.length === 0) return;
    if (generating) return;

    setGenerating(true);
    setError(null);
    setNotice(null);
    setLegacy2DSpec(null);
    try {
      const res = await api.generate3DVideo(finalPrompt, finalCat, aspectRatio, {
        requirements: requirements.trim() || undefined,
        environment: finalEnv,
        files,
      });
      setSpec(res.spec);
      setOverrideEnv(null);
      setElapsed(0);
      elapsedRef.current = 0;
      setPlaying(true);
      onCreationSaved(res.creation);
      void loadHistory();
      setNotice(`Saved "${res.creation.title}" to History`);
      setTimeout(() => setNotice(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate 3D video.");
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadQuickPreset = (preset: (typeof QUICK_3D_VIDEO_PRESETS)[number]) => {
    setPrompt(preset.prompt);
    setCategory(preset.category);
    setEnvironment(preset.env);
    setLegacy2DSpec(null);
    setOverrideEnv(null);
    if (preset.label.includes("Brick Townhouse")) {
      setSpec(STARTER_3D_VIDEO);
      setElapsed(0);
      elapsedRef.current = 0;
      setPlaying(true);
      return;
    }
    if (preset.label.includes("Glass Villa")) {
      const m = buildHouseModelSpec(HOUSE_PRESETS[1].config);
      setSpec({
        ...STARTER_3D_VIDEO,
        title: "Corner Glass Cutaway Villa — 3D Film",
        summary: "Walkthrough showcasing furnished warm-lit interiors behind frameless corner glass.",
        environment: "white_cyclorama",
        model: m,
        scenes: STARTER_3D_VIDEO.scenes.map((sc, i) => ({
          ...sc,
          environment: i === 2 ? "studio" : "white_cyclorama",
          lighting: i === 2 ? "showroom" : "daylight",
          caption:
            i === 0
              ? "3-story contemporary white stucco & glass cutaway villa"
              : i === 1
              ? "Furnished living room, fireplace, dining & kitchen"
              : i === 2
              ? "Exploded architectural glazing & slab assembly"
              : "Minimalist presentation plinth with trimmed hedges",
        })),
      });
      setElapsed(0);
      elapsedRef.current = 0;
      setPlaying(true);
      return;
    }
    if (preset.label.includes("Supercar")) {
      const m = buildShowcaseModel("sports_car", {
        primaryColor: "#b91c1c",
        secondaryColor: "#cbd5e1",
        accentColor: "#ef4444",
        finish: "gloss",
      });
      setSpec({
        title: "Apex GT-R Supercar — 3D Film",
        summary: "Dramatic studio reveal around the sculpted crimson mid-engine supercar.",
        aspectRatio,
        environment: "studio",
        model: m,
        scenes: [
          { title: "Hero Arrival", caption: "Aerodynamic sculpted silhouette in studio light", durationSec: 3.6, environment: "studio", lighting: "showroom", motion: "orbit", camFrom: [6.4, 2.5, 6.2], camTo: [3.2, 1.9, 6.8], targetFrom: [0, 0.7, 0], targetTo: [0, 0.7, 0], fov: 36, explodeFrom: 0, explodeTo: 0 },
          { title: "Low Rim Sweep", caption: "Forged alloys, carbon splitter & clearcoat paint", durationSec: 3.4, environment: "studio", lighting: "showroom", motion: "dolly", camFrom: [-5.8, 1.3, 4.2], camTo: [-6.6, 2.2, -3.2], targetFrom: [0, 0.65, 0], targetTo: [0, 0.7, 0], fov: 34, explodeFrom: 0, explodeTo: 0 },
          { title: "Exploded CAD Breakdown", caption: "Chassis, cabin glazing & drivetrain layers", durationSec: 4.0, environment: "studio", lighting: "showroom", motion: "reveal", camFrom: [6.2, 4.2, -5.8], camTo: [-5.4, 3.8, -6.2], targetFrom: [0, 0.8, 0], targetTo: [0, 0.8, 0], fov: 40, explodeFrom: 0, explodeTo: 0.45 },
          { title: "Sunset Highway Finale", caption: "Golden-hour silhouette sweep", durationSec: 3.6, environment: "sunset_ridge", lighting: "sunset", motion: "turntable", camFrom: [-5.5, 2.2, 6.2], camTo: [6.5, 2.8, 6.4], targetFrom: [0, 0.7, 0], targetTo: [0, 0.7, 0], fov: 36, explodeFrom: 0.25, explodeTo: 0 },
        ],
      });
      setElapsed(0);
      elapsedRef.current = 0;
      setPlaying(true);
      return;
    }
    void handleGenerate(preset.prompt, preset.category, preset.env);
  };

  const handleExportWebM = async () => {
    const renderer = rendererRef.current;
    if (!renderer || exporting) return;
    if (typeof MediaRecorder === "undefined") {
      setError("Video recording is not supported in this browser.");
      return;
    }

    setExporting(true);
    setExportProgress(0);
    setPlaying(false);
    playingRef.current = false;

    try {
      const targetW = aspectRatio === "9:16" ? 720 : aspectRatio === "1:1" ? 720 : 1280;
      const targetH = aspectRatio === "9:16" ? 1280 : aspectRatio === "1:1" ? 720 : 720;
      const outCanvas = document.createElement("canvas");
      outCanvas.width = targetW;
      outCanvas.height = targetH;
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) throw new Error("Canvas context unavailable.");

      const stream = outCanvas.captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      recorder.start();
      const fps = isSoftwareRef.current ? 10 : 24;
      const totalFrames = Math.max(24, Math.ceil(totalDuration * fps));
      for (let f = 0; f <= totalFrames; f++) {
        const t = (f / totalFrames) * totalDuration;
        renderAtTime(t);
        outCtx.drawImage(renderer.domElement, 0, 0, targetW, targetH);
        const info = getSceneAtTime(t, spec);
        drawCaptionOverlay(
          outCtx,
          targetW,
          targetH,
          info.scene.title,
          info.scene.caption,
          info.index,
          spec.scenes.length
        );
        setExportProgress(Math.round((f / totalFrames) * 100));
        await new Promise((r) => setTimeout(r, isSoftwareRef.current ? 15 : 32));
      }

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const slug = spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "orbis-3d-video";
      link.href = url;
      link.download = `${slug}.webm`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice("Exported 3D WebM video!");
      setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export WebM video.");
    } finally {
      setExporting(false);
      setExportProgress(0);
    }
  };

  const aspectClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-h-[560px] mx-auto"
      : aspectRatio === "1:1"
      ? "aspect-square max-h-[520px] mx-auto"
      : "aspect-video w-full max-h-[540px]";

  const jumpToScene = (idx: number) => {
    let t = 0;
    for (let i = 0; i < idx; i++) t += spec.scenes[i].durationSec;
    elapsedRef.current = t;
    setElapsed(t);
    renderAtTime(t);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#f7f9fc] dark:bg-[#060a14]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Header & Composer */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-violet-500" />
              <h1 className="text-sm font-semibold text-slate-900 dark:text-white">
                3D Video Studio
              </h1>
              <span className="text-xs text-slate-400">· Real-time Three.js camera films + WebM export</span>
            </div>
            {notice && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                {notice}
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerate();
            }}
            className="flex flex-col md:flex-row gap-2"
          >
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="3D video category"
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
            >
              {VIDEO_3D_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your 3D video (or attach a photo/blueprint below)..."
              className="flex-1 min-w-0 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
            />
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as StudioEnvironmentId)}
              aria-label="3D environment background"
              className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
            >
              {STUDIO_ENVIRONMENTS.map((env) => (
                <option key={env.id} value={env.id}>
                  Bg: {env.label}
                </option>
              ))}
            </select>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as "16:9" | "9:16" | "1:1")}
              aria-label="Video aspect ratio"
              className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
            <button
              type="submit"
              disabled={generating || (!prompt.trim() && !requirements.trim() && files.length === 0)}
              className="h-10 px-5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Directing 3D...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate 3D Video</span>
                </>
              )}
            </button>
          </form>

          {/* Photo & File Upload + Custom Requirements */}
          <StudioAttachments
            files={files}
            onFilesChange={setFiles}
            requirements={requirements}
            onRequirementsChange={setRequirements}
            requirementsOpen={requirementsOpen}
            onToggleRequirements={() => setRequirementsOpen((v) => !v)}
            requirementsPlaceholder="Describe camera shots, lighting mood, or exact model details matching your uploaded photo..."
            disabled={generating}
          />

          {/* Quick Showcase Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] text-slate-400 shrink-0 mr-0.5">Quick tours:</span>
            {QUICK_3D_VIDEO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={generating}
                onClick={() => handleLoadQuickPreset(preset)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] hover:border-violet-500/60 hover:text-violet-600 dark:hover:text-violet-300 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Legacy 2D Notice */}
        {legacy2DSpec && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>
              Loaded legacy 2D video <strong>{legacy2DSpec.title}</strong> ({legacy2DSpec.scenes.length} scenes). Hit <strong>Generate 3D Video</strong> above to remake it in full 3D WebGL.
            </span>
          </div>
        )}

        {/* Cinematic 3D WebGL Player Stage */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-[#060a14] overflow-hidden shadow-xl">
          <div className={`relative ${aspectClass} bg-[#0b1120] overflow-hidden`}>
            <div ref={mountRef} className="w-full h-full" />

            {/* Clean caption bar (zero backdrop-blur over WebGL) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pt-10 pb-4 bg-gradient-to-t from-[#060a14]/90 to-transparent">
              <div className="text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
                Shot {currentShot.index + 1}/{spec.scenes.length} · {currentShot.scene.title}
              </div>
              {currentShot.scene.caption && (
                <div className="text-sm sm:text-base font-medium text-white mt-0.5 drop-shadow">
                  {currentShot.scene.caption}
                </div>
              )}
            </div>

            {exporting && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#060a14]/85 text-white">
                <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
                <div className="text-sm font-semibold">Rendering 3D WebM video... {exportProgress}%</div>
              </div>
            )}
          </div>

          {/* Playback Controls & Environment Switcher */}
          <div className="px-4 py-3 bg-white dark:bg-[#0b1120] border-t border-slate-200 dark:border-[#1d2842] space-y-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className="w-9 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer shrink-0"
                title={playing ? "Pause" : "Play"}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  elapsedRef.current = 0;
                  setElapsed(0);
                  setPlaying(true);
                }}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-[#243252] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142038] flex items-center justify-center cursor-pointer shrink-0"
                title="Restart"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <div className="flex-1 min-w-0 flex items-center gap-2.5">
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 w-9 text-right shrink-0">
                  {elapsed.toFixed(1)}s
                </span>
                <input
                  type="range"
                  min={0}
                  max={totalDuration}
                  step={0.05}
                  value={elapsed}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    elapsedRef.current = val;
                    setElapsed(val);
                    renderAtTime(val);
                  }}
                  className="flex-1 accent-violet-600 cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 w-9 shrink-0">
                  {totalDuration.toFixed(1)}s
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLoop((v) => !v)}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                  loop
                    ? "border-violet-500/50 bg-violet-500/12 text-violet-600 dark:text-violet-300"
                    : "border-slate-200 dark:border-[#243252] text-slate-500"
                }`}
              >
                Loop
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportWebM()}
                className="h-9 px-3.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export WebM</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-[#182238]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-0.5">Background:</span>
                <button
                  type="button"
                  onClick={() => setOverrideEnv(null)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                    overrideEnv === null
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-[#111a2e] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Auto (Per Shot)
                </button>
                {STUDIO_ENVIRONMENTS.map((env) => (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setOverrideEnv(env.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                      overrideEnv === env.id
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 dark:bg-[#111a2e] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#182542]"
                    }`}
                  >
                    {env.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                {spec.model.parts.length} parts · {aspectRatio}
              </span>
            </div>
          </div>
        </div>

        {/* Shot Storyboard Cards */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {spec.title}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[60%]">
              {spec.summary}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {spec.scenes.map((sc, idx) => {
              const active = idx === currentShot.index;
              return (
                <button
                  key={`${sc.title}-${idx}`}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] hover:border-slate-300 dark:hover:border-[#2e4066]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-violet-600 dark:text-violet-300 uppercase">
                      Shot {idx + 1} · {sc.motion}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {sc.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {sc.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {sc.caption}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Saved Recent 3D Video Searches (Persisted across Refresh!) */}
        {searchHistory.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-cyan-500" />
                <span>Saved Recent 3D Video Searches</span>
              </div>
              <span className="text-[11px] text-slate-400">Saved permanently across refresh</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searchHistory.slice(0, 14).map((item) => (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-[11px] text-slate-700 dark:text-slate-200 max-w-[260px]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt(item.query);
                      setCategory(item.category || "showcase");
                      setEnvironment((item.environment as StudioEnvironmentId) || "studio");
                    }}
                    className="truncate cursor-pointer hover:text-cyan-500"
                    title={item.query}
                  >
                    {item.query}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteSearchHistoryItem(item.id);
                      setSearchHistory((prev) => prev.filter((x) => x.id !== item.id));
                    }}
                    className="p-0.5 text-slate-400 hover:text-red-500 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
