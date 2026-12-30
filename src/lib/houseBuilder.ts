import type { Model3DPart, Model3DSpec, StudioEnvironmentId } from "../types";
import {
  buildKitchenDiningStudio,
  buildLuxuryHouse50,
  buildModularKitchenShowroom,
  buildRetailShop50,
} from "./showroomBuilder";

export type HouseStyleId =
  | "kitchen_showroom"
  | "kitchen_dining"
  | "luxury_house_50"
  | "retail_shop"
  | "cantilever_brick"
  | "glass_villa"
  | "modern"
  | "heritage"
  | "cottage"
  | "duplex";

export interface HouseConfig {
  name: string;
  style: HouseStyleId;
  floors: 1 | 2 | 3 | 4;
  width: number;
  depth: number;
  roofStyle: "flat" | "gable" | "hip" | "terraced";
  wallMaterial: "stucco" | "brick" | "concrete" | "wood";
  wallColor: string;
  roofColor: string;
  environment: StudioEnvironmentId;
  furnished: boolean;
  hasGarage: boolean;
  hasBalcony: boolean;
  hasPool: boolean;
  hasGarden: boolean;
  hasNightLights: boolean;
}

export const HOUSE_PRESETS: Array<{ label: string; badge: string; config: HouseConfig }> = [
  {
    label: "Kitchen Showroom",
    badge: "50×50 ft",
    config: {
      name: "Modular Kitchen Showroom (50×50 ft)",
      style: "kitchen_showroom",
      floors: 1,
      width: 13.6,
      depth: 13.6,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#e8ecf2",
      roofColor: "#22262e",
      environment: "sunset_ridge",
      furnished: true,
      hasGarage: false,
      hasBalcony: false,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Kitchen + Dining",
    badge: "50×50 ft",
    config: {
      name: "Kitchen + Dining Studio (50×50 ft)",
      style: "kitchen_dining",
      floors: 1,
      width: 13.6,
      depth: 13.6,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#f2f4f7",
      roofColor: "#8f623c",
      environment: "sunset_ridge",
      furnished: true,
      hasGarage: false,
      hasBalcony: false,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Luxury House",
    badge: "50×50 ft",
    config: {
      name: "Luxury Modern House (50×50 ft)",
      style: "luxury_house_50",
      floors: 2,
      width: 13.4,
      depth: 12.6,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#f4f6f9",
      roofColor: "#22272f",
      environment: "sunset_ridge",
      furnished: true,
      hasGarage: false,
      hasBalcony: true,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Retail Shop",
    badge: "50×50 ft",
    config: {
      name: "Modern Store / Retail Shop (50×50 ft)",
      style: "retail_shop",
      floors: 1,
      width: 13.6,
      depth: 13.6,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#eaedf2",
      roofColor: "#1e242e",
      environment: "sunset_ridge",
      furnished: true,
      hasGarage: false,
      hasBalcony: false,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Brick Townhouse",
    badge: "Cantilever",
    config: {
      name: "Terracotta Cantilever Townhouse",
      style: "cantilever_brick",
      floors: 4,
      width: 6.4,
      depth: 8.8,
      roofStyle: "flat",
      wallMaterial: "brick",
      wallColor: "#c96f4a",
      roofColor: "#8f98a3",
      environment: "architect_desk",
      furnished: true,
      hasGarage: true,
      hasBalcony: true,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Glass Cutaway Villa",
    badge: "Furnished",
    config: {
      name: "Corner Glass Cutaway Villa",
      style: "glass_villa",
      floors: 3,
      width: 8.6,
      depth: 7.4,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#f3f5f8",
      roofColor: "#1a202c",
      environment: "white_cyclorama",
      furnished: true,
      hasGarage: false,
      hasBalcony: true,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Modern Villa",
    badge: "Pool",
    config: {
      name: "Modern Sunset Villa",
      style: "modern",
      floors: 2,
      width: 9.6,
      depth: 7.4,
      roofStyle: "flat",
      wallMaterial: "stucco",
      wallColor: "#eef2f6",
      roofColor: "#1e293b",
      environment: "garden_day",
      furnished: true,
      hasGarage: true,
      hasBalcony: true,
      hasPool: true,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Classic Brick Home",
    badge: "Gable",
    config: {
      name: "Classic Heritage Home",
      style: "heritage",
      floors: 2,
      width: 8.6,
      depth: 7.0,
      roofStyle: "gable",
      wallMaterial: "brick",
      wallColor: "#b45f4b",
      roofColor: "#334155",
      environment: "garden_day",
      furnished: true,
      hasGarage: true,
      hasBalcony: false,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Timber Cottage",
    badge: "Cozy",
    config: {
      name: "Alpine Timber Cottage",
      style: "cottage",
      floors: 1,
      width: 7.4,
      depth: 6.2,
      roofStyle: "hip",
      wallMaterial: "wood",
      wallColor: "#a6754f",
      roofColor: "#3f2d21",
      environment: "sunset_ridge",
      furnished: true,
      hasGarage: false,
      hasBalcony: false,
      hasPool: false,
      hasGarden: true,
      hasNightLights: true,
    },
  },
  {
    label: "Skyline Duplex",
    badge: "3-Floor",
    config: {
      name: "Skyline 3-Floor Duplex",
      style: "duplex",
      floors: 3,
      width: 9.8,
      depth: 7.8,
      roofStyle: "terraced",
      wallMaterial: "concrete",
      wallColor: "#cbd5e1",
      roofColor: "#0f172a",
      environment: "city_street",
      furnished: true,
      hasGarage: true,
      hasBalcony: true,
      hasPool: true,
      hasGarden: true,
      hasNightLights: true,
    },
  },
];

const MAX_PARTS = 178;

function addLeafyTree(
  push: (p: Model3DPart) => void,
  id: string,
  x: number,
  baseY: number,
  z: number,
  scale = 1,
  group = "Landscaping"
) {
  const trunkH = 1.15 * scale;
  push({
    name: `${id}_trunk`,
    group,
    shape: "cylinder",
    position: [x, baseY + trunkH * 0.5, z],
    rotation: [0, 0, 0],
    scale: [0.14 * scale, trunkH, 0.14 * scale],
    color: "#5b4231",
    material: "wood",
    metalness: 0,
    roughness: 0.94,
  });
  const clusters: Array<[number, number, number, number, string]> = [
    [0, 0.95, 0, 0.72, "#396e37"],
    [-0.38, 0.76, 0.25, 0.52, "#467f3d"],
    [0.36, 0.82, -0.22, 0.5, "#2f5f2e"],
    [0.14, 1.24, 0.16, 0.48, "#528f44"],
  ];
  clusters.forEach(([ox, oy, oz, r, col], idx) => {
    push({
      name: `${id}_leaf_${idx}`,
      group,
      shape: "dodecahedron",
      position: [x + ox * scale, baseY + trunkH * 0.65 + oy * scale, z + oz * scale],
      rotation: [idx * 0.5, idx * 1.1, idx * 0.3],
      scale: [r * scale * 1.18, r * scale * 0.96, r * scale * 1.12],
      color: col,
      material: "grass",
      metalness: 0,
      roughness: 0.95,
    });
  });
}

function addPlanterBox(
  push: (p: Model3DPart) => void,
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  group = "Landscaping",
  boxColor = "#8d96a0"
) {
  push({
    name: `${id}_trough`,
    group,
    shape: "rounded_box",
    position: [x, y + 0.16, z],
    rotation: [0, 0, 0],
    scale: [w, 0.32, d],
    bevel: 0.06,
    color: boxColor,
    material: "concrete",
    metalness: 0.04,
    roughness: 0.82,
  });
  const bushCount = Math.max(2, Math.min(4, Math.round(w / 0.72)));
  for (let i = 0; i < bushCount; i++) {
    const t = bushCount === 1 ? 0 : i / (bushCount - 1) - 0.5;
    push({
      name: `${id}_bush_${i}`,
      group,
      shape: "dodecahedron",
      position: [x + t * (w * 0.72), y + 0.42 + (i % 2) * 0.08, z + (i % 2 === 0 ? 0.05 : -0.04)],
      rotation: [0.3 * i, 0.9 * i, 0],
      scale: [0.58, 0.44 + (i % 2) * 0.1, Math.max(0.45, d * 0.9)],
      color: i % 2 === 0 ? "#3f7a38" : "#538d42",
      material: "grass",
      metalness: 0,
      roughness: 0.95,
    });
  }
}

function addMiniCar(
  push: (p: Model3DPart) => void,
  id: string,
  x: number,
  baseY: number,
  z: number,
  color: string,
  rotY = 0
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const off = (ox: number, oz: number): [number, number] => [
    x + ox * cos - oz * sin,
    z + ox * sin + oz * cos,
  ];
  const [cx, cz] = off(0, -0.1);
  push({
    name: `${id}_body`,
    group: "Vehicles",
    shape: "rounded_box",
    position: [x, baseY + 0.38, z],
    rotation: [0, rotY, 0],
    scale: [1.35, 0.42, 2.7],
    bevel: 0.14,
    color,
    material: "car_paint",
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 0.95,
  });
  push({
    name: `${id}_cabin`,
    group: "Vehicles",
    shape: "rounded_box",
    position: [cx, baseY + 0.72, cz],
    rotation: [0, rotY, 0],
    scale: [1.12, 0.38, 1.38],
    bevel: 0.16,
    color: "#1e293b",
    material: "glass",
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1,
    opacity: 0.78,
  });
  for (const [wx, wz, tag] of [
    [-0.64, 0.85, "fl"],
    [0.64, 0.85, "fr"],
    [-0.64, -0.82, "rl"],
    [0.64, -0.82, "rr"],
  ] as const) {
    const [tx, tz] = off(wx, wz);
    push({
      name: `${id}_wheel_${tag}`,
      group: "Vehicles",
      shape: "cylinder",
      position: [tx, baseY + 0.22, tz],
      rotation: [0, rotY, Math.PI / 2],
      scale: [0.44, 0.22, 0.44],
      color: "#171717",
      material: "rubber",
      metalness: 0.05,
      roughness: 0.88,
    });
  }
}

/**
 * Flagship Preset 1: Cantilevered Terracotta Brick & Exposed Concrete Townhouse
 * Inspired by multi-story architectural scale models with cantilevered brick volumes,
 * warm lit recessed interiors, lush balcony planter trees, gated carport & street plinth.
 */
function buildCantileverBrickTownhouse(cfg: HouseConfig): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const brick = cfg.wallColor || "#c96f4a";
  const concrete = "#949aa3";
  const frameCol = "#1f242c";
  const warmGlow = cfg.hasNightLights ? "#ffcb77" : "#f5e6cf";
  const warmInt = cfg.hasNightLights ? 0.75 : 0.08;
  const plinthH = 0.34;
  const roadTop = plinthH + 0.14;
  const floorH = 2.25;
  const floors = Math.max(2, Math.min(4, cfg.floors));

  // White architectural scale-model presentation base
  push({
    name: "presentation_plinth",
    group: "Base",
    shape: "rounded_box",
    position: [0, plinthH * 0.5, 0],
    rotation: [0, 0, 0],
    scale: [10.4, plinthH, 13.8],
    bevel: 0.06,
    color: "#f1f4f8",
    material: "stucco",
    metalness: 0.02,
    roughness: 0.78,
  });

  // Asphalt street strip wrapping front & right side of the scale model
  push({
    name: "street_asphalt",
    group: "Base",
    shape: "box",
    position: [0.35, plinthH + 0.07, 1.35],
    rotation: [0, 0, 0],
    scale: [9.5, 0.14, 10.9],
    color: "#525864",
    material: "asphalt",
    metalness: 0.04,
    roughness: 0.94,
  });

  // Elevated light-grey sidewalk apron surrounding the house footprint
  push({
    name: "sidewalk_slab",
    group: "Base",
    shape: "rounded_box",
    position: [-0.75, roadTop + 0.055, -0.8],
    rotation: [0, 0, 0],
    scale: [7.5, 0.11, 9.2],
    bevel: 0.04,
    color: "#d4d8de",
    material: "concrete",
    metalness: 0.02,
    roughness: 0.86,
  });

  // Dashed lane line on the front street
  for (const lx of [-2.8, -0.9, 1.0, 2.9]) {
    push({
      name: `road_mark_${lx}`,
      group: "Base",
      shape: "box",
      position: [lx, roadTop + 0.015, 5.5],
      rotation: [0, 0, 0],
      scale: [0.95, 0.02, 0.1],
      color: "#cbd5e1",
      material: "stucco",
      metalness: 0,
      roughness: 0.9,
    });
  }

  const gY = roadTop + 0.11;
  const hw = 5.4;
  const hd = 7.4;
  const hz = -1.2;

  // Ground Floor: Raw concrete structural core + open carport + brick gate piers
  push({
    name: "ground_concrete_rear",
    group: "Structure",
    shape: "box",
    position: [-0.75, gY + floorH * 0.5, hz - 1.75],
    rotation: [0, 0, 0],
    scale: [hw, floorH, 3.8],
    color: concrete,
    material: "concrete",
    metalness: 0.06,
    roughness: 0.84,
  });
  // Right-side concrete shear wall framing carport
  push({
    name: "ground_concrete_side",
    group: "Structure",
    shape: "box",
    position: [1.75, gY + floorH * 0.5, hz + 0.5],
    rotation: [0, 0, 0],
    scale: [0.42, floorH, hd - 0.6],
    color: concrete,
    material: "concrete",
    metalness: 0.06,
    roughness: 0.82,
  });
  // Left-side warm brick boundary wall
  push({
    name: "ground_brick_wall_left",
    group: "Facade",
    shape: "box",
    position: [-3.22, gY + floorH * 0.5, hz + 0.6],
    rotation: [0, 0, 0],
    scale: [0.38, floorH, hd - 0.4],
    color: brick,
    material: "brick",
    metalness: 0.02,
    roughness: 0.88,
  });
  // Front concrete portal beam over carport
  push({
    name: "carport_lintel_beam",
    group: "Structure",
    shape: "box",
    position: [-0.75, gY + floorH - 0.24, hz + 3.45],
    rotation: [0, 0, 0],
    scale: [hw, 0.52, 0.48],
    color: concrete,
    material: "concrete",
    metalness: 0.06,
    roughness: 0.8,
  });
  // Carport front brick accent piers
  push({
    name: "gate_pier_left",
    group: "Facade",
    shape: "box",
    position: [-3.22, gY + 0.95, hz + 3.68],
    rotation: [0, 0, 0],
    scale: [0.42, 1.9, 0.85],
    color: brick,
    material: "brick",
    metalness: 0.02,
    roughness: 0.88,
  });
  push({
    name: "gate_pier_right",
    group: "Facade",
    shape: "box",
    position: [1.75, gY + 0.95, hz + 3.68],
    rotation: [0, 0, 0],
    scale: [0.42, 1.9, 0.85],
    color: brick,
    material: "brick",
    metalness: 0.02,
    roughness: 0.88,
  });
  // Semi-transparent dark steel carport gate mesh
  push({
    name: "carport_steel_gate",
    group: "Details",
    shape: "box",
    position: [-0.75, gY + 0.92, hz + 3.62],
    rotation: [0, 0, 0],
    scale: [4.5, 1.75, 0.05],
    color: frameCol,
    material: "metal",
    metalness: 0.8,
    roughness: 0.35,
    opacity: 0.42,
  });
  // Ground interior warm light back panel
  push({
    name: "carport_warm_glow",
    group: "Interior",
    shape: "box",
    position: [-0.75, gY + 1.05, hz + 0.2],
    rotation: [0, 0, 0],
    scale: [4.2, 1.9, 0.12],
    color: "#fef3c7",
    emissive: warmGlow,
    emissiveIntensity: warmInt * 0.65,
    material: "stucco",
    metalness: 0,
    roughness: 0.9,
  });

  // Two parked cars inside gated carport!
  if (cfg.hasGarage) {
    addMiniCar(push, "car_1", -1.65, gY, hz + 1.65, "#334155", 0);
    addMiniCar(push, "car_2", 0.28, gY, hz + 1.55, "#475569", 0);
  }

  // Lush terrace overhang planter above carport
  if (cfg.hasGarden) {
    addPlanterBox(push, "carport_terrace_planter", -1.35, gY + floorH + 0.02, hz + 3.1, 4.1, 1.3, "Landscaping", concrete);
  }

  // Alternating Cantilevered Terracotta Brick Upper Floors
  for (let f = 1; f < floors; f++) {
    const fy = gY + f * floorH;
    const isEven = f % 2 === 0;
    const shiftX = f === 1 ? -0.95 : f === 2 ? 0.55 : -0.35;
    const shiftZ = f === 1 ? 0.72 : f === 2 ? 1.15 : 0.45;
    const boxW = f === floors - 1 ? 5.15 : 4.65;
    const boxD = f === floors - 1 ? 7.2 : 6.5;

    // Warm recessed floor slab
    push({
      name: `floor_${f + 1}_slab`,
      group: "Structure",
      shape: "box",
      position: [-0.75 + shiftX * 0.25, fy + 0.1, hz + shiftZ * 0.3],
      rotation: [0, 0, 0],
      scale: [hw + 0.3, 0.2, hd + 0.2],
      color: concrete,
      material: "concrete",
      metalness: 0.06,
      roughness: 0.8,
    });

    // Warm glowing interior room volume (visible through frameless black mullions)
    push({
      name: `floor_${f + 1}_interior_core`,
      group: "Interior",
      shape: "box",
      position: [-0.75 + shiftX * 0.15, fy + floorH * 0.5, hz - 0.15],
      rotation: [0, 0, 0],
      scale: [boxW - 0.35, floorH - 0.35, boxD - 0.85],
      color: "#faebd0",
      emissive: warmGlow,
      emissiveIntensity: warmInt * 0.58,
      material: "stucco",
      metalness: 0,
      roughness: 0.88,
    });

    // Visible interior furniture silhouettes (wooden wall + sofa + table)
    if (cfg.furnished) {
      push({
        name: `floor_${f + 1}_wood_feature`,
        group: "Interior",
        shape: "box",
        position: [-0.75 + (isEven ? -1.4 : 1.1), fy + floorH * 0.52, hz + 0.4],
        rotation: [0, 0, 0],
        scale: [0.16, floorH - 0.45, 2.2],
        color: "#8c5c38",
        material: "wood",
        metalness: 0,
        roughness: 0.72,
      });
      push({
        name: `floor_${f + 1}_sofa`,
        group: "Interior",
        shape: "rounded_box",
        position: [-0.75 + shiftX * 0.2, fy + 0.44, hz + 1.15],
        rotation: [0, 0, 0],
        scale: [1.8, 0.42, 0.8],
        bevel: 0.08,
        color: "#475569",
        material: "fabric",
        metalness: 0,
        roughness: 0.9,
      });
    }

    // Cantilevered terracotta brick sleeve walls (left, right, top, bottom framing open window bay)
    const bx = -0.75 + shiftX;
    const bz = hz + shiftZ * 0.45;
    // Left brick wing
    push({
      name: `brick_wing_l_${f}`,
      group: "Facade",
      shape: "box",
      position: [bx - boxW * 0.44, fy + floorH * 0.5, bz],
      rotation: [0, 0, 0],
      scale: [0.46, floorH, boxD],
      color: brick,
      material: "brick",
      metalness: 0.02,
      roughness: 0.88,
    });
    // Right brick wing (solid cantilevered mass like reference photo)
    push({
      name: `brick_wing_r_${f}`,
      group: "Facade",
      shape: "box",
      position: [bx + boxW * 0.44, fy + floorH * 0.5, bz + (isEven ? 0.5 : -0.3)],
      rotation: [0, 0, 0],
      scale: [0.58, floorH, boxD * (isEven ? 1.02 : 0.82)],
      color: brick,
      material: "brick",
      metalness: 0.02,
      roughness: 0.88,
    });
    // Top brick fascia beam
    push({
      name: `brick_lintel_${f}`,
      group: "Facade",
      shape: "box",
      position: [bx, fy + floorH - 0.16, bz],
      rotation: [0, 0, 0],
      scale: [boxW + 0.15, 0.34, boxD],
      color: brick,
      material: "brick",
      metalness: 0.02,
      roughness: 0.88,
    });
    // Bottom cantilevered brick sill / soffit
    push({
      name: `brick_sill_${f}`,
      group: "Facade",
      shape: "box",
      position: [bx, fy + 0.15, bz],
      rotation: [0, 0, 0],
      scale: [boxW + 0.12, 0.3, boxD],
      color: brick,
      material: "brick",
      metalness: 0.02,
      roughness: 0.88,
    });
    // Front black steel-framed window bay with vertical mullions
    const winZ = bz + boxD * 0.38;
    push({
      name: `glass_front_${f}`,
      group: "Glass",
      shape: "box",
      position: [bx - 0.15, fy + floorH * 0.5, winZ],
      rotation: [0, 0, 0],
      scale: [boxW - 1.05, floorH - 0.56, 0.05],
      color: "#cbd5e1",
      material: "glass",
      metalness: 0.12,
      roughness: 0.06,
      opacity: 0.24,
      emissive: warmGlow,
      emissiveIntensity: warmInt * 0.18,
    });
    for (const mx of [-1.25, 0, 1.25]) {
      push({
        name: `mullion_${f}_${mx}`,
        group: "Glass",
        shape: "box",
        position: [bx + mx * (boxW / 4.8), fy + floorH * 0.5, winZ + 0.04],
        rotation: [0, 0, 0],
        scale: [0.06, floorH - 0.52, 0.08],
        color: frameCol,
        material: "metal",
        metalness: 0.85,
        roughness: 0.28,
      });
    }

    // Overflowing balcony planter boxes + accent tree on alternating terraces
    if (cfg.hasBalcony) {
      addPlanterBox(
        push,
        `balcony_planter_${f}`,
        bx + (isEven ? 1.25 : -1.1),
        fy + 0.28,
        bz + boxD * 0.48,
        1.9,
        0.58,
        "Landscaping",
        brick
      );
      if (f === 2) {
        addLeafyTree(push, "terrace_tree", bx + 0.15, fy + 0.32, bz + boxD * 0.44, 0.92, "Landscaping");
      }
    }
  }

  // Rooftop brick parapet frame + lush roof garden
  const topY = gY + floors * floorH;
  push({
    name: "roof_slab",
    group: "Structure",
    shape: "box",
    position: [-0.75, topY + 0.12, hz - 0.15],
    rotation: [0, 0, 0],
    scale: [5.5, 0.24, 7.6],
    color: concrete,
    material: "concrete",
    metalness: 0.06,
    roughness: 0.82,
  });
  push({
    name: "roof_parapet_r",
    group: "Facade",
    shape: "box",
    position: [1.82, topY + 0.55, hz - 0.15],
    rotation: [0, 0, 0],
    scale: [0.38, 0.72, 7.6],
    color: brick,
    material: "brick",
    metalness: 0.02,
    roughness: 0.88,
  });
  if (cfg.hasGarden) {
    addPlanterBox(push, "roof_garden", 0.3, topY + 0.24, hz + 1.5, 2.2, 1.1, "Landscaping", concrete);
  }

  // Street sidewalk trees & slender miniature streetlamps (matching reference photo!)
  if (cfg.hasGarden) {
    addLeafyTree(push, "street_tree_l", -3.9, roadTop + 0.04, 3.6, 0.85, "Streetscape");
    addLeafyTree(push, "street_tree_r", 2.95, roadTop + 0.04, 3.4, 0.9, "Streetscape");
    addLeafyTree(push, "street_tree_back", 3.3, roadTop + 0.04, -2.6, 0.88, "Streetscape");
  }
  for (const [lx, lz, tag] of [
    [-2.5, 4.1, "l"],
    [2.1, 4.0, "r"],
  ] as const) {
    push({
      name: `streetlamp_pole_${tag}`,
      group: "Streetscape",
      shape: "cylinder",
      position: [lx, roadTop + 1.4, lz],
      rotation: [0, 0, 0],
      scale: [0.07, 2.6, 0.07],
      color: "#64748b",
      material: "metal",
      metalness: 0.82,
      roughness: 0.28,
    });
    push({
      name: `streetlamp_head_${tag}`,
      group: "Streetscape",
      shape: "box",
      position: [lx, roadTop + 2.72, lz + 0.14],
      rotation: [0, 0, 0],
      scale: [0.16, 0.08, 0.42],
      color: "#f8fafc",
      emissive: "#fde68a",
      emissiveIntensity: cfg.hasNightLights ? 1.8 : 0.35,
      metalness: 0.3,
      roughness: 0.2,
    });
  }

  return {
    title: cfg.name,
    description: `${floors}-story cantilevered terracotta brick & exposed concrete townhouse with warm lit interiors, balcony planter trees, gated carport & street scale-model plinth.`,
    background: "#e7e4de",
    keyLightColor: "#fff4e2",
    rimLightColor: "#93c5fd",
    engine: "architecture_builder",
    archetype: "house",
    environment: cfg.environment || "architect_desk",
    specs: [
      { label: "Style", value: "Cantilevered Brick Townhouse" },
      { label: "Floors", value: `${floors} Stories + Roof Terrace` },
      { label: "Primary Materials", value: "Terracotta Brick, Exposed Concrete, Black Steel" },
      { label: "Ground Level", value: cfg.hasGarage ? "Gated 2-Car Carport + Streetscape" : "Open Courtyard Entry" },
      { label: "Landscaping", value: "Overflowing Balcony Planters & Street Trees" },
      { label: "Presentation Base", value: "White Architectural Plinth + Asphalt Corner" },
    ],
    buildNotes: [
      "Alternating cantilevered terracotta brick shells wrap warm emissive interiors with dark aluminum curtain mullions.",
      "Ground floor features raw formwork concrete lintels, steel carport gate, and two miniature scale vehicles.",
      "Multi-cluster dodecahedron foliage planters and miniature streetlamps frame the white scale-model plinth.",
    ],
    parts,
  };
}

/**
 * Flagship Preset 2: Contemporary White Stucco & Corner-Glass Cutaway Villa
 * Visible furnished interiors on every floor (sofa, rug, coffee table, wood accent wall,
 * dining table, wall art, kitchen, staircase, pendant lights) + white plinth & trimmed hedges.
 */
function buildGlassCutawayVilla(cfg: HouseConfig): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const stucco = cfg.wallColor || "#f4f6f9";
  const mullion = "#181d25";
  const floorH = 2.6;
  const floors = Math.max(2, Math.min(3, cfg.floors));
  const w = Math.max(6.8, Math.min(11, cfg.width));
  const d = Math.max(5.8, Math.min(9.5, cfg.depth));
  const warmGlow = cfg.hasNightLights ? "#ffcf85" : "#f5ebd8";
  const warmInt = cfg.hasNightLights ? 0.58 : 0.1;

  // Sleek white architectural presentation plinth
  const plinthH = 0.36;
  push({
    name: "villa_plinth",
    group: "Base",
    shape: "rounded_box",
    position: [0, plinthH * 0.5, 0.3],
    rotation: [0, 0, 0],
    scale: [w + 4.4, plinthH, d + 4.2],
    bevel: 0.05,
    color: "#e9edf2",
    material: "stucco",
    metalness: 0.02,
    roughness: 0.72,
  });
  const gY = plinthH;

  // Hardwood floor plate (interior base)
  push({
    name: "interior_ground_floor",
    group: "Interior",
    shape: "box",
    position: [0, gY + 0.05, -0.15],
    rotation: [0, 0, 0],
    scale: [w - 0.15, 0.1, d - 0.15],
    color: "#c19a6b",
    material: "wood",
    metalness: 0.05,
    roughness: 0.58,
  });

  for (let f = 0; f < floors; f++) {
    const fy = gY + f * floorH;
    const fTop = fy + floorH;

    // Back & Right crisp white stucco core walls (leaving front + left corner wide open for cutaway glass!)
    push({
      name: `stucco_back_${f + 1}`,
      group: "Structure",
      shape: "box",
      position: [0, fy + floorH * 0.5, -d * 0.5 + 0.18],
      rotation: [0, 0, 0],
      scale: [w, floorH, 0.36],
      color: stucco,
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
    push({
      name: `stucco_right_${f + 1}`,
      group: "Structure",
      shape: "box",
      position: [w * 0.5 - 0.18, fy + floorH * 0.5, -0.1],
      rotation: [0, 0, 0],
      scale: [0.36, floorH, d * 0.78],
      color: stucco,
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
    // Left rear stucco return pier
    push({
      name: `stucco_left_pier_${f + 1}`,
      group: "Structure",
      shape: "box",
      position: [-w * 0.5 + 0.22, fy + floorH * 0.5, -d * 0.34],
      rotation: [0, 0, 0],
      scale: [0.44, floorH, d * 0.32],
      color: stucco,
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });

    // Crisp overhanging white architectural floor/roof slab
    push({
      name: `slab_overhang_${f + 1}`,
      group: "Structure",
      shape: "rounded_box",
      position: [0, fTop + 0.1, 0.05],
      rotation: [0, 0, 0],
      scale: [w + 0.55, 0.22, d + 0.6],
      bevel: 0.04,
      color: stucco,
      material: "stucco",
      metalness: 0.03,
      roughness: 0.68,
    });

    // Warm recessed ceiling light strip
    push({
      name: `ceiling_light_${f + 1}`,
      group: "Lighting",
      shape: "box",
      position: [-0.2, fTop - 0.08, 0.2],
      rotation: [0, 0, 0],
      scale: [w * 0.64, 0.06, d * 0.45],
      color: "#fff8e7",
      emissive: warmGlow,
      emissiveIntensity: warmInt * 1.1,
      metalness: 0,
      roughness: 0.2,
    });

    // Upper floor slab top surface
    if (f > 0) {
      push({
        name: `interior_floor_${f + 1}`,
        group: "Interior",
        shape: "box",
        position: [0, fy + 0.04, -0.05],
        rotation: [0, 0, 0],
        scale: [w - 0.2, 0.08, d - 0.2],
        color: f === 1 ? "#d6c4ae" : "#cbb499",
        material: "wood",
        metalness: 0.02,
        roughness: 0.65,
      });
    }

    // --- VISIBLE FURNISHED INTERIORS ---
    if (cfg.furnished) {
      if (f === 0) {
        // Ground living room: wood slatted accent wall, built-in fireplace, rug, L-sofa, coffee table, chandelier
        push({
          name: "living_wood_wall",
          group: "Interior",
          shape: "box",
          position: [0.3, fy + floorH * 0.5, -d * 0.5 + 0.42],
          rotation: [0, 0, 0],
          scale: [w * 0.72, floorH - 0.24, 0.14],
          color: "#a47a52",
          material: "wood",
          metalness: 0,
          roughness: 0.7,
        });
        push({
          name: "fireplace_hearth",
          group: "Interior",
          shape: "rounded_box",
          position: [2.2, fy + 0.9, -d * 0.5 + 0.55],
          rotation: [0, 0, 0],
          scale: [1.6, 0.68, 0.28],
          bevel: 0.03,
          color: "#1e293b",
          emissive: "#ff9e44",
          emissiveIntensity: cfg.hasNightLights ? 1.15 : 0.25,
          metalness: 0.3,
          roughness: 0.5,
        });
        push({
          name: "living_rug",
          group: "Interior",
          shape: "box",
          position: [-0.45, fy + 0.12, 0.5],
          rotation: [0, 0, 0],
          scale: [4.2, 0.04, 3.2],
          color: "#ddd6cc",
          material: "fabric",
          metalness: 0,
          roughness: 0.96,
        });
        push({
          name: "living_sofa_main",
          group: "Interior",
          shape: "rounded_box",
          position: [-1.1, fy + 0.38, -0.35],
          rotation: [0, 0, 0],
          scale: [2.5, 0.48, 0.92],
          bevel: 0.1,
          color: "#333942",
          material: "fabric",
          metalness: 0,
          roughness: 0.92,
        });
        push({
          name: "living_sofa_chaise",
          group: "Interior",
          shape: "rounded_box",
          position: [0.35, fy + 0.38, 0.65],
          rotation: [0, 0, 0],
          scale: [0.95, 0.48, 1.9],
          bevel: 0.1,
          color: "#3b424c",
          material: "fabric",
          metalness: 0,
          roughness: 0.92,
        });
        push({
          name: "living_coffee_table",
          group: "Interior",
          shape: "rounded_box",
          position: [-0.85, fy + 0.3, 0.9],
          rotation: [0, 0, 0],
          scale: [1.35, 0.26, 0.78],
          bevel: 0.05,
          color: "#4a3728",
          material: "wood",
          metalness: 0.1,
          roughness: 0.45,
        });
        push({
          name: "living_pendant_glow",
          group: "Lighting",
          shape: "cylinder",
          position: [-0.4, fTop - 0.55, 0.4],
          rotation: [0, 0, 0],
          scale: [0.9, 0.18, 0.9],
          color: "#fef3c7",
          emissive: "#ffd27d",
          emissiveIntensity: cfg.hasNightLights ? 1.6 : 0.4,
          metalness: 0.3,
          roughness: 0.15,
        });
      } else if (f === 1) {
        // 2nd Floor: Lounge sofa, framed wall painting, dining table & kitchen counter
        push({
          name: "f2_sofa",
          group: "Interior",
          shape: "rounded_box",
          position: [-1.85, fy + 0.42, 0.4],
          rotation: [0, 0, 0],
          scale: [1.9, 0.52, 0.88],
          bevel: 0.1,
          color: "#cbd5e1",
          material: "fabric",
          metalness: 0,
          roughness: 0.92,
        });
        push({
          name: "f2_wall_art_frame",
          group: "Interior",
          shape: "box",
          position: [-1.5, fy + 1.48, -d * 0.5 + 0.4],
          rotation: [0, 0, 0],
          scale: [1.35, 0.95, 0.08],
          color: "#3f2e21",
          material: "wood",
          metalness: 0.1,
          roughness: 0.55,
        });
        push({
          name: "f2_wall_art_canvas",
          group: "Interior",
          shape: "box",
          position: [-1.5, fy + 1.48, -d * 0.5 + 0.46],
          rotation: [0, 0, 0],
          scale: [1.18, 0.78, 0.04],
          color: "#b89668",
          material: "stucco",
          metalness: 0,
          roughness: 0.85,
        });
        push({
          name: "f2_dining_table",
          group: "Interior",
          shape: "rounded_box",
          position: [0.55, fy + 0.65, 0.1],
          rotation: [0, 0, 0],
          scale: [1.85, 0.09, 0.95],
          bevel: 0.03,
          color: "#6e4e35",
          material: "wood",
          metalness: 0.05,
          roughness: 0.48,
        });
        push({
          name: "f2_kitchen_island",
          group: "Interior",
          shape: "box",
          position: [2.5, fy + 0.48, -0.55],
          rotation: [0, 0, 0],
          scale: [1.9, 0.88, 0.85],
          color: "#433429",
          material: "wood",
          metalness: 0.08,
          roughness: 0.55,
        });
      } else {
        // Top floor master suite / lounge
        push({
          name: "f3_bed_base",
          group: "Interior",
          shape: "rounded_box",
          position: [-0.8, fy + 0.34, -0.8],
          rotation: [0, 0, 0],
          scale: [2.1, 0.46, 2.2],
          bevel: 0.08,
          color: "#f1f5f9",
          material: "fabric",
          metalness: 0,
          roughness: 0.94,
        });
        push({
          name: "f3_pendant",
          group: "Lighting",
          shape: "torus",
          position: [-0.4, fTop - 0.6, 0.1],
          rotation: [Math.PI / 2, 0, 0],
          scale: [1.05, 1.05, 0.35],
          color: "#fde68a",
          emissive: "#ffd27d",
          emissiveIntensity: cfg.hasNightLights ? 1.5 : 0.3,
          metalness: 0.6,
          roughness: 0.2,
        });
      }
    }

    // --- DARK ALUMINUM FRAMELESS CORNER CURTAIN WALL ---
    const frontZ = d * 0.5 - 0.05;
    const leftX = -w * 0.5 + 0.05;
    // Ultra-clear tinted corner glass panes
    push({
      name: `corner_glass_front_${f + 1}`,
      group: "Glass",
      shape: "box",
      position: [0, fy + floorH * 0.5, frontZ],
      rotation: [0, 0, 0],
      scale: [w - 0.08, floorH - 0.06, 0.04],
      color: "#dbeafe",
      material: "glass",
      metalness: 0.1,
      roughness: 0.04,
      opacity: 0.16,
    });
    push({
      name: `corner_glass_left_${f + 1}`,
      group: "Glass",
      shape: "box",
      position: [leftX, fy + floorH * 0.5, 0.25],
      rotation: [0, 0, 0],
      scale: [0.04, floorH - 0.06, d * 0.78],
      color: "#dbeafe",
      material: "glass",
      metalness: 0.1,
      roughness: 0.04,
      opacity: 0.16,
    });

    // Crisp black aluminum frame rails (top, bottom, corner post, verticals)
    push({
      name: `mullion_top_f_${f + 1}`,
      group: "Frame",
      shape: "box",
      position: [0, fTop - 0.04, frontZ + 0.02],
      rotation: [0, 0, 0],
      scale: [w + 0.06, 0.12, 0.14],
      color: mullion,
      material: "metal",
      metalness: 0.85,
      roughness: 0.24,
    });
    push({
      name: `mullion_bot_f_${f + 1}`,
      group: "Frame",
      shape: "box",
      position: [0, fy + 0.05, frontZ + 0.02],
      rotation: [0, 0, 0],
      scale: [w + 0.06, 0.1, 0.14],
      color: mullion,
      material: "metal",
      metalness: 0.85,
      roughness: 0.24,
    });
    for (const mx of [-w * 0.5 + 0.04, -w * 0.16, w * 0.2, w * 0.5 - 0.04]) {
      push({
        name: `mullion_v_${f + 1}_${mx.toFixed(1)}`,
        group: "Frame",
        shape: "box",
        position: [mx, fy + floorH * 0.5, frontZ + 0.02],
        rotation: [0, 0, 0],
        scale: [0.1, floorH, 0.14],
        color: mullion,
        material: "metal",
        metalness: 0.85,
        roughness: 0.24,
      });
    }
    push({
      name: `mullion_left_top_${f + 1}`,
      group: "Frame",
      shape: "box",
      position: [leftX - 0.02, fTop - 0.04, 0.25],
      rotation: [0, 0, 0],
      scale: [0.14, 0.12, d * 0.82],
      color: mullion,
      material: "metal",
      metalness: 0.85,
      roughness: 0.24,
    });
    push({
      name: `mullion_left_mid_${f + 1}`,
      group: "Frame",
      shape: "box",
      position: [leftX - 0.02, fy + floorH * 0.5, 0.7],
      rotation: [0, 0, 0],
      scale: [0.12, floorH, 0.1],
      color: mullion,
      material: "metal",
      metalness: 0.85,
      roughness: 0.24,
    });
  }

  // Trimmed Boxwood Hedge Border & Multi-Cluster Planter Trees along the white plinth!
  if (cfg.hasGarden) {
    // Neat front-left & left trimmed boxwood hedge (matching reference photo!)
    for (let i = 0; i < 6; i++) {
      push({
        name: `hedge_l_${i}`,
        group: "Landscaping",
        shape: "rounded_box",
        position: [-w * 0.5 - 1.35, gY + 0.24, -1.8 + i * 1.15],
        rotation: [0, 0, 0],
        scale: [0.78, 0.48, 1.08],
        bevel: 0.14,
        color: i % 2 === 0 ? "#436e2c" : "#518034",
        material: "grass",
        metalness: 0,
        roughness: 0.95,
      });
    }
    addLeafyTree(push, "villa_tree_left", -w * 0.5 - 1.25, gY, 0.9, 1.28, "Landscaping");
    addLeafyTree(push, "villa_tree_right", w * 0.5 + 1.25, gY, 0.2, 1.18, "Landscaping");
    addPlanterBox(push, "villa_planter_r", w * 0.5 + 1.15, gY, 1.55, 1.6, 1.0, "Landscaping", "#d8dee6");
  }

  return {
    title: cfg.name,
    description: `${floors}-story contemporary white stucco & frameless corner-glass cutaway villa with fully furnished warm-lit interiors, dark aluminum mullions, trimmed hedges & presentation plinth.`,
    background: "#f1f5f9",
    keyLightColor: "#fff9f0",
    rimLightColor: "#93c5fd",
    engine: "architecture_builder",
    archetype: "house",
    environment: cfg.environment || "white_cyclorama",
    specs: [
      { label: "Style", value: "Contemporary Glass Cutaway Villa" },
      { label: "Footprint", value: `${w.toFixed(1)} m × ${d.toFixed(1)} m (${(w * d).toFixed(0)} m²)` },
      { label: "Floors", value: `${floors} Furnished Stories` },
      { label: "Glazing", value: "Corner Curtain Wall + Black Aluminum Mullions" },
      { label: "Interiors", value: cfg.furnished ? "Living Room, Fireplace, Dining, Kitchen, Suite" : "Open Floor Plates" },
      { label: "Landscaping", value: "Trimmed Boxwood Hedge + Planter Trees" },
    ],
    buildNotes: [
      "Low-opacity physical glass panes reveal furnished interior spaces lit by warm ceiling coves and pendants.",
      "Crisp black aluminum mullions and overhanging white stucco floor slabs establish authentic modern massing.",
      "Grounded on a chamfered white architectural presentation plinth with trimmed hedges and multi-cluster trees.",
    ],
    parts,
  };
}

export function buildHouseModelSpec(cfg: HouseConfig): Model3DSpec {
  if (cfg.style === "kitchen_showroom") {
    return buildModularKitchenShowroom(cfg);
  }
  if (cfg.style === "kitchen_dining") {
    return buildKitchenDiningStudio(cfg);
  }
  if (cfg.style === "luxury_house_50") {
    return buildLuxuryHouse50(cfg);
  }
  if (cfg.style === "retail_shop") {
    return buildRetailShop50(cfg);
  }
  if (cfg.style === "cantilever_brick") {
    return buildCantileverBrickTownhouse(cfg);
  }
  if (cfg.style === "glass_villa") {
    return buildGlassCutawayVilla(cfg);
  }

  const parts: Model3DPart[] = [];
  const floorH = 2.85;
  const w = Math.max(5.5, Math.min(13, cfg.width));
  const d = Math.max(5.0, Math.min(11, cfg.depth));
  const floors = Math.max(1, Math.min(3, cfg.floors));
  const baseH = 0.36;
  const winGlow = cfg.hasNightLights ? "#ffcf7c" : "#000000";
  const winIntensity = cfg.hasNightLights ? 0.62 : 0;

  const push = (part: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(part);
  };

  // Architectural lawn base plot
  const plotW = w + (cfg.hasGarage ? 6.5 : 4.5) + 3.2;
  const plotD = d + (cfg.hasPool ? 7.8 : 5.2);
  push({
    name: "lawn_plot",
    group: "Base",
    shape: "rounded_box",
    position: [0, 0.08, 0.8],
    rotation: [0, 0, 0],
    scale: [plotW, 0.16, plotD],
    bevel: 0.04,
    color: "#3f6e3a",
    material: "grass",
    metalness: 0.0,
    roughness: 0.96,
  });

  // Solid stone foundation plinth
  push({
    name: "foundation_plinth",
    group: "Structure",
    shape: "box",
    position: [0, 0.16 + baseH / 2, -0.4],
    rotation: [0, 0, 0],
    scale: [w + 0.55, baseH, d + 0.55],
    color: "#64748b",
    material: "stone",
    metalness: 0.05,
    roughness: 0.88,
  });

  const groundY = 0.16 + baseH;

  // Main floors with window mullions
  for (let f = 0; f < floors; f++) {
    const fw = f === 0 ? w : f === 2 && cfg.roofStyle === "terraced" ? w * 0.78 : w;
    const fd = f === 0 ? d : f === 2 && cfg.roofStyle === "terraced" ? d * 0.76 : d;
    const yCenter = groundY + f * floorH + floorH / 2;

    push({
      name: `floor_${f + 1}_walls`,
      group: "Structure",
      shape: "box",
      position: [0, yCenter, -0.4],
      rotation: [0, 0, 0],
      scale: [fw, floorH - 0.08, fd],
      color: cfg.wallColor,
      material: cfg.wallMaterial,
      metalness: cfg.wallMaterial === "concrete" ? 0.08 : 0.02,
      roughness: cfg.wallMaterial === "wood" ? 0.78 : 0.86,
    });

    push({
      name: `floor_${f + 1}_slab`,
      group: "Structure",
      shape: "box",
      position: [0, groundY + (f + 1) * floorH, -0.4],
      rotation: [0, 0, 0],
      scale: [fw + 0.56, 0.18, fd + 0.56],
      color: cfg.roofColor,
      material: "concrete",
      metalness: 0.15,
      roughness: 0.55,
    });

    const frontZ = -0.4 + fd / 2;
    const winPositions = f === 0 ? [-fw * 0.31, fw * 0.31] : [-fw * 0.3, 0, fw * 0.3];
    for (let idx = 0; idx < winPositions.length; idx++) {
      const wx = winPositions[idx];
      const ww = f === 0 ? 1.95 : 1.85;
      const wh = f === 0 ? 1.65 : 1.6;
      push({
        name: `win_frame_f${f + 1}_${idx}`,
        group: "Frame",
        shape: "box",
        position: [wx, yCenter + 0.04, frontZ + 0.03],
        rotation: [0, 0, 0],
        scale: [ww + 0.18, wh + 0.18, 0.12],
        color: "#1a202c",
        material: "metal",
        metalness: 0.75,
        roughness: 0.3,
      });
      push({
        name: `win_glass_f${f + 1}_${idx}`,
        group: "Glass",
        shape: "box",
        position: [wx, yCenter + 0.04, frontZ + 0.08],
        rotation: [0, 0, 0],
        scale: [ww, wh, 0.06],
        color: "#bae6fd",
        material: "glass",
        metalness: 0.15,
        roughness: 0.08,
        emissive: winGlow,
        emissiveIntensity: winIntensity,
        opacity: cfg.hasNightLights ? 0.88 : 0.52,
      });
      // Center vertical mullion bar
      push({
        name: `win_mullion_f${f + 1}_${idx}`,
        group: "Frame",
        shape: "box",
        position: [wx, yCenter + 0.04, frontZ + 0.12],
        rotation: [0, 0, 0],
        scale: [0.06, wh, 0.06],
        color: "#1a202c",
        material: "metal",
        metalness: 0.8,
        roughness: 0.28,
      });
    }

    const backZ = -0.4 - fd / 2;
    for (const bx of [-fw * 0.25, fw * 0.25]) {
      push({
        name: `win_back_f${f + 1}_${bx > 0 ? "r" : "l"}`,
        group: "Glass",
        shape: "box",
        position: [bx, yCenter + 0.1, backZ - 0.05],
        rotation: [0, 0, 0],
        scale: [1.75, 1.4, 0.08],
        color: "#93c5fd",
        material: "glass",
        metalness: 0.18,
        roughness: 0.1,
        emissive: winGlow,
        emissiveIntensity: winIntensity * 0.8,
        opacity: 0.72,
      });
    }
  }

  const topY = groundY + floors * floorH;
  const frontGroundZ = -0.4 + d / 2;

  push({
    name: "front_door_frame",
    group: "Frame",
    shape: "box",
    position: [0, groundY + 1.15, frontGroundZ + 0.03],
    rotation: [0, 0, 0],
    scale: [1.55, 2.35, 0.16],
    color: "#1e293b",
    material: "metal",
    metalness: 0.65,
    roughness: 0.35,
  });
  push({
    name: "front_door",
    group: "Facade",
    shape: "box",
    position: [0, groundY + 1.12, frontGroundZ + 0.09],
    rotation: [0, 0, 0],
    scale: [1.28, 2.18, 0.1],
    color: "#6b4226",
    material: "wood",
    metalness: 0.05,
    roughness: 0.62,
  });
  push({
    name: "porch_deck",
    group: "Structure",
    shape: "box",
    position: [0, groundY - 0.12, frontGroundZ + 1.0],
    rotation: [0, 0, 0],
    scale: [3.2, 0.24, 1.9],
    color: "#94a3b8",
    material: "stone",
    metalness: 0.04,
    roughness: 0.88,
  });
  push({
    name: "porch_canopy",
    group: "Structure",
    shape: "box",
    position: [0, groundY + 2.65, frontGroundZ + 1.0],
    rotation: [0, 0, 0],
    scale: [3.5, 0.18, 2.0],
    color: cfg.roofColor,
    material: "concrete",
    metalness: 0.22,
    roughness: 0.5,
  });
  for (const px of [-1.45, 1.45]) {
    push({
      name: `porch_pillar_${px < 0 ? "l" : "r"}`,
      group: "Frame",
      shape: "box",
      position: [px, groundY + 1.28, frontGroundZ + 1.82],
      rotation: [0, 0, 0],
      scale: [0.16, 2.62, 0.16],
      color: "#334155",
      material: "metal",
      metalness: 0.72,
      roughness: 0.28,
    });
  }

  if (cfg.hasBalcony && floors >= 2) {
    const by = groundY + floorH;
    push({
      name: "balcony_slab",
      group: "Structure",
      shape: "box",
      position: [0, by + 0.05, frontGroundZ + 0.9],
      rotation: [0, 0, 0],
      scale: [w * 0.66, 0.16, 1.8],
      color: "#cbd5e1",
      material: "concrete",
      metalness: 0.08,
      roughness: 0.72,
    });
    push({
      name: "balcony_glass_front",
      group: "Glass",
      shape: "box",
      position: [0, by + 0.62, frontGroundZ + 1.72],
      rotation: [0, 0, 0],
      scale: [w * 0.64, 0.98, 0.06],
      color: "#bae6fd",
      material: "glass",
      metalness: 0.12,
      roughness: 0.08,
      opacity: 0.36,
    });
    push({
      name: "balcony_rail_top",
      group: "Frame",
      shape: "box",
      position: [0, by + 1.13, frontGroundZ + 1.72],
      rotation: [0, 0, 0],
      scale: [w * 0.66, 0.07, 0.09],
      color: "#1e293b",
      material: "metal",
      metalness: 0.85,
      roughness: 0.22,
    });
    addPlanterBox(push, "balcony_planter", -w * 0.22, by + 0.12, frontGroundZ + 1.35, 1.4, 0.45, "Landscaping", "#cbd5e1");
  }

  if (cfg.roofStyle === "gable" || cfg.roofStyle === "hip") {
    const rw = w + 0.95;
    const rd = d + 0.95;
    push({
      name: "roof_pyramid",
      group: "Roof",
      shape: "cone",
      position: [0, topY + 1.15, -0.4],
      rotation: [0, Math.PI / 4, 0],
      scale: [Math.max(rw, rd) * 0.98, 2.3, Math.max(rw, rd) * (cfg.roofStyle === "gable" ? 0.84 : 0.98)],
      color: cfg.roofColor,
      material: "roof_tile",
      metalness: 0.12,
      roughness: 0.78,
    });
    push({
      name: "chimney",
      group: "Roof",
      shape: "box",
      position: [w * 0.28, topY + 1.65, -0.4 - d * 0.15],
      rotation: [0, 0, 0],
      scale: [0.65, 1.85, 0.65],
      color: "#7c5a4a",
      material: "brick",
      metalness: 0.02,
      roughness: 0.92,
    });
  } else {
    const rw = cfg.roofStyle === "terraced" && floors === 3 ? w * 0.78 : w;
    const rd = cfg.roofStyle === "terraced" && floors === 3 ? d * 0.76 : d;
    push({
      name: "roof_fascia",
      group: "Roof",
      shape: "box",
      position: [0, topY + 0.18, -0.4],
      rotation: [0, 0, 0],
      scale: [rw + 1.1, 0.34, rd + 1.1],
      color: cfg.roofColor,
      material: "concrete",
      metalness: 0.2,
      roughness: 0.45,
    });
    for (const sx of [-1.2, 1.2]) {
      push({
        name: `solar_panel_${sx < 0 ? "l" : "r"}`,
        group: "Roof",
        shape: "box",
        position: [sx, topY + 0.42, -0.7],
        rotation: [0.22, 0, 0],
        scale: [1.9, 0.06, 1.15],
        color: "#0f172a",
        material: "metal",
        metalness: 0.85,
        roughness: 0.16,
      });
    }
  }

  if (cfg.hasGarage) {
    const gx = w / 2 + 1.95;
    push({
      name: "garage_body",
      group: "Structure",
      shape: "box",
      position: [gx, groundY + 1.32, -0.6],
      rotation: [0, 0, 0],
      scale: [3.9, 2.68, d * 0.72],
      color: cfg.wallColor,
      material: cfg.wallMaterial,
      metalness: 0.04,
      roughness: 0.84,
    });
    push({
      name: "garage_roof",
      group: "Structure",
      shape: "box",
      position: [gx, groundY + 2.75, -0.6],
      rotation: [0, 0, 0],
      scale: [4.25, 0.2, d * 0.76],
      color: cfg.roofColor,
      material: "concrete",
      metalness: 0.18,
      roughness: 0.5,
    });
    push({
      name: "garage_door",
      group: "Facade",
      shape: "box",
      position: [gx, groundY + 1.05, -0.6 + (d * 0.72) / 2 + 0.04],
      rotation: [0, 0, 0],
      scale: [2.85, 2.08, 0.08],
      color: "#475569",
      material: "metal",
      metalness: 0.58,
      roughness: 0.4,
    });
    push({
      name: "driveway",
      group: "Base",
      shape: "box",
      position: [gx, 0.17, frontGroundZ + 1.65],
      rotation: [0, 0, 0],
      scale: [3.3, 0.04, 3.8],
      color: "#64748b",
      material: "concrete",
      metalness: 0.02,
      roughness: 0.9,
    });
  }

  push({
    name: "walkway_path",
    group: "Base",
    shape: "box",
    position: [0, 0.17, frontGroundZ + 3.45],
    rotation: [0, 0, 0],
    scale: [1.85, 0.04, 2.6],
    color: "#94a3b8",
    material: "stone",
    metalness: 0.02,
    roughness: 0.9,
  });

  if (cfg.hasPool) {
    const px = -w * 0.18;
    const pz = frontGroundZ + 3.9;
    push({
      name: "pool_deck",
      group: "Landscaping",
      shape: "box",
      position: [px, 0.19, pz],
      rotation: [0, 0, 0],
      scale: [5.4, 0.08, 3.2],
      color: "#b08968",
      material: "wood",
      metalness: 0.02,
      roughness: 0.8,
    });
    push({
      name: "pool_water",
      group: "Landscaping",
      shape: "box",
      position: [px, 0.215, pz],
      rotation: [0, 0, 0],
      scale: [4.2, 0.06, 2.2],
      color: "#0ea5e9",
      material: "water",
      metalness: 0.25,
      roughness: 0.08,
      emissive: "#0284c7",
      emissiveIntensity: cfg.hasNightLights ? 0.35 : 0.08,
      opacity: 0.86,
    });
  }

  if (cfg.hasGarden) {
    addLeafyTree(push, "garden_tree_l", -w / 2 - 2.1, 0.16, -0.5, 1.15);
    addLeafyTree(push, "garden_tree_fl", -w / 2 - 1.5, 0.16, frontGroundZ + 1.8, 0.95);
    addLeafyTree(push, "garden_tree_r", w / 2 + (cfg.hasGarage ? 4.9 : 2.1), 0.16, -1.1, 1.08);
  }

  if (cfg.hasNightLights) {
    for (const lx of [-1.25, 1.25]) {
      push({
        name: `bollard_${lx < 0 ? "l" : "r"}`,
        group: "Lighting",
        shape: "cylinder",
        position: [lx, 0.45, frontGroundZ + 2.85],
        rotation: [0, 0, 0],
        scale: [0.1, 0.56, 0.1],
        color: "#1e293b",
        material: "metal",
        metalness: 0.8,
        roughness: 0.25,
      });
      push({
        name: `bollard_lamp_${lx < 0 ? "l" : "r"}`,
        group: "Lighting",
        shape: "sphere",
        position: [lx, 0.75, frontGroundZ + 2.85],
        rotation: [0, 0, 0],
        scale: [0.14, 0.14, 0.14],
        color: "#fde68a",
        emissive: "#fbbf24",
        emissiveIntensity: 1.9,
        metalness: 0.1,
        roughness: 0.1,
      });
    }
  }

  return {
    title: cfg.name,
    description: `${floors}-story ${cfg.roofStyle} house (${w.toFixed(1)}m × ${d.toFixed(1)}m) in ${cfg.wallMaterial}${cfg.hasGarage ? " with garage" : ""}${cfg.hasPool ? " and pool" : ""}.`,
    background: cfg.hasNightLights ? "#0b132b" : "#dce8f7",
    keyLightColor: cfg.hasNightLights ? "#ffe8c2" : "#fff9ef",
    rimLightColor: cfg.hasNightLights ? "#60a5fa" : "#93c5fd",
    engine: "architecture_builder",
    archetype: "house",
    environment: cfg.environment || "garden_day",
    specs: [
      { label: "Footprint", value: `${w.toFixed(1)} m × ${d.toFixed(1)} m (${(w * d).toFixed(0)} m²)` },
      { label: "Floors", value: `${floors} ${floors === 1 ? "Story" : "Stories"}` },
      { label: "Roof Style", value: cfg.roofStyle.charAt(0).toUpperCase() + cfg.roofStyle.slice(1) },
      { label: "Primary Facade", value: cfg.wallMaterial.charAt(0).toUpperCase() + cfg.wallMaterial.slice(1) },
      { label: "Amenities", value: [cfg.hasGarage && "Garage", cfg.hasBalcony && "Balcony", cfg.hasPool && "Pool", cfg.hasGarden && "Garden"].filter(Boolean).join(", ") || "Minimal" },
      { label: "Lighting", value: cfg.hasNightLights ? "Warm Interior & Bollards" : "Natural Daylight Only" },
    ],
    buildNotes: [
      "Parametric multi-floor massing with solid stone foundation plinth and architectural floor slab overhangs.",
      "Multi-cluster dodecahedron landscaping trees and dark-mullion refractive glazing.",
      "Procedural PBR canvas maps for walls, roof shingles, wood decking, turf lawn, and cut stone walkways.",
    ],
    parts,
  };
}
