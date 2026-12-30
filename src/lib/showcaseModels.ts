import type { Model3DPart, Model3DSpec } from "../types";
import {
  buildBluetoothSpeakerModel,
  buildSmartphoneModel,
  buildSmartwatchModel,
  buildTabletModel,
} from "./electronicsModels";

export type ShowcaseArchetype =
  | "sports_car"
  | "suv"
  | "motorcycle"
  | "fighter_jet"
  | "drone"
  | "mech"
  | "watch"
  | "acoustic_guitar"
  | "headphones"
  | "laptop"
  | "smartphone"
  | "tablet"
  | "smartwatch"
  | "bluetooth_speaker";

export interface ShowcaseCustomization {
  title?: string;
  description?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  finish?: "gloss" | "matte" | "metallic" | "carbon";
  specs?: Array<{ label: string; value: string }>;
  cameraCount?: 2 | 3;
}

export function detectShowcaseArchetype(prompt: string, category?: string): ShowcaseArchetype | null {
  const p = prompt.toLowerCase();
  if (/\b(house|villa|home|bungalow|mansion|cottage|apartment|duplex|building|temple|tower|castle|bridge)\b/.test(p)) {
    return null;
  }
  if (/\b(suv|jeep|g-?wagon|g63|range rover|defender|fortuner|thar|land cruiser|cybertruck|pickup|truck|off[- ]?road)\b/.test(p)) {
    return "suv";
  }
  if (/\b(bike|motorbike|motorcycle|superbike|ducati|ninja|kawasaki|yamaha|hayabusa|harley|scooter|ktm)\b/.test(p)) {
    return "motorcycle";
  }
  if (/\b(fighter|jet|f-?22|f-?35|su-?57|rafale|airplane|aeroplane|aircraft|plane|warplane|stealth jet)\b/.test(p)) {
    return "fighter_jet";
  }
  if (/\b(drone|quadcopter|uav|dji|fpv)\b/.test(p)) {
    return "drone";
  }
  if (/\b(smart ?watch|apple watch|galaxy watch|wearable)\b/.test(p)) {
    return "smartwatch";
  }
  if (/\b(smartphone|iphone|android phone|mobile phone|cell ?phone|handset|phone)\b/.test(p)) {
    return "smartphone";
  }
  if (/\b(tablet|ipad|galaxy tab|slate pc)\b/.test(p)) {
    return "tablet";
  }
  if (/\b(speaker|bluetooth speaker|boombox|soundbar|subwoofer)\b/.test(p)) {
    return "bluetooth_speaker";
  }
  if (/\b(watch|rolex|chronograph|omega|timepiece|wrist ?watch)\b/.test(p)) {
    return "watch";
  }
  if (/\b(guitar|acoustic guitar|electric guitar|ukulele)\b/.test(p)) {
    return "acoustic_guitar";
  }
  if (/\b(headphone|headphones|headset|earphone|airpods max|sony xm)\b/.test(p)) {
    return "headphones";
  }
  if (/\b(laptop|macbook|notebook|ultrabook|thinkpad)\b/.test(p)) {
    return "laptop";
  }
  if (/\b(mech|mecha|robot|gundam|iron man|cyborg|guardian bot|android|transformer)\b/.test(p)) {
    return "mech";
  }
  if (/\b(car|supercar|hypercar|sports ?car|ferrari|lamborghini|lambo|porsche|bmw|audi|mercedes|amg|mclaren|bugatti|mustang|tesla|gtr|supra|sedan|coupe|roadster|race ?car|racing car|formula|f1)\b/.test(p)) {
    return "sports_car";
  }
  if (category === "vehicles" && /\b(auto|vehicle|wheels)\b/.test(p)) {
    return "sports_car";
  }
  return null;
}

export function extractQuickColor(prompt: string): { primary?: string; finish?: "gloss" | "matte" | "metallic" | "carbon" } {
  const p = prompt.toLowerCase();
  const finish: "gloss" | "matte" | "metallic" | "carbon" | undefined =
    p.includes("matte") ? "matte"
      : p.includes("carbon") ? "carbon"
      : p.includes("metallic") || p.includes("chrome") ? "metallic"
      : p.includes("gloss") ? "gloss"
      : undefined;

  const colorMap: Array<[RegExp, string]> = [
    [/\b(red|crimson|ferrari|rosso|scarlet)\b/, "#b91c1c"],
    [/\b(blue|sapphire|navy|cobalt)\b/, "#1d4ed8"],
    [/\b(cyan|teal|aqua|turquoise)\b/, "#0891b2"],
    [/\b(black|obsidian|stealth|midnight)\b/, "#181d26"],
    [/\b(white|pearl|ivory|cream)\b/, "#eef2f6"],
    [/\b(silver|platinum|titanium|gray|grey|gunmetal)\b/, "#94a3b8"],
    [/\b(yellow|gold|mustard|lambo yellow)\b/, "#ca8a04"],
    [/\b(orange|papaya|mclaren|amber)\b/, "#d95b16"],
    [/\b(green|emerald|british racing|olive|mint)\b/, "#15803d"],
    [/\b(purple|violet|amethyst)\b/, "#6d28d9"],
    [/\b(pink|rose)\b/, "#be185d"],
    [/\b(bronze|copper|brown|espresso)\b/, "#8c5a3c"],
  ];

  for (const [re, hex] of colorMap) {
    if (re.test(p)) return { primary: hex, finish };
  }
  return { finish };
}

function paintProps(finish: "gloss" | "matte" | "metallic" | "carbon" = "gloss") {
  if (finish === "matte") {
    return { material: "car_paint", metalness: 0.28, roughness: 0.68, clearcoat: 0.08 };
  }
  if (finish === "carbon") {
    return { material: "carbon_fiber", metalness: 0.35, roughness: 0.34, clearcoat: 0.72 };
  }
  if (finish === "metallic") {
    return { material: "car_paint", metalness: 0.88, roughness: 0.16, clearcoat: 1.0 };
  }
  return { material: "car_paint", metalness: 0.62, roughness: 0.18, clearcoat: 1.0 };
}

/** Multi-part automotive wheel assembly (tire + tread + alloy barrel + 5 spokes + rotor + caliper) */
function addWheelAssembly(
  parts: Model3DPart[],
  label: string,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  width: number,
  sideSign: 1 | -1,
  rimColor: string,
  caliperColor: string
) {
  const hw = width / 2;
  // Sculpted tire profile revolved around Y then rotated onto Z axle
  const tireProfile: [number, number][] = [
    [radius * 0.66, -hw * 0.92],
    [radius * 0.84, -hw],
    [radius * 0.98, -hw * 0.88],
    [radius, -hw * 0.62],
    [radius, hw * 0.62],
    [radius * 0.98, hw * 0.88],
    [radius * 0.84, hw],
    [radius * 0.66, hw * 0.92],
  ];
  parts.push({
    name: `${label}_tire`,
    group: "Wheels & Brakes",
    shape: "lathe",
    profilePoints: tireProfile,
    position: [cx, cy, cz],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1, 1, 1],
    color: "#1b1f26",
    material: "rubber",
    metalness: 0.05,
    roughness: 0.88,
  });

  // Outer alloy barrel lip
  const rimProfile: [number, number][] = [
    [radius * 0.56, -hw * 0.8],
    [radius * 0.68, -hw * 0.82],
    [radius * 0.68, hw * 0.82],
    [radius * 0.62, hw * 0.88],
    [radius * 0.56, hw * 0.72],
  ];
  parts.push({
    name: `${label}_rim_barrel`,
    group: "Wheels & Brakes",
    shape: "lathe",
    profilePoints: rimProfile,
    position: [cx, cy, cz],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1, 1, 1],
    color: rimColor,
    material: "anodized",
    metalness: 0.9,
    roughness: 0.18,
  });

  // Slotted brake rotor disc
  parts.push({
    name: `${label}_brake_rotor`,
    group: "Wheels & Brakes",
    shape: "cylinder",
    position: [cx, cy, cz - sideSign * hw * 0.08],
    rotation: [Math.PI / 2, 0, 0],
    scale: [radius * 1.02, 0.035, radius * 1.02],
    color: "#9ca3af",
    material: "metal",
    metalness: 0.92,
    roughness: 0.34,
  });

  // Painted brake caliper
  parts.push({
    name: `${label}_caliper`,
    group: "Wheels & Brakes",
    shape: "rounded_box",
    bevel: 0.12,
    position: [cx - radius * 0.28, cy + radius * 0.18, cz + sideSign * hw * 0.02],
    rotation: [0, 0, 0.4],
    scale: [radius * 0.28, radius * 0.46, 0.09],
    color: caliperColor,
    material: "car_paint",
    metalness: 0.35,
    roughness: 0.25,
    clearcoat: 0.9,
  });

  // 5-spoke split alloy wheel star
  const spokeZ = cz + sideSign * hw * 0.62;
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    parts.push({
      name: `${label}_spoke_${i + 1}`,
      group: "Wheels & Brakes",
      shape: "rounded_box",
      bevel: 0.1,
      position: [
        cx + Math.cos(ang) * radius * 0.33,
        cy + Math.sin(ang) * radius * 0.33,
        spokeZ,
      ],
      rotation: [0, 0, ang],
      scale: [radius * 0.64, radius * 0.1, 0.045],
      color: rimColor,
      material: "anodized",
      metalness: 0.92,
      roughness: 0.16,
    });
  }

  // Center lock hub cap
  parts.push({
    name: `${label}_hub`,
    group: "Wheels & Brakes",
    shape: "cylinder",
    position: [cx, cy, spokeZ + sideSign * 0.025],
    rotation: [Math.PI / 2, 0, 0],
    scale: [radius * 0.24, 0.055, radius * 0.24],
    color: caliperColor,
    material: "chrome",
    metalness: 0.95,
    roughness: 0.12,
  });
}

function buildSportsCar(custom?: ShowcaseCustomization): Model3DSpec {
  const paint = custom?.primaryColor || "#b91c1c";
  const rim = custom?.secondaryColor || "#cbd5e1";
  const caliper = custom?.accentColor || "#ef4444";
  const p = paintProps(custom?.finish || "gloss");
  const parts: Model3DPart[] = [];

  // Low beveled sculpted supercar side silhouette (X = front +, rear -)
  const lowerHull: [number, number][] = [
    [-2.18, 0.24],
    [-2.24, 0.56],
    [-2.12, 0.88],
    [-1.45, 0.96],
    [-0.95, 0.95],
    [-0.25, 0.86],
    [0.72, 0.83],
    [1.38, 0.78],
    [1.92, 0.66],
    [2.26, 0.44],
    [2.24, 0.2],
    [1.72, 0.18],
    [1.56, 0.6],
    [1.1, 0.6],
    [0.94, 0.18],
    [-0.92, 0.18],
    [-1.08, 0.62],
    [-1.56, 0.62],
    [-1.72, 0.2],
  ];
  parts.push({
    name: "body_lower_hull",
    group: "Body",
    shape: "extrude",
    profilePoints: lowerHull,
    depth: 1.72,
    bevel: 0.075,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: paint,
    ...p,
  });

  // Sculpted upper hood power dome
  parts.push({
    name: "hood_sculpt",
    group: "Body",
    shape: "extrude",
    profilePoints: [
      [0.62, 0.8],
      [1.3, 0.79],
      [1.9, 0.65],
      [2.16, 0.48],
      [1.82, 0.46],
      [0.62, 0.74],
    ],
    depth: 1.24,
    bevel: 0.055,
    position: [0, 0.025, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: paint,
    ...p,
  });

  // Wide flared fenders / muscular rear haunches
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `rear_haunch_${s < 0 ? "l" : "r"}`,
      group: "Body",
      shape: "rounded_box",
      bevel: 0.18,
      position: [-1.18, 0.78, s * 0.82],
      rotation: [0, s * -0.05, -0.06],
      scale: [1.55, 0.36, 0.34],
      color: paint,
      ...p,
    });
    parts.push({
      name: `front_fender_${s < 0 ? "l" : "r"}`,
      group: "Body",
      shape: "rounded_box",
      bevel: 0.2,
      position: [1.34, 0.72, s * 0.81],
      rotation: [0, s * 0.04, 0.08],
      scale: [1.28, 0.3, 0.32],
      color: paint,
      ...p,
    });
    // Carbon side intake scoop blade
    parts.push({
      name: `side_intake_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.08,
      position: [-0.45, 0.54, s * 0.92],
      rotation: [0, s * 0.08, -0.14],
      scale: [0.88, 0.36, 0.08],
      color: "#1a202c",
      material: "carbon_fiber",
      metalness: 0.3,
      roughness: 0.36,
      clearcoat: 0.65,
    });
    // Carbon side skirt
    parts.push({
      name: `side_skirt_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.1,
      position: [0.02, 0.17, s * 0.9],
      rotation: [0, 0, 0],
      scale: [1.94, 0.07, 0.22],
      color: "#151921",
      material: "carbon_fiber",
      metalness: 0.25,
      roughness: 0.4,
      clearcoat: 0.55,
    });
    // Wing mirror stalk & aero housing
    parts.push({
      name: `mirror_stalk_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.12,
      position: [0.58, 0.9, s * 0.88],
      rotation: [s * 0.35, 0, 0],
      scale: [0.1, 0.08, 0.22],
      color: "#1e2430",
      material: "carbon_fiber",
      metalness: 0.35,
      roughness: 0.3,
    });
    parts.push({
      name: `mirror_cap_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.22,
      position: [0.54, 0.96, s * 0.99],
      rotation: [0, s * -0.18, 0],
      scale: [0.22, 0.095, 0.15],
      color: paint,
      ...p,
    });
  }

  // Fastback aerodynamic greenhouse glass canopy
  const canopyProfile: [number, number][] = [
    [-1.48, 0.9],
    [-0.92, 1.18],
    [-0.18, 1.24],
    [0.28, 1.19],
    [0.92, 0.83],
    [-1.42, 0.82],
  ];
  parts.push({
    name: "cabin_glass_canopy",
    group: "Cabin & Glass",
    shape: "extrude",
    profilePoints: canopyProfile,
    depth: 1.32,
    bevel: 0.06,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#0f172a",
    material: "glass",
    metalness: 0.25,
    roughness: 0.06,
    opacity: 0.72,
    clearcoat: 1.0,
  });

  // Painted roof spine arch
  parts.push({
    name: "roof_panel",
    group: "Body",
    shape: "extrude",
    profilePoints: [
      [-0.86, 1.2],
      [-0.18, 1.265],
      [0.26, 1.21],
      [0.22, 1.18],
      [-0.82, 1.16],
    ],
    depth: 1.12,
    bevel: 0.03,
    position: [0, 0.015, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#111622",
    material: "carbon_fiber",
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: 0.9,
  });

  // Visible Interior (bucket seats, dashboard, steering wheel)
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `seat_${s < 0 ? "l" : "r"}`,
      group: "Interior",
      shape: "rounded_box",
      bevel: 0.16,
      position: [-0.22, 0.78, s * 0.34],
      rotation: [0, 0, 0.22],
      scale: [0.36, 0.56, 0.42],
      color: "#222732",
      material: "leather",
      metalness: 0.05,
      roughness: 0.82,
    });
  }
  parts.push({
    name: "steering_wheel",
    group: "Interior",
    shape: "torus",
    position: [0.32, 0.86, 0.34],
    rotation: [0, Math.PI / 2 - 0.15, 0.35],
    scale: [0.16, 0.16, 0.16],
    color: "#111827",
    material: "leather",
    metalness: 0.1,
    roughness: 0.75,
  });

  // Carbon front splitter & grille intake
  parts.push({
    name: "front_splitter",
    group: "Aero & Trim",
    shape: "rounded_box",
    bevel: 0.1,
    position: [2.16, 0.165, 0],
    rotation: [0, 0, 0],
    scale: [0.56, 0.055, 1.88],
    color: "#11151d",
    material: "carbon_fiber",
    metalness: 0.3,
    roughness: 0.34,
    clearcoat: 0.7,
  });
  parts.push({
    name: "front_intake_grille",
    group: "Aero & Trim",
    shape: "rounded_box",
    bevel: 0.08,
    position: [2.25, 0.32, 0],
    rotation: [0, 0, 0],
    scale: [0.12, 0.18, 1.18],
    color: "#090c12",
    material: "metal",
    metalness: 0.4,
    roughness: 0.65,
  });

  // Slim aggressive LED DRL headlights
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `headlight_${s < 0 ? "l" : "r"}`,
      group: "Lighting",
      shape: "rounded_box",
      bevel: 0.18,
      position: [2.12, 0.56, s * 0.63],
      rotation: [0, s * -0.25, -0.18],
      scale: [0.42, 0.085, 0.24],
      color: "#f8fafc",
      material: "emissive",
      emissive: "#e0f2fe",
      emissiveIntensity: 2.2,
      metalness: 0.2,
      roughness: 0.1,
    });
  }

  // Full-width LED taillight bar
  parts.push({
    name: "taillight_bar",
    group: "Lighting",
    shape: "rounded_box",
    bevel: 0.18,
    position: [-2.26, 0.74, 0],
    rotation: [0, 0, 0],
    scale: [0.09, 0.065, 1.54],
    color: "#dc2626",
    material: "emissive",
    emissive: "#ff2d2d",
    emissiveIntensity: 2.1,
    metalness: 0.15,
    roughness: 0.12,
  });

  // Rear diffuser + vertical aero fins + twin chrome exhaust pipes
  parts.push({
    name: "rear_diffuser",
    group: "Aero & Trim",
    shape: "rounded_box",
    bevel: 0.08,
    position: [-2.18, 0.28, 0],
    rotation: [0, 0, -0.18],
    scale: [0.36, 0.22, 1.46],
    color: "#11151d",
    material: "carbon_fiber",
    metalness: 0.28,
    roughness: 0.36,
  });
  for (const fz of [-0.52, -0.18, 0.18, 0.52]) {
    parts.push({
      name: `diffuser_fin_${fz}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.08,
      position: [-2.28, 0.23, fz],
      rotation: [0, 0, -0.22],
      scale: [0.24, 0.19, 0.03],
      color: "#0f172a",
      material: "carbon_fiber",
      metalness: 0.3,
      roughness: 0.32,
    });
  }
  for (const ez of [-0.36, -0.24, 0.24, 0.36]) {
    parts.push({
      name: `exhaust_${ez}`,
      group: "Exhaust",
      shape: "tube",
      tubeRadius: 0.048,
      pathPoints: [
        [-1.95, 0.34, ez],
        [-2.22, 0.35, ez],
        [-2.34, 0.355, ez],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#cbd5e1",
      material: "chrome",
      metalness: 0.96,
      roughness: 0.12,
    });
  }

  // Swan-neck carbon-fiber GT rear wing
  parts.push({
    name: "rear_wing_blade",
    group: "Aero & Trim",
    shape: "extrude",
    profilePoints: [
      [-0.22, 0.02],
      [0.18, 0.055],
      [0.2, 0.02],
      [-0.18, -0.02],
    ],
    depth: 1.88,
    bevel: 0.015,
    position: [-2.16, 1.15, 0],
    rotation: [0, 0, 0.14],
    scale: [1, 1, 1],
    color: "#151a24",
    material: "carbon_fiber",
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: 0.85,
  });
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `wing_pylon_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "tube",
      tubeRadius: 0.028,
      pathPoints: [
        [-1.98, 0.88, s * 0.44],
        [-2.14, 1.05, s * 0.44],
        [-2.16, 1.17, s * 0.44],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#1e293b",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.24,
    });
    parts.push({
      name: `wing_endplate_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.1,
      position: [-2.16, 1.14, s * 0.96],
      rotation: [0, 0, 0.08],
      scale: [0.46, 0.24, 0.03],
      color: paint,
      ...p,
    });
  }

  // 4 realistic multi-part wheels seated flush on y = 0 (radius = 0.34m)
  addWheelAssembly(parts, "front_left", 1.33, 0.34, 0.86, 0.34, 0.27, 1, rim, caliper);
  addWheelAssembly(parts, "front_right", 1.33, 0.34, -0.86, 0.34, 0.27, -1, rim, caliper);
  addWheelAssembly(parts, "rear_left", -1.32, 0.36, 0.89, 0.36, 0.32, 1, rim, caliper);
  addWheelAssembly(parts, "rear_right", -1.32, 0.36, -0.89, 0.36, 0.32, -1, rim, caliper);

  // Clean dark studio showroom plinth removed so car tires touch the ground directly
  return {
    title: custom?.title || "Apex GT-R Supercar",
    description:
      custom?.description ||
      "Sculpted mid-engine sports coupe featuring beveled aerodynamic bodywork, carbon-fiber aero package, tinted glass greenhouse, visible interior cockpit, and multi-spoke alloy wheels with slotted brake rotors.",
    background: "#0d1322",
    keyLightColor: "#fff4e4",
    rimLightColor: "#7ab8ff",
    engine: "procedural_cad",
    archetype: "sports_car",
    specs: custom?.specs || [
      { label: "Length × Width", value: "4.62 m × 1.98 m" },
      { label: "Wheelbase", value: "2.65 m" },
      { label: "Body Finish", value: `${(custom?.finish || "gloss").toUpperCase()} Clearcoat` },
      { label: "Aero Package", value: "Carbon Splitter, Diffuser & GT Wing" },
      { label: "Wheel Setup", value: "19\"/20\" 5-Spoke Forged Alloy" },
      { label: "Lighting", value: "Slim LED DRLs & Full Rear Bar" },
    ],
    buildNotes: [
      "Extruded side-profile hull and hood sculpted with smooth bevels to avoid boxy primitives.",
      "Revolved LatheGeometry tires and deep-dish alloy rim barrels rotated onto axle axes with 5-spoke stars, brake rotors, and painted calipers.",
      "Curved CatmullRom spline TubeGeometry used for quad exhaust tips and swan-neck wing pylons.",
      "Metallic flake clearcoat MeshPhysicalMaterial balanced against matte vulcanized rubber and 2×2 twill carbon fiber.",
    ],
    parts,
  };
}

function buildSUV(custom?: ShowcaseCustomization): Model3DSpec {
  const paint = custom?.primaryColor || "#e2e8f0";
  const rim = custom?.secondaryColor || "#cbd5e1";
  const caliper = custom?.accentColor || "#f59e0b";
  const p = paintProps(custom?.finish || "metallic");
  const parts: Model3DPart[] = [];

  const profile: [number, number][] = [
    [-2.22, 0.36],
    [-2.26, 1.05],
    [-2.14, 1.72],
    [-1.92, 1.82],
    [0.52, 1.82],
    [1.14, 1.18],
    [2.16, 1.08],
    [2.24, 0.42],
    [1.82, 0.34],
    [1.64, 0.84],
    [1.04, 0.84],
    [0.86, 0.34],
    [-0.98, 0.34],
    [-1.16, 0.84],
    [-1.76, 0.84],
    [-1.92, 0.36],
  ];
  parts.push({
    name: "suv_body_hull",
    group: "Body",
    shape: "extrude",
    profilePoints: profile,
    depth: 1.82,
    bevel: 0.08,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: paint,
    ...p,
  });

  // Wraparound tinted cabin windows
  parts.push({
    name: "cabin_glass_wrap",
    group: "Cabin & Glass",
    shape: "extrude",
    profilePoints: [
      [-2.04, 1.24],
      [-1.88, 1.72],
      [0.48, 1.72],
      [1.02, 1.22],
    ],
    depth: 1.84,
    bevel: 0.03,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#0f172a",
    material: "glass",
    metalness: 0.25,
    roughness: 0.06,
    opacity: 0.78,
    clearcoat: 1.0,
  });

  // Roof rails via spline tube
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `roof_rail_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "tube",
      tubeRadius: 0.032,
      pathPoints: [
        [-1.88, 1.85, s * 0.72],
        [-1.68, 1.94, s * 0.72],
        [0.2, 1.94, s * 0.72],
        [0.4, 1.85, s * 0.72],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#cbd5e1",
      material: "anodized",
      metalness: 0.88,
      roughness: 0.22,
    });
    // Side running board step
    parts.push({
      name: `side_step_${s < 0 ? "l" : "r"}`,
      group: "Aero & Trim",
      shape: "rounded_box",
      bevel: 0.08,
      position: [-0.06, 0.29, s * 0.96],
      rotation: [0, 0, 0],
      scale: [1.85, 0.075, 0.24],
      color: "#1f2937",
      material: "metal",
      metalness: 0.65,
      roughness: 0.42,
    });
    // Headlights
    parts.push({
      name: `headlight_${s < 0 ? "l" : "r"}`,
      group: "Lighting",
      shape: "rounded_box",
      bevel: 0.14,
      position: [2.22, 0.92, s * 0.68],
      rotation: [0, 0, 0],
      scale: [0.18, 0.18, 0.34],
      color: "#f8fafc",
      material: "emissive",
      emissive: "#fef3c7",
      emissiveIntensity: 2.0,
      metalness: 0.15,
      roughness: 0.1,
    });
    // Taillights
    parts.push({
      name: `taillight_${s < 0 ? "l" : "r"}`,
      group: "Lighting",
      shape: "rounded_box",
      bevel: 0.14,
      position: [-2.26, 1.04, s * 0.72],
      rotation: [0, 0, 0],
      scale: [0.12, 0.32, 0.24],
      color: "#dc2626",
      material: "emissive",
      emissive: "#ff2d2d",
      emissiveIntensity: 1.9,
      metalness: 0.15,
      roughness: 0.12,
    });
  }

  // Front grille & skid plate
  parts.push({
    name: "front_grille",
    group: "Aero & Trim",
    shape: "rounded_box",
    bevel: 0.08,
    position: [2.25, 0.88, 0],
    rotation: [0, 0, 0],
    scale: [0.12, 0.36, 0.96],
    color: "#111827",
    material: "chrome",
    metalness: 0.85,
    roughness: 0.24,
  });
  parts.push({
    name: "front_skid_plate",
    group: "Aero & Trim",
    shape: "rounded_box",
    bevel: 0.1,
    position: [2.18, 0.44, 0],
    rotation: [0, 0, 0.25],
    scale: [0.34, 0.16, 1.18],
    color: "#94a3b8",
    material: "anodized",
    metalness: 0.82,
    roughness: 0.28,
  });

  // Rear mounted spare wheel housing
  parts.push({
    name: "rear_spare_cover",
    group: "Aero & Trim",
    shape: "cylinder",
    position: [-2.35, 1.02, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.76, 0.24, 0.76],
    color: paint,
    ...p,
  });

  // 4 off-road wheels flush at y = 0 (radius = 0.42m)
  addWheelAssembly(parts, "front_left", 1.34, 0.42, 0.95, 0.42, 0.3, 1, rim, caliper);
  addWheelAssembly(parts, "front_right", 1.34, 0.42, -0.95, 0.42, 0.3, -1, rim, caliper);
  addWheelAssembly(parts, "rear_left", -1.46, 0.42, 0.95, 0.42, 0.3, 1, rim, caliper);
  addWheelAssembly(parts, "rear_right", -1.46, 0.42, -0.95, 0.42, 0.3, -1, rim, caliper);

  return {
    title: custom?.title || "Apex Expedition SUV",
    description:
      custom?.description ||
      "Full-size luxury off-road SUV with beveled monocoque chassis, wraparound tinted cabin glass, anodized roof rails, skid plate, side steps, and high-profile forged wheels.",
    background: "#0d1322",
    keyLightColor: "#fff4e4",
    rimLightColor: "#93c5fd",
    engine: "procedural_cad",
    archetype: "suv",
    specs: custom?.specs || [
      { label: "Length × Height", value: "4.68 m × 1.94 m" },
      { label: "Ground Clearance", value: "0.34 m" },
      { label: "Wheel Size", value: "21\" All-Terrain Alloy" },
      { label: "Body Finish", value: `${(custom?.finish || "metallic").toUpperCase()} Clearcoat` },
    ],
    buildNotes: [
      "Extruded high-clearance SUV silhouette with beveled edges and arched wheel wells.",
      "Curved spline TubeGeometry roof rails paired with brushed anodized side protection.",
      "Revolved tire sidewalls and 5-spoke machined alloy wheels with slotted brake rotors.",
    ],
    parts,
  };
}

function buildMotorcycle(custom?: ShowcaseCustomization): Model3DSpec {
  const paint = custom?.primaryColor || "#dc2626";
  const rim = custom?.secondaryColor || "#cbd5e1";
  const accent = custom?.accentColor || "#f59e0b";
  const p = paintProps(custom?.finish || "gloss");
  const parts: Model3DPart[] = [];

  // Wheels flush on y = 0 (radius = 0.33m)
  addWheelAssembly(parts, "front_wheel", 0.86, 0.33, 0, 0.33, 0.14, 1, rim, accent);
  addWheelAssembly(parts, "rear_wheel", -0.86, 0.33, 0, 0.33, 0.22, 1, rim, accent);

  // Twin inverted front forks
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `front_fork_${s < 0 ? "l" : "r"}`,
      group: "Suspension",
      shape: "tube",
      tubeRadius: 0.028,
      pathPoints: [
        [0.86, 0.33, s * 0.11],
        [0.64, 0.78, s * 0.11],
        [0.52, 1.02, s * 0.11],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: accent,
      material: "anodized",
      metalness: 0.9,
      roughness: 0.2,
    });
    // Rear swingarm
    parts.push({
      name: `swingarm_${s < 0 ? "l" : "r"}`,
      group: "Chassis",
      shape: "tube",
      tubeRadius: 0.03,
      pathPoints: [
        [-0.86, 0.33, s * 0.15],
        [-0.36, 0.44, s * 0.16],
        [-0.14, 0.48, s * 0.14],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#334155",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.28,
    });
  }

  // Sculpted fuel tank & front sport fairing
  parts.push({
    name: "tank_fairing",
    group: "Body",
    shape: "extrude",
    profilePoints: [
      [-0.38, 0.72],
      [-0.18, 0.96],
      [0.2, 1.05],
      [0.62, 0.98],
      [0.82, 0.78],
      [0.52, 0.56],
      [-0.08, 0.58],
    ],
    depth: 0.34,
    bevel: 0.06,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: paint,
    ...p,
  });

  // Tail cowl
  parts.push({
    name: "tail_cowl",
    group: "Body",
    shape: "extrude",
    profilePoints: [
      [-1.08, 0.92],
      [-0.56, 0.84],
      [-0.3, 0.72],
      [-0.44, 0.68],
      [-1.02, 0.84],
    ],
    depth: 0.24,
    bevel: 0.04,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: paint,
    ...p,
  });

  // Seat cushion
  parts.push({
    name: "rider_seat",
    group: "Chassis",
    shape: "rounded_box",
    bevel: 0.22,
    position: [-0.36, 0.8, 0],
    rotation: [0, 0, 0.14],
    scale: [0.46, 0.09, 0.26],
    color: "#1b1f26",
    material: "leather",
    metalness: 0.05,
    roughness: 0.86,
  });

  // Dark exposed engine block
  parts.push({
    name: "engine_block",
    group: "Powertrain",
    shape: "rounded_box",
    bevel: 0.12,
    position: [0.06, 0.52, 0],
    rotation: [0, 0, -0.2],
    scale: [0.52, 0.38, 0.28],
    color: "#222732",
    material: "metal",
    metalness: 0.82,
    roughness: 0.34,
  });

  // Curved titanium exhaust header & muffler
  parts.push({
    name: "exhaust_pipe",
    group: "Powertrain",
    shape: "tube",
    tubeRadius: 0.036,
    pathPoints: [
      [0.24, 0.44, 0.16],
      [0.08, 0.26, 0.18],
      [-0.34, 0.32, 0.2],
      [-0.78, 0.58, 0.22],
      [-0.98, 0.68, 0.22],
    ],
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#94a3b8",
    material: "chrome",
    metalness: 0.94,
    roughness: 0.16,
  });

  // Smoked windscreen
  parts.push({
    name: "windscreen",
    group: "Body",
    shape: "extrude",
    profilePoints: [
      [0.44, 1.04],
      [0.74, 0.96],
      [0.72, 0.92],
      [0.42, 0.99],
    ],
    depth: 0.24,
    bevel: 0.015,
    position: [0, 0.08, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#0f172a",
    material: "glass",
    metalness: 0.2,
    roughness: 0.08,
    opacity: 0.58,
  });

  // Handlebars
  parts.push({
    name: "handlebars",
    group: "Chassis",
    shape: "tube",
    tubeRadius: 0.018,
    pathPoints: [
      [0.36, 1.01, -0.34],
      [0.48, 1.02, -0.14],
      [0.48, 1.02, 0.14],
      [0.36, 1.01, 0.34],
    ],
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#1f2937",
    material: "anodized",
    metalness: 0.85,
    roughness: 0.25,
  });

  // Headlight & tail light
  parts.push({
    name: "headlight",
    group: "Lighting",
    shape: "rounded_box",
    bevel: 0.2,
    position: [0.85, 0.82, 0],
    rotation: [0, 0, -0.2],
    scale: [0.1, 0.1, 0.22],
    color: "#f8fafc",
    material: "emissive",
    emissive: "#e0f2fe",
    emissiveIntensity: 2.3,
    metalness: 0.1,
    roughness: 0.1,
  });
  parts.push({
    name: "taillight",
    group: "Lighting",
    shape: "rounded_box",
    bevel: 0.2,
    position: [-1.09, 0.9, 0],
    rotation: [0, 0, 0.25],
    scale: [0.06, 0.05, 0.18],
    color: "#dc2626",
    material: "emissive",
    emissive: "#ff2d2d",
    emissiveIntensity: 2.0,
    metalness: 0.1,
    roughness: 0.1,
  });

  return {
    title: custom?.title || "Apex RR-1000 Superbike",
    description:
      custom?.description ||
      "Track-tuned sport motorcycle featuring sculpted aerodynamic fairing, inverted gold front forks, titanium swept exhaust, exposed engine core, and spoked performance wheels.",
    background: "#0d1322",
    keyLightColor: "#fff4e4",
    rimLightColor: "#60a5fa",
    engine: "procedural_cad",
    archetype: "motorcycle",
    specs: custom?.specs || [
      { label: "Wheelbase", value: "1.72 m" },
      { label: "Seat Height", value: "0.82 m" },
      { label: "Exhaust", value: "Swept Titanium Pipe" },
      { label: "Suspension", value: "Inverted Dual Front Forks" },
    ],
    buildNotes: [
      "Revolved sportbike tires with wider rear contact patch, machined rims, and rotors.",
      "Continuous spline TubeGeometry for inverted forks, swingarm, handlebars, and exhaust.",
      "Clearcoat sculpted tank & fairing paired with textured leather saddle.",
    ],
    parts,
  };
}

function buildFighterJet(custom?: ShowcaseCustomization): Model3DSpec {
  const hull = custom?.primaryColor || "#475569";
  const accent = custom?.accentColor || "#38bdf8";
  const parts: Model3DPart[] = [];

  // Sleek revolved fuselage along X axis (nose +3.6, tail -3.4)
  const fuseProfile: [number, number][] = [
    [0.01, 3.65],
    [0.14, 3.1],
    [0.34, 2.1],
    [0.48, 0.9],
    [0.54, -0.6],
    [0.48, -2.2],
    [0.38, -3.25],
    [0.28, -3.4],
  ];
  parts.push({
    name: "fuselage_core",
    group: "Airframe",
    shape: "lathe",
    profilePoints: fuseProfile,
    position: [0, 1.35, 0],
    rotation: [0, 0, -Math.PI / 2],
    scale: [0.85, 1, 1.35],
    color: hull,
    material: "anodized",
    metalness: 0.72,
    roughness: 0.34,
  });

  // Swept delta main wings
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `main_wing_${s < 0 ? "l" : "r"}`,
      group: "Wings & Aero",
      shape: "extrude",
      profilePoints: [
        [0.9, 0.0],
        [-1.95, 0.0],
        [-2.35, s * 2.55],
        [-1.65, s * 2.55],
      ],
      depth: 0.075,
      bevel: 0.025,
      position: [0, 1.34, s * 0.45],
      rotation: [Math.PI / 2, 0, 0],
      scale: [1, 1, 1],
      color: hull,
      material: "anodized",
      metalness: 0.74,
      roughness: 0.32,
    });
    // Canted vertical stealth tail fins
    parts.push({
      name: `tail_fin_${s < 0 ? "l" : "r"}`,
      group: "Wings & Aero",
      shape: "extrude",
      profilePoints: [
        [-1.95, 0],
        [-3.05, 0],
        [-3.32, 1.08],
        [-2.58, 1.08],
      ],
      depth: 0.055,
      bevel: 0.018,
      position: [0, 1.56, s * 0.6],
      rotation: [s * -0.34, 0, 0],
      scale: [1, 1, 1],
      color: "#334155",
      material: "carbon_fiber",
      metalness: 0.42,
      roughness: 0.36,
    });
    // Horizontal stabilators
    parts.push({
      name: `stabilator_${s < 0 ? "l" : "r"}`,
      group: "Wings & Aero",
      shape: "extrude",
      profilePoints: [
        [-2.45, 0],
        [-3.28, 0],
        [-3.45, s * 1.25],
        [-2.95, s * 1.25],
      ],
      depth: 0.055,
      bevel: 0.015,
      position: [0, 1.32, s * 0.46],
      rotation: [Math.PI / 2, 0, 0],
      scale: [1, 1, 1],
      color: hull,
      material: "anodized",
      metalness: 0.72,
      roughness: 0.32,
    });
    // Side air intakes
    parts.push({
      name: `intake_${s < 0 ? "l" : "r"}`,
      group: "Propulsion",
      shape: "rounded_box",
      bevel: 0.14,
      position: [0.55, 1.26, s * 0.66],
      rotation: [0, s * -0.08, 0],
      scale: [2.1, 0.38, 0.44],
      color: "#1e293b",
      material: "anodized",
      metalness: 0.65,
      roughness: 0.4,
    });
    // Afterburner nozzle + glowing inner ring
    parts.push({
      name: `nozzle_${s < 0 ? "l" : "r"}`,
      group: "Propulsion",
      shape: "cylinder",
      position: [-3.35, 1.32, s * 0.34],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.52, 0.56, 0.52],
      color: "#1e2430",
      material: "metal",
      metalness: 0.92,
      roughness: 0.28,
    });
    parts.push({
      name: `afterburner_glow_${s < 0 ? "l" : "r"}`,
      group: "Propulsion",
      shape: "cylinder",
      position: [-3.6, 1.32, s * 0.34],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.38, 0.08, 0.38],
      color: accent,
      material: "emissive",
      emissive: accent,
      emissiveIntensity: 2.6,
      metalness: 0.1,
      roughness: 0.1,
      animation: "pulse",
    });
  }

  // Golden-tinted stealth bubble canopy
  parts.push({
    name: "cockpit_canopy",
    group: "Cabin & Glass",
    shape: "capsule",
    position: [1.42, 1.72, 0],
    rotation: [0, 0, Math.PI / 2 - 0.06],
    scale: [0.85, 1.65, 0.72],
    color: "#c08420",
    material: "glass",
    metalness: 0.45,
    roughness: 0.06,
    opacity: 0.78,
    clearcoat: 1.0,
  });

  // Tricycle landing gear struts + wheels resting on y = 0
  const gearCoords: Array<[string, number, number]> = [
    ["nose_gear", 2.05, 0],
    ["main_gear_l", -0.82, 0.92],
    ["main_gear_r", -0.82, -0.92],
  ];
  for (const [label, gx, gz] of gearCoords) {
    parts.push({
      name: `${label}_strut`,
      group: "Landing Gear",
      shape: "cylinder",
      position: [gx, 0.72, gz],
      rotation: [0, 0, 0],
      scale: [0.065, 1.15, 0.065],
      color: "#cbd5e1",
      material: "chrome",
      metalness: 0.92,
      roughness: 0.18,
    });
    parts.push({
      name: `${label}_wheel`,
      group: "Landing Gear",
      shape: "cylinder",
      position: [gx, 0.18, gz],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.36, 0.12, 0.36],
      color: "#1b1f26",
      material: "rubber",
      metalness: 0.05,
      roughness: 0.88,
    });
  }

  return {
    title: custom?.title || "F-22X Stealth Interceptor",
    description:
      custom?.description ||
      "Fifth-generation stealth fighter jet featuring area-ruled fuselage, swept delta wings, outward-canted twin stabilizers, gold-tinted canopy, twin afterburners, and grounded tricycle landing gear.",
    background: "#091020",
    keyLightColor: "#fff4e6",
    rimLightColor: "#38bdf8",
    engine: "procedural_cad",
    archetype: "fighter_jet",
    specs: custom?.specs || [
      { label: "Wingspan", value: "6.00 m (scale)" },
      { label: "Fuselage Length", value: "7.05 m (scale)" },
      { label: "Propulsion", value: "Twin Vectoring Afterburners" },
      { label: "Canopy", value: "Gold-Film Optical Glass" },
    ],
    buildNotes: [
      "Area-ruled LatheGeometry fuselage revolved along the longitudinal airframe axis.",
      "Beveled ExtrudeGeometry delta wings, canted vertical stabilizers, and horizontal stabilators.",
      "Pulsing emissive afterburner rings with brushed anodized metal & carbon tail surfaces.",
    ],
    parts,
  };
}

function buildDrone(custom?: ShowcaseCustomization): Model3DSpec {
  const bodyColor = custom?.primaryColor || "#334155";
  const accent = custom?.accentColor || "#06b6d4";
  const parts: Model3DPart[] = [];

  // Central carbon fuselage
  parts.push({
    name: "chassis_core",
    group: "Body",
    shape: "rounded_box",
    bevel: 0.22,
    position: [0, 0.52, 0],
    rotation: [0, 0, 0],
    scale: [1.35, 0.34, 0.72],
    color: bodyColor,
    material: "carbon_fiber",
    metalness: 0.38,
    roughness: 0.34,
    clearcoat: 0.75,
  });

  // 4 swept arms + motor bells + spinning dual blades
  const armAngles = [Math.PI * 0.22, Math.PI * 0.78, -Math.PI * 0.22, -Math.PI * 0.78];
  armAngles.forEach((ang, idx) => {
    const mx = Math.cos(ang) * 1.45;
    const mz = Math.sin(ang) * 1.45;
    parts.push({
      name: `arm_${idx + 1}`,
      group: "Frame",
      shape: "tube",
      tubeRadius: 0.052,
      pathPoints: [
        [Math.cos(ang) * 0.35, 0.5, Math.sin(ang) * 0.22],
        [Math.cos(ang) * 0.92, 0.58, Math.sin(ang) * 0.85],
        [mx, 0.64, mz],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#1e293b",
      material: "carbon_fiber",
      metalness: 0.35,
      roughness: 0.35,
    });
    parts.push({
      name: `motor_${idx + 1}`,
      group: "Propulsion",
      shape: "cylinder",
      position: [mx, 0.71, mz],
      rotation: [0, 0, 0],
      scale: [0.24, 0.16, 0.24],
      color: accent,
      material: "anodized",
      metalness: 0.9,
      roughness: 0.2,
    });
    parts.push({
      name: `propeller_${idx + 1}`,
      group: "Propulsion",
      shape: "rounded_box",
      bevel: 0.2,
      position: [mx, 0.81, mz],
      rotation: [0, idx * 0.6, 0],
      scale: [1.18, 0.025, 0.11],
      color: "#0f172a",
      material: "carbon_fiber",
      metalness: 0.25,
      roughness: 0.38,
      animation: "spin_y",
    });
  });

  // Gimbal camera lens
  parts.push({
    name: "gimbal_housing",
    group: "Camera",
    shape: "rounded_box",
    bevel: 0.2,
    position: [0.58, 0.32, 0],
    rotation: [0, 0, 0],
    scale: [0.26, 0.24, 0.28],
    color: "#111827",
    material: "anodized",
    metalness: 0.85,
    roughness: 0.28,
  });
  parts.push({
    name: "camera_lens",
    group: "Camera",
    shape: "cylinder",
    position: [0.74, 0.32, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.18, 0.14, 0.18],
    color: "#0f172a",
    material: "glass",
    metalness: 0.4,
    roughness: 0.05,
    clearcoat: 1.0,
  });

  // Twin landing skids resting on y = 0
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `skid_${s < 0 ? "l" : "r"}`,
      group: "Frame",
      shape: "tube",
      tubeRadius: 0.032,
      pathPoints: [
        [-0.65, 0.032, s * 0.56],
        [0.65, 0.032, s * 0.56],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#1e293b",
      material: "anodized",
      metalness: 0.8,
      roughness: 0.32,
    });
    for (const sx of [-0.32, 0.32]) {
      parts.push({
        name: `skid_leg_${s}_${sx}`,
        group: "Frame",
        shape: "tube",
        tubeRadius: 0.025,
        pathPoints: [
          [sx, 0.032, s * 0.56],
          [sx, 0.44, s * 0.26],
        ],
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: "#334155",
        material: "carbon_fiber",
        metalness: 0.35,
        roughness: 0.35,
      });
    }
  }

  return {
    title: custom?.title || "Orbis Cine Pro Quadcopter",
    description:
      custom?.description ||
      "Carbon-fiber aerial cinema drone with four swept spline arms, anodized brushless motor bells, spinning rotors, stabilized optical gimbal camera, and landing skids.",
    background: "#0b1120",
    keyLightColor: "#fff4e2",
    rimLightColor: "#06b6d4",
    engine: "procedural_cad",
    archetype: "drone",
    specs: custom?.specs || [
      { label: "Frame", value: "2×2 Carbon Fiber Unibody" },
      { label: "Rotors", value: "4× Brushless High-Torque" },
      { label: "Optics", value: "3-Axis Gimbal Optical Glass" },
    ],
    buildNotes: [
      "Curved CatmullRom spline TubeGeometry arms and landing gear skids.",
      "Live spin_y propeller animation paired with anodized metallic motor housings.",
    ],
    parts,
  };
}

function buildMech(custom?: ShowcaseCustomization): Model3DSpec {
  const armor = custom?.primaryColor || "#475569";
  const accent = custom?.accentColor || "#38bdf8";
  const parts: Model3DPart[] = [];

  for (const s of [-1, 1] as const) {
    // Wide armored feet at y = 0
    parts.push({
      name: `foot_${s < 0 ? "l" : "r"}`,
      group: "Legs",
      shape: "rounded_box",
      bevel: 0.14,
      position: [0.12, 0.14, s * 0.68],
      rotation: [0, 0, 0],
      scale: [0.92, 0.28, 0.48],
      color: "#1e293b",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.3,
    });
    // Shin armor
    parts.push({
      name: `shin_${s < 0 ? "l" : "r"}`,
      group: "Legs",
      shape: "rounded_box",
      bevel: 0.14,
      position: [-0.04, 0.86, s * 0.68],
      rotation: [0, 0, -0.14],
      scale: [0.46, 1.25, 0.42],
      color: armor,
      material: "car_paint",
      metalness: 0.62,
      roughness: 0.26,
      clearcoat: 0.85,
    });
    // Knee shield
    parts.push({
      name: `knee_${s < 0 ? "l" : "r"}`,
      group: "Legs",
      shape: "wedge",
      position: [0.22, 1.48, s * 0.68],
      rotation: [0, 0, -0.25],
      scale: [0.34, 0.38, 0.38],
      color: armor,
      material: "anodized",
      metalness: 0.8,
      roughness: 0.26,
    });
    // Thigh segment
    parts.push({
      name: `thigh_${s < 0 ? "l" : "r"}`,
      group: "Legs",
      shape: "rounded_box",
      bevel: 0.16,
      position: [0.02, 1.98, s * 0.64],
      rotation: [0, 0, 0.16],
      scale: [0.5, 1.02, 0.44],
      color: "#2a3345",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.32,
    });
    // Shoulder pauldrons
    parts.push({
      name: `pauldron_${s < 0 ? "l" : "r"}`,
      group: "Arms",
      shape: "rounded_box",
      bevel: 0.2,
      position: [0.04, 3.22, s * 1.12],
      rotation: [s * 0.25, 0, 0],
      scale: [0.95, 0.64, 0.72],
      color: armor,
      material: "car_paint",
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.9,
    });
    // Shoulder cannon barrel
    parts.push({
      name: `cannon_${s < 0 ? "l" : "r"}`,
      group: "Arms",
      shape: "cylinder",
      position: [0.55, 3.55, s * 1.05],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.16, 1.25, 0.16],
      color: "#1e293b",
      material: "metal",
      metalness: 0.92,
      roughness: 0.22,
    });
    // Forearm armor
    parts.push({
      name: `forearm_${s < 0 ? "l" : "r"}`,
      group: "Arms",
      shape: "rounded_box",
      bevel: 0.16,
      position: [0.22, 2.38, s * 1.2],
      rotation: [0, 0, 0.12],
      scale: [0.42, 1.08, 0.36],
      color: armor,
      material: "anodized",
      metalness: 0.82,
      roughness: 0.28,
    });
    // Hydraulic tube
    parts.push({
      name: `hydraulic_${s < 0 ? "l" : "r"}`,
      group: "Torso",
      shape: "tube",
      tubeRadius: 0.04,
      pathPoints: [
        [-0.36, 2.55, s * 0.56],
        [-0.58, 2.95, s * 0.74],
        [-0.3, 3.3, s * 0.78],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#94a3b8",
      material: "chrome",
      metalness: 0.95,
      roughness: 0.14,
    });
  }

  // Pelvis & armored chest hull
  parts.push({
    name: "pelvis_block",
    group: "Torso",
    shape: "rounded_box",
    bevel: 0.18,
    position: [0, 2.36, 0],
    rotation: [0, 0, 0],
    scale: [0.76, 0.42, 1.24],
    color: "#1e293b",
    material: "carbon_fiber",
    metalness: 0.4,
    roughness: 0.35,
  });
  parts.push({
    name: "chest_armor",
    group: "Torso",
    shape: "rounded_box",
    bevel: 0.22,
    position: [0.1, 3.12, 0],
    rotation: [0, 0, -0.06],
    scale: [1.05, 1.12, 1.56],
    color: armor,
    material: "car_paint",
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 0.95,
  });
  // Glowing reactor core
  parts.push({
    name: "reactor_core",
    group: "Torso",
    shape: "cylinder",
    position: [0.64, 3.14, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.42, 0.14, 0.42],
    color: accent,
    material: "emissive",
    emissive: accent,
    emissiveIntensity: 2.6,
    metalness: 0.1,
    roughness: 0.08,
    animation: "pulse",
  });
  // Helmet & glowing visor
  parts.push({
    name: "helmet",
    group: "Head",
    shape: "rounded_box",
    bevel: 0.28,
    position: [0.16, 3.92, 0],
    rotation: [0, 0, 0],
    scale: [0.68, 0.52, 0.64],
    color: armor,
    material: "car_paint",
    metalness: 0.68,
    roughness: 0.2,
    clearcoat: 0.95,
  });
  parts.push({
    name: "visor",
    group: "Head",
    shape: "rounded_box",
    bevel: 0.24,
    position: [0.48, 3.92, 0],
    rotation: [0, 0, 0],
    scale: [0.12, 0.16, 0.48],
    color: accent,
    material: "emissive",
    emissive: accent,
    emissiveIntensity: 2.5,
    metalness: 0.2,
    roughness: 0.1,
  });

  return {
    title: custom?.title || "Vanguard Heavy Mech",
    description:
      custom?.description ||
      "Articulated sci-fi guardian mech with chamfered armor plating, glowing reactor core, curved visor helmet, twin shoulder cannons, hydraulic chrome hoses, and reverse-joint legs.",
    background: "#090f1e",
    keyLightColor: "#fff4e2",
    rimLightColor: accent,
    engine: "procedural_cad",
    archetype: "mech",
    specs: custom?.specs || [
      { label: "Height", value: "4.18 m" },
      { label: "Armor", value: "Beveled Clearcoat Composite" },
      { label: "Core", value: "Pulsing Plasma Reactor" },
    ],
    buildNotes: [
      "RoundedBoxGeometry chamfered plates give authentic heavy armor bevel highlights.",
      "Curved chrome spline tubes form realistic shoulder hydraulic lines.",
      "Grounded reverse-joint stance anchored flush on the studio floor.",
    ],
    parts,
  };
}

function buildWatch(custom?: ShowcaseCustomization): Model3DSpec {
  const metal = custom?.primaryColor || "#d1d5db";
  const dial = custom?.secondaryColor || "#0f172a";
  const accent = custom?.accentColor || "#f59e0b";
  const parts: Model3DPart[] = [];

  // Minimalist display stand
  parts.push({
    name: "stand_base",
    group: "Stand",
    shape: "cylinder",
    position: [0, 0.06, 0],
    rotation: [0, 0, 0],
    scale: [1.5, 0.12, 1.5],
    color: "#1e293b",
    material: "anodized",
    metalness: 0.72,
    roughness: 0.35,
  });

  // Watch case body
  parts.push({
    name: "watch_case",
    group: "Case",
    shape: "lathe",
    profilePoints: [
      [0.01, -0.18],
      [0.92, -0.18],
      [1.04, -0.06],
      [1.04, 0.1],
      [0.94, 0.18],
      [0.84, 0.18],
      [0.84, 0.06],
      [0.01, 0.06],
    ],
    position: [0, 1.48, 0.1],
    rotation: [Math.PI / 2 - 0.18, 0, 0],
    scale: [1, 1, 1],
    color: metal,
    material: "chrome",
    metalness: 0.96,
    roughness: 0.12,
  });

  // Dark sunburst dial
  parts.push({
    name: "watch_dial",
    group: "Dial",
    shape: "cylinder",
    position: [0, 1.49, 0.21],
    rotation: [Math.PI / 2 - 0.18, 0, 0],
    scale: [1.66, 0.04, 1.66],
    color: dial,
    material: "anodized",
    metalness: 0.65,
    roughness: 0.26,
  });

  // 12 metallic hour indices
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    parts.push({
      name: `hour_index_${i + 1}`,
      group: "Dial",
      shape: "rounded_box",
      bevel: 0.15,
      position: [Math.sin(a) * 0.68, 1.49 + Math.cos(a) * 0.66, 0.24 - Math.cos(a) * 0.12],
      rotation: [-0.18, 0, -a],
      scale: [i % 3 === 0 ? 0.055 : 0.032, i % 3 === 0 ? 0.16 : 0.1, 0.04],
      color: i === 0 ? accent : "#f1f5f9",
      material: "chrome",
      metalness: 0.95,
      roughness: 0.14,
    });
  }

  // Hour, minute, second hands
  parts.push({
    name: "hand_hour",
    group: "Dial",
    shape: "rounded_box",
    bevel: 0.1,
    position: [-0.14, 1.62, 0.24],
    rotation: [-0.18, 0, 0.72],
    scale: [0.05, 0.48, 0.025],
    color: "#f8fafc",
    material: "chrome",
    metalness: 0.95,
    roughness: 0.12,
  });
  parts.push({
    name: "hand_minute",
    group: "Dial",
    shape: "rounded_box",
    bevel: 0.1,
    position: [0.22, 1.66, 0.25],
    rotation: [-0.18, 0, -0.82],
    scale: [0.04, 0.68, 0.025],
    color: "#f8fafc",
    material: "chrome",
    metalness: 0.95,
    roughness: 0.12,
  });
  parts.push({
    name: "hand_second",
    group: "Dial",
    shape: "cylinder",
    position: [0, 1.5, 0.27],
    rotation: [Math.PI / 2 - 0.18, 0, 0],
    scale: [0.06, 0.04, 0.06],
    color: accent,
    material: "chrome",
    metalness: 0.9,
    roughness: 0.16,
  });

  // Sapphire crystal glass cover
  parts.push({
    name: "sapphire_crystal",
    group: "Case",
    shape: "cylinder",
    position: [0, 1.51, 0.3],
    rotation: [Math.PI / 2 - 0.18, 0, 0],
    scale: [1.72, 0.04, 1.72],
    color: "#dbeafe",
    material: "glass",
    metalness: 0.1,
    roughness: 0.03,
    opacity: 0.26,
    clearcoat: 1.0,
  });

  // Knurled crown
  parts.push({
    name: "crown",
    group: "Case",
    shape: "cylinder",
    position: [1.08, 1.48, 0.08],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.24, 0.16, 0.24],
    color: metal,
    material: "chrome",
    metalness: 0.95,
    roughness: 0.22,
  });

  // Bracelet loop via curved spline tubes
  for (const bz of [-0.22, 0, 0.22]) {
    parts.push({
      name: `bracelet_link_${bz}`,
      group: "Bracelet",
      shape: "tube",
      tubeRadius: 0.095,
      pathPoints: [
        [bz, 2.38, -0.08],
        [bz, 2.46, -0.7],
        [bz, 1.48, -1.06],
        [bz, 0.45, -0.68],
        [bz, 0.56, 0.18],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: metal,
      material: "anodized",
      metalness: 0.92,
      roughness: 0.18,
    });
  }

  return {
    title: custom?.title || "Chronos Oyster Chronograph",
    description:
      custom?.description ||
      "Luxury mechanical wristwatch featuring a revolved stainless-steel case, brushed dial with 12 applied hour markers, sapphire crystal glass, knurled crown, and integrated bracelet.",
    background: "#0a0f1d",
    keyLightColor: "#fff5e4",
    rimLightColor: "#93c5fd",
    engine: "procedural_cad",
    archetype: "watch",
    specs: custom?.specs || [
      { label: "Case Material", value: "Mirror-Polished Stainless Steel" },
      { label: "Crystal", value: "Optical Sapphire Glass" },
      { label: "Dial", value: "Sunburst Anodized with 12 Markers" },
    ],
    buildNotes: [
      "Revolved LatheGeometry watch case with bevelled bezel lip.",
      "High-metalness PMREM chrome reflections contrasted against sapphire glass.",
    ],
    parts,
  };
}

function buildAcousticGuitar(custom?: ShowcaseCustomization): Model3DSpec {
  const wood = custom?.primaryColor || "#c28e5c";
  const trim = custom?.secondaryColor || "#3f2718";
  const parts: Model3DPart[] = [];

  // Figure-8 acoustic dreadnought silhouette
  const bodyProfile: [number, number][] = [
    [0, -1.15],
    [0.58, -1.1],
    [0.92, -0.68],
    [0.82, -0.18],
    [0.58, 0.14],
    [0.7, 0.52],
    [0.56, 0.96],
    [0.24, 1.12],
    [0, 1.14],
    [-0.24, 1.12],
    [-0.56, 0.96],
    [-0.7, 0.52],
    [-0.58, 0.14],
    [-0.82, -0.18],
    [-0.92, -0.68],
    [-0.58, -1.1],
  ];
  parts.push({
    name: "soundboard_body",
    group: "Body",
    shape: "extrude",
    profilePoints: bodyProfile,
    depth: 0.42,
    bevel: 0.045,
    position: [0, 1.25, 0],
    rotation: [-0.12, 0, 0],
    scale: [1, 1, 1],
    color: wood,
    material: "wood",
    metalness: 0.05,
    roughness: 0.48,
    clearcoat: 0.65,
  });

  // Soundhole & rosette ring
  parts.push({
    name: "soundhole",
    group: "Body",
    shape: "cylinder",
    position: [0, 1.48, 0.23],
    rotation: [Math.PI / 2 - 0.12, 0, 0],
    scale: [0.46, 0.04, 0.46],
    color: "#111216",
    material: "rubber",
    metalness: 0.0,
    roughness: 0.95,
  });
  parts.push({
    name: "rosette",
    group: "Body",
    shape: "torus",
    position: [0, 1.48, 0.245],
    rotation: [-0.12, 0, 0],
    scale: [0.54, 0.54, 0.25],
    color: "#d6a46f",
    material: "wood",
    metalness: 0.1,
    roughness: 0.4,
  });

  // Bridge
  parts.push({
    name: "bridge",
    group: "Hardware",
    shape: "rounded_box",
    bevel: 0.1,
    position: [0, 0.72, 0.34],
    rotation: [-0.12, 0, 0],
    scale: [0.54, 0.14, 0.08],
    color: trim,
    material: "wood",
    metalness: 0.04,
    roughness: 0.62,
  });

  // Neck & fretboard
  parts.push({
    name: "neck",
    group: "Neck",
    shape: "rounded_box",
    bevel: 0.12,
    position: [0, 2.9, -0.02],
    rotation: [-0.12, 0, 0],
    scale: [0.22, 1.85, 0.12],
    color: trim,
    material: "wood",
    metalness: 0.04,
    roughness: 0.56,
  });
  // Headstock
  parts.push({
    name: "headstock",
    group: "Neck",
    shape: "rounded_box",
    bevel: 0.12,
    position: [0, 4.02, -0.18],
    rotation: [-0.26, 0, 0],
    scale: [0.34, 0.52, 0.08],
    color: trim,
    material: "wood",
    metalness: 0.04,
    roughness: 0.5,
  });
  // 6 chrome tuning pegs
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1] as const) {
      parts.push({
        name: `tuner_${s}_${i}`,
        group: "Hardware",
        shape: "cylinder",
        position: [s * 0.23, 3.88 + i * 0.14, -0.16 - i * 0.02],
        rotation: [0, 0, Math.PI / 2],
        scale: [0.06, 0.12, 0.06],
        color: "#e2e8f0",
        material: "chrome",
        metalness: 0.95,
        roughness: 0.12,
      });
    }
  }
  // 6 steel strings
  for (let i = 0; i < 6; i++) {
    const sx = (i - 2.5) * 0.032;
    parts.push({
      name: `string_${i + 1}`,
      group: "Hardware",
      shape: "tube",
      tubeRadius: 0.008,
      pathPoints: [
        [sx * 1.4, 0.72, 0.39],
        [sx, 2.2, 0.14],
        [sx * 0.9, 3.8, -0.08],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#cbd5e1",
      material: "chrome",
      metalness: 0.95,
      roughness: 0.15,
    });
  }

  return {
    title: custom?.title || "Artisan Dreadnought Guitar",
    description:
      custom?.description ||
      "Sculpted acoustic guitar with beveled figure-8 spruce body, rosewood neck, bridge, rosette ring, six chrome tuning machines, and steel strings.",
    background: "#0d1322",
    keyLightColor: "#ffe9c8",
    rimLightColor: "#93c5fd",
    engine: "procedural_cad",
    archetype: "acoustic_guitar",
    specs: custom?.specs || [
      { label: "Body", value: "Beveled Figure-8 Dreadnought" },
      { label: "Finish", value: "Clearcoat Natural Timber Grain" },
      { label: "Hardware", value: "6× Chrome Tuners & Steel Strings" },
    ],
    buildNotes: [
      "Extruded authentic guitar figure-8 outline with smooth bevels.",
      "Procedural wood plank grain & bump texture with subtle lacquer clearcoat.",
    ],
    parts,
  };
}

function buildHeadphones(custom?: ShowcaseCustomization): Model3DSpec {
  const accent = custom?.primaryColor || "#334155";
  const parts: Model3DPart[] = [];

  // Headband leather arch
  parts.push({
    name: "headband_arch",
    group: "Headband",
    shape: "tube",
    tubeRadius: 0.14,
    pathPoints: [
      [-1.02, 1.38, 0],
      [-0.95, 2.15, 0],
      [0, 2.66, 0],
      [0.95, 2.15, 0],
      [1.02, 1.38, 0],
    ],
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#1f242e",
    material: "leather",
    metalness: 0.06,
    roughness: 0.78,
  });

  // Earcups + cushions + anodized sliders
  for (const s of [-1, 1] as const) {
    parts.push({
      name: `slider_${s < 0 ? "l" : "r"}`,
      group: "Headband",
      shape: "tube",
      tubeRadius: 0.045,
      pathPoints: [
        [s * 1.0, 1.48, 0],
        [s * 1.04, 1.08, 0],
        [s * 1.02, 0.78, 0],
      ],
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: "#cbd5e1",
      material: "anodized",
      metalness: 0.92,
      roughness: 0.18,
    });
    parts.push({
      name: `earcup_shell_${s < 0 ? "l" : "r"}`,
      group: "Acoustics",
      shape: "lathe",
      profilePoints: [
        [0.01, -0.18],
        [0.52, -0.16],
        [0.62, -0.02],
        [0.58, 0.18],
        [0.4, 0.2],
        [0.01, 0.18],
      ],
      position: [s * 0.96, 0.82, 0],
      rotation: [0, 0, s * -Math.PI / 2],
      scale: [1, 1, 1],
      color: accent,
      material: "anodized",
      metalness: 0.82,
      roughness: 0.24,
    });
    parts.push({
      name: `ear_cushion_${s < 0 ? "l" : "r"}`,
      group: "Acoustics",
      shape: "torus",
      position: [s * 0.72, 0.82, 0],
      rotation: [0, Math.PI / 2, 0],
      scale: [0.92, 1.04, 1.15],
      color: "#151921",
      material: "leather",
      metalness: 0.04,
      roughness: 0.86,
    });
    parts.push({
      name: `driver_mesh_${s < 0 ? "l" : "r"}`,
      group: "Acoustics",
      shape: "cylinder",
      position: [s * 0.68, 0.82, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.78, 0.05, 0.78],
      color: "#222732",
      material: "fabric",
      metalness: 0.05,
      roughness: 0.92,
    });
  }

  return {
    title: custom?.title || "Studio Reference Headphones",
    description:
      custom?.description ||
      "Over-ear acoustic monitor headphones built with a padded leather headband spline, anodized slider arms, revolved metal earcups, plush cushions, and woven inner driver mesh.",
    background: "#0b1120",
    keyLightColor: "#fff4e2",
    rimLightColor: "#60a5fa",
    engine: "procedural_cad",
    archetype: "headphones",
    specs: custom?.specs || [
      { label: "Headband", value: "Pebbled Leather Spline Arch" },
      { label: "Earcups", value: "Machined Anodized Aluminum" },
      { label: "Drivers", value: "Woven Acoustic Mesh Interior" },
    ],
    buildNotes: [
      "Curved TubeGeometry headband and brushed anodized slider yokes.",
      "Revolved LatheGeometry outer earcups paired with leather torus cushions.",
    ],
    parts,
  };
}

function buildLaptop(custom?: ShowcaseCustomization): Model3DSpec {
  const chassis = custom?.primaryColor || "#cbd5e1";
  const parts: Model3DPart[] = [
    {
      name: "base_unibody",
      group: "Chassis",
      shape: "rounded_box",
      bevel: 0.16,
      position: [0, 0.06, 0],
      rotation: [0, 0, 0],
      scale: [3.2, 0.11, 2.2],
      color: chassis,
      material: "anodized",
      metalness: 0.88,
      roughness: 0.22,
    },
    {
      name: "keyboard_well",
      group: "Input",
      shape: "rounded_box",
      bevel: 0.08,
      position: [0, 0.118, -0.22],
      rotation: [0, 0, 0],
      scale: [2.72, 0.02, 1.06],
      color: "#151921",
      material: "rubber",
      metalness: 0.08,
      roughness: 0.72,
    },
    {
      name: "trackpad",
      group: "Input",
      shape: "rounded_box",
      bevel: 0.1,
      position: [0, 0.118, 0.68],
      rotation: [0, 0, 0],
      scale: [1.08, 0.015, 0.68],
      color: "#94a3b8",
      material: "glass",
      metalness: 0.3,
      roughness: 0.18,
    },
    {
      name: "hinge_barrel",
      group: "Chassis",
      shape: "cylinder",
      position: [0, 0.125, -1.04],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.09, 2.4, 0.09],
      color: "#1e293b",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.25,
    },
    {
      name: "display_lid",
      group: "Display",
      shape: "rounded_box",
      bevel: 0.14,
      position: [0, 1.08, -1.36],
      rotation: [-0.28, 0, 0],
      scale: [3.2, 2.08, 0.075],
      color: chassis,
      material: "anodized",
      metalness: 0.88,
      roughness: 0.22,
    },
    {
      name: "display_screen",
      group: "Display",
      shape: "rounded_box",
      bevel: 0.06,
      position: [0, 1.08, -1.31],
      rotation: [-0.28, 0, 0],
      scale: [2.98, 1.88, 0.02],
      color: "#0f172a",
      material: "emissive",
      emissive: "#1e3a8a",
      emissiveIntensity: 0.72,
      metalness: 0.15,
      roughness: 0.06,
    },
  ];

  return {
    title: custom?.title || "Orbis Studio Ultrabook",
    description:
      custom?.description ||
      "Minimalist brushed-aluminum ultrabook with chamfered unibody base, recessed keyboard well, glass trackpad, precision barrel hinge, and illuminated thin-bezel display.",
    background: "#0b1120",
    keyLightColor: "#fff4e2",
    rimLightColor: "#60a5fa",
    engine: "procedural_cad",
    archetype: "laptop",
    specs: custom?.specs || [
      { label: "Enclosure", value: "CNC Anodized Aluminum" },
      { label: "Display", value: "16\" Thin-Bezel Glass Panel" },
      { label: "Input", value: "Recessed Keys & Glass Trackpad" },
    ],
    buildNotes: [
      "RoundedBoxGeometry unibody shell and thin-bezel hinged display.",
      "Brushed anodized aluminum PBR texture contrasted with matte rubber keywell.",
    ],
    parts,
  };
}

export function buildShowcaseModel(
  archetype: ShowcaseArchetype,
  custom?: ShowcaseCustomization
): Model3DSpec {
  switch (archetype) {
    case "sports_car":
      return buildSportsCar(custom);
    case "suv":
      return buildSUV(custom);
    case "motorcycle":
      return buildMotorcycle(custom);
    case "fighter_jet":
      return buildFighterJet(custom);
    case "drone":
      return buildDrone(custom);
    case "mech":
      return buildMech(custom);
    case "watch":
      return buildWatch(custom);
    case "acoustic_guitar":
      return buildAcousticGuitar(custom);
    case "headphones":
      return buildHeadphones(custom);
    case "laptop":
      return buildLaptop(custom);
    case "smartphone":
      return buildSmartphoneModel({
        title: custom?.title,
        bodyColor: custom?.primaryColor,
        accentColor: custom?.accentColor,
        finish: custom?.finish === "metallic" ? "titanium" : custom?.finish,
        cameraCount: custom?.cameraCount,
      });
    case "tablet":
      return buildTabletModel({
        title: custom?.title,
        bodyColor: custom?.primaryColor,
        accentColor: custom?.accentColor,
        finish: custom?.finish === "metallic" ? "titanium" : custom?.finish,
      });
    case "smartwatch":
      return buildSmartwatchModel({
        title: custom?.title,
        bodyColor: custom?.primaryColor,
        accentColor: custom?.accentColor,
        finish: custom?.finish === "metallic" ? "titanium" : custom?.finish,
      });
    case "bluetooth_speaker":
      return buildBluetoothSpeakerModel({
        title: custom?.title,
        bodyColor: custom?.primaryColor,
        accentColor: custom?.accentColor,
      });
  }
}
