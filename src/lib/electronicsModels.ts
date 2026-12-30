import type { Model3DPart, Model3DSpec } from "../types";

export type ElectronicsArchetype =
  | "smartphone"
  | "tablet"
  | "smartwatch"
  | "handheld_console"
  | "bluetooth_speaker";

export interface ElectronicsOptions {
  title?: string;
  bodyColor?: string;
  accentColor?: string;
  finish?: "titanium" | "matte" | "gloss" | "carbon";
  cameraCount?: 2 | 3;
}

function bodyMaterial(finish: ElectronicsOptions["finish"] = "titanium") {
  if (finish === "matte") return { material: "anodized", metalness: 0.55, roughness: 0.52, clearcoat: 0.1 };
  if (finish === "gloss") return { material: "car_paint", metalness: 0.72, roughness: 0.14, clearcoat: 1.0 };
  if (finish === "carbon") return { material: "carbon_fiber", metalness: 0.35, roughness: 0.32, clearcoat: 0.7 };
  return { material: "anodized", metalness: 0.9, roughness: 0.24, clearcoat: 0.35 };
}

export function buildSmartphoneModel(opts: ElectronicsOptions = {}): Model3DSpec {
  const parts: Model3DPart[] = [];
  const finish = bodyMaterial(opts.finish);
  const frameCol = opts.bodyColor || "#3c4149";
  const accentCol = opts.accentColor || "#38bdf8";
  const camCount = opts.cameraCount ?? 3;

  // Machined titanium outer frame
  parts.push({
    name: "phone_chassis",
    group: "Chassis",
    shape: "rounded_box",
    position: [0, 2.05, 0],
    rotation: [0, 0, 0],
    scale: [1.85, 3.85, 0.22],
    bevel: 0.11,
    color: frameCol,
    ...finish,
  });

  // Back frosted glass panel
  parts.push({
    name: "back_glass",
    group: "Chassis",
    shape: "rounded_box",
    position: [0, 2.05, -0.095],
    rotation: [0, 0, 0],
    scale: [1.74, 3.74, 0.04],
    bevel: 0.09,
    color: frameCol,
    material: "glass",
    metalness: 0.28,
    roughness: 0.34,
    clearcoat: 0.9,
  });

  // Edge-to-edge OLED front screen
  parts.push({
    name: "oled_display",
    group: "Display",
    shape: "rounded_box",
    position: [0, 2.05, 0.1],
    rotation: [0, 0, 0],
    scale: [1.72, 3.72, 0.03],
    bevel: 0.08,
    color: "#090f1d",
    emissive: accentCol,
    emissiveIntensity: 0.38,
    material: "glass",
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
  });

  // Dynamic front camera island cutout
  parts.push({
    name: "front_island",
    group: "Display",
    shape: "capsule",
    position: [0, 3.66, 0.125],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.1, 0.44, 0.03],
    color: "#020617",
    material: "glass",
    metalness: 0.2,
    roughness: 0.08,
  });

  // Raised precision camera bump module
  parts.push({
    name: "camera_island",
    group: "Camera",
    shape: "rounded_box",
    position: [-0.42, 3.22, -0.14],
    rotation: [0, 0, 0],
    scale: [0.84, 0.92, 0.1],
    bevel: 0.12,
    color: frameCol,
    ...finish,
  });

  const lensCoords: Array<[number, number, string]> =
    camCount === 2
      ? [
          [-0.58, 3.44, "wide"],
          [-0.28, 3.0, "ultrawide"],
        ]
      : [
          [-0.58, 3.44, "wide"],
          [-0.58, 3.0, "ultrawide"],
          [-0.24, 3.22, "telephoto"],
        ];

  lensCoords.forEach(([lx, ly, tag]) => {
    parts.push({
      name: `lens_ring_${tag}`,
      group: "Camera",
      shape: "cylinder",
      position: [lx, ly, -0.21],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.34, 0.07, 0.34],
      color: "#cbd5e1",
      material: "chrome",
      metalness: 0.95,
      roughness: 0.12,
    });
    parts.push({
      name: `lens_optic_${tag}`,
      group: "Camera",
      shape: "cylinder",
      position: [lx, ly, -0.23],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.24, 0.06, 0.24],
      color: "#0f172a",
      emissive: "#1e3a8a",
      emissiveIntensity: 0.25,
      material: "glass",
      metalness: 0.2,
      roughness: 0.04,
      clearcoat: 1.0,
    });
  });

  // LED Flash dot
  parts.push({
    name: "camera_flash",
    group: "Camera",
    shape: "cylinder",
    position: [-0.22, 3.52, -0.2],
    rotation: [Math.PI / 2, 0, 0],
    scale: [0.1, 0.04, 0.1],
    color: "#fef3c7",
    emissive: "#fde68a",
    emissiveIntensity: 0.7,
    material: "emissive",
    metalness: 0,
    roughness: 0.1,
  });

  // Side volume & power buttons
  parts.push({
    name: "power_button",
    group: "Buttons",
    shape: "box",
    position: [0.95, 2.55, 0],
    rotation: [0, 0, 0],
    scale: [0.05, 0.52, 0.08],
    color: frameCol,
    material: "chrome",
    metalness: 0.92,
    roughness: 0.18,
  });
  for (const [by, tag] of [
    [2.78, "vol_up"],
    [2.32, "vol_down"],
    [3.18, "action"],
  ] as const) {
    parts.push({
      name: `btn_${tag}`,
      group: "Buttons",
      shape: "box",
      position: [-0.95, by, 0],
      rotation: [0, 0, 0],
      scale: [0.05, tag === "action" ? 0.18 : 0.34, 0.08],
      color: frameCol,
      material: "chrome",
      metalness: 0.92,
      roughness: 0.18,
    });
  }

  // Bottom USB-C port & speaker grilles
  parts.push({
    name: "usbc_port",
    group: "Ports",
    shape: "capsule",
    position: [0, 0.12, 0],
    rotation: [0, 0, Math.PI / 2],
    scale: [0.07, 0.24, 0.06],
    color: "#0b0f17",
    material: "metal",
    metalness: 0.85,
    roughness: 0.3,
  });

  return {
    title: opts.title || "Flagship Titanium Smartphone Concept",
    description: `Concept pro smartphone with machined ${opts.finish || "titanium"} rails, edge-to-edge OLED glass display, ${camCount}-lens optical camera array, precision side buttons, and USB-C port.`,
    background: "#0f172a",
    keyLightColor: "#fff8ee",
    rimLightColor: "#7dd3fc",
    engine: "procedural_cad",
    archetype: "smartphone",
    specs: [
      { label: "Category", value: "Mobile Hardware Concept" },
      { label: "Camera Array", value: `${camCount}-Lens Pro Optical Island` },
      { label: "Display", value: "Edge-to-Edge OLED w/ Island" },
      { label: "Frame Finish", value: (opts.finish || "titanium").toUpperCase() },
      { label: "Ports & Controls", value: "USB-C, Action Key, Volume & Power" },
    ],
    buildNotes: [
      "Original concept geometry built with clearcoat optical glass, chrome lens rings, and brushed rails.",
      "Export cleanly to GLB, GLTF, OBJ, or STL for CAD reviews and product mockups.",
    ],
    parts,
  };
}

export function buildTabletModel(opts: ElectronicsOptions = {}): Model3DSpec {
  const finish = bodyMaterial(opts.finish);
  const frameCol = opts.bodyColor || "#94a3b8";
  const accentCol = opts.accentColor || "#60a5fa";
  const parts: Model3DPart[] = [
    {
      name: "tablet_body",
      group: "Chassis",
      shape: "rounded_box",
      position: [0, 2.1, 0],
      rotation: [0, 0, 0],
      scale: [4.8, 3.3, 0.16],
      bevel: 0.09,
      color: frameCol,
      ...finish,
    },
    {
      name: "tablet_screen",
      group: "Display",
      shape: "rounded_box",
      position: [0, 2.1, 0.085],
      rotation: [0, 0, 0],
      scale: [4.45, 2.98, 0.025],
      bevel: 0.05,
      color: "#09101f",
      emissive: accentCol,
      emissiveIntensity: 0.3,
      material: "glass",
      metalness: 0.14,
      roughness: 0.04,
      clearcoat: 1.0,
    },
    {
      name: "tablet_cam_bump",
      group: "Camera",
      shape: "rounded_box",
      position: [-1.8, 3.25, -0.1],
      rotation: [0, 0, 0],
      scale: [0.68, 0.68, 0.08],
      bevel: 0.1,
      color: frameCol,
      ...finish,
    },
    {
      name: "tablet_lens",
      group: "Camera",
      shape: "cylinder",
      position: [-1.8, 3.25, -0.16],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.28, 0.06, 0.28],
      color: "#0f172a",
      material: "glass",
      metalness: 0.25,
      roughness: 0.04,
      clearcoat: 1.0,
    },
    {
      name: "stylus_pen",
      group: "Accessories",
      shape: "capsule",
      position: [0.4, 3.84, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.12, 2.9, 0.12],
      color: "#f1f5f9",
      material: "anodized",
      metalness: 0.3,
      roughness: 0.3,
    },
  ];
  return {
    title: opts.title || "Pro Studio Tablet Concept",
    description: "Ultra-slim landscape tablet with brushed aluminum enclosure, edge-to-edge display, corner camera island, and magnetic stylus.",
    background: "#0f172a",
    keyLightColor: "#fff8ee",
    rimLightColor: "#93c5fd",
    engine: "procedural_cad",
    archetype: "tablet",
    specs: [
      { label: "Category", value: "Tablet Concept" },
      { label: "Display", value: "Landscape OLED Glass Panel" },
      { label: "Accessory", value: "Magnetic Stylus Rail" },
    ],
    buildNotes: ["Original sleek unibody tablet concept with balanced proportions and clearcoat optics."],
    parts,
  };
}

export function buildSmartwatchModel(opts: ElectronicsOptions = {}): Model3DSpec {
  const finish = bodyMaterial(opts.finish);
  const frameCol = opts.bodyColor || "#475569";
  const accentCol = opts.accentColor || "#f97316";
  const parts: Model3DPart[] = [
    {
      name: "watch_case",
      group: "Chassis",
      shape: "rounded_box",
      position: [0, 1.5, 0],
      rotation: [0, 0, 0],
      scale: [1.5, 1.8, 0.44],
      bevel: 0.24,
      color: frameCol,
      ...finish,
    },
    {
      name: "watch_display",
      group: "Display",
      shape: "rounded_box",
      position: [0, 1.5, 0.23],
      rotation: [0, 0, 0],
      scale: [1.28, 1.56, 0.04],
      bevel: 0.18,
      color: "#090d16",
      emissive: accentCol,
      emissiveIntensity: 0.36,
      material: "glass",
      metalness: 0.18,
      roughness: 0.04,
      clearcoat: 1.0,
    },
    {
      name: "digital_crown",
      group: "Buttons",
      shape: "cylinder",
      position: [0.82, 1.82, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: [0.34, 0.18, 0.34],
      color: accentCol,
      material: "anodized",
      metalness: 0.85,
      roughness: 0.24,
    },
    {
      name: "strap_top",
      group: "Strap",
      shape: "rounded_box",
      position: [0, 3.05, -0.04],
      rotation: [0.06, 0, 0],
      scale: [1.05, 1.5, 0.18],
      bevel: 0.06,
      color: "#1e293b",
      material: "rubber",
      metalness: 0.04,
      roughness: 0.88,
    },
    {
      name: "strap_bottom",
      group: "Strap",
      shape: "rounded_box",
      position: [0, -0.05, -0.04],
      rotation: [-0.06, 0, 0],
      scale: [1.05, 1.5, 0.18],
      bevel: 0.06,
      color: "#1e293b",
      material: "rubber",
      metalness: 0.04,
      roughness: 0.88,
    },
  ];
  return {
    title: opts.title || "Smartwatch Ultra Concept",
    description: "Rugged titanium smartwatch with beveled sapphire glass display, anodized digital crown, and molded fluoroelastomer sport strap.",
    background: "#0f172a",
    keyLightColor: "#fff8ee",
    rimLightColor: "#7dd3fc",
    engine: "procedural_cad",
    archetype: "smartwatch",
    specs: [
      { label: "Category", value: "Wearable Electronics" },
      { label: "Crown", value: "Knurled Digital Crown" },
      { label: "Band", value: "Molded Sport Rubber Strap" },
    ],
    buildNotes: ["Rugged case proportions designed for 360° product inspection."],
    parts,
  };
}

export function buildBluetoothSpeakerModel(opts: ElectronicsOptions = {}): Model3DSpec {
  const accentCol = opts.accentColor || "#38bdf8";
  const bodyCol = opts.bodyColor || "#1f242e";
  const parts: Model3DPart[] = [
    {
      name: "speaker_enclosure",
      group: "Chassis",
      shape: "rounded_box",
      position: [0, 1.05, 0],
      rotation: [0, 0, 0],
      scale: [3.8, 1.85, 1.65],
      bevel: 0.2,
      color: bodyCol,
      material: "fabric",
      metalness: 0.08,
      roughness: 0.86,
    },
    {
      name: "speaker_trim_top",
      group: "Chassis",
      shape: "rounded_box",
      position: [0, 1.98, 0],
      rotation: [0, 0, 0],
      scale: [3.65, 0.14, 1.5],
      bevel: 0.06,
      color: "#334155",
      material: "anodized",
      metalness: 0.85,
      roughness: 0.26,
    },
    // Dual woofer cones visible on front
    ...([-0.92, 0.92] as const).flatMap((wx, i) => [
      {
        name: `woofer_ring_${i}`,
        group: "Drivers",
        shape: "torus",
        position: [wx, 1.05, 0.84],
        rotation: [0, 0, 0],
        scale: [0.66, 0.66, 0.14],
        color: accentCol,
        emissive: accentCol,
        emissiveIntensity: 0.35,
        material: "anodized",
        metalness: 0.78,
        roughness: 0.25,
      } as Model3DPart,
      {
        name: `woofer_cone_${i}`,
        group: "Drivers",
        shape: "cylinder",
        position: [wx, 1.05, 0.8],
        rotation: [Math.PI / 2, 0, 0],
        scale: [0.95, 0.12, 0.95],
        color: "#0f172a",
        material: "rubber",
        metalness: 0.05,
        roughness: 0.82,
      } as Model3DPart,
    ]),
    // Carrying handle
    {
      name: "carry_handle",
      group: "Hardware",
      shape: "torus",
      position: [0, 2.02, 0],
      rotation: [0, 0, 0],
      scale: [1.05, 0.45, 0.14],
      color: "#94a3b8",
      material: "chrome",
      metalness: 0.92,
      roughness: 0.16,
    },
  ];
  return {
    title: opts.title || "Studio Acoustic Bluetooth Speaker",
    description: "Portable hi-fi acoustic speaker with cross-woven fabric chassis, dual active woofers, glowing LED driver rings, anodized control top plate, and chrome carry handle.",
    background: "#0f172a",
    keyLightColor: "#fff8ee",
    rimLightColor: "#7dd3fc",
    engine: "procedural_cad",
    archetype: "bluetooth_speaker",
    specs: [
      { label: "Category", value: "Audio Hardware" },
      { label: "Drivers", value: "Dual Active Woofers + LED Rings" },
      { label: "Enclosure", value: "Acoustic Fabric + Anodized Top" },
    ],
    buildNotes: ["Acoustic weave bump map pairs with anodized metallic driver rings."],
    parts,
  };
}
