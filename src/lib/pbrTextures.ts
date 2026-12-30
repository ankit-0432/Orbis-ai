import * as THREE from "three";

export type PbrMaterialTag =
  | "default"
  | "wood"
  | "brick"
  | "stucco"
  | "concrete"
  | "roof_tile"
  | "glass"
  | "metal"
  | "grass"
  | "stone"
  | "water"
  | "car_paint"
  | "carbon_fiber"
  | "rubber"
  | "chrome"
  | "anodized"
  | "leather"
  | "fabric"
  | "asphalt"
  | "emissive"
  | "wood_slats"
  | "marble_dark"
  | "tile_floor";

export const MATERIAL_DISPLAY_LABELS: Record<string, string> = {
  default: "Standard Satin Surface",
  wood: "Natural Timber Grain",
  wood_slats: "Fluted Architectural Wood Slats",
  marble_dark: "Dark Veined Marble Cladding",
  tile_floor: "Large-Format Porcelain Tile",
  brick: "Fired Masonry Brick",
  stucco: "Fine Architectural Stucco",
  concrete: "Poured Concrete Panel",
  roof_tile: "Layered Roof Shingle",
  glass: "Optical Tinted Glass",
  metal: "Brushed Industrial Metal",
  grass: "Landscaped Lawn Turf",
  stone: "Hewn Architectural Stone",
  water: "Refractive Pool Water",
  car_paint: "Metallic Clearcoat Paint",
  carbon_fiber: "2×2 Twill Carbon Fiber",
  rubber: "Vulcanized Tread Rubber",
  chrome: "Mirror Polished Chrome",
  anodized: "Anodized Machined Alloy",
  leather: "Grained Full-Leather",
  fabric: "Woven Acoustic Fabric",
  asphalt: "Fine Aggregate Asphalt",
  emissive: "Self-Lit LED Diffuser",
};

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 2,
  repeatY = 2,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildBumpTexture(
  canvas: HTMLCanvasElement,
  repeatX = 2,
  repeatY = 2,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export interface MaterialTextureSet {
  map?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  bumpScale?: number;
  textureLabel?: string;
}

export function createPbrTextureCache(maxAnisotropy = 4) {
  const cache = new Map<string, MaterialTextureSet>();
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const get = (tagRaw?: string): MaterialTextureSet => {
    const tag = (tagRaw || "default") as PbrMaterialTag;
    if (
      tag === "default" ||
      tag === "glass" ||
      tag === "water" ||
      tag === "chrome" ||
      tag === "emissive"
    ) {
      return {
        textureLabel:
          tag === "glass"
            ? "Physical transmission & clearcoat"
            : tag === "water"
            ? "Refractive surface shader"
            : tag === "chrome"
            ? "Mirror reflection via PMREM"
            : tag === "emissive"
            ? "Emissive luminance channel"
            : "Calibrated scalar PBR",
      };
    }
    if (cache.has(tag)) return cache.get(tag)!;

    const [c, ctx] = makeCanvas(256);
    const [b, bctx] = makeCanvas(256);
    let set: MaterialTextureSet = {};

    if (tag === "wood") {
      ctx.fillStyle = "#e8d5bd";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#808080";
      bctx.fillRect(0, 0, 256, 256);
      const planks = 6;
      const ph = 256 / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        const shade = Math.round(215 + (seeded(i * 4.1) - 0.5) * 32);
        ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 18})`;
        ctx.fillRect(0, y, 256, ph - 2);
        for (let g = 0; g < 22; g++) {
          const gy = y + seeded(i * 19 + g) * (ph - 4);
          ctx.fillStyle = `rgba(90, 62, 36, ${0.06 + seeded(g * 7.3) * 0.14})`;
          ctx.fillRect(0, gy, 256, 1.5);
          bctx.fillStyle = "rgba(60, 60, 60, 0.25)";
          bctx.fillRect(0, gy, 256, 1.5);
        }
        ctx.fillStyle = "rgba(50, 35, 22, 0.45)";
        ctx.fillRect(0, y + ph - 2, 256, 2);
        bctx.fillStyle = "#202020";
        bctx.fillRect(0, y + ph - 2, 256, 2);
      }
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: 0.03,
        textureLabel: "Plank grain + bump map (256px)",
      };
    } else if (tag === "car_paint") {
      // Fine metallic flake micro-sparkle preserved beneath clearcoat
      ctx.fillStyle = "#f2f4f8";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2200; i++) {
        const x = seeded(i * 3.1) * 256;
        const y = seeded(i * 7.7) * 256;
        const v = Math.round(234 + (seeded(i * 11.3) - 0.5) * 28);
        ctx.fillStyle = `rgba(${v},${v},${Math.min(255, v + 3)},0.45)`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      set = {
        map: finalizeTexture(c, 3, 3, aniso),
        textureLabel: "Metallic flake albedo + clearcoat",
      };
    } else if (tag === "carbon_fiber") {
      ctx.fillStyle = "#1f242e";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#404040";
      bctx.fillRect(0, 0, 256, 256);
      const cell = 16;
      for (let y = 0; y < 256; y += cell) {
        for (let x = 0; x < 256; x += cell) {
          const shift = ((x / cell) + (y / cell)) % 2 === 0;
          ctx.fillStyle = shift ? "#3c4352" : "#161a22";
          ctx.fillRect(x, y, cell - 1, cell - 1);
          ctx.fillStyle = shift ? "#566074" : "#252b36";
          ctx.fillRect(x + 2, y + 2, cell / 2, cell / 2);
          bctx.fillStyle = shift ? "#d0d0d0" : "#555555";
          bctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        }
      }
      set = {
        map: finalizeTexture(c, 4, 4, aniso),
        bumpMap: buildBumpTexture(b, 4, 4, aniso),
        bumpScale: 0.025,
        textureLabel: "2×2 diagonal weave + bump map",
      };
    } else if (tag === "rubber") {
      ctx.fillStyle = "#c8cdd6";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#707070";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2000; i++) {
        const x = seeded(i * 2.3) * 256;
        const y = seeded(i * 5.1) * 256;
        const v = Math.round(182 + seeded(i * 8.9) * 44);
        ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
        ctx.fillRect(x, y, 2, 2);
        bctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
        bctx.fillRect(x, y, 2, 2);
      }
      // Subtle molded tread grooves
      ctx.fillStyle = "rgba(40,44,52,0.35)";
      bctx.fillStyle = "#202020";
      for (let x = 24; x < 256; x += 64) {
        ctx.fillRect(x, 0, 10, 256);
        bctx.fillRect(x, 0, 10, 256);
      }
      set = {
        map: finalizeTexture(c, 3, 2, aniso),
        bumpMap: buildBumpTexture(b, 3, 2, aniso),
        bumpScale: 0.035,
        textureLabel: "Molded rubber grain + tread bump",
      };
    } else if (tag === "leather") {
      ctx.fillStyle = "#e4ded8";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#808080";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1400; i++) {
        const x = seeded(i * 4.7) * 256;
        const y = seeded(i * 9.3) * 256;
        const r = 1.5 + seeded(i * 1.9) * 3.5;
        const v = Math.round(205 + seeded(i * 6.3) * 42);
        ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.38)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
        bctx.beginPath();
        bctx.arc(x, y, r, 0, Math.PI * 2);
        bctx.fill();
      }
      set = {
        map: finalizeTexture(c, 3, 3, aniso),
        bumpMap: buildBumpTexture(b, 3, 3, aniso),
        bumpScale: 0.02,
        textureLabel: "Pebbled leather grain + bump",
      };
    } else if (tag === "fabric") {
      ctx.fillStyle = "#dde2e8";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#707070";
      bctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 6) {
        const v = y % 12 === 0 ? 232 : 196;
        ctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
        ctx.fillRect(0, y, 256, 3);
        bctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
        bctx.fillRect(0, y, 256, 3);
      }
      for (let x = 0; x < 256; x += 6) {
        const v = x % 12 === 0 ? 228 : 192;
        ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
        ctx.fillRect(x, 0, 3, 256);
      }
      set = {
        map: finalizeTexture(c, 4, 4, aniso),
        bumpMap: buildBumpTexture(b, 4, 4, aniso),
        bumpScale: 0.022,
        textureLabel: "Cross-woven textile + bump",
      };
    } else if (tag === "anodized") {
      ctx.fillStyle = "#e5e9f0";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#808080";
      bctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const v = Math.round(218 + (seeded(y * 5.3) - 0.5) * 28);
        ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
        ctx.fillRect(0, y, 256, 1);
        bctx.fillStyle = `rgb(${v - 40},${v - 40},${v - 40})`;
        bctx.fillRect(0, y, 256, 1);
      }
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: 0.008,
        textureLabel: "Fine brushed anodized aluminum",
      };
    } else if (tag === "asphalt") {
      ctx.fillStyle = "#525866";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#707070";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3200; i++) {
        const x = seeded(i * 1.9) * 256;
        const y = seeded(i * 4.1) * 256;
        const v = Math.round(60 + seeded(i * 6.7) * 75);
        ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.6)`;
        ctx.fillRect(x, y, 2, 2);
        bctx.fillStyle = `rgba(${v + 40},${v + 40},${v + 40},0.55)`;
        bctx.fillRect(x, y, 2, 2);
      }
      set = {
        map: finalizeTexture(c, 4, 4, aniso),
        bumpMap: buildBumpTexture(b, 4, 4, aniso),
        bumpScale: 0.035,
        textureLabel: "Aggregate asphalt + bump map",
      };
    } else if (tag === "brick") {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#303030";
      bctx.fillRect(0, 0, 256, 256);
      const rows = 8;
      const cols = 4;
      const bh = 256 / rows;
      const bw = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : bw / 2;
        for (let col = -1; col <= cols; col++) {
          const x = col * bw + offset;
          const y = r * bh;
          const v = Math.round(215 + (seeded(r * 13 + col * 7) - 0.5) * 44);
          ctx.fillStyle = `rgb(${v}, ${Math.max(150, v - 14)}, ${Math.max(140, v - 22)})`;
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          bctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
          bctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        }
      }
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: 0.05,
        textureLabel: "Running-bond brick + mortar bump",
      };
    } else if (tag === "stucco" || tag === "concrete") {
      ctx.fillStyle = "#ededed";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#888888";
      bctx.fillRect(0, 0, 256, 256);
      const count = tag === "concrete" ? 1800 : 1200;
      for (let i = 0; i < count; i++) {
        const x = seeded(i * 1.7) * 256;
        const y = seeded(i * 3.3) * 256;
        const sz = 1 + seeded(i * 5.9) * 3;
        const shade = Math.round(205 + seeded(i * 2.1) * 45);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.45)`;
        ctx.fillRect(x, y, sz, sz);
        bctx.fillStyle = `rgba(${shade - 40},${shade - 40},${shade - 40},0.45)`;
        bctx.fillRect(x, y, sz, sz);
      }
      if (tag === "concrete") {
        ctx.strokeStyle = "rgba(80,90,105,0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 128);
        ctx.lineTo(256, 128);
        ctx.moveTo(128, 0);
        ctx.lineTo(128, 256);
        ctx.stroke();
      }
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: tag === "concrete" ? 0.028 : 0.02,
        textureLabel:
          tag === "concrete"
            ? "Formwork panel concrete + bump"
            : "Fine troweled stucco + bump",
      };
    } else if (tag === "roof_tile") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#505050";
      bctx.fillRect(0, 0, 256, 256);
      const rows = 10;
      const cols = 8;
      const rh = 256 / rows;
      const cw = 256 / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 0 ? 0 : cw / 2;
        for (let col = -1; col <= cols; col++) {
          const x = col * cw + off;
          const y = r * rh;
          const shade = Math.round(205 + (seeded(r * 17 + col * 5) - 0.5) * 42);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.fillRect(x + 1, y + 1, cw - 2, rh - 3);
          ctx.fillStyle = "rgba(15,23,42,0.4)";
          ctx.fillRect(x, y + rh - 3, cw, 3);
          bctx.fillStyle = "#e0e0e0";
          bctx.fillRect(x + 1, y + 1, cw - 2, rh - 4);
          bctx.fillStyle = "#202020";
          bctx.fillRect(x, y + rh - 3, cw, 3);
        }
      }
      set = {
        map: finalizeTexture(c, 3, 2, aniso),
        bumpMap: buildBumpTexture(b, 3, 2, aniso),
        bumpScale: 0.055,
        textureLabel: "Overlapping tile shingle + bump",
      };
    } else if (tag === "grass") {
      ctx.fillStyle = "#c8e6c0";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#808080";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2400; i++) {
        const x = seeded(i * 4.3) * 256;
        const y = seeded(i * 6.7) * 256;
        const g = Math.round(170 + seeded(i * 2.9) * 75);
        ctx.fillStyle = `rgba(${Math.round(g * 0.78)},${g},${Math.round(g * 0.72)},0.55)`;
        ctx.fillRect(x, y, 2, 4);
        bctx.fillStyle = `rgba(${g},${g},${g},0.4)`;
        bctx.fillRect(x, y, 2, 4);
      }
      set = {
        map: finalizeTexture(c, 4, 4, aniso),
        bumpMap: buildBumpTexture(b, 4, 4, aniso),
        bumpScale: 0.03,
        textureLabel: "Organic turf blades + bump",
      };
    } else if (tag === "stone") {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#707070";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 36; i++) {
        const x = seeded(i * 9.1) * 230;
        const y = seeded(i * 11.3) * 230;
        const w = 22 + seeded(i * 3.1) * 44;
        const h = 16 + seeded(i * 7.7) * 32;
        const shade = Math.round(180 + seeded(i * 5.2) * 58);
        ctx.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
        ctx.fillRect(x, y, w, h);
        bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        bctx.fillRect(x, y, w, h);
      }
      set = {
        map: finalizeTexture(c, 3, 2, aniso),
        bumpMap: buildBumpTexture(b, 3, 2, aniso),
        bumpScale: 0.045,
        textureLabel: "Cut ashlar stone + bump",
      };
    } else if (tag === "metal") {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#808080";
      bctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 2) {
        const s = Math.round(216 + (seeded(y * 3.7) - 0.5) * 28);
        ctx.fillStyle = `rgb(${s},${s},${s + 4})`;
        ctx.fillRect(0, y, 256, 2);
        bctx.fillStyle = `rgb(${s - 60},${s - 60},${s - 60})`;
        bctx.fillRect(0, y, 256, 2);
      }
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: 0.012,
        textureLabel: "Brushed linear steel + micro-bump",
      };
    } else if (tag === "wood_slats") {
      // High-contrast vertical fluted walnut architectural slats
      ctx.fillStyle = "#2b1c12";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#181818";
      bctx.fillRect(0, 0, 256, 256);
      const slats = 16;
      const sw = 256 / slats;
      for (let i = 0; i < slats; i++) {
        const x = i * sw;
        const tone = Math.round(168 + (seeded(i * 5.7) - 0.5) * 34);
        ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.78)}, ${Math.round(tone * 0.58)})`;
        ctx.fillRect(x + 2, 0, sw - 5, 256);
        // Subtle bevel highlight on slat edge
        ctx.fillStyle = "rgba(255, 232, 200, 0.24)";
        ctx.fillRect(x + 2, 0, 2, 256);
        ctx.fillStyle = "rgba(28, 16, 8, 0.45)";
        ctx.fillRect(x + sw - 5, 0, 2, 256);
        // Bump ridge
        bctx.fillStyle = "#f0f0f0";
        bctx.fillRect(x + 2, 0, sw - 5, 256);
      }
      set = {
        map: finalizeTexture(c, 3, 1, aniso),
        bumpMap: buildBumpTexture(b, 3, 1, aniso),
        bumpScale: 0.065,
        textureLabel: "Fluted timber slat cladding + deep bump",
      };
    } else if (tag === "marble_dark") {
      // Dramatic dark slate marble with delicate diagonal warm-silver veins
      ctx.fillStyle = "#262c34";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#909090";
      bctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1400; i++) {
        const x = seeded(i * 2.1) * 256;
        const y = seeded(i * 4.9) * 256;
        const v = Math.round(34 + seeded(i * 7.3) * 36);
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 9},0.42)`;
        ctx.fillRect(x, y, 6, 6);
      }
      // Veins
      for (let vIdx = 0; vIdx < 7; vIdx++) {
        ctx.beginPath();
        let vx = seeded(vIdx * 11.1) * 256;
        let vy = 0;
        ctx.moveTo(vx, vy);
        while (vy < 256) {
          vy += 18;
          vx += (seeded(vIdx * 31 + vy) - 0.42) * 26;
          ctx.lineTo(vx, vy);
        }
        ctx.strokeStyle = vIdx % 2 === 0 ? "rgba(215, 222, 232, 0.24)" : "rgba(195, 175, 145, 0.2)";
        ctx.lineWidth = 1 + seeded(vIdx * 3.7) * 2.2;
        ctx.stroke();
      }
      // Panel seam lines
      ctx.strokeStyle = "rgba(10, 14, 20, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, 256, 128);
      ctx.strokeRect(0, 128, 256, 128);
      bctx.strokeStyle = "#202020";
      bctx.lineWidth = 2;
      bctx.strokeRect(0, 0, 256, 128);
      bctx.strokeRect(0, 128, 256, 128);
      set = {
        map: finalizeTexture(c, 2, 2, aniso),
        bumpMap: buildBumpTexture(b, 2, 2, aniso),
        bumpScale: 0.025,
        textureLabel: "Veined dark marble cladding + seams",
      };
    } else if (tag === "tile_floor") {
      // Crisp large-format showroom porcelain floor tiles
      ctx.fillStyle = "#ece9e2";
      ctx.fillRect(0, 0, 256, 256);
      bctx.fillStyle = "#e0e0e0";
      bctx.fillRect(0, 0, 256, 256);
      const grid = 4;
      const cell = 256 / grid;
      for (let r = 0; r < grid; r++) {
        for (let col = 0; col < grid; col++) {
          const x = col * cell;
          const y = r * cell;
          const s = Math.round(230 + (seeded(r * 13 + col * 7) - 0.5) * 14);
          ctx.fillStyle = `rgb(${s}, ${s - 2}, ${s - 6})`;
          ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
        }
      }
      // Subtle grout lines
      ctx.strokeStyle = "rgba(150, 146, 138, 0.35)";
      ctx.lineWidth = 2;
      bctx.strokeStyle = "#606060";
      bctx.lineWidth = 2;
      for (let i = 0; i <= grid; i++) {
        const p = i * cell;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, 256);
        ctx.moveTo(0, p);
        ctx.lineTo(256, p);
        ctx.stroke();
        bctx.beginPath();
        bctx.moveTo(p, 0);
        bctx.lineTo(p, 256);
        bctx.moveTo(0, p);
        bctx.lineTo(256, p);
        bctx.stroke();
      }
      set = {
        map: finalizeTexture(c, 4, 4, aniso),
        bumpMap: buildBumpTexture(b, 4, 4, aniso),
        bumpScale: 0.015,
        textureLabel: "Large-format porcelain showroom tiles",
      };
    }

    cache.set(tag, set);
    return set;
  };

  const dispose = () => {
    for (const entry of cache.values()) {
      entry.map?.dispose();
      entry.bumpMap?.dispose();
    }
    cache.clear();
  };

  return { get, dispose };
}

/**
 * Generates crisp illuminated architectural fascia signage textures (no external images).
 */
export function createSignTexture(
  title: string,
  subtext?: string,
  options?: {
    bgColor?: string;
    textColor?: string;
    accentColor?: string;
    icon?: "kitchen" | "dining" | "house" | "store";
    stripedBg?: boolean;
  }
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  const bg = options?.bgColor || "#1f242c";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  if (options?.stripedBg) {
    for (let x = 0; x < c.width; x += 22) {
      ctx.fillStyle = x % 44 === 0 ? "rgba(255,220,180,0.08)" : "rgba(0,0,0,0.22)";
      ctx.fillRect(x, 0, 12, c.height);
    }
  } else {
    // Subtle brushed architectural fascia gradient
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "rgba(255,255,255,0.06)");
    g.addColorStop(0.5, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.26)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
  }

  // Optional warm edge hairline accent
  const accent = options?.accentColor || "#ffca6e";
  ctx.fillStyle = accent;
  ctx.fillRect(28, 12, c.width - 56, 3);
  ctx.fillRect(28, c.height - 15, c.width - 56, 3);

  const hasIcon = Boolean(options?.icon);
  const textCenterX = hasIcon ? c.width * 0.56 : c.width * 0.5;

  if (hasIcon) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.shadowColor = "rgba(255, 224, 160, 0.45)";
    ctx.shadowBlur = 14;
    const ix = 136;
    const iy = 68;
    if (options?.icon === "kitchen") {
      // Stylized modular cabinet logo icon
      ctx.strokeRect(ix, iy, 60, 120);
      ctx.strokeRect(ix + 68, iy + 22, 50, 98);
      ctx.beginPath();
      ctx.moveTo(ix + 12, iy + 58);
      ctx.lineTo(ix + 48, iy + 58);
      ctx.moveTo(ix + 82, iy + 62);
      ctx.lineTo(ix + 104, iy + 62);
      ctx.stroke();
    } else if (options?.icon === "store") {
      ctx.strokeRect(ix, iy + 36, 114, 84);
      ctx.strokeRect(ix + 38, iy + 66, 38, 54);
      ctx.beginPath();
      ctx.moveTo(ix - 8, iy + 36);
      ctx.lineTo(ix + 16, iy + 10);
      ctx.lineTo(ix + 98, iy + 10);
      ctx.lineTo(ix + 122, iy + 36);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(ix, iy + 66);
      ctx.lineTo(ix + 58, iy + 14);
      ctx.lineTo(ix + 116, iy + 66);
      ctx.stroke();
      ctx.strokeRect(ix + 16, iy + 66, 84, 54);
    }
    ctx.shadowBlur = 0;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = options?.textColor || "#ffffff";
  ctx.shadowColor = "rgba(255, 224, 170, 0.55)";
  ctx.shadowBlur = 18;

  const mainText = title.toUpperCase();
  ctx.font = mainText.length > 18 ? "700 54px 'Inter', system-ui, sans-serif" : "700 66px 'Inter', system-ui, sans-serif";
  ctx.fillText(mainText, textCenterX, subtext ? 104 : 128, hasIcon ? 740 : 920);

  if (subtext) {
    ctx.shadowBlur = 10;
    ctx.fillStyle = "rgba(255, 248, 232, 0.92)";
    ctx.font = "600 40px 'Inter', system-ui, sans-serif";
    ctx.fillText(subtext.toUpperCase(), textCenterX, 168, hasIcon ? 740 : 920);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
