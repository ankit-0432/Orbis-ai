import type { Model3DPart, Model3DSpec, StudioEnvironmentId } from "../types";

const MAX_PARTS = 256;

export interface ShowroomOptions {
  name: string;
  wallColor?: string;
  roofColor?: string;
  environment?: StudioEnvironmentId;
  furnished?: boolean;
  hasGarden?: boolean;
  hasNightLights?: boolean;
}

function addPlinthAndPlaza(
  push: (p: Model3DPart) => void,
  w: number,
  d: number,
  hasGarden: boolean,
  nightGlow: boolean,
  frontOpenW = 4.6
) {
  const glow = nightGlow ? "#ffcb70" : "#e5e7eb";
  const glowInt = nightGlow ? 1.85 : 0.08;

  // Wide slate dusk plaza ground apron
  push({
    name: "plaza_apron",
    group: "Base",
    shape: "box",
    position: [0, 0.06, 0.5],
    rotation: [0, 0, 0],
    scale: [w + 5.8, 0.12, d + 6.2],
    color: "#3f4654",
    material: "concrete",
    metalness: 0.04,
    roughness: 0.88,
  });

  // Raised architectural podium slab (50x50 ft building footprint)
  push({
    name: "building_podium",
    group: "Base",
    shape: "box",
    position: [0, 0.24, 0],
    rotation: [0, 0, 0],
    scale: [w + 1.0, 0.28, d + 1.0],
    color: "#1e232b",
    material: "marble_dark",
    metalness: 0.14,
    roughness: 0.42,
  });

  // Interior polished large-format porcelain tile floor (50x50 ft visible in cutaway!)
  push({
    name: "interior_tile_floor",
    group: "Interior",
    shape: "box",
    position: [0, 0.41, 0],
    rotation: [0, 0, 0],
    scale: [w - 0.1, 0.08, d - 0.1],
    color: "#ede8de",
    material: "tile_floor",
    metalness: 0.08,
    roughness: 0.26,
    clearcoat: 0.35,
  });

  // Floating illuminated front entrance steps
  const stepZ = d * 0.5 + 0.72;
  for (let i = 0; i < 3; i++) {
    const sy = 0.14 + i * 0.095;
    const sz = stepZ + (2 - i) * 0.34;
    push({
      name: `front_step_${i}`,
      group: "Base",
      shape: "box",
      position: [0, sy, sz],
      rotation: [0, 0, 0],
      scale: [frontOpenW + (2 - i) * 0.5, 0.085, 0.44],
      color: "#c8c2b8",
      material: "stone",
      metalness: 0.04,
      roughness: 0.65,
    });
    if (nightGlow) {
      push({
        name: `step_led_${i}`,
        group: "Lighting",
        shape: "box",
        position: [0, sy - 0.036, sz + 0.21],
        rotation: [0, 0, 0],
        scale: [frontOpenW + (2 - i) * 0.45, 0.025, 0.04],
        color: "#ffe4a8",
        emissive: glow,
        emissiveIntensity: glowInt,
        material: "emissive",
        metalness: 0,
        roughness: 0.15,
      });
    }
  }

  // Front raised stone planter beds with greenery & warm uplight pods
  if (hasGarden) {
    const sideOffset = frontOpenW * 0.5 + 2.35;
    const sideW = Math.max(2.6, (w - frontOpenW) * 0.46);
    for (const dir of [-1, 1] as const) {
      const px = dir * sideOffset;
      const pz = d * 0.5 + 0.92;
      push({
        name: `planter_curb_${dir < 0 ? "l" : "r"}`,
        group: "Landscaping",
        shape: "box",
        position: [px, 0.3, pz],
        rotation: [0, 0, 0],
        scale: [sideW, 0.36, 1.05],
        color: "#1e242c",
        material: "marble_dark",
        metalness: 0.1,
        roughness: 0.55,
      });
      // Lush multi-cluster shrubs inside planter
      const count = 3;
      for (let s = 0; s < count; s++) {
        const sx = px + ((s / (count - 1)) - 0.5) * (sideW * 0.72);
        push({
          name: `planter_shrub_${dir < 0 ? "l" : "r"}_${s}`,
          group: "Landscaping",
          shape: "dodecahedron",
          position: [sx, 0.64 + (s % 2) * 0.08, pz],
          rotation: [s * 0.4, s * 1.1, 0],
          scale: [0.58, 0.42 + (s % 2) * 0.1, 0.48],
          color: s % 2 === 0 ? "#2f612d" : "#447c38",
          material: "grass",
          metalness: 0,
          roughness: 0.95,
        });
      }
      // Corner tall ornamental palm / tree
      const tx = dir * (w * 0.5 + 0.55);
      const tz = d * 0.5 + 0.5;
      push({
        name: `corner_tree_trunk_${dir < 0 ? "l" : "r"}`,
        group: "Landscaping",
        shape: "cylinder",
        position: [tx, 1.1, tz],
        rotation: [0, 0, 0],
        scale: [0.14, 1.5, 0.14],
        color: "#573d2b",
        material: "wood",
        metalness: 0,
        roughness: 0.92,
      });
      push({
        name: `corner_tree_crown_${dir < 0 ? "l" : "r"}`,
        group: "Landscaping",
        shape: "dodecahedron",
        position: [tx, 2.05, tz],
        rotation: [0.3, dir * 0.8, 0.2],
        scale: [0.95, 0.72, 0.9],
        color: "#3f7a38",
        material: "grass",
        metalness: 0,
        roughness: 0.92,
      });
      // Warm ground uplight disc
      if (nightGlow) {
        push({
          name: `planter_uplight_${dir < 0 ? "l" : "r"}`,
          group: "Lighting",
          shape: "cylinder",
          position: [px, 0.49, pz + 0.3],
          rotation: [0, 0, 0],
          scale: [0.22, 0.04, 0.22],
          color: "#fff3c4",
          emissive: "#ffbf5e",
          emissiveIntensity: 2.1,
          material: "emissive",
          metalness: 0,
          roughness: 0.1,
        });
      }
    }
  }
}

function addGlassStorefront(
  push: (p: Model3DPart) => void,
  w: number,
  d: number,
  yBase: number,
  h: number,
  bayCount = 6,
  nightGlow = true
) {
  const fz = d * 0.5 - 0.12;
  const mullionCol = "#161a22";
  // Clear warm-lit curtain glass pane
  push({
    name: "storefront_glass",
    group: "Glass",
    shape: "box",
    position: [0, yBase + h * 0.5, fz],
    rotation: [0, 0, 0],
    scale: [w - 0.9, h - 0.12, 0.05],
    color: "#dbeafe",
    material: "glass",
    metalness: 0.14,
    roughness: 0.05,
    opacity: 0.16,
    emissive: nightGlow ? "#ffc973" : "#000000",
    emissiveIntensity: nightGlow ? 0.14 : 0,
  });
  // Top & bottom black aluminum tracks
  push({
    name: "mullion_top_rail",
    group: "Frame",
    shape: "box",
    position: [0, yBase + h - 0.06, fz + 0.04],
    rotation: [0, 0, 0],
    scale: [w - 0.4, 0.12, 0.14],
    color: mullionCol,
    material: "metal",
    metalness: 0.85,
    roughness: 0.22,
  });
  push({
    name: "mullion_bot_rail",
    group: "Frame",
    shape: "box",
    position: [0, yBase + 0.05, fz + 0.04],
    rotation: [0, 0, 0],
    scale: [w - 0.4, 0.1, 0.14],
    color: mullionCol,
    material: "metal",
    metalness: 0.85,
    roughness: 0.22,
  });
  // Horizontal transom bar
  push({
    name: "mullion_transom",
    group: "Frame",
    shape: "box",
    position: [0, yBase + h * 0.72, fz + 0.04],
    rotation: [0, 0, 0],
    scale: [w - 0.5, 0.07, 0.12],
    color: mullionCol,
    material: "metal",
    metalness: 0.85,
    roughness: 0.22,
  });
  // Vertical mullions
  for (let i = 0; i <= bayCount; i++) {
    const mx = -w * 0.5 + 0.5 + (i / bayCount) * (w - 1.0);
    push({
      name: `mullion_v_${i}`,
      group: "Frame",
      shape: "box",
      position: [mx, yBase + h * 0.5, fz + 0.04],
      rotation: [0, 0, 0],
      scale: [0.08, h, 0.12],
      color: mullionCol,
      material: "metal",
      metalness: 0.85,
      roughness: 0.22,
    });
  }
}

function addKitchenIsland(
  push: (p: Model3DPart) => void,
  id: string,
  x: number,
  yBase: number,
  z: number,
  w: number,
  d: number,
  rotY = 0,
  baseCol = "#4a382b",
  topCol = "#f3f1ec"
) {
  push({
    name: `${id}_base`,
    group: "Interior",
    shape: "box",
    position: [x, yBase + 0.42, z],
    rotation: [0, rotY, 0],
    scale: [w, 0.84, d],
    color: baseCol,
    material: "wood",
    metalness: 0.05,
    roughness: 0.62,
  });
  push({
    name: `${id}_countertop`,
    group: "Interior",
    shape: "box",
    position: [x, yBase + 0.88, z],
    rotation: [0, rotY, 0],
    scale: [w + 0.1, 0.09, d + 0.12],
    color: topCol,
    material: "stucco",
    metalness: 0.08,
    roughness: 0.24,
    clearcoat: 0.45,
  });
  // Dark induction cooktop accent
  push({
    name: `${id}_hob`,
    group: "Interior",
    shape: "box",
    position: [x, yBase + 0.94, z],
    rotation: [0, rotY, 0],
    scale: [Math.min(0.85, w * 0.35), 0.03, Math.min(0.55, d * 0.5)],
    color: "#111827",
    material: "glass",
    metalness: 0.35,
    roughness: 0.1,
  });
}

function addDiningSet(
  push: (p: Model3DPart) => void,
  id: string,
  x: number,
  yBase: number,
  z: number,
  round = false
) {
  push({
    name: `${id}_table`,
    group: "Interior",
    shape: round ? "cylinder" : "rounded_box",
    position: [x, yBase + 0.72, z],
    rotation: [0, 0, 0],
    scale: round ? [1.35, 0.08, 1.35] : [1.8, 0.08, 1.05],
    bevel: round ? undefined : 0.03,
    color: "#8f6239",
    material: "wood",
    metalness: 0.06,
    roughness: 0.42,
  });
  push({
    name: `${id}_pedestal`,
    group: "Interior",
    shape: "cylinder",
    position: [x, yBase + 0.36, z],
    rotation: [0, 0, 0],
    scale: [0.24, 0.72, 0.24],
    color: "#22262e",
    material: "metal",
    metalness: 0.75,
    roughness: 0.35,
  });
  const offsets: Array<[number, number]> = round
    ? [
        [0, 0.85],
        [0, -0.85],
        [0.85, 0],
        [-0.85, 0],
      ]
    : [
        [-0.5, 0.76],
        [0.5, 0.76],
        [-0.5, -0.76],
        [0.5, -0.76],
      ];
  offsets.forEach(([ox, oz], i) => {
    push({
      name: `${id}_chair_${i}`,
      group: "Interior",
      shape: "rounded_box",
      position: [x + ox, yBase + 0.38, z + oz],
      rotation: [0, 0, 0],
      scale: [0.42, 0.56, 0.42],
      bevel: 0.08,
      color: round ? "#2a313c" : "#d8c8b2",
      material: "fabric",
      metalness: 0,
      roughness: 0.88,
    });
  });
}

function addLedPerimeter(
  push: (p: Model3DPart) => void,
  id: string,
  cx: number,
  y: number,
  cz: number,
  w: number,
  d: number,
  nightGlow: boolean,
  cutawayHide = true
) {
  if (!nightGlow) return;
  const col = "#ffca6e";
  push({
    name: `${id}_front`,
    group: "Lighting",
    shape: "box",
    position: [cx, y, cz + d * 0.5 + 0.04],
    rotation: [0, 0, 0],
    scale: [w + 0.14, 0.08, 0.08],
    color: "#fff3d1",
    emissive: col,
    emissiveIntensity: 2.2,
    material: "emissive",
    metalness: 0,
    roughness: 0.1,
    cutawayHide,
  });
  push({
    name: `${id}_left`,
    group: "Lighting",
    shape: "box",
    position: [cx - w * 0.5 - 0.04, y, cz],
    rotation: [0, 0, 0],
    scale: [0.08, 0.08, d + 0.14],
    color: "#fff3d1",
    emissive: col,
    emissiveIntensity: 2.0,
    material: "emissive",
    metalness: 0,
    roughness: 0.1,
    cutawayHide,
  });
  push({
    name: `${id}_right`,
    group: "Lighting",
    shape: "box",
    position: [cx + w * 0.5 + 0.04, y, cz],
    rotation: [0, 0, 0],
    scale: [0.08, 0.08, d + 0.14],
    color: "#fff3d1",
    emissive: col,
    emissiveIntensity: 2.0,
    material: "emissive",
    metalness: 0,
    roughness: 0.1,
    cutawayHide,
  });
}

/**
 * 1. Modular Kitchen Showroom (50 × 50 ft / 2,500 sq. ft.)
 */
export function buildModularKitchenShowroom(opts: ShowroomOptions): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const w = 13.6;
  const d = 13.6;
  const gY = 0.45;
  const wallH = 3.9;
  const fasciaH = 2.05;
  const night = opts.hasNightLights !== false;

  addPlinthAndPlaza(push, w, d, opts.hasGarden !== false, night, 4.4);

  // Rear & side architectural stucco perimeter walls
  push({
    name: "wall_rear",
    group: "Structure",
    shape: "box",
    position: [0, gY + wallH * 0.5, -d * 0.5 + 0.22],
    rotation: [0, 0, 0],
    scale: [w, wallH, 0.42],
    color: "#e8ecf2",
    material: "stucco",
    metalness: 0.02,
    roughness: 0.78,
  });
  for (const dir of [-1, 1] as const) {
    push({
      name: `wall_side_${dir < 0 ? "l" : "r"}`,
      group: "Structure",
      shape: "box",
      position: [dir * (w * 0.5 - 0.22), gY + wallH * 0.5, -0.35],
      rotation: [0, 0, 0],
      scale: [0.42, wallH, d - 0.7],
      color: "#eaeef4",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
    // Fluted walnut timber front corner feature piers
    push({
      name: `timber_pier_${dir < 0 ? "l" : "r"}`,
      group: "Facade",
      shape: "box",
      position: [dir * (w * 0.41), gY + wallH * 0.5, d * 0.5 - 0.16],
      rotation: [0, 0, 0],
      scale: [1.55, wallH, 0.48],
      color: "#a57249",
      material: "wood_slats",
      metalness: 0.04,
      roughness: 0.65,
    });
  }

  // Full-width black-mullioned curtain glass facade
  addGlassStorefront(push, w - 1.4, d, gY, wallH - 0.05, 8, night);

  // Monumental dark charcoal showroom fascia crown + LED perimeter cove (hides in cutaway!)
  const fasciaY = gY + wallH + fasciaH * 0.5;
  push({
    name: "showroom_fascia_box",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY, 0.18],
    rotation: [0, 0, 0],
    scale: [w + 0.35, fasciaH, d + 0.55],
    color: opts.roofColor || "#22262e",
    material: "marble_dark",
    metalness: 0.22,
    roughness: 0.38,
    cutawayHide: true,
  });
  // Glowing front signage board rendered crisp via HTML5 CanvasTexture
  push({
    name: "showroom_sign_board",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY, d * 0.5 + 0.49],
    rotation: [0, 0, 0],
    scale: [w - 1.6, fasciaH - 0.32, 0.08],
    color: "#ffffff",
    material: "emissive",
    metalness: 0.08,
    roughness: 0.25,
    signText: "MODULAR KITCHEN",
    signSubtext: "SHOWROOM",
    signIcon: "kitchen",
    cutawayHide: true,
  });
  // Warm amber architectural LED halo along crown & soffit
  addLedPerimeter(push, "led_crown", 0, gY + wallH + fasciaH - 0.06, 0.18, w + 0.4, d + 0.58, night, true);
  addLedPerimeter(push, "led_soffit", 0, gY + wallH + 0.02, 0.18, w + 0.4, d + 0.58, night, true);

  // Ceiling light glow plane (visible from exterior glass, hidden in cutaway)
  push({
    name: "ceiling_glow_slab",
    group: "Roof",
    shape: "box",
    position: [0, gY + wallH - 0.08, 0],
    rotation: [0, 0, 0],
    scale: [w - 1.2, 0.12, d - 1.2],
    color: "#fff4d6",
    emissive: night ? "#ffd17d" : "#ffffff",
    emissiveIntensity: night ? 0.85 : 0.05,
    material: "stucco",
    metalness: 0,
    roughness: 0.6,
    cutawayHide: true,
  });

  // --- FURNISHED 50×50 FT SHOWROOM INTERIOR (visible in BOTH Exterior & Cutaway Plan!) ---
  if (opts.furnished !== false) {
    // Rear wall continuous modular kitchen cabinetry run
    push({
      name: "rear_cabinets_lower",
      group: "Interior",
      shape: "box",
      position: [0, gY + 0.45, -d * 0.5 + 0.82],
      rotation: [0, 0, 0],
      scale: [w - 1.4, 0.9, 0.88],
      color: "#3f332b",
      material: "wood",
      metalness: 0.08,
      roughness: 0.52,
    });
    push({
      name: "rear_cabinets_upper",
      group: "Interior",
      shape: "box",
      position: [0, gY + 2.05, -d * 0.5 + 0.66],
      rotation: [0, 0, 0],
      scale: [w - 1.4, 0.95, 0.52],
      color: "#d9ccb8",
      material: "wood",
      metalness: 0.04,
      roughness: 0.48,
    });
    // Left wall cabinetry display row
    push({
      name: "left_cabinets",
      group: "Interior",
      shape: "box",
      position: [-w * 0.5 + 0.8, gY + 0.5, -0.6],
      rotation: [0, 0, 0],
      scale: [0.85, 1.0, 9.2],
      color: "#5b4534",
      material: "wood",
      metalness: 0.06,
      roughness: 0.56,
    });
    // Left column of 3 modular kitchen island displays
    for (let i = 0; i < 3; i++) {
      addKitchenIsland(push, `island_l_${i}`, -3.1, gY, -2.5 + i * 3.1, 2.5, 1.2, 0, i === 1 ? "#2b3038" : "#6b4f3a");
    }
    // Center hero display island (back)
    addKitchenIsland(push, "island_hero", 0.55, gY, -2.8, 2.9, 1.35, 0, "#232830", "#ece9e2");
    // Right column of 2 L-display kitchen counters
    addKitchenIsland(push, "island_r_0", 4.65, gY, -1.6, 1.25, 3.2, 0, "#3d4450", "#f3f1ec");
    addKitchenIsland(push, "island_r_1", 4.65, gY, 2.7, 1.25, 2.8, 0, "#5c4331", "#f3f1ec");
    // 3 Round consultation / dining tables in center floor
    addDiningSet(push, "consult_table_0", 0.5, gY, 0.7, true);
    addDiningSet(push, "consult_table_1", -0.8, gY, 3.1, true);
    addDiningSet(push, "consult_table_2", 2.0, gY, 3.1, true);
  }

  return {
    title: opts.name || "Modular Kitchen Showroom (50×50 ft)",
    description:
      "50 × 50 ft (2,500 sq. ft.) commercial modular kitchen showroom featuring a dark marble fascia with illuminated signage, warm LED cove perimeter strips, fluted walnut timber piers, curtain-glass facade, and full cutaway interior floor plan.",
    background: "#1c263b",
    keyLightColor: "#ffdca8",
    rimLightColor: "#7dd3fc",
    engine: "architecture_builder",
    archetype: "house",
    environment: opts.environment || "city_street",
    specs: [
      { label: "Plot Size", value: "50 × 50 ft (2,500 sq. ft.)" },
      { label: "Type", value: "Modular Kitchen Showroom" },
      { label: "Display Layout", value: "6 Kitchen Islands + 3 Consultation Sets" },
      { label: "Facade Finish", value: "Dark Marble, Fluted Walnut Slats & LED Cove" },
      { label: "Signage", value: "Illuminated Architectural Fascia Board" },
      { label: "View Mode", value: "Exterior Dusk + Top-Down Cutaway Plan" },
    ],
    buildNotes: [
      "Toggle 'Cutaway Plan' in the toolbar to slice off the roof & fascia and inspect the exact 50 × 50 ft floor layout.",
      "High-contrast fluted wood slats, veined dark marble panels, and porcelain tile flooring use procedural PBR bump maps.",
      "Dynamic HTML5 CanvasTexture generates the illuminated fascia signage with warm amber perimeter cove strips.",
    ],
    parts,
  };
}

/**
 * 2. Kitchen + Dining Studio (50 × 50 ft Open Concept)
 */
export function buildKitchenDiningStudio(opts: ShowroomOptions): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const w = 13.6;
  const d = 13.6;
  const gY = 0.45;
  const wallH = 3.8;
  const fasciaH = 2.1;
  const night = opts.hasNightLights !== false;

  addPlinthAndPlaza(push, w, d, opts.hasGarden !== false, night, 4.4);

  // Clean crisp white stucco exterior side wings
  push({
    name: "wall_rear",
    group: "Structure",
    shape: "box",
    position: [0, gY + wallH * 0.5, -d * 0.5 + 0.22],
    rotation: [0, 0, 0],
    scale: [w, wallH, 0.42],
    color: "#f2f4f7",
    material: "stucco",
    metalness: 0.02,
    roughness: 0.78,
  });
  for (const dir of [-1, 1] as const) {
    push({
      name: `wing_side_${dir < 0 ? "l" : "r"}`,
      group: "Structure",
      shape: "box",
      position: [dir * (w * 0.5 - 0.22), gY + wallH * 0.5, -0.15],
      rotation: [0, 0, 0],
      scale: [0.44, wallH, d - 0.3],
      color: "#f0f2f5",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
    // White stucco portal frames flanking the timber fascia
    push({
      name: `front_white_wing_${dir < 0 ? "l" : "r"}`,
      group: "Facade",
      shape: "box",
      position: [dir * (w * 0.43), gY + wallH * 0.65, d * 0.5 - 0.1],
      rotation: [0, 0, 0],
      scale: [1.6, wallH + 1.1, 0.65],
      color: "#f2f4f8",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.72,
    });
  }

  addGlassStorefront(push, w - 3.2, d, gY, wallH - 0.08, 6, night);

  // Projecting horizontal black canopy above glass
  push({
    name: "entry_canopy_slab",
    group: "Roof",
    shape: "box",
    position: [0, gY + wallH + 0.12, d * 0.5 + 0.45],
    rotation: [0, 0, 0],
    scale: [w - 1.2, 0.28, 1.85],
    color: "#22262e",
    material: "marble_dark",
    metalness: 0.25,
    roughness: 0.38,
    cutawayHide: true,
  });

  // Warm fluted walnut wood-slat fascia crown
  const fasciaY = gY + wallH + fasciaH * 0.5;
  push({
    name: "wood_slat_fascia",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY, 0.05],
    rotation: [0, 0, 0],
    scale: [w - 2.2, fasciaH, d - 0.2],
    color: "#8f623c",
    material: "wood_slats",
    metalness: 0.05,
    roughness: 0.62,
    cutawayHide: true,
  });
  push({
    name: "studio_sign_board",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY + 0.08, d * 0.5 - 0.02],
    rotation: [0, 0, 0],
    scale: [w - 2.9, fasciaH - 0.42, 0.08],
    color: "#ffffff",
    material: "emissive",
    metalness: 0.06,
    roughness: 0.3,
    signText: "KITCHEN + DINING",
    signSubtext: "STUDIO",
    signIcon: "dining",
    cutawayHide: true,
  });
  addLedPerimeter(push, "studio_led_top", 0, gY + wallH + fasciaH, 0.05, w - 2.1, d - 0.1, night, true);
  addLedPerimeter(push, "studio_led_canopy", 0, gY + wallH - 0.02, d * 0.5 + 0.45, w - 1.2, 1.88, night, true);

  push({
    name: "studio_ceiling_glow",
    group: "Roof",
    shape: "box",
    position: [0, gY + wallH - 0.08, 0],
    rotation: [0, 0, 0],
    scale: [w - 1.0, 0.12, d - 1.0],
    color: "#fff4d6",
    emissive: night ? "#ffd17d" : "#ffffff",
    emissiveIntensity: night ? 0.85 : 0.05,
    material: "stucco",
    metalness: 0,
    roughness: 0.6,
    cutawayHide: true,
  });

  // --- OPEN CONCEPT INTERIOR (Chef Kitchen Left, 6 Dining Tables Right, Restrooms Back-Right) ---
  if (opts.furnished !== false) {
    // Low architectural wood slat divider separating kitchen from dining
    push({
      name: "interior_divider",
      group: "Interior",
      shape: "box",
      position: [0.3, gY + 1.0, 1.1],
      rotation: [0, 0, 0],
      scale: [0.18, 2.0, 7.6],
      color: "#a8764a",
      material: "wood_slats",
      metalness: 0.05,
      roughness: 0.62,
    });
    // Left open chef kitchen wall run + long pass counter + center prep island
    push({
      name: "chef_rear_wall",
      group: "Interior",
      shape: "box",
      position: [-3.2, gY + 0.48, -d * 0.5 + 0.85],
      rotation: [0, 0, 0],
      scale: [6.4, 0.96, 0.9],
      color: "#332a23",
      material: "wood",
      metalness: 0.08,
      roughness: 0.5,
    });
    addKitchenIsland(push, "chef_left_counter", -4.75, gY, 0.4, 1.1, 7.6, 0, "#4a392d", "#f5f2eb");
    addKitchenIsland(push, "chef_center_island", -1.9, gY, 0.4, 1.3, 4.8, 0, "#f5f2eb", "#ffffff");

    // Back-right restroom / office enclosed partition rooms (matching cutaway!)
    push({
      name: "back_room_partition_h",
      group: "Interior",
      shape: "box",
      position: [3.6, gY + 1.3, -3.5],
      rotation: [0, 0, 0],
      scale: [6.0, 2.6, 0.2],
      color: "#dfe4ea",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
    push({
      name: "back_room_partition_v",
      group: "Interior",
      shape: "box",
      position: [3.6, gY + 1.3, -5.05],
      rotation: [0, 0, 0],
      scale: [0.2, 2.6, 3.1],
      color: "#dfe4ea",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });

    // 6 warm wooden dining tables (2 columns × 3 rows)
    for (let r = 0; r < 3; r++) {
      const rz = -1.2 + r * 2.55;
      addDiningSet(push, `dining_l_${r}`, 2.45, gY, rz, false);
      addDiningSet(push, `dining_r_${r}`, 5.05, gY, rz, false);
    }
  }

  return {
    title: opts.name || "Kitchen + Dining Studio (50×50 ft)",
    description:
      "Open-concept 50 × 50 ft kitchen & dining studio with fluted walnut slat fascia, glowing amber perimeter LED lights, white stucco side wings, full chef kitchen island, restroom partitions, and 6 dining sets.",
    background: "#1c263b",
    keyLightColor: "#ffdca8",
    rimLightColor: "#93c5fd",
    engine: "architecture_builder",
    archetype: "house",
    environment: opts.environment || "city_street",
    specs: [
      { label: "Plot Size", value: "50 × 50 ft (2,500 sq. ft.)" },
      { label: "Type", value: "Open Concept Kitchen + Dining" },
      { label: "Seating Capacity", value: "24 Guests (6 Dining Sets)" },
      { label: "Kitchen Zone", value: "Chef Wall Run + Prep Island + Divider" },
      { label: "Back-of-House", value: "Enclosed Service & Restroom Suites" },
      { label: "Facade Finish", value: "Fluted Walnut Slats, White Stucco & LED" },
    ],
    buildNotes: [
      "Switch to 'Cutaway Plan' to view the full side-by-side chef kitchen and 24-seat dining room layout.",
      "Warm wood-slat exterior fascia glows with perimeter amber LED cove lighting.",
    ],
    parts,
  };
}

/**
 * 3. Luxury Modern House (50 × 50 ft Two-Story Villa)
 */
export function buildLuxuryHouse50(opts: ShowroomOptions): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const w = 13.4;
  const d = 12.6;
  const gY = 0.45;
  const fH = 3.1;
  const night = opts.hasNightLights !== false;
  const stucco = opts.wallColor || "#f4f6f9";

  addPlinthAndPlaza(push, w, d, opts.hasGarden !== false, night, 4.8);

  // Rear & side white stucco structure (2 stories)
  push({
    name: "house_rear_wall",
    group: "Structure",
    shape: "box",
    position: [0, gY + fH, -d * 0.5 + 0.25],
    rotation: [0, 0, 0],
    scale: [w, fH * 2, 0.45],
    color: stucco,
    material: "stucco",
    metalness: 0.02,
    roughness: 0.74,
  });
  push({
    name: "house_right_wall",
    group: "Structure",
    shape: "box",
    position: [w * 0.5 - 0.25, gY + fH, -0.4],
    rotation: [0, 0, 0],
    scale: [0.45, fH * 2, d - 0.8],
    color: stucco,
    material: "stucco",
    metalness: 0.02,
    roughness: 0.74,
  });
  push({
    name: "house_left_wall",
    group: "Structure",
    shape: "box",
    position: [-w * 0.5 + 0.25, gY + fH, -0.4],
    rotation: [0, 0, 0],
    scale: [0.45, fH * 2, d - 0.8],
    color: stucco,
    material: "stucco",
    metalness: 0.02,
    roughness: 0.74,
  });

  // Dramatic left-wing vertical dark timber architectural privacy fins!
  push({
    name: "left_marble_bay",
    group: "Facade",
    shape: "box",
    position: [-w * 0.35, gY + fH, d * 0.5 - 1.1],
    rotation: [0, 0, 0],
    scale: [3.4, fH * 2 + 0.25, 2.2],
    color: "#22272f",
    material: "marble_dark",
    metalness: 0.18,
    roughness: 0.35,
  });
  for (let i = 0; i < 6; i++) {
    push({
      name: `timber_fin_${i}`,
      group: "Facade",
      shape: "box",
      position: [-w * 0.44 + i * 0.42, gY + fH + 0.1, d * 0.5 + 0.18],
      rotation: [0, 0, 0],
      scale: [0.14, fH * 2 + 0.55, 0.58],
      color: i % 2 === 0 ? "#2b2019" : "#5e4330",
      material: "wood",
      metalness: 0.04,
      roughness: 0.65,
    });
  }

  // Right-wing dark veined marble feature pier framing double-height glass
  push({
    name: "right_marble_pier",
    group: "Facade",
    shape: "box",
    position: [w * 0.36, gY + fH, d * 0.5 - 0.45],
    rotation: [0, 0, 0],
    scale: [2.8, fH * 2 + 0.1, 1.3],
    color: "#262c34",
    material: "marble_dark",
    metalness: 0.18,
    roughness: 0.35,
  });

  // Crisp overhanging mid-floor slab & floating glass balcony
  push({
    name: "mid_floor_slab",
    group: "Structure",
    shape: "box",
    position: [0.7, gY + fH + 0.1, 0.55],
    rotation: [0, 0, 0],
    scale: [w - 1.4, 0.36, d + 1.0],
    color: stucco,
    material: "stucco",
    metalness: 0.04,
    roughness: 0.64,
    cutawayHide: true,
  });
  // Floating glass balcony railing + brushed steel top rail
  push({
    name: "balcony_glass",
    group: "Glass",
    shape: "box",
    position: [0.4, gY + fH + 0.8, d * 0.5 + 0.96],
    rotation: [0, 0, 0],
    scale: [8.4, 1.06, 0.06],
    color: "#dbeafe",
    material: "glass",
    metalness: 0.15,
    roughness: 0.04,
    opacity: 0.34,
    cutawayHide: true,
  });
  push({
    name: "balcony_handrail",
    group: "Frame",
    shape: "box",
    position: [0.4, gY + fH + 1.35, d * 0.5 + 0.96],
    rotation: [0, 0, 0],
    scale: [8.45, 0.07, 0.1],
    color: "#cbd5e1",
    material: "chrome",
    metalness: 0.9,
    roughness: 0.18,
    cutawayHide: true,
  });

  // Overhanging upper flat roof slab + LED warm cove glow
  push({
    name: "villa_roof_slab",
    group: "Roof",
    shape: "box",
    position: [0, gY + fH * 2 + 0.2, 0.35],
    rotation: [0, 0, 0],
    scale: [w + 0.9, 0.42, d + 1.4],
    color: stucco,
    material: "stucco",
    metalness: 0.03,
    roughness: 0.65,
    cutawayHide: true,
  });
  addLedPerimeter(push, "villa_led_mid", 0.7, gY + fH - 0.12, 0.55, w - 1.5, d + 0.92, night, true);
  addLedPerimeter(push, "villa_led_roof", 0, gY + fH * 2 - 0.04, 0.35, w + 0.82, d + 1.32, night, true);

  // Ground & upper curtain glass
  addGlassStorefront(push, 8.2, d - 1.2, gY, fH - 0.1, 4, night);
  push({
    name: "upper_window_glass",
    group: "Glass",
    shape: "box",
    position: [0.8, gY + fH + 1.65, d * 0.5 - 0.3],
    rotation: [0, 0, 0],
    scale: [7.6, fH - 0.45, 0.06],
    color: "#dbeafe",
    material: "glass",
    metalness: 0.12,
    roughness: 0.05,
    opacity: 0.18,
    emissive: night ? "#ffc973" : "#000000",
    emissiveIntensity: night ? 0.22 : 0,
    cutawayHide: true,
  });

  // Ground floor furnished interior visible through glass & in Cutaway Plan!
  if (opts.furnished !== false) {
    // Living area sofa & rug
    push({
      name: "living_rug",
      group: "Interior",
      shape: "box",
      position: [-1.4, gY + 0.05, 1.4],
      rotation: [0, 0, 0],
      scale: [4.2, 0.04, 3.4],
      color: "#d9d2c5",
      material: "fabric",
      metalness: 0,
      roughness: 0.96,
    });
    push({
      name: "living_sofa",
      group: "Interior",
      shape: "rounded_box",
      position: [-1.6, gY + 0.38, 0.25],
      rotation: [0, 0, 0],
      scale: [2.8, 0.52, 0.95],
      bevel: 0.1,
      color: "#333942",
      material: "fabric",
      metalness: 0,
      roughness: 0.92,
    });
    push({
      name: "coffee_table",
      group: "Interior",
      shape: "rounded_box",
      position: [-1.6, gY + 0.26, 1.55],
      rotation: [0, 0, 0],
      scale: [1.5, 0.28, 0.85],
      bevel: 0.05,
      color: "#6b4c35",
      material: "wood",
      metalness: 0.08,
      roughness: 0.42,
    });
    // Dining table & kitchen island on right
    addDiningSet(push, "villa_dining", 2.4, gY, 1.8, false);
    addKitchenIsland(push, "villa_kitchen", 2.4, gY, -2.5, 4.2, 1.25, 0, "#3b2f26", "#f4f1eb");
    // Rear bedroom suite silhouette
    push({
      name: "master_bed",
      group: "Interior",
      shape: "rounded_box",
      position: [-2.8, gY + 0.35, -3.2],
      rotation: [0, 0, 0],
      scale: [2.4, 0.5, 2.5],
      bevel: 0.08,
      color: "#f1f5f9",
      material: "fabric",
      metalness: 0,
      roughness: 0.94,
    });
  }

  return {
    title: opts.name || "Luxury Modern House (50×50 ft)",
    description:
      "2-story 50 × 50 ft luxury contemporary villa in crisp white stucco and veined dark marble, featuring tall vertical timber privacy fins, floating glass balcony, warm LED soffit coves, illuminated entry steps, and full cutaway interior.",
    background: "#1c263b",
    keyLightColor: "#ffe0b2",
    rimLightColor: "#93c5fd",
    engine: "architecture_builder",
    archetype: "house",
    environment: opts.environment || "garden_day",
    specs: [
      { label: "Plot Size", value: "50 × 50 ft (2,500 sq. ft.)" },
      { label: "Type", value: "2-Story Luxury Modern Residence" },
      { label: "Exterior Cladding", value: "White Stucco, Dark Marble & Timber Fins" },
      { label: "Balcony", value: "Cantilevered Glass Railing + Chrome Rail" },
      { label: "Ground Layout", value: "Living Room, Dining, Island Kitchen & Suite" },
      { label: "Lighting", value: "Warm Soffit LED Coves & Step Uplights" },
    ],
    buildNotes: [
      "Architectural vertical timber fins create strong dusk shadow contrast against dark marble cladding.",
      "Toggle 'Cutaway Plan' to lift the roof and upper floor slab and inspect the furnished 50 × 50 ft ground plan.",
    ],
    parts,
  };
}

/**
 * 4. Store / Retail Shop (50 × 50 ft Spacious Layout)
 */
export function buildRetailShop50(opts: ShowroomOptions): Model3DSpec {
  const parts: Model3DPart[] = [];
  const push = (p: Model3DPart) => {
    if (parts.length < MAX_PARTS) parts.push(p);
  };

  const w = 13.6;
  const d = 13.6;
  const gY = 0.45;
  const wallH = 3.85;
  const fasciaH = 1.75;
  const night = opts.hasNightLights !== false;

  addPlinthAndPlaza(push, w, d, opts.hasGarden !== false, night, 4.2);

  push({
    name: "retail_rear_wall",
    group: "Structure",
    shape: "box",
    position: [0, gY + wallH * 0.5, -d * 0.5 + 0.22],
    rotation: [0, 0, 0],
    scale: [w, wallH, 0.42],
    color: "#eaedf2",
    material: "stucco",
    metalness: 0.02,
    roughness: 0.78,
  });
  for (const dir of [-1, 1] as const) {
    push({
      name: `retail_side_${dir < 0 ? "l" : "r"}`,
      group: "Structure",
      shape: "box",
      position: [dir * (w * 0.5 - 0.22), gY + wallH * 0.5, -0.1],
      rotation: [0, 0, 0],
      scale: [0.42, wallH, d - 0.2],
      color: "#eaedf2",
      material: "stucco",
      metalness: 0.02,
      roughness: 0.78,
    });
  }

  addGlassStorefront(push, w - 0.8, d, gY, wallH - 0.06, 7, night);

  const fasciaY = gY + wallH + fasciaH * 0.5;
  push({
    name: "retail_fascia",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY, 0.12],
    rotation: [0, 0, 0],
    scale: [w + 0.28, fasciaH, d + 0.4],
    color: "#1e242e",
    material: "marble_dark",
    metalness: 0.2,
    roughness: 0.36,
    cutawayHide: true,
  });
  push({
    name: "retail_sign",
    group: "Roof",
    shape: "box",
    position: [0, fasciaY, d * 0.5 + 0.36],
    rotation: [0, 0, 0],
    scale: [w - 1.8, fasciaH - 0.3, 0.08],
    color: "#ffffff",
    material: "emissive",
    metalness: 0.08,
    roughness: 0.24,
    signText: "MODERN RETAIL",
    signSubtext: "STORE & SHOWROOM",
    signIcon: "store",
    cutawayHide: true,
  });
  addLedPerimeter(push, "retail_led_top", 0, gY + wallH + fasciaH - 0.04, 0.12, w + 0.34, d + 0.44, night, true);
  addLedPerimeter(push, "retail_led_bot", 0, gY + wallH + 0.02, 0.12, w + 0.34, d + 0.44, night, true);

  push({
    name: "retail_ceiling_glow",
    group: "Roof",
    shape: "box",
    position: [0, gY + wallH - 0.08, 0],
    rotation: [0, 0, 0],
    scale: [w - 1.0, 0.12, d - 1.0],
    color: "#fff8e8",
    emissive: night ? "#ffe4ad" : "#ffffff",
    emissiveIntensity: night ? 0.72 : 0.05,
    material: "stucco",
    metalness: 0,
    roughness: 0.6,
    cutawayHide: true,
  });

  // --- SPACIOUS 50×50 FT RETAIL GONDOLA LAYOUT ---
  if (opts.furnished !== false) {
    // Rear service/stock cabinets + reception counter
    push({
      name: "rear_display_wall",
      group: "Interior",
      shape: "box",
      position: [0, gY + 1.15, -d * 0.5 + 0.75],
      rotation: [0, 0, 0],
      scale: [w - 1.4, 2.3, 0.75],
      color: "#2a303a",
      material: "wood",
      metalness: 0.06,
      roughness: 0.55,
    });
    // Sleek front-right checkout counter
    addKitchenIsland(push, "checkout_counter", 4.1, gY, 4.4, 3.0, 0.9, 0, "#1f242c", "#f3f1ec");

    // 3 structured columns × 3 rows of stocked retail gondola shelves!
    const colXs = [-4.2, -0.3, 3.6];
    const rowZs = [-2.8, -0.2, 2.35];
    const accentColors = ["#b5895a", "#4b6b8a", "#c97a4b", "#5c7d52", "#6e5c7a"];
    colXs.forEach((cx, ci) => {
      rowZs.forEach((rz, ri) => {
        // Gondola rack frame
        push({
          name: `gondola_${ci}_${ri}`,
          group: "Interior",
          shape: "box",
          position: [cx, gY + 0.72, rz],
          rotation: [0, 0, 0],
          scale: [2.15, 1.44, 0.78],
          color: "#2f3640",
          material: "metal",
          metalness: 0.5,
          roughness: 0.45,
        });
        // Warm wooden top merchandise display shelf
        push({
          name: `gondola_top_${ci}_${ri}`,
          group: "Interior",
          shape: "box",
          position: [cx, gY + 1.48, rz],
          rotation: [0, 0, 0],
          scale: [2.22, 0.07, 0.84],
          color: "#b08458",
          material: "wood",
          metalness: 0.04,
          roughness: 0.62,
        });
        // Merchandise accent boxes on shelf
        push({
          name: `gondola_stock_${ci}_${ri}`,
          group: "Interior",
          shape: "box",
          position: [cx - 0.48, gY + 1.66, rz],
          rotation: [0, 0, 0],
          scale: [0.52, 0.28, 0.46],
          color: accentColors[(ci + ri) % accentColors.length],
          material: "stucco",
          metalness: 0.02,
          roughness: 0.7,
        });
        push({
          name: `gondola_stock_b_${ci}_${ri}`,
          group: "Interior",
          shape: "box",
          position: [cx + 0.45, gY + 1.62, rz],
          rotation: [0, 0, 0],
          scale: [0.46, 0.22, 0.44],
          color: accentColors[(ci * 2 + ri + 1) % accentColors.length],
          material: "stucco",
          metalness: 0.02,
          roughness: 0.7,
        });
      });
    });
  }

  return {
    title: opts.name || "Modern Store / Retail Shop (50×50 ft)",
    description:
      "Spacious 50 × 50 ft (2,500 sq. ft.) retail store layout with illuminated storefront signage, full-width curtain glass, 9 stocked modular gondola aisles, rear display wall, checkout desk, and top-down cutaway plan view.",
    background: "#1c263b",
    keyLightColor: "#ffe4b8",
    rimLightColor: "#7dd3fc",
    engine: "architecture_builder",
    archetype: "house",
    environment: opts.environment || "city_street",
    specs: [
      { label: "Plot Size", value: "50 × 50 ft (2,500 sq. ft.)" },
      { label: "Type", value: "Store / Retail Showroom" },
      { label: "Shelving", value: "9 Central Gondola Bays + Wall Displays" },
      { label: "Service Desk", value: "Front Checkout Counter + Entry Planters" },
      { label: "Flooring", value: "Large-Format Porcelain Tile" },
      { label: "View Mode", value: "Exterior Storefront + Cutaway Floor Plan" },
    ],
    buildNotes: [
      "Click 'Cutaway Plan' to lift off the dark marble roof & signage and inspect wide retail customer aisles.",
      "Organized into 3 spacious columns × 3 rows for maximum product visibility.",
    ],
    parts,
  };
}
