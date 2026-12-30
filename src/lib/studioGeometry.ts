import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Model3DPart } from "../types";

export const SHAPE_DISPLAY_LABELS: Record<string, string> = {
  box: "Box Primitive",
  rounded_box: "Chamfered Rounded Box",
  extrude: "Beveled Extruded Profile",
  lathe: "Lathe Revolved Surface",
  tube: "Curved Spline Tube",
  wedge: "Tapered Aero Wedge",
  dome: "Hemispherical Dome",
  arch: "Architectural Arch",
  sphere: "UV Sphere",
  cylinder: "Cylinder",
  cone: "Cone / Pyramid",
  torus: "Torus Ring",
  icosahedron: "Icosahedron",
  dodecahedron: "Dodecahedron",
  octahedron: "Octahedron",
  capsule: "Rounded Capsule",
  ring: "Flat Annulus Ring",
  plane: "Double-Sided Plane",
};

function createWedgeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(-0.5, 0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
    steps: 1,
  });
  geo.center();
  return geo;
}

function createArchGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(-0.3, -0.5);
  shape.lineTo(-0.3, 0.12);
  shape.absarc(0, 0.12, 0.3, Math.PI, 0, true);
  shape.lineTo(0.3, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.12);
  shape.absarc(0, 0.12, 0.5, 0, Math.PI, false);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

function createExtrudeGeometry(part: Model3DPart): THREE.BufferGeometry {
  const pts = part.profilePoints;
  if (!pts || pts.length < 3) {
    return new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
  }
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const depth = Math.max(0.02, Math.min(20, Number(part.depth ?? 1)));
  const bevel = Math.max(0, Math.min(0.25, Number(part.bevel ?? 0.05)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0.002,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0.03 ? 4 : 2,
    curveSegments: 24,
    steps: 1,
  });
  // Center extrusion along Z so position corresponds accurately to model coordinates
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function createLatheGeometry(part: Model3DPart): THREE.BufferGeometry {
  const pts = part.profilePoints;
  if (!pts || pts.length < 2) {
    return new THREE.CylinderGeometry(0.45, 0.5, 1, 32);
  }
  const vectors = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(vectors, 40);
  geo.computeVertexNormals();
  return geo;
}

function createTubeGeometry(part: Model3DPart): THREE.BufferGeometry {
  const pts = part.pathPoints;
  if (!pts || pts.length < 2) {
    return new THREE.CylinderGeometry(0.06, 0.06, 1, 16);
  }
  const vectors = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vectors, false, "catmullrom", 0.5);
  const radius = Math.max(0.01, Math.min(0.8, Number(part.tubeRadius ?? 0.06)));
  const tubularSegments = Math.max(16, Math.min(72, pts.length * 10));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 16, false);
  geo.computeVertexNormals();
  return geo;
}

export function createPartGeometry(part: Model3DPart): THREE.BufferGeometry {
  switch (part.shape) {
    case "rounded_box": {
      const r = Math.max(0.02, Math.min(0.32, Number(part.bevel ?? 0.09)));
      return new RoundedBoxGeometry(1, 1, 1, 4, r);
    }
    case "extrude":
      return createExtrudeGeometry(part);
    case "lathe":
      return createLatheGeometry(part);
    case "tube":
      return createTubeGeometry(part);
    case "wedge":
      return createWedgeGeometry();
    case "dome":
      return new THREE.SphereGeometry(0.5, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52);
    case "arch":
      return createArchGeometry();
    case "sphere":
      return new THREE.SphereGeometry(0.5, 36, 28);
    case "cylinder":
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 36);
    case "cone":
      return new THREE.ConeGeometry(0.5, 1, 4);
    case "torus":
      return new THREE.TorusGeometry(0.5, 0.14, 20, 48);
    case "icosahedron":
      return new THREE.IcosahedronGeometry(0.5, 0);
    case "dodecahedron":
      return new THREE.DodecahedronGeometry(0.5, 1);
    case "octahedron":
      return new THREE.OctahedronGeometry(0.5, 0);
    case "capsule":
      return new THREE.CapsuleGeometry(0.35, 0.6, 12, 24);
    case "ring":
      return new THREE.RingGeometry(0.32, 0.55, 48);
    case "plane":
      return new THREE.PlaneGeometry(1, 1);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function formatPartDimensions(part: Model3DPart): string {
  const [sx, sy, sz] = part.scale;
  if (part.shape === "extrude" && part.profilePoints?.length) {
    const xs = part.profilePoints.map((p) => p[0]);
    const ys = part.profilePoints.map((p) => p[1]);
    const w = (Math.max(...xs) - Math.min(...xs)) * sx;
    const h = (Math.max(...ys) - Math.min(...ys)) * sy;
    const d = (part.depth ?? 1) * sz;
    return `${w.toFixed(2)} × ${h.toFixed(2)} × ${d.toFixed(2)} m`;
  }
  if (part.shape === "lathe" && part.profilePoints?.length) {
    const rs = part.profilePoints.map((p) => p[0]);
    const ys = part.profilePoints.map((p) => p[1]);
    const dia = Math.max(...rs) * 2 * Math.max(sx, sz);
    const h = (Math.max(...ys) - Math.min(...ys)) * sy;
    return `Ø${dia.toFixed(2)} × ${h.toFixed(2)} m`;
  }
  if (part.shape === "tube") {
    return `r=${(part.tubeRadius ?? 0.06).toFixed(3)} m`;
  }
  return `${sx.toFixed(2)} × ${sy.toFixed(2)} × ${sz.toFixed(2)} m`;
}
