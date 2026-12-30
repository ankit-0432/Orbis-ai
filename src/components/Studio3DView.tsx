import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OBJExporter } from "three/addons/exporters/OBJExporter.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";
import {
  AlertCircle,
  ArrowDown,
  Box,
  Building2,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type {
  CreationItem,
  Model3DPart,
  Model3DSpec,
  SearchHistoryItem,
  StudioEnvironmentId,
} from "../types";
import { MODEL_3D_CATEGORIES, STUDIO_ENVIRONMENTS } from "../types";
import { api } from "../lib/api";
import { createPbrTextureCache, createSignTexture } from "../lib/pbrTextures";
import { createPartGeometry } from "../lib/studioGeometry";
import { buildStudioEnvironment, type EnvironmentHandle } from "../lib/studioEnvironments";
import { buildShowcaseModel, type ShowcaseArchetype } from "../lib/showcaseModels";
import {
  HOUSE_PRESETS,
  buildHouseModelSpec,
  type HouseConfig,
} from "../lib/houseBuilder";
import { Studio3DDetails, type SceneMetrics } from "./Studio3DDetails";
import { StudioAttachments } from "./StudioAttachments";
import { FloorPlan2D } from "./FloorPlan2D";

type StudioMode = "ai" | "house_builder" | "vehicles" | "electronics";
type LightingPreset = "showroom" | "dusk" | "daylight" | "sunset" | "night";
type CameraAngle = "iso" | "front" | "rear" | "side" | "top";

const VEHICLE_PRESETS: Array<{ label: string; archetype: ShowcaseArchetype; color: string }> = [
  { label: "Supercar", archetype: "sports_car", color: "#b91c1c" },
  { label: "Luxury SUV", archetype: "suv", color: "#e2e8f0" },
  { label: "Superbike", archetype: "motorcycle", color: "#dc2626" },
  { label: "Fighter Jet", archetype: "fighter_jet", color: "#475569" },
  { label: "Cinema Drone", archetype: "drone", color: "#334155" },
];

const ELECTRONICS_PRESETS: Array<{ label: string; archetype: ShowcaseArchetype; color: string }> = [
  { label: "Smartphone", archetype: "smartphone", color: "#3c4149" },
  { label: "Tablet Pro", archetype: "tablet", color: "#94a3b8" },
  { label: "Smartwatch", archetype: "smartwatch", color: "#475569" },
  { label: "Speaker", archetype: "bluetooth_speaker", color: "#1f242e" },
  { label: "Headphones", archetype: "headphones", color: "#1e293b" },
  { label: "Laptop", archetype: "laptop", color: "#94a3b8" },
];

const PRODUCT_SWATCHES = [
  "#b91c1c",
  "#1d4ed8",
  "#0f172a",
  "#3c4149",
  "#94a3b8",
  "#eef2f6",
  "#d97706",
  "#15803d",
];

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    label: string;
    details: string;
    bg: string;
    fog: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    keyColor: string;
    keyIntensity: number;
    keyPos: [number, number, number];
    rimColor: string;
    rimIntensity: number;
    exposure: number;
    floorColor: string;
    floorOpacity: number;
  }
> = {
  showroom: {
    label: "Showroom",
    details: "Bright key + cool overhead dome + rim",
    bg: "#101727",
    fog: "#101727",
    hemiSky: "#e6f0ff",
    hemiGround: "#1e293b",
    hemiIntensity: 1.15,
    keyColor: "#fff8ee",
    keyIntensity: 2.75,
    keyPos: [9, 12, 10],
    rimColor: "#7dd3fc",
    rimIntensity: 1.4,
    exposure: 1.15,
    floorColor: "#1b263d",
    floorOpacity: 0.9,
  },
  dusk: {
    label: "Dusk",
    details: "Cool twilight sky + warm glowing interior coves",
    bg: "#1b2842",
    fog: "#253453",
    hemiSky: "#8cb4ec",
    hemiGround: "#232536",
    hemiIntensity: 0.72,
    keyColor: "#ffdca8",
    keyIntensity: 1.95,
    keyPos: [14, 14, 13],
    rimColor: "#6ea8fe",
    rimIntensity: 1.25,
    exposure: 1.24,
    floorColor: "#1d273b",
    floorOpacity: 0.9,
  },
  daylight: {
    label: "Daylight",
    details: "Natural sky dome + crisp afternoon sun",
    bg: "#b9d7f5",
    fog: "#cbe2f8",
    hemiSky: "#eef6ff",
    hemiGround: "#5a7254",
    hemiIntensity: 1.35,
    keyColor: "#fff7e8",
    keyIntensity: 2.75,
    keyPos: [12, 18, 10],
    rimColor: "#93c5fd",
    rimIntensity: 0.78,
    exposure: 1.05,
    floorColor: "#9cb5d1",
    floorOpacity: 0.45,
  },
  sunset: {
    label: "Sunset",
    details: "Golden low-angle sun + violet twilight rim",
    bg: "#261d3a",
    fog: "#442c4a",
    hemiSky: "#f9b489",
    hemiGround: "#1f2238",
    hemiIntensity: 0.85,
    keyColor: "#ff9b57",
    keyIntensity: 2.95,
    keyPos: [-13, 6, 11],
    rimColor: "#7c93ff",
    rimIntensity: 1.15,
    exposure: 1.16,
    floorColor: "#2e2347",
    floorOpacity: 0.75,
  },
  night: {
    label: "Night",
    details: "Moonlit blue key + dramatic violet rim",
    bg: "#050916",
    fog: "#091124",
    hemiSky: "#5f7db8",
    hemiGround: "#0a0f1c",
    hemiIntensity: 0.48,
    keyColor: "#a5c4ff",
    keyIntensity: 1.25,
    keyPos: [9, 12, 8],
    rimColor: "#8b5cf6",
    rimIntensity: 0.95,
    exposure: 1.18,
    floorColor: "#0c1324",
    floorOpacity: 0.92,
  },
};

const QUICK_SHOWCASE_PRESETS = [
  { label: "Supercar", category: "vehicles", prompt: "Gloss crimson red Ferrari-style mid-engine sports car with carbon aero wing" },
  { label: "Luxury SUV", category: "vehicles", prompt: "Pearl white luxury off-road SUV with roof rails and gold calipers" },
  { label: "Superbike", category: "vehicles", prompt: "Matte black and red racing superbike motorcycle with titanium exhaust" },
  { label: "Fighter Jet", category: "vehicles", prompt: "Stealth F-22 fighter jet with swept delta wings and glowing afterburners" },
  { label: "Cinema Drone", category: "scifi", prompt: "Carbon fiber 4-rotor cinema quadcopter drone with optical camera gimbal" },
  { label: "Guardian Mech", category: "characters", prompt: "Armored blue-slate sci-fi guardian mech robot with glowing visor and cannons" },
  { label: "Watch", category: "objects", prompt: "Stainless steel luxury mechanical chronograph watch with dark blue dial" },
  { label: "Guitar", category: "objects", prompt: "Warm spruce acoustic dreadnought guitar with rosewood neck and steel strings" },
  { label: "Headphones", category: "objects", prompt: "Studio over-ear aluminum and leather headphones" },
  { label: "Ultrabook", category: "objects", prompt: "Sleek silver brushed-aluminum ultrabook studio laptop" },
];

const WALL_SWATCHES = ["#eef2f6", "#e6d8c3", "#b45f4b", "#cbd5e1", "#a6754f", "#64748b"];
const ROOF_SWATCHES = ["#1e293b", "#0f172a", "#334155", "#7c3f2c", "#3f2d21", "#2b4236"];

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 122);
    grad.addColorStop(0, "rgba(2, 6, 23, 0.58)");
    grad.addColorStop(0.55, "rgba(2, 6, 23, 0.2)");
    grad.addColorStop(1, "rgba(2, 6, 23, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface MeshEntry {
  mesh: THREE.Mesh;
  partName: string;
  group: string;
  cutawayHide: boolean;
  anim: string;
  basePos: THREE.Vector3;
  explodeDir: THREE.Vector3;
  baseScale: THREE.Vector3;
  baseRotX: number;
  baseRotY: number;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std?.map?.name === "orbis_sign_tex") {
          std.map.dispose();
        }
        if (std?.emissiveMap?.name === "orbis_sign_tex") {
          std.emissiveMap.dispose();
        }
        m?.dispose();
      });
    }
  });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

interface Studio3DViewProps {
  initialCreation: CreationItem | null;
  onCreationSaved: (creation: CreationItem) => void;
}

export function Studio3DView({
  initialCreation,
  onCreationSaved,
}: Studio3DViewProps) {
  const [mode, setMode] = useState<StudioMode>("ai");
  const [sculptMode, setSculptMode] = useState<"auto" | "custom">("auto");
  const [houseConfig, setHouseConfig] = useState<HouseConfig>(HOUSE_PRESETS[0].config);
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState<string>("vehicles");
  const [spec, setSpec] = useState<Model3DSpec>(() =>
    buildShowcaseModel("sports_car", {
      title: "Apex GT-R Supercar",
      primaryColor: "#b91c1c",
      secondaryColor: "#cbd5e1",
      accentColor: "#ef4444",
      finish: "gloss",
    })
  );
  const [lighting, setLighting] = useState<LightingPreset>("showroom");
  const [environment, setEnvironment] = useState<StudioEnvironmentId>("studio");
  const [files, setFiles] = useState<File[]>([]);
  const [requirements, setRequirements] = useState("");
  const [requirementsOpen, setRequirementsOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [explode, setExplode] = useState(0);
  const [cutawayMode, setCutawayMode] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [savingHouse, setSavingHouse] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [renderPreview, setRenderPreview] = useState<string | null>(null);
  const [savingRender, setSavingRender] = useState(false);

  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [builderOpen, setBuilderOpen] = useState(true);
  const [showFloorPlan2D, setShowFloorPlan2D] = useState(true);
  const [customArchetype, setCustomArchetype] = useState<ShowcaseArchetype>("sports_car");
  const [productColor, setProductColor] = useState("#b91c1c");
  const [productFinish, setProductFinish] = useState<"gloss" | "matte" | "metallic" | "carbon">("gloss");
  const [cameraCount, setCameraCount] = useState<2 | 3>(3);
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>("iso");
  const [metrics, setMetrics] = useState<SceneMetrics>({
    triangles: 0,
    vertices: 0,
    width: 0,
    height: 0,
    depth: 0,
  });

  const scrollRootRef = useRef<HTMLDivElement | null>(null);
  const viewportStageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const envHandleRef = useRef<EnvironmentHandle | null>(null);
  const floorDiscRef = useRef<THREE.Mesh | null>(null);
  const floorRingRef = useRef<THREE.Mesh | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const warmGlowGroupRef = useRef<THREE.Group | null>(null);
  const pbrCacheRef = useRef<ReturnType<typeof createPbrTextureCache> | null>(null);
  const entriesRef = useRef<MeshEntry[]>([]);
  const isSoftwareRef = useRef(false);
  const modelRadiusRef = useRef(5.5);
  const explodeTargetRef = useRef(0);
  const explodeCurrentRef = useRef(0);
  const autoRotateRef = useRef(false);
  const hasAnimRef = useRef(false);
  const requestRenderRef = useRef<() => void>(() => {});
  const initialCamPosRef = useRef(new THREE.Vector3(6.2, 3.0, 6.2));
  const initialTargetRef = useRef(new THREE.Vector3(0, 0.72, 0));

  const loadSearchHistory = useCallback(async () => {
    try {
      const res = await api.listSearchHistory();
      setSearchHistory(
        res.history.filter((h) => h.scope === "3d_model" || h.scope === "architecture")
      );
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void loadSearchHistory();
  }, [loadSearchHistory]);

  useEffect(() => {
    explodeTargetRef.current = explode;
    requestRenderRef.current();
  }, [explode]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = !isSoftwareRef.current && autoRotate;
    }
    requestRenderRef.current();
  }, [autoRotate]);

  // Load saved creation from History
  useEffect(() => {
    if (!initialCreation || initialCreation.kind !== "3d_model") return;
    try {
      const parsed = JSON.parse(initialCreation.spec_json) as Model3DSpec;
      if (parsed && Array.isArray(parsed.parts) && parsed.parts.length > 0) {
        setSpec(parsed);
        setCategory(initialCreation.category || "objects");
        setPrompt(initialCreation.prompt || "");
        setMode(parsed.engine === "architecture_builder" ? "house_builder" : "ai");
        if (parsed.environment) setEnvironment(parsed.environment);
        if (parsed.requirements) {
          setRequirements(parsed.requirements);
          setRequirementsOpen(true);
        }
        setCutawayMode(false);
        setExplode(0);
        setError(null);
      }
    } catch {
      setError("Could not load saved 3D model data.");
    }
  }, [initialCreation]);

  // Live update house model when user tweaks architecture controls
  useEffect(() => {
    if (mode !== "house_builder") return;
    setSpec(buildHouseModelSpec(houseConfig));
    setCategory("architecture_builder");
  }, [houseConfig, mode]);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(280, container.clientHeight);

    const probeCanvas = document.createElement("canvas");
    const probeCtx = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
    const isSoftware = probeCtx ? detectSoftwareGl(probeCtx) : true;
    probeCtx?.getExtension("WEBGL_lose_context")?.loseContext();
    isSoftwareRef.current = isSoftware;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftware,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_CONFIGS.showroom.exposure;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    pbrCacheRef.current = createPbrTextureCache(renderer.capabilities.getMaxAnisotropy());

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleLost);
    renderer.domElement.addEventListener("webglcontextrestored", handleRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LIGHTING_CONFIGS.showroom.bg);
    scene.fog = new THREE.Fog(LIGHTING_CONFIGS.showroom.fog, 24, 68);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 140);
    camera.position.copy(initialCamPosRef.current);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftware;
    controls.dampingFactor = 0.07;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.1;
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.minDistance = 1.4;
    controls.maxDistance = 58;
    controls.target.copy(initialTargetRef.current);
    controls.update();
    controlsRef.current = controls;

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(
      LIGHTING_CONFIGS.showroom.hemiSky,
      LIGHTING_CONFIGS.showroom.hemiGround,
      LIGHTING_CONFIGS.showroom.hemiIntensity
    );
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const keyLight = new THREE.DirectionalLight(
      LIGHTING_CONFIGS.showroom.keyColor,
      LIGHTING_CONFIGS.showroom.keyIntensity
    );
    keyLight.position.set(...LIGHTING_CONFIGS.showroom.keyPos);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIGS.showroom.rimColor,
      LIGHTING_CONFIGS.showroom.rimIntensity
    );
    rimLight.position.set(-12, 9, -12);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    // Warm interior point-light glow pool for architectural showrooms & villas
    const glowGroup = new THREE.Group();
    const p1 = new THREE.PointLight("#ffd17d", 0, 22, 1.5);
    p1.position.set(-2.5, 2.8, 1.5);
    const p2 = new THREE.PointLight("#ffcb70", 0, 22, 1.5);
    p2.position.set(2.5, 2.8, 1.5);
    const p3 = new THREE.PointLight("#ffba5a", 0, 24, 1.4);
    p3.position.set(0, 2.2, 6.2);
    glowGroup.add(p1, p2, p3);
    scene.add(glowGroup);
    warmGlowGroupRef.current = glowGroup;

    // Subtle showroom turntable pedestal disc (hidden automatically for houses)
    const floorDiscGeo = new THREE.CylinderGeometry(5.6, 5.8, 0.08, 64);
    const floorDiscMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(LIGHTING_CONFIGS.showroom.floorColor),
      metalness: 0.45,
      roughness: 0.34,
      transparent: true,
      opacity: LIGHTING_CONFIGS.showroom.floorOpacity,
    });
    const floorDisc = new THREE.Mesh(floorDiscGeo, floorDiscMat);
    floorDisc.position.y = -0.042;
    floorDisc.receiveShadow = !isSoftware;
    scene.add(floorDisc);
    floorDiscRef.current = floorDisc;

    const floorRingGeo = new THREE.RingGeometry(5.42, 5.56, 72);
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#3b82f6"),
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.003;
    scene.add(floorRing);
    floorRingRef.current = floorRing;

    // Soft radial contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowGeo = new THREE.PlaneGeometry(16, 16);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    scene.add(shadowPlane);

    const grid = new THREE.GridHelper(32, 32, "#64748b", "#334155");
    grid.position.y = 0.008;
    grid.visible = false;
    scene.add(grid);
    gridRef.current = grid;

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    // Paced render-on-demand + continuous animation loop helper
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const startTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function applyTransforms(t: number): boolean {
      let moving = false;
      const diff = explodeTargetRef.current - explodeCurrentRef.current;
      if (Math.abs(diff) > 0.001) {
        explodeCurrentRef.current += diff * (isSoftware ? 1 : 0.16);
        moving = true;
      } else {
        explodeCurrentRef.current = explodeTargetRef.current;
      }
      const ex = explodeCurrentRef.current;

      for (const entry of entriesRef.current) {
        entry.mesh.position.set(
          entry.basePos.x + entry.explodeDir.x * ex * 1.4,
          entry.basePos.y + entry.explodeDir.y * ex * 1.05,
          entry.basePos.z + entry.explodeDir.z * ex * 1.4
        );
        if (!isSoftware) {
          if (entry.anim === "spin_y") {
            entry.mesh.rotation.y = entry.baseRotY + t * 5.2;
            moving = true;
          } else if (entry.anim === "spin_x") {
            entry.mesh.rotation.x = entry.baseRotX + t * 3.0;
            moving = true;
          } else if (entry.anim === "bob") {
            entry.mesh.position.y += Math.sin(t * 2.4) * 0.1;
            moving = true;
          } else if (entry.anim === "pulse") {
            const p = 1 + Math.sin(t * 3.4) * 0.1;
            entry.mesh.scale.set(
              entry.baseScale.x * p,
              entry.baseScale.y * p,
              entry.baseScale.z * p
            );
            moving = true;
          }
        }
      }
      return moving;
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const t = (now - startTs) / 1000;
        const moving = applyTransforms(t);
        const ctrlChanged = controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (
            renderDirty ||
            moving ||
            (!isSoftware && (autoRotateRef.current || hasAnimRef.current || ctrlChanged))
          ) {
            requestRender();
          }
        };
        if (isSoftware) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener("change", requestRender);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener("change", requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", handleLost);
      renderer.domElement.removeEventListener("webglcontextrestored", handleRestored);
      if (modelGroupRef.current) disposeGroup(modelGroupRef.current);
      if (envHandleRef.current) {
        envHandleRef.current.dispose();
        envHandleRef.current = null;
      }
      pbrCacheRef.current?.dispose();
      floorDiscGeo.dispose();
      floorDiscMat.dispose();
      floorRingGeo.dispose();
      floorRingMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Apply 3D background environment & lighting preset
  useEffect(() => {
    const cfg = LIGHTING_CONFIGS[lighting];
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const hemi = hemiLightRef.current;
    const key = keyLightRef.current;
    const rim = rimLightRef.current;
    const floorDisc = floorDiscRef.current;
    if (!scene || !renderer || !hemi || !key || !rim) return;

    // Swap procedural sky dome & grounded environment scenery cleanly
    if (envHandleRef.current) {
      scene.remove(envHandleRef.current.group);
      envHandleRef.current.dispose();
      envHandleRef.current = null;
    }
    const envHandle = buildStudioEnvironment(environment, {
      modelRadius: modelRadiusRef.current,
      isSoftware: isSoftwareRef.current,
    });
    scene.add(envHandle.group);
    envHandleRef.current = envHandle;

    scene.background = new THREE.Color(environment === "studio" ? cfg.bg : envHandle.bgColor);
    scene.fog = new THREE.Fog(
      environment === "studio" ? cfg.fog : envHandle.fogColor,
      envHandle.fogNear,
      envHandle.fogFar
    );
    renderer.toneMappingExposure = cfg.exposure;
    hemi.color.set(cfg.hemiSky);
    hemi.groundColor.set(cfg.hemiGround);
    hemi.intensity = envHandle.isLightBackdrop ? Math.max(cfg.hemiIntensity, 1.32) : cfg.hemiIntensity;
    key.color.set(cfg.keyColor);
    key.intensity = cfg.keyIntensity;
    key.position.set(...cfg.keyPos);
    rim.color.set(cfg.rimColor);
    rim.intensity = envHandle.isLightBackdrop ? Math.min(cfg.rimIntensity, 0.85) : cfg.rimIntensity;
    const isHouse = spec.engine === "architecture_builder" || spec.archetype === "house";
    const showPedestal = !isHouse && environment === "studio";
    if (floorDisc) {
      floorDisc.visible = showPedestal;
      const fmat = floorDisc.material as THREE.MeshStandardMaterial;
      fmat.color.set(cfg.floorColor);
      fmat.opacity = showPedestal ? cfg.floorOpacity : 0;
    }
    if (floorRingRef.current) {
      floorRingRef.current.visible = showPedestal;
    }
    if (warmGlowGroupRef.current) {
      const glowPower = isHouse
        ? lighting === "dusk" || lighting === "night"
          ? 28
          : lighting === "sunset"
          ? 20
          : 8
        : 0;
      warmGlowGroupRef.current.children.forEach((child) => {
        if (child instanceof THREE.PointLight) child.intensity = glowPower;
      });
    }
    requestRenderRef.current();
  }, [lighting, environment, spec.engine, spec.archetype]);

  // Build sculpted PBR geometry when spec changes
  useEffect(() => {
    const group = modelGroupRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const pbrCache = pbrCacheRef.current;
    if (!group || !scene || !camera || !controls || !pbrCache) return;

    disposeGroup(group);
    group.clear();
    group.position.set(0, 0, 0);
    entriesRef.current = [];
    explodeCurrentRef.current = 0;

    let totalTris = 0;
    let totalVerts = 0;
    let anyAnim = false;

    const tempCenter = new THREE.Vector3();

    spec.parts.forEach((p: Model3DPart) => {
      const geo = createPartGeometry(p);
      const posAttr = geo.getAttribute("position");
      if (posAttr) {
        totalVerts += posAttr.count;
        totalTris += geo.index ? geo.index.count / 3 : posAttr.count / 3;
      }

      const tag = p.material || "default";
      const isGlass = tag === "glass" || tag === "water";
      const isPhysical =
        isGlass ||
        tag === "car_paint" ||
        tag === "carbon_fiber" ||
        (p.clearcoat ?? 0) > 0.05;
      const isTransparent = (p.opacity ?? 1) < 0.99 || isGlass;
      const texSet = pbrCache.get(tag);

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
          wireframe,
        });
      } else {
        mat = isPhysical
          ? new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(p.color || "#64748b"),
              map: isGlass ? undefined : texSet.map,
              bumpMap: isGlass ? undefined : texSet.bumpMap,
              bumpScale: texSet.bumpScale ?? 0.018,
              metalness: p.metalness ?? (tag === "car_paint" ? 0.62 : 0.15),
              roughness: p.roughness ?? (isGlass ? 0.06 : 0.2),
              clearcoat: p.clearcoat ?? (isGlass || tag === "car_paint" ? 1.0 : 0.7),
              clearcoatRoughness: isGlass ? 0.05 : tag === "car_paint" ? 0.08 : 0.18,
              transmission:
                isGlass && !isSoftwareRef.current
                  ? tag === "water"
                    ? 0.28
                    : 0.42
                  : 0,
              ior: tag === "water" ? 1.33 : 1.52,
              transparent: isTransparent,
              opacity: p.opacity ?? (isGlass ? 0.64 : 1),
              emissive: p.emissive ? new THREE.Color(p.emissive) : new THREE.Color("#000000"),
              emissiveIntensity: p.emissiveIntensity ?? 0,
              wireframe,
              side: p.shape === "plane" || p.shape === "ring" ? THREE.DoubleSide : THREE.FrontSide,
            })
          : new THREE.MeshStandardMaterial({
              color: new THREE.Color(p.color || "#64748b"),
              map: texSet.map,
              bumpMap: texSet.bumpMap,
              bumpScale: texSet.bumpScale ?? 0.02,
              metalness: p.metalness ?? 0.25,
              roughness: p.roughness ?? 0.68,
              emissive: p.emissive ? new THREE.Color(p.emissive) : new THREE.Color("#000000"),
              emissiveIntensity: p.emissiveIntensity ?? 0,
              transparent: isTransparent,
              opacity: p.opacity ?? 1,
              wireframe,
              side: p.shape === "plane" || p.shape === "ring" ? THREE.DoubleSide : THREE.FrontSide,
            });
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = p.name || "part";
      mesh.position.set(p.position[0], p.position[1], p.position[2]);
      mesh.rotation.set(p.rotation[0], p.rotation[1], p.rotation[2]);
      mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
      mesh.castShadow = !isSoftwareRef.current && !isTransparent;
      mesh.receiveShadow = !isSoftwareRef.current;

      const isCutawayPart = Boolean(p.cutawayHide || p.group === "Roof");
      if (cutawayMode && isCutawayPart) {
        mesh.visible = false;
      }

      group.add(mesh);

      if (p.animation && p.animation !== "none") anyAnim = true;

      entriesRef.current.push({
        mesh,
        partName: p.name,
        group: p.group || "Structure",
        cutawayHide: isCutawayPart,
        anim: p.animation || "none",
        basePos: mesh.position.clone(),
        explodeDir: new THREE.Vector3(),
        baseScale: mesh.scale.clone(),
        baseRotX: mesh.rotation.x,
        baseRotY: mesh.rotation.y,
      });
    });

    hasAnimRef.current = anyAnim;

    // Ground flush on y = 0 and center horizontally
    const box = new THREE.Box3().setFromObject(group);
    if (isFinite(box.min.y)) {
      box.getCenter(tempCenter);
      group.position.x -= tempCenter.x;
      group.position.z -= tempCenter.z;
      group.position.y -= box.min.y;
    }

    // Compute explosion vectors outward from model center
    const fittedBox = new THREE.Box3().setFromObject(group);
    const size = new THREE.Vector3();
    const target = new THREE.Vector3();
    fittedBox.getSize(size);
    fittedBox.getCenter(target);

    for (const entry of entriesRef.current) {
      const worldPos = entry.basePos.clone().add(group.position);
      entry.explodeDir.copy(worldPos).sub(target);
      if (entry.explodeDir.lengthSq() < 0.01) entry.explodeDir.set(0, 0.5, 0);
      else entry.explodeDir.normalize();
    }

    // Hide showroom pedestal disc for full-plot houses or non-studio environments
    const isHouse = spec.engine === "architecture_builder" || spec.archetype === "house";
    const showPedestal = !isHouse && environment === "studio";
    if (floorDiscRef.current) floorDiscRef.current.visible = showPedestal;
    if (floorRingRef.current) floorRingRef.current.visible = showPedestal;
    if (floorDiscRef.current && floorRingRef.current && showPedestal) {
      const footprintRadius = Math.max(2.6, Math.max(size.x, size.z) * 0.72);
      const scaleFactor = footprintRadius / 5.6;
      floorDiscRef.current.scale.set(scaleFactor, 1, scaleFactor);
      floorRingRef.current.scale.set(scaleFactor, scaleFactor, 1);
    }

    setMetrics({
      triangles: Math.round(totalTris),
      vertices: Math.round(totalVerts),
      width: size.x,
      height: size.y,
      depth: size.z,
    });

    const radius = Math.max(1.2, size.length() * 0.5);
    modelRadiusRef.current = Math.max(4, radius);
    const dist = Math.max(3.6, radius * 2.08);

    initialTargetRef.current.copy(target);
    initialCamPosRef.current.set(
      target.x + dist * 0.76,
      target.y + dist * 0.38,
      target.z + dist * 0.82
    );

    if (mode === "ai") {
      camera.position.copy(initialCamPosRef.current);
      controls.target.copy(target);
      controls.update();
    }
    requestRenderRef.current();
  }, [spec]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply Roof/Fascia Cutaway Floor Plan view smoothly
  useEffect(() => {
    for (const entry of entriesRef.current) {
      if (entry.cutawayHide) {
        entry.mesh.visible = !cutawayMode;
      }
    }
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (cam && ctrl) {
      const target = initialTargetRef.current;
      const dist = Math.max(8, modelRadiusRef.current * 2.05);
      if (cutawayMode) {
        cam.position.set(target.x, target.y + dist * 1.15, target.z + dist * 0.28);
        ctrl.target.set(target.x, 0.5, target.z);
        ctrl.update();
      } else {
        cam.position.copy(initialCamPosRef.current);
        ctrl.target.copy(target);
        ctrl.update();
      }
    }
    requestRenderRef.current();
  }, [cutawayMode]);

  // Wireframe / grid sync
  useEffect(() => {
    const group = modelGroupRef.current;
    if (!group) return;
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.MeshStandardMaterial;
        if (mat && "wireframe" in mat) mat.wireframe = wireframe;
      }
    });
    requestRenderRef.current();
  }, [wireframe]);

  useEffect(() => {
    if (gridRef.current) gridRef.current.visible = showGrid;
    requestRenderRef.current();
  }, [showGrid]);

  const handleResetCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    setCameraAngle("iso");
    cam.position.copy(initialCamPosRef.current);
    ctrl.target.copy(initialTargetRef.current);
    ctrl.update();
    requestRenderRef.current();
  };

  const handleSetCameraAngle = (angle: CameraAngle) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    setCameraAngle(angle);
    const t = initialTargetRef.current;
    const dist = Math.max(4.4, modelRadiusRef.current * 2.15);
    if (angle === "iso") {
      cam.position.copy(initialCamPosRef.current);
    } else if (angle === "front") {
      cam.position.set(t.x, t.y + dist * 0.14, t.z + dist);
    } else if (angle === "rear") {
      cam.position.set(t.x, t.y + dist * 0.14, t.z - dist);
    } else if (angle === "side") {
      cam.position.set(t.x + dist, t.y + dist * 0.14, t.z);
    } else if (angle === "top") {
      cam.position.set(t.x, t.y + dist * 1.25, t.z + dist * 0.08);
    }
    ctrl.target.copy(t);
    ctrl.update();
    requestRenderRef.current();
  };

  const handleToggleFullscreen = async () => {
    const el = viewportStageRef.current?.parentElement;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // fullscreen blocked in sandboxed iframe — ignore gracefully
    }
  };

  const applyCustomStudioModel = useCallback(
    (
      nextArch: ShowcaseArchetype,
      nextColor: string,
      nextFinish: "gloss" | "matte" | "metallic" | "carbon",
      nextCams: 2 | 3
    ) => {
      const built = buildShowcaseModel(nextArch, {
        primaryColor: nextColor,
        finish: nextFinish,
        cameraCount: nextCams,
      });
      setSpec(built);
      setCutawayMode(false);
      setExplode(0);
    },
    []
  );

  const handleGenerateAI = useCallback(
    async (overridePrompt?: string, overrideCat?: string, overrideEnv?: StudioEnvironmentId) => {
      const finalPrompt = (overridePrompt ?? prompt).trim();
      const finalCat = overrideCat ?? category;
      const finalEnv = overrideEnv ?? environment;
      if ((!finalPrompt && !requirements.trim() && files.length === 0) || generating) return;

      setGenerating(true);
      setError(null);
      setCutawayMode(false);
      setExplode(0);
      try {
        const res = await api.generate3DModel(finalPrompt, finalCat, {
          sculptMode: files.length > 0 || requirements.trim() ? "custom" : sculptMode,
          requirements: requirements.trim() || undefined,
          environment: finalEnv,
          files,
        });
        setSpec(res.spec);
        if (res.spec.environment) {
          setEnvironment(res.spec.environment);
          if (
            res.spec.environment === "white_cyclorama" ||
            res.spec.environment === "architect_desk" ||
            res.spec.environment === "garden_day" ||
            res.spec.environment === "city_street" ||
            res.spec.environment === "ocean_horizon"
          ) {
            setLighting("daylight");
          }
        }
        setMode(finalCat === "architecture_builder" ? "house_builder" : "ai");
        onCreationSaved(res.creation);
        void loadSearchHistory();
        setSavedNotice(`Saved "${res.creation.title}" to History`);
        setTimeout(() => setSavedNotice(null), 3500);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to generate 3D model.");
      } finally {
        setGenerating(false);
      }
    },
    [prompt, category, environment, requirements, files, generating, onCreationSaved, sculptMode, loadSearchHistory]
  );

  const handleSaveHouse = async () => {
    if (savingHouse) return;
    setSavingHouse(true);
    setError(null);
    try {
      const res = await api.saveCreation({
        kind: "3d_model",
        category: "architecture_builder",
        title: spec.title,
        prompt: spec.description,
        spec: { ...spec, environment },
      });
      onCreationSaved(res.creation);
      void loadSearchHistory();
      setSavedNotice("Saved house to History & Library");
      setTimeout(() => setSavedNotice(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save house model.");
    } finally {
      setSavingHouse(false);
    }
  };

  const safeFilename =
    spec.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "orbis-3d-model";

  const handleExportGLB = () => {
    const group = modelGroupRef.current;
    if (!group) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      group,
      (result) => {
        if (result instanceof ArrayBuffer) {
          downloadBlob(new Blob([result], { type: "model/gltf-binary" }), `${safeFilename}.glb`);
        } else {
          downloadBlob(
            new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
            `${safeFilename}.gltf`
          );
        }
      },
      () => setError("Failed to export GLB file."),
      { binary: true }
    );
  };

  const handleExportGLTF = () => {
    const group = modelGroupRef.current;
    if (!group) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      group,
      (result) => {
        downloadBlob(
          new Blob([JSON.stringify(result, null, 2)], { type: "model/gltf+json" }),
          `${safeFilename}.gltf`
        );
      },
      () => setError("Failed to export GLTF file."),
      { binary: false }
    );
  };

  const handleExportOBJ = () => {
    const group = modelGroupRef.current;
    if (!group) return;
    try {
      const objText = new OBJExporter().parse(group);
      downloadBlob(new Blob([objText], { type: "text/plain" }), `${safeFilename}.obj`);
    } catch {
      setError("Failed to export OBJ file.");
    }
  };

  const handleExportSTL = () => {
    const group = modelGroupRef.current;
    if (!group) return;
    try {
      const stlResult = new STLExporter().parse(group, { binary: true });
      const blob =
        stlResult instanceof DataView
          ? new Blob([stlResult.buffer as ArrayBuffer], { type: "application/sla" })
          : new Blob([String(stlResult)], { type: "text/plain" });
      downloadBlob(blob, `${safeFilename}.stl`);
    } catch {
      setError("Failed to export STL file.");
    }
  };

  const handleRenderHighResImage = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    const prevRatio = renderer.getPixelRatio();
    try {
      if (!isSoftwareRef.current) {
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1.5));
      }
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL("image/png");
      setRenderPreview(dataUrl);
    } catch {
      setError("Could not capture high-resolution 3D render.");
    } finally {
      renderer.setPixelRatio(prevRatio);
      renderer.render(scene, camera);
    }
  };

  const handleSaveRenderToLibrary = async () => {
    if (!renderPreview || savingRender) return;
    setSavingRender(true);
    try {
      const res = await api.saveCreation({
        kind: "3d_image",
        category,
        title: `${spec.title} Render`,
        prompt: `${LIGHTING_CONFIGS[lighting].label} lighting · ${spec.description || spec.title}`,
        spec: {
          dataUrl: renderPreview,
          lighting,
          description: spec.description,
        },
      });
      onCreationSaved(res.creation);
      setSavedNotice("3D Studio image saved to History");
      setTimeout(() => setSavedNotice(null), 3500);
      setRenderPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rendered image.");
    } finally {
      setSavingRender(false);
    }
  };

  const scrollToDetails = () => {
    const el = document.getElementById("model-details-section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const updateHouse = <K extends keyof HouseConfig>(key: K, value: HouseConfig[K]) => {
    setHouseConfig((prev) => ({ ...prev, [key]: value }));
  };

  const categoryLabel = useMemo(
    () => MODEL_3D_CATEGORIES.find((c) => c.id === category)?.label || "Objects",
    [category]
  );

  return (
    <div
      ref={scrollRootRef}
      className="h-full overflow-y-auto bg-[#f7f9fc] dark:bg-[#060a14]"
    >
      {/* Top Studio Header & Prompt Bar */}
      <div
        ref={viewportStageRef}
        className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#111a2e] border border-slate-200 dark:border-[#1d2842] overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => {
                  setMode("ai");
                  setLighting("showroom");
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === "ai"
                    ? "bg-white dark:bg-[#1d2842] text-cyan-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>AI 3D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("house_builder");
                  const preset = HOUSE_PRESETS[0].config;
                  setHouseConfig(preset);
                  setEnvironment(preset.environment);
                  setLighting("dusk");
                  setCutawayMode(false);
                  setSpec(buildHouseModelSpec(preset));
                  setCategory("architecture_builder");
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === "house_builder"
                    ? "bg-white dark:bg-[#1d2842] text-blue-600 dark:text-blue-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Architecture</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("vehicles");
                  setCategory("vehicles");
                  setEnvironment("studio");
                  setLighting("showroom");
                  setCustomArchetype("sports_car");
                  setProductColor("#b91c1c");
                  setProductFinish("gloss");
                  applyCustomStudioModel("sports_car", "#b91c1c", "gloss", cameraCount);
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === "vehicles"
                    ? "bg-white dark:bg-[#1d2842] text-amber-600 dark:text-amber-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                <span>Vehicles</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("electronics");
                  setCategory("objects");
                  setEnvironment("studio");
                  setLighting("showroom");
                  setCustomArchetype("smartphone");
                  setProductColor("#3c4149");
                  setProductFinish("metallic");
                  applyCustomStudioModel("smartphone", "#3c4149", "metallic", cameraCount);
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mode === "electronics"
                    ? "bg-white dark:bg-[#1d2842] text-violet-600 dark:text-violet-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Electronics</span>
              </button>
            </div>

            {savedNotice && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                {savedNotice}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mode === "house_builder" && (
              <>
                <button
                  type="button"
                  onClick={() => setCutawayMode((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    cutawayMode
                      ? "border-amber-400 bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      : "border-slate-200 dark:border-[#243252] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141f36]"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{cutawayMode ? "Exterior View" : "Cutaway Plan"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFloorPlan2D((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    showFloorPlan2D
                      ? "border-blue-500 bg-blue-500/15 text-blue-600 dark:text-blue-300"
                      : "border-slate-200 dark:border-[#243252] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141f36]"
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>2D Plan</span>
                </button>
              </>
            )}
            {mode === "ai" && prompt.trim() && (
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAI()}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#243252] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141f36] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                title="Regenerate model"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </button>
            )}
            <button
              type="button"
              onClick={scrollToDetails}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-[#243252] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141f36] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Model Details</span>
            </button>
            <button
              type="button"
              onClick={handleRenderHighResImage}
              className="h-8 px-3 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Render 3D Image</span>
            </button>
          </div>
        </div>

        {mode === "ai" && (
          <div className="space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerateAI();
              }}
              className="flex flex-col md:flex-row gap-2"
            >
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="3D model category"
                className="h-10 px-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 focus:outline-none focus:border-blue-500"
              >
                {MODEL_3D_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Search or build any 3D model (e.g., matte black Lamborghini, F-22 jet, superbike, espresso machine)..."
                className="flex-1 min-w-0 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              <select
                value={sculptMode}
                onChange={(e) => setSculptMode(e.target.value as "auto" | "custom")}
                aria-label="3D geometry mode"
                className="h-10 px-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 focus:outline-none focus:border-blue-500"
              >
                <option value="auto">Smart CAD + AI</option>
                <option value="custom">AI Custom Sculpt</option>
              </select>
              <select
                value={environment}
                onChange={(e) => {
                  const next = e.target.value as StudioEnvironmentId;
                  setEnvironment(next);
                  if (next === "white_cyclorama" || next === "architect_desk" || next === "garden_day" || next === "city_street" || next === "ocean_horizon") {
                    setLighting("daylight");
                  } else if (next === "sunset_ridge") {
                    setLighting("sunset");
                  } else {
                    setLighting("showroom");
                  }
                }}
                aria-label="3D background environment"
                className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0 focus:outline-none focus:border-blue-500"
              >
                {STUDIO_ENVIRONMENTS.map((env) => (
                  <option key={env.id} value={env.id}>
                    Bg: {env.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={generating || (!prompt.trim() && !requirements.trim() && files.length === 0)}
                className="h-10 px-5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Building 3D...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate 3D</span>
                  </>
                )}
              </button>
            </form>

            {/* Photo & File Uploads + Custom Requirements */}
            <StudioAttachments
              files={files}
              onFilesChange={setFiles}
              requirements={requirements}
              onRequirementsChange={setRequirements}
              requirementsOpen={requirementsOpen}
              onToggleRequirements={() => setRequirementsOpen((v) => !v)}
              disabled={generating}
            />

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[11px] text-slate-400 shrink-0 mr-0.5">Quick builds:</span>
              {QUICK_SHOWCASE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    setPrompt(preset.prompt);
                    setCategory(preset.category);
                    void handleGenerateAI(preset.prompt, preset.category);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] hover:border-cyan-500/60 hover:text-cyan-700 dark:hover:text-cyan-300 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {searchHistory.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="text-[11px] text-slate-400 shrink-0 inline-flex items-center gap-1 mr-0.5">
                  <Clock className="w-3 h-3 text-cyan-500" />
                  <span>Recent:</span>
                </span>
                {searchHistory.slice(0, 10).map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md border border-slate-200 dark:border-[#243252] bg-white dark:bg-[#0e1628] text-[11px] text-slate-600 dark:text-slate-300 max-w-[190px] shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt(item.query);
                        if (item.category) setCategory(item.category);
                        if (item.environment) setEnvironment(item.environment as StudioEnvironmentId);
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
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                      title="Delete saved search"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Architecture Mode Prompt + Photo Upload Bar */}
        {mode === "house_builder" && (
          <div className="space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerateAI(
                  prompt.trim() || `${houseConfig.name} architectural scale model matching attached photo and requirements`,
                  "architecture_builder",
                  environment
                );
              }}
              className="flex flex-col md:flex-row gap-2"
            >
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your dream house/building (e.g., 'build like my attached photo with brick cantilevers, furnished glass floors & carport')..."
                className="flex-1 min-w-0 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              <select
                value={environment}
                onChange={(e) => {
                  const next = e.target.value as StudioEnvironmentId;
                  setEnvironment(next);
                  updateHouse("environment", next);
                  if (next === "sunset_ridge") setLighting("sunset");
                  else if (next === "studio") setLighting("showroom");
                  else setLighting("daylight");
                }}
                aria-label="Architecture background"
                className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0"
              >
                {STUDIO_ENVIRONMENTS.map((env) => (
                  <option key={env.id} value={env.id}>
                    Bg: {env.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={generating}
                className="h-10 px-5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Building AI Arch...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Build with AI / Photo</span>
                  </>
                )}
              </button>
            </form>
            <StudioAttachments
              files={files}
              onFilesChange={setFiles}
              requirements={requirements}
              onRequirementsChange={setRequirements}
              requirementsOpen={requirementsOpen}
              onToggleRequirements={() => setRequirementsOpen((v) => !v)}
              compact
              disabled={generating}
            />
          </div>
        )}

        {/* Dedicated Vehicle & Electronics Customization Bar */}
        {(mode === "vehicles" || mode === "electronics") && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(mode === "vehicles" ? VEHICLE_PRESETS : ELECTRONICS_PRESETS).map((preset) => (
                  <button
                    key={preset.archetype}
                    type="button"
                    onClick={() => {
                      setCustomArchetype(preset.archetype);
                      setProductColor(preset.color);
                      applyCustomStudioModel(preset.archetype, preset.color, productFinish, cameraCount);
                    }}
                    className={`h-8 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      customArchetype === preset.archetype
                        ? mode === "vehicles"
                          ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                        : "border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-slate-600 dark:text-slate-300 hover:border-slate-400"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  {PRODUCT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setProductColor(hex);
                        applyCustomStudioModel(customArchetype, hex, productFinish, cameraCount);
                      }}
                      aria-label={`Finish color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                        productColor === hex
                          ? "border-cyan-400 scale-110"
                          : "border-slate-300 dark:border-[#243252]"
                      }`}
                    />
                  ))}
                </div>

                <select
                  value={productFinish}
                  onChange={(e) => {
                    const next = e.target.value as "gloss" | "matte" | "metallic" | "carbon";
                    setProductFinish(next);
                    applyCustomStudioModel(customArchetype, productColor, next, cameraCount);
                  }}
                  aria-label="Material finish"
                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <option value="gloss">Gloss</option>
                  <option value="matte">Matte</option>
                  <option value="metallic">Metallic / Titanium</option>
                  <option value="carbon">Carbon Fiber</option>
                </select>

                {mode === "electronics" && customArchetype === "smartphone" && (
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#243252] p-0.5">
                    {([2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setCameraCount(cnt);
                          applyCustomStudioModel(customArchetype, productColor, productFinish, cnt);
                        }}
                        className={`h-7 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                          cameraCount === cnt
                            ? "bg-violet-600 text-white"
                            : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {cnt}-Lens
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.saveCreation({
                        kind: "3d_model",
                        category: mode === "vehicles" ? "vehicles" : "objects",
                        title: spec.title,
                        prompt: spec.description,
                        spec: { ...spec, environment },
                      });
                      onCreationSaved(res.creation);
                      setSavedNotice(`Saved "${spec.title}" to History`);
                      setTimeout(() => setSavedNotice(null), 3200);
                    } catch {
                      setError("Could not save custom model.");
                    }
                  }}
                  className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (prompt.trim()) void handleGenerateAI(prompt.trim(), mode === "vehicles" ? "vehicles" : "objects");
              }}
              className="flex gap-2"
            >
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  mode === "vehicles"
                    ? "Or describe a custom vehicle (e.g., matte emerald F1 race car, cyber electric truck)..."
                    : "Or describe a custom electronic device (e.g., titanium gaming handheld, matte black smart speaker)..."
                }
                className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={generating || !prompt.trim()}
                className="h-9 px-4 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>AI Custom</span>
              </button>
            </form>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Main Unobstructed 3D Viewport Stage */}
      <div className="relative h-[64vh] min-h-[460px] max-h-[700px] flex overflow-hidden bg-[#0b1120]">
        {mode === "house_builder" && (
          <aside
            className={`shrink-0 border-r border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-y-auto transition-all ${
              builderOpen ? "w-[272px] p-3.5" : "w-0 overflow-hidden p-0 border-r-0"
            }`}
          >
            {builderOpen && (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    House Designer
                  </span>
                  <button
                    type="button"
                    onClick={() => setBuilderOpen(false)}
                    className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    title="Collapse panel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Reference Architectural Presets</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HOUSE_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setHouseConfig(p.config);
                          setEnvironment(p.config.environment);
                          setCutawayMode(false);
                          const is50 =
                            p.config.style === "kitchen_showroom" ||
                            p.config.style === "kitchen_dining" ||
                            p.config.style === "luxury_house_50" ||
                            p.config.style === "retail_shop";
                          setLighting(
                            is50
                              ? "dusk"
                              : p.config.environment === "sunset_ridge"
                              ? "sunset"
                              : "daylight"
                          );
                        }}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium text-left cursor-pointer transition-colors ${
                          houseConfig.name === p.config.name
                            ? "border-blue-500 bg-blue-600/10 text-blue-600 dark:text-blue-300"
                            : "border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#111a2e]"
                        }`}
                      >
                        <div className="truncate">{p.label}</div>
                        <div className="text-[9px] text-slate-400 font-normal">{p.badge}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-400">Project Name</label>
                  <input
                    value={houseConfig.name}
                    onChange={(e) => updateHouse("name", e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-slate-400">Floors</div>
                    <div className="grid grid-cols-4 gap-1">
                      {([1, 2, 3, 4] as const).map((fl) => (
                        <button
                          key={fl}
                          type="button"
                          onClick={() => updateHouse("floors", fl)}
                          className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer ${
                            houseConfig.floors === fl
                              ? "border-blue-500 bg-blue-600 text-white"
                              : "border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {fl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-slate-400">Roof Style</div>
                    <select
                      value={houseConfig.roofStyle}
                      onChange={(e) =>
                        updateHouse("roofStyle", e.target.value as HouseConfig["roofStyle"])
                      }
                      className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-700 dark:text-slate-200"
                    >
                      <option value="flat">Flat Modern</option>
                      <option value="gable">Gable</option>
                      <option value="hip">Hip Pyramid</option>
                      <option value="terraced">Terraced</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>Width</span>
                      <span className="font-mono tabular-nums">{houseConfig.width.toFixed(1)}m</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={12.5}
                      step={0.2}
                      value={houseConfig.width}
                      onChange={(e) => updateHouse("width", Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                      <span>Depth</span>
                      <span className="font-mono tabular-nums">{houseConfig.depth.toFixed(1)}m</span>
                    </div>
                    <input
                      type="range"
                      min={5.5}
                      max={10.5}
                      step={0.2}
                      value={houseConfig.depth}
                      onChange={(e) => updateHouse("depth", Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Wall Material</div>
                  <select
                    value={houseConfig.wallMaterial}
                    onChange={(e) =>
                      updateHouse("wallMaterial", e.target.value as HouseConfig["wallMaterial"])
                    }
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-700 dark:text-slate-200"
                  >
                    <option value="stucco">Smooth Stucco</option>
                    <option value="brick">Classic Brick</option>
                    <option value="concrete">Architectural Concrete</option>
                    <option value="wood">Natural Timber</option>
                  </select>
                  <div className="flex gap-1.5 pt-0.5">
                    {WALL_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateHouse("wallColor", hex)}
                        aria-label={`Wall color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          houseConfig.wallColor === hex
                            ? "border-blue-500 scale-110"
                            : "border-slate-300 dark:border-[#1d2842]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Roof &amp; Trim Color</div>
                  <div className="flex gap-1.5">
                    {ROOF_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateHouse("roofColor", hex)}
                        aria-label={`Roof color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          houseConfig.roofColor === hex
                            ? "border-blue-500 scale-110"
                            : "border-slate-300 dark:border-[#1d2842]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Features</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ["furnished", "Furnished"],
                        ["hasGarage", "Garage/Cars"],
                        ["hasBalcony", "Balcony"],
                        ["hasPool", "Pool & Deck"],
                        ["hasGarden", "Planters/Trees"],
                        ["hasNightLights", "Warm Lights"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateHouse(key, !houseConfig[key])}
                        className={`h-8 px-2 rounded-lg border text-[11px] font-medium text-left truncate cursor-pointer transition-colors ${
                          houseConfig[key]
                            ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "border-slate-200 dark:border-[#1d2842] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {houseConfig[key] ? "✓ " : "+ "}
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={savingHouse}
                  onClick={() => void handleSaveHouse()}
                  className="w-full h-9 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {savingHouse ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save House to Library</span>
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Dedicated WebGL Mount Container */}
        <div className="relative flex-1 min-w-0 bg-[#101727]">
          <div ref={mountRef} className="w-full h-full" />

          {/* Minimal Top-Left Model Title Overlay (adaptive contrast for light/dark 3D backgrounds, zero backdrop-blur) */}
          <div className="absolute top-3 left-3 z-10 pointer-events-none max-w-[65%]">
            <div
              className={`text-sm font-semibold truncate ${
                environment === "white_cyclorama" ||
                environment === "architect_desk" ||
                environment === "garden_day" ||
                environment === "city_street" ||
                environment === "ocean_horizon"
                  ? "text-slate-900"
                  : "text-white drop-shadow"
              }`}
            >
              {spec.title}
            </div>
            <div
              className={`text-[11px] font-mono tabular-nums ${
                environment === "white_cyclorama" ||
                environment === "architect_desk" ||
                environment === "garden_day" ||
                environment === "city_street" ||
                environment === "ocean_horizon"
                  ? "text-slate-600"
                  : "text-slate-300 drop-shadow"
              }`}
            >
              {spec.parts.length} elements · {metrics.width.toFixed(1)}×{metrics.height.toFixed(1)}×{metrics.depth.toFixed(1)} m
              {cutawayMode ? " · Top-Down Cutaway Plan" : ""}
            </div>
          </div>

          {contextLost && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b1120] text-slate-200 text-sm">
              WebGL graphics context lost — restoring viewer...
            </div>
          )}

          {mode === "house_builder" && !builderOpen && (
            <button
              type="button"
              onClick={() => setBuilderOpen(true)}
              className="absolute top-14 left-3 h-8 px-3 rounded-lg border border-[#243252] bg-[#0b1120]/95 text-xs font-medium text-slate-100 hover:bg-[#17233f] inline-flex items-center gap-1.5 shadow-xl cursor-pointer z-10"
            >
              <Building2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>House Controls</span>
            </button>
          )}

          {/* Top-Right Multi-View Camera Angle & Fullscreen Controls */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-[#0b1120]/90 border border-[#243252] rounded-lg p-1 shadow-xl">
            {(
              [
                ["iso", "3/4"],
                ["front", "Front"],
                ["rear", "Rear"],
                ["side", "Side"],
                ["top", "Top"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSetCameraAngle(id)}
                className={`h-6 px-2 rounded text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  cameraAngle === id
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-[#17233f]"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title="Toggle fullscreen viewport"
              className="h-6 px-1.5 rounded text-slate-300 hover:text-white hover:bg-[#17233f] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>

          {/* Subtle Scroll-for-Details Button at Bottom-Right */}
          <button
            type="button"
            onClick={scrollToDetails}
            className="hidden sm:inline-flex absolute bottom-3 right-3 h-8 px-3 rounded-lg border border-[#243252] bg-[#0b1120]/95 text-[11px] font-medium text-slate-200 hover:bg-[#17233f] items-center gap-1.5 shadow-xl cursor-pointer z-10 whitespace-nowrap"
          >
            <ArrowDown className="w-3 h-3 text-cyan-400" />
            <span>Scroll for details</span>
          </button>

          {/* Collapsible Unified Bottom Control Dock (no backdrop-blur over WebGL) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[calc(100%-24px)] z-10">
            {dockOpen ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#243252] bg-[#0b1120]/95 shadow-2xl">
                <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#243252]">
                  {(Object.keys(LIGHTING_CONFIGS) as LightingPreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLighting(key)}
                      className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        lighting === key
                          ? "bg-blue-600 text-white"
                          : "text-slate-300 hover:bg-[#17233f]"
                      }`}
                    >
                      {LIGHTING_CONFIGS[key].label}
                    </button>
                  ))}
                </div>

                {/* Exploded View Control */}
                <label className="hidden md:flex items-center gap-1.5 px-1.5 pr-2 border-r border-[#243252] text-[11px] text-slate-300 whitespace-nowrap">
                  <Layers className="w-3 h-3 text-cyan-400" />
                  <span>Explode</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={explode}
                    onChange={(e) => setExplode(Number(e.target.value))}
                    className="w-16 accent-cyan-400 cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setWireframe((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    wireframe ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-[#17233f]"
                  }`}
                >
                  <Square className="w-3 h-3" />
                  <span>Wire</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showGrid ? "bg-blue-600/25 text-blue-300" : "text-slate-300 hover:bg-[#17233f]"
                  }`}
                >
                  <Grid3X3 className="w-3 h-3" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`h-7 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    autoRotate ? "bg-blue-600/25 text-blue-300" : "text-slate-300 hover:bg-[#17233f]"
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Spin</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="h-7 px-2 rounded-md text-[11px] font-medium text-slate-200 hover:bg-[#17233f] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>

                <span className="h-4 w-px bg-[#243252] mx-0.5 hidden sm:block" />

                <button
                  type="button"
                  onClick={handleExportGLB}
                  className="h-7 px-2 rounded-md text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/15 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>GLB</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportGLTF}
                  className="h-7 px-2 rounded-md text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>GLTF</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportOBJ}
                  className="h-7 px-2 rounded-md text-[11px] font-semibold text-violet-300 hover:bg-violet-500/15 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>OBJ</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportSTL}
                  className="h-7 px-2 rounded-md text-[11px] font-semibold text-amber-300 hover:bg-amber-500/15 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>STL</span>
                </button>
                <button
                  type="button"
                  onClick={handleRenderHighResImage}
                  className="h-7 px-2 rounded-md text-[11px] font-medium text-slate-200 hover:bg-[#17233f] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDockOpen(false)}
                  title="Hide controls"
                  className="h-7 px-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#17233f] cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setDockOpen(true)}
                className="h-8 px-3 rounded-xl border border-[#243252] bg-[#0b1120]/95 text-xs font-medium text-slate-200 hover:bg-[#17233f] inline-flex items-center gap-1.5 shadow-xl whitespace-nowrap cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Controls</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive 2D Architectural Floor Plan (Architecture Mode) */}
      {mode === "house_builder" && showFloorPlan2D && (
        <FloorPlan2D config={houseConfig} />
      )}

      {/* Full-Page Below-Stage Model Details Section (User Scrolls Down Page) */}
      <Studio3DDetails
        spec={spec}
        metrics={metrics}
        lightingLabel={LIGHTING_CONFIGS[lighting].label}
        lightingDetails={LIGHTING_CONFIGS[lighting].details}
        categoryLabel={categoryLabel}
        onExportGLB={handleExportGLB}
        onExportGLTF={handleExportGLTF}
        onExportOBJ={handleExportOBJ}
        onExportSTL={handleExportSTL}
        onRenderPNG={handleRenderHighResImage}
      />

      {/* Rendered 3D Image Lightbox Modal */}
      {renderPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-[#1d2842] bg-[#0b1120] overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#1d2842] flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-white truncate">
                {spec.title} · {LIGHTING_CONFIGS[lighting].label} Render
              </div>
              <button
                type="button"
                onClick={() => setRenderPreview(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#050812] p-3 flex items-center justify-center">
              <img
                src={renderPreview}
                alt={`${spec.title} 3D render`}
                className="max-h-[60vh] w-auto rounded-xl border border-white/10"
              />
            </div>
            <div className="px-4 py-3 border-t border-[#1d2842] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const link = document.createElement("a");
                  link.href = renderPreview;
                  link.download = `${safeFilename}-${lighting}.png`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                }}
                className="h-9 px-3.5 rounded-lg border border-[#243252] text-xs font-medium text-slate-200 hover:bg-[#17233f] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                disabled={savingRender}
                onClick={() => void handleSaveRenderToLibrary()}
                className="h-9 px-4 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingRender ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Render to Library</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
