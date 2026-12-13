import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const finishes = {
  oak: ['#b68859', 0.63, 0],
  oakLight: ['#cdab80', 0.66, 0],
  sage: ['#697d6a', 0.63, 0],
  stone: ['#e1d8c8', 0.48, 0],
  ceramic: ['#fff8ec', 0.32, 0],
  steel: ['#a8b1b1', 0.34, 0.62],
  dark: ['#333536', 0.55, 0.12],
  charcoal: ['#353739', 0.93, 0],
  hob: ['#23282a', 0.25, 0.22],
  linen: ['#e9dfcf', 0.95, 0],
  sand: ['#c5ad92', 0.95, 0],
  moss: ['#809179', 0.92, 0],
  clay: ['#ad684e', 0.84, 0],
  glass: ['#dae9e6', 0.15, 0],
  mirror: ['#bacbca', 0.15, 0.28],
  warm: ['#ffe2ac', 0.62, 0],
  leaf: ['#526b49', 0.8, 0]
} as const;
type Finish = keyof typeof finishes;
type XYZ = [number, number, number];

/** Bake the small details into one mesh per finish, with materials owned by this model. */
class FurnitureModel {
  private readonly parts = new Map<Finish, THREE.BufferGeometry[]>();

  private add(geometry: THREE.BufferGeometry, finish: Finish, at: XYZ, rotation: XYZ = [0, 0, 0]) {
    geometry.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...at);
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    if (piece !== geometry) geometry.dispose();
    const parts = this.parts.get(finish) ?? [];
    parts.push(piece);
    this.parts.set(finish, parts);
  }

  box(finish: Finish, size: XYZ, at: XYZ, radius = 0, rotation?: XYZ) {
    if (size.some((dimension) => dimension < 0.001)) return;
    const geometry = radius
      ? new RoundedBoxGeometry(...size, 2, Math.min(radius, ...size.map((dimension) => dimension / 2)))
      : new THREE.BoxGeometry(...size);
    this.add(geometry, finish, at, rotation);
  }

  cylinder(finish: Finish, top: number, bottom: number, height: number, at: XYZ, rotation?: XYZ) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, 16), finish, at, rotation);
  }

  tube(finish: Finish, points: XYZ[], radius: number) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    this.add(new THREE.TubeGeometry(curve, 16, radius, 8), finish, [0, 0, 0]);
  }

  oval(finish: Finish, size: XYZ, at: XYZ, rotation?: XYZ) {
    const shape = new THREE.SphereGeometry(1, 16, 10).scale(size[0] / 2, size[1] / 2, size[2] / 2);
    this.add(shape, finish, at, rotation);
  }

  bowl(finish: Finish, profile: [number, number][], depthScale: number, at: XYZ) {
    const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32);
    this.add(geometry.scale(1, 1, depthScale), finish, at);
  }

  finish(name: string) {
    const group = new THREE.Group();
    group.name = name;
    for (const [finish, parts] of this.parts) {
      const [color, roughness, metalness] = finishes[finish];
      const glass = finish === 'glass';
      const material = new THREE.MeshStandardMaterial({
        color, roughness, metalness,
        transparent: glass, opacity: glass ? 0.22 : 1, depthWrite: !glass,
        ...(finish === 'warm' ? { emissive: color, emissiveIntensity: 0.34 } : {})
      });
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      parts.forEach((part) => part.dispose());
      mesh.castShadow = !glass;
      mesh.receiveShadow = !glass;
      group.add(mesh);
    }
    return group;
  }
}

function pull(model: FurnitureModel, x: number, y: number, z: number, span: number, vertical = false) {
  model.box('dark', vertical ? [0.014, span, 0.016] : [span, 0.012, 0.016], [x, y, z + 0.014], 0.005);
  for (const sign of [-1, 1]) {
    model.box('dark', [0.011, 0.011, 0.019], [
      x + (vertical ? 0 : sign * span * 0.36),
      y + (vertical ? sign * span * 0.36 : 0), z + 0.007
    ]);
  }
}

function tap(model: FurnitureModel, x: number, y: number, z: number) {
  model.cylinder('steel', 0.027, 0.027, 0.016, [x, y + 0.008, z]);
  model.tube('steel', [[x,y,z], [x,y + 0.14,z], [x,y + 0.19,z + 0.045], [x,y + 0.16,z + 0.115]], 0.012);
  model.box('steel', [0.054, 0.012, 0.017], [x + 0.027, y + 0.055, z], 0.005);
}

/** Counter with an actual opening above a recessed stainless or ceramic bowl. */
function sinkCounter(
  model: FurnitureModel, finish: 'stone' | 'ceramic', x: number, top: number,
  d: number, w: number, sinkW: number, sinkD: number
) {
  const y = top - 0.02;
  const edgeW = (w - sinkW) / 2;
  const edgeD = (d - sinkD) / 2;
  const basin = finish === 'ceramic' ? 'ceramic' : 'steel';
  for (const sign of [-1, 1]) {
    model.box(finish, [edgeW, 0.04, d], [x + sign * (sinkW + edgeW) / 2, y, 0], 0.003);
    model.box(finish, [sinkW, 0.04, edgeD], [x, y, sign * (sinkD + edgeD) / 2], 0.003);
    model.box(basin, [0.014, 0.13, sinkD], [x + sign * (sinkW - 0.014) / 2, top - 0.065, 0], 0.004);
    model.box(basin, [sinkW, 0.13, 0.014], [x, top - 0.065, sign * (sinkD - 0.014) / 2], 0.004);
  }
  model.box(basin, [sinkW, 0.016, sinkD], [x, top - 0.132, 0], 0.008);
  model.cylinder('dark', 0.022, 0.022, 0.005, [x, top - 0.12, -0.02]);
  tap(model, x, top, -(d + sinkD) / 4);
}

function cabinet(model: FurnitureModel, x: number, w: number, d: number, h: number, drawers: number, finish: Finish, base = 0) {
  model.box('dark', [w - 0.035, h, d - 0.035], [x, base + h / 2, -0.023], 0.006);
  const row = h / drawers;
  for (let i = 0; i < drawers; i++) {
    const y = base + row * (i + 0.5);
    model.box(finish, [w - 0.008, row - 0.007, 0.022], [x, y, d / 2 - 0.011], 0.005);
    pull(model, x, y + Math.min(row * 0.26, 0.13), d / 2, Math.min(0.18, w * 0.48));
  }
}

export function kitchenModel(width: number, depth: number, height: number, wallCabinets: boolean) {
  const model = new FurnitureModel();
  const top = Math.min(0.91, height * 0.66);
  const tallFridge = width >= 2.15 && height >= 1.65;
  const fridgeW = tallFridge ? 0.59 : width >= 1.45 ? 0.49 : 0;
  const counterW = width - fridgeW;
  const count = counterW > 1.25 ? Math.max(2, Math.round(counterW / 0.56)) : 1;
  const bay = counterW / count;
  const sinkIndex = count > 2 ? 1 : 0;
  const base = 0.085;
  model.box('dark', [counterW - 0.035, base, depth - 0.13], [-fridgeW / 2, base / 2, -0.035]);
  if (wallCabinets && height > 1.78) {
    model.box('stone', [counterW, 0.5, 0.017], [-fridgeW / 2, top + 0.25, -depth / 2 + 0.009]);
    const tiles = Math.round(counterW / 0.21);
    const tile = counterW / tiles;
    for (let i = 0; i < tiles; i++) {
      model.box('ceramic', [tile - 0.003, 0.244, 0.007], [-width / 2 + tile * (i + 0.5), top + 0.125, -depth / 2 + 0.019]);
      model.box('ceramic', [tile - 0.003, 0.244, 0.007], [-width / 2 + tile * (i + 0.5), top + 0.375, -depth / 2 + 0.019]);
    }
  }
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + bay * (i + 0.5);
    const sink = i === sinkIndex;
    const cooktop = !sink && i === count - 1 && count >= 3;
    const bodyH = top - base - (sink ? 0.145 : 0.04);
    if (cooktop) {
      model.box('dark', [bay - 0.012, bodyH, depth - 0.02], [x, base + bodyH / 2, -0.01], 0.008);
      model.box('hob', [bay - 0.07, bodyH * 0.58, 0.026], [x, base + bodyH * 0.46, depth / 2], 0.019);
      model.box('mirror', [bay - 0.16, bodyH * 0.37, 0.008], [x, base + bodyH * 0.44, depth / 2 + 0.015], 0.012);
      pull(model, x, base + bodyH * 0.71, depth / 2 + 0.015, bay * 0.76);
      for (const sign of [-1, 1]) {
        model.cylinder('steel', 0.019, 0.019, 0.015, [x + sign * bay * 0.31, top - 0.11, depth / 2], [Math.PI / 2, 0, 0]);
      }
    } else {
      cabinet(model, x, bay, depth, bodyH, sink ? 1 : 3, 'sage', base);
      if (sink) model.box('sage', [bay - 0.008, 0.1, 0.022], [x, top - 0.09, depth / 2 - 0.011], 0.005);
    }

    if (sink) sinkCounter(model, 'stone', x, top, depth, bay, bay * 0.7, depth * 0.64);
    else model.box('stone', [bay, 0.04, depth], [x, top - 0.02, 0]);
    if (cooktop) {
      model.box('hob', [bay * 0.86, 0.014, depth * 0.77], [x, top + 0.007, 0], 0.013);
      for (const side of [-1, 1]) {
        for (const row of [-1, 1]) {
          const burner = Math.min(bay, depth) * (row === side ? 0.15 : 0.12);
          const at: XYZ = [x + side * bay * 0.21, top + 0.015, row * depth * 0.17];
          model.cylinder('steel', burner, burner, 0.003, at);
          model.cylinder('hob', burner - 0.004, burner - 0.004, 0.004, [at[0], at[1] + 0.001, at[2]]);
        }
      }
    } else if (!sink && i === (sinkIndex + 1) % count && height > top + 0.28) {
      model.box('oak', [bay * 0.62, 0.022, depth * 0.58], [x, top + 0.012, -0.022], 0.011, [0, 0.12, 0]);
      model.cylinder('clay', 0.045, 0.038, 0.11, [x + bay * 0.24, top + 0.055, -depth * 0.27]);
    }
    if (wallCabinets && height > 1.78) {
      const upperD = depth * 0.57;
      const upperH = Math.min(0.59, height - 1.41);
      const upperZ = (upperD - depth) / 2;
      model.box('oakLight', [bay - 0.008, upperH, upperD], [x, 1.41 + upperH / 2, upperZ], 0.007);
      model.box('oak', [bay - 0.014, upperH - 0.012, 0.021], [x, 1.41 + upperH / 2, upperZ + upperD / 2], 0.006);
      pull(model, x + bay * 0.34, 1.52, upperZ + upperD / 2 + 0.01, 0.095, true);
      model.box('warm', [bay - 0.045, 0.009, 0.021], [x, 1.405, upperZ + upperD / 2 - 0.044], 0.003);
    }
  }
  if (fridgeW) {
    const x = width / 2 - fridgeW / 2;
    const h = tallFridge ? Math.min(1.95, height - 0.035) : top - 0.04;
    model.box('dark', [fridgeW - 0.025, h, depth - 0.045], [x, h / 2, -0.025], 0.017);
    const split = tallFridge ? h * 0.32 : 0;
    for (const [panelH, y] of tallFridge ? [[split, split / 2], [h - split, (h + split) / 2]] : [[h, h / 2]]) {
      model.box('steel', [fridgeW - 0.016, panelH - 0.012, 0.036], [x, y, depth / 2 - 0.02], 0.016);
    }
    pull(model, x - fridgeW * 0.32, tallFridge ? split + 0.2 : h - 0.15, depth / 2, tallFridge ? 0.24 : 0.13, true);
    if (tallFridge) pull(model, x - fridgeW * 0.32, split - 0.15, depth / 2, 0.16, true);
    else model.box('stone', [fridgeW, 0.04, depth], [x, top - 0.02, 0], 0.004);
  }
  return model.finish('Fitted kitchen');
}

export function showerModel(w: number, d: number, height: number) {
  const model = new FurnitureModel();
  const glassH = Math.min(1.99, height - 0.08);
  const rear = -d / 2;
  model.box('stone', [w, 0.06, d], [0, 0.03, 0], 0.022);
  model.box('ceramic', [w - 0.065, 0.012, d - 0.065], [0, 0.062, 0], 0.015);
  model.box('steel', [0.12, 0.004, 0.047], [0, 0.07, rear * 0.52], 0.005);
  const panelW = w * 0.58;
  const x = -(w - panelW) / 2;
  const z = d / 2 - 0.012;
  model.box('glass', [panelW, glassH, 0.012], [x, 0.07 + glassH / 2, z]);
  for (const sign of [-1, 1]) {
    model.box('dark', [0.016, glassH, 0.016], [x + sign * panelW / 2, 0.07 + glassH / 2, z]);
  }
  model.box('dark', [panelW, 0.017, 0.016], [x, 0.07 + glassH, z]);
  model.box('steel', [0.016, 0.016, d * 0.93], [x - panelW / 2, 0.068 + glassH, 0]);
  const fixtureZ = rear + 0.055;
  const headY = Math.min(2.03, height - 0.04);
  const mixerY = headY * 0.51;
  const tiles = 8;
  for (let i = 0; i < tiles; i++) {
    const tileH = (glassH - 0.03) / tiles;
    model.box(i % 3 === 0 ? 'stone' : 'ceramic', [w - 0.045, tileH - 0.004, 0.018], [0, 0.068 + (i + 0.5) * tileH, rear + 0.009]);
  }
  model.tube('steel', [[0,mixerY,fixtureZ], [0,headY - 0.12,fixtureZ], [0,headY,fixtureZ + 0.06], [0,headY,fixtureZ + 0.22]], 0.012);
  model.cylinder('steel', 0.113, 0.103, 0.025, [0, headY - 0.012, fixtureZ + 0.22]);
  model.cylinder('dark', 0.041, 0.041, 0.068, [0, mixerY, fixtureZ - 0.014], [Math.PI / 2, 0, 0]);
  model.box('steel', [0.016, 0.095, 0.027], [0, mixerY - 0.025, fixtureZ + 0.027], 0.006);
  return model.finish('Glass shower');
}

export function towelHeaterModel() {
  const model = new FurnitureModel();
  const width = 0.58;
  const bottom = 0.28;
  const height = 1.16;
  const railZ = 0.035;
  for (const x of [-width / 2 + 0.014, width / 2 - 0.014]) {
    model.cylinder('steel', 0.014, 0.014, height, [x, bottom + height / 2, 0]);
    model.box('steel', [0.02, 0.035, 0.05], [x, bottom + 0.1, -0.005], 0.006);
    model.box('steel', [0.02, 0.035, 0.05], [x, bottom + height - 0.1, -0.005], 0.006);
  }
  for (let index = 0; index < 6; index += 1) {
    const y = bottom + 0.14 + index * 0.17;
    model.cylinder('steel', 0.012, 0.012, width - 0.07, [0, y, railZ], [0, 0, Math.PI / 2]);
  }
  model.box('linen', [0.31, 0.055, 0.055], [0, bottom + 0.83, 0.045], 0.009);
  model.box('linen', [0.31, 0.33, 0.018], [0, bottom + 0.64, 0.063], 0.009);
  return model.finish('Wall-mounted towel heater');
}

export function saunaGlassDoorModel(width = 0.74, height = 2) {
  const model = new FurnitureModel();
  const frame = 0.045;
  const depth = 0.05;
  model.box('oakLight', [frame, height, depth], [-width / 2 + frame / 2, height / 2, 0], 0.006);
  model.box('oakLight', [frame, height, depth], [width / 2 - frame / 2, height / 2, 0], 0.006);
  model.box('oakLight', [width, frame, depth], [0, frame / 2, 0], 0.006);
  model.box('oakLight', [width, frame, depth], [0, height - frame / 2, 0], 0.006);
  model.box('glass', [width - frame * 2, height - frame * 2, 0.012], [0, height / 2, 0]);
  const handleX = width / 2 - frame - 0.055;
  model.cylinder('steel', 0.009, 0.009, 0.16, [handleX, height * 0.52, depth / 2 + 0.015]);
  model.cylinder('steel', 0.014, 0.014, 0.018, [handleX, height * 0.52, depth / 2 + 0.006], [Math.PI / 2, 0, 0]);
  return model.finish('Sauna glass door');
}

export function toiletModel() {
  const model = new FurnitureModel();
  model.box('ceramic', [0.35, 0.42, 0.15], [0, 0.56, -0.23], 0.04);
  model.cylinder('steel', 0.025, 0.025, 0.009, [0, 0.773, -0.23]);
  model.bowl('ceramic', [
    [0,0.015], [0.105,0.015], [0.13,0.055], [0.13,0.17],
    [0.16,0.25], [0.198,0.36], [0.193,0.405], [0.167,0.405],
    [0.154,0.348], [0.116,0.28], [0.071,0.235], [0,0.23]
  ], 1.39, [0, 0, 0.035]);
  model.bowl('linen', [[0.174,0.399], [0.198,0.399], [0.196,0.424], [0.17,0.424], [0.174,0.399]], 1.39, [0, 0, 0.035]);
  return model.finish('Ceramic toilet');
}

export function vanityModel(w: number, d: number, height: number) {
  const model = new FurnitureModel();
  const top = Math.min(0.86, height - 0.23);
  cabinet(model, 0, w, d, top - 0.33, 2, 'oak', 0.185);
  model.box('oak', [w - 0.01, 0.105, 0.024], [0, top - 0.09, d / 2 - 0.012], 0.007);
  sinkCounter(model, 'ceramic', 0, top, d, w, w * 0.73, d * 0.63);
  const mirrorH = Math.min(0.67, height - top - 0.31);
  if (mirrorH > 0.2) {
    const mirrorY = top + 0.22 + mirrorH / 2;
    model.box('dark', [w * 0.84, mirrorH, 0.067], [0, mirrorY, -d / 2 + 0.035], 0.027);
    model.box('mirror', [w * 0.79, mirrorH - 0.05, 0.018], [0, mirrorY, -d / 2 + 0.072], 0.016);
    model.box('warm', [w * 0.74, 0.026, 0.034], [0, mirrorY + mirrorH / 2 + 0.045, -d / 2 + 0.079], 0.012);
  }
  return model.finish('Vanity and mirror cabinet');
}

export function bathroomTileModel(width: number, depth: number) {
  const model = new FurnitureModel();
  const columns = Math.max(2, Math.round(width / 0.38));
  const rows = Math.max(2, Math.round(depth / 0.46));
  const tileW = width / columns;
  const tileD = depth / rows;
  model.box('dark', [width, 0.006, depth], [0, 0.003, 0]);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      model.box((row * 3 + column) % 7 === 0 ? 'ceramic' : 'stone', [tileW - 0.003, 0.005, tileD - 0.003],
        [(column + 0.5) * tileW - width / 2, 0.008, (row + 0.5) * tileD - depth / 2]);
    }
  }
  return model.finish('Tiled bathroom floor');
}

export function bedModel(rawW: number, rawD: number, height: number, low = false) {
  // A bed is always longer head-to-foot (d) than wide across the headboard (w),
  // capped at ~0.82 width-to-length ratio so it never looks like a wide/short slab.
  const d = Math.max(rawW, rawD);
  const w = Math.min(Math.min(rawW, rawD), d * 0.82);
  const model = new FurnitureModel();
  const seat = Math.min(low ? 0.32 : 0.51, height * 0.62);
  const base = seat * 0.22;
  const pad = seat * 0.42;
  const head = Math.min(low ? 0.51 : 0.82, height);
  for (const x of [-w * 0.39, w * 0.39]) {
    for (const z of [-d * 0.38, d * 0.38]) model.cylinder('oak', 0.033, 0.026, base, [x, base / 2, z]);
  }
  model.box('oak', [w, seat - base - pad, d], [0, (base + seat - pad) / 2, 0], 0.025);
  model.box('linen', [w - 0.032, pad, d * 0.95], [0, seat - pad / 2, d * 0.02], 0.058);
  model.box('oak', [w, head - base, 0.06], [0, (base + head) / 2, -d / 2 + 0.03], 0.024);
  if (head > seat + 0.13) {
    const panel = head - seat - 0.05;
    model.box('sand', [w - 0.085, panel, 0.055], [0, seat + panel / 2, -d / 2 + 0.08], 0.027);
  }
  model.box('linen', [w - 0.016, 0.078, d * 0.68], [0, seat + 0.03, d * 0.141], 0.039);
  model.box('moss', [w - 0.008, 0.051, d * 0.27], [0, seat + 0.088, d * 0.34], 0.025);
  const pillows = w > 1.25 ? [-w / 4, w / 4] : [0];
  for (const x of pillows) {
    model.box('linen', [Math.min(0.56, w / pillows.length - 0.08), 0.135, Math.min(0.42, d * 0.22)],
      [x, seat + 0.058, -d * 0.31], 0.066, [0.11, x < 0 ? 0.045 : -0.045, 0]);
  }
  return model.finish('Timber bed with linen');
}

export function seatingModel(width: number, depth: number, armchair = false) {
  const model = new FurnitureModel();
  const upholstery = armchair ? 'moss' : 'sand';
  const xEdge = width / 2 - 0.08;
  for (const x of [-xEdge + 0.04, xEdge - 0.04]) {
    for (const z of [-depth * 0.33, depth * 0.33]) model.cylinder('oak', 0.032, 0.023, 0.15, [x, 0.075, z]);
  }
  model.box(upholstery, [width, 0.24, depth], [0, 0.245, 0], 0.076);
  model.box(upholstery, [width, 0.53, 0.18], [0, 0.52, -depth / 2 + 0.11], 0.068, [-0.08, 0, 0]);
  for (const sign of [-1, 1]) {
    model.box(upholstery, [0.16, 0.26, depth * 0.93], [sign * xEdge, 0.46, depth * 0.03], 0.071);
  }
  const count = armchair ? 1 : 2;
  const cushion = (width - 0.34) / count;
  for (let i = 0; i < count; i++) {
    const x = cushion * (i - (count - 1) / 2);
    model.box(upholstery, [cushion - 0.014, 0.13, depth * 0.73], [x, 0.405, depth * 0.085], 0.062);
    model.box(upholstery, [cushion - 0.012, 0.345, 0.15], [x, 0.612, -depth * 0.225], 0.073, [-0.13, 0, 0]);
  }
  model.box(armchair ? 'linen' : 'clay', [0.29, 0.29, 0.12],
    [armchair ? 0 : -width * 0.26, 0.588, -depth * 0.1], 0.059, [-0.18, 0.12, 0.19]);
  if (!armchair) {
    model.box('linen', [0.29, 0.29, 0.12], [width * 0.25, 0.592, -depth * 0.1], 0.059, [-0.16, -0.13, -0.19]);
  }
  return model.finish(armchair ? 'Upholstered armchair' : 'Two-seat sofa');
}

/** Dark upholstered lounge chair with a slender brushed-steel arm and leg frame. */
export function modernArmchairModel() {
  const model = new FurnitureModel();
  model.box('charcoal', [0.66, 0.2, 0.62], [0, 0.43, 0.03], 0.075);
  model.box('charcoal', [0.66, 0.65, 0.14], [0, 0.74, -0.29], 0.065, [-0.28, 0, 0]);
  model.box('charcoal', [0.6, 0.055, 0.57], [0, 0.31, 0.02], 0.025);
  for (const sign of [-1, 1]) {
    const x = sign * 0.365;
    // Each arm bends down into the front leg; the rear leg stays visually light.
    model.tube('steel', [[x, 0.02, 0.31], [x, 0.46, 0.31], [x, 0.66, 0.27], [x, 0.69, 0.12], [x, 0.68, -0.33]], 0.014);
    model.tube('steel', [[x, 0.02, -0.34], [x, 0.37, -0.34], [x, 0.66, -0.33]], 0.013);
    model.tube('steel', [[x, 0.33, -0.33], [x, 0.33, 0.3]], 0.012);
    for (const z of [-0.34, 0.31]) model.cylinder('steel', 0.022, 0.022, 0.013, [x, 0.0065, z]);
  }
  return model.finish('Modern charcoal and steel armchair');
}

export function coffeeTableModel() {
  const model = new FurnitureModel();
  for (const x of [-0.27, 0.27]) {
    for (const z of [-0.125, 0.125]) model.cylinder('oak', 0.026, 0.016, 0.34, [x, 0.17, z]);
  }
  model.box('oakLight', [0.75, 0.05, 0.46], [0, 0.355, 0], 0.023);
  model.box('clay', [0.19, 0.025, 0.143], [-0.15, 0.394, 0.055], 0.007, [0, 0.16, 0]);
  model.box('linen', [0.156, 0.022, 0.12], [-0.14, 0.416, 0.056], 0.005, [0, -0.11, 0]);
  model.cylinder('ceramic', 0.067, 0.05, 0.085, [0.16, 0.422, -0.045]);
  for (let i = 0; i < 5; i++) {
    const turn = i * Math.PI * 0.4;
    model.oval('leaf', [0.039, 0.135, 0.034], [0.16 + Math.sin(turn) * 0.041, 0.514, -0.045 + Math.cos(turn) * 0.041], [0.45, turn, 0]);
  }
  return model.finish('Oak coffee table and accessories');
}

export function rugModel(w: number, d: number) {
  const model = new FurnitureModel();
  model.box('linen', [w, 0.016, d], [0, 0.008, 0], 0.007);
  for (const side of [-1, 1]) {
    model.box('sand', [w - 0.035, 0.002, 0.027], [0, 0.016, side * (d / 2 - 0.06)]);
  }
  return model.finish('Woven living room rug');
}

/**
 * Stepped Scandinavian built-in storage unit tucked directly beneath a straight loft stair,
 * optionally extending flush to an adjacent room wall (e.g. bathroom wall) with full-height
 * wardrobe/pantry cabinets under the loft underside.
 * Local origin is at the bottom-center of the stair run (y = floor, x = midX, z = flight.z).
 */
export function underStairStorageModel(
  runM: number,
  riseM: number,
  depthM: number,
  climbSign: number,
  tailExtensionM = 0,
  ceilingUnderLoftM?: number
) {
  const model = new FurnitureModel();
  const safeRun = Math.max(1.0, runM);
  const safeDepth = Math.max(0.32, depthM - 0.04);
  const sign = climbSign >= 0 ? 1 : -1;
  const plinthH = 0.07;

  // Sloped under-stair section starts once clearance reaches ~0.28 m so there is no bare protruding plinth.
  const lowOffset = Math.min(safeRun * 0.22, 0.36);
  const usableRun = Math.max(0.75, safeRun - lowOffset);
  const bayCount = usableRun >= 1.55 ? 4 : 3;
  const bayW = usableRun / bayCount;

  // High-end extension under the loft landing all the way flush to the adjacent bathroom/room wall
  const safeExt = Math.max(0, tailExtensionM);
  const extBays = safeExt >= 0.9 ? 2 : safeExt >= 0.24 ? 1 : 0;
  const extBayW = extBays > 0 ? safeExt / extBays : 0;
  const tallH = Math.max(1.45, (ceilingUnderLoftM ?? riseM) - plinthH - 0.06);
  const woodLogs: { x: number; y: number; z: number; radius: number; length: number; color: string }[] = [];

  // Continuous oak plinth spanning ONLY the actual cabinet bays (never protruding empty)
  const xLow = sign >= 0 ? -safeRun / 2 + lowOffset : safeRun / 2 - lowOffset;
  const xHigh = sign >= 0 ? safeRun / 2 + safeExt : -safeRun / 2 - safeExt;
  const totalSpan = Math.abs(xHigh - xLow);
  const spanMidX = (xLow + xHigh) / 2;
  model.box('oak', [totalSpan - 0.01, plinthH, safeDepth - 0.04], [spanMidX, plinthH / 2, 0], 0.005);

  const addBay = (cx: number, w: number, h: number, isTall: boolean, woodCompartment = false) => {
    if (woodCompartment) {
      model.box('oakLight', [w - 0.008, 0.024, safeDepth + 0.01], [cx, plinthH + h + 0.012, 0], 0.005);
      for (const xSign of [-1, 1]) {
        model.box('oakLight', [0.022, h, safeDepth + 0.01], [
          cx + xSign * (w / 2 - 0.011), plinthH + h / 2, 0
        ], 0.004);
      }

      const radius = Math.max(0.022, Math.min(0.048, (h - plinthH - 0.035) / 4.3, (safeDepth - 0.04) / 8));
      const layerPitch = radius * 1.75;
      const rowPitch = radius * 1.75;
      const layers = Math.max(1, Math.floor((h - radius * 2 - 0.02) / layerPitch) + 1);
      const rows = Math.max(1, Math.floor((safeDepth - 0.08 - radius * 2) / rowPitch) + 1);
      const logLength = Math.max(0.12, Math.min(0.48, w - 0.045));
      const logColors = ['#805638', '#966b45', '#704b33'];
      for (let layer = 0; layer < layers; layer++) {
        for (let row = 0; row < rows; row++) {
          woodLogs.push({
            x: cx,
            y: plinthH + radius + layer * layerPitch,
            z: -safeDepth / 2 + radius + 0.04 + row * rowPitch,
            radius,
            length: logLength,
            color: logColors[(layer + row) % logColors.length]
          });
        }
      }
    } else {
      model.box('linen', [w - 0.012, h, safeDepth], [cx, plinthH + h / 2, 0], 0.006);
      model.box('oakLight', [w - 0.008, 0.024, safeDepth + 0.01], [cx, plinthH + h + 0.012, 0], 0.005);

      if (!isTall && h >= 0.65) {
        const drawerSeamY = plinthH + h * 0.5;
        for (const zSign of [-1, 1]) {
          model.box('oak', [w - 0.04, 0.006, 0.008], [cx, drawerSeamY, zSign * (safeDepth / 2 + 0.003)], 0.002);
        }
      }

      const handleH = isTall ? 0.3 : h > 1.0 ? 0.22 : 0.12;
      const handleY = isTall ? Math.min(plinthH + h - 0.35, 1.08) : plinthH + h * 0.72;
      const handleX = cx + (sign >= 0 ? -w * 0.3 : w * 0.3);
      for (const zSign of [-1, 1]) {
        model.box('oak', [0.018, handleH, 0.018], [handleX, handleY, zSign * (safeDepth / 2 + 0.009)], 0.004);
      }
    }
  };

  // 1. Stepped bays directly under the sloped stair stringers (capped at extTallH so storage steps smoothly up to the lowered flue-clearance top)
  const extTallH = Math.max(1.05, tallH * (2 / 3));
  for (let i = 0; i < bayCount; i += 1) {
    const distFromLow = i * bayW;
    const cx = xLow + sign * (distFromLow + bayW / 2);
    // Clearance at the lower edge of this bay so nothing ever clips through the stair stringer
    const lowerFrac = (lowOffset + distFromLow) / safeRun;
    const h = Math.max(0.28, Math.min(extTallH, riseM * lowerFrac - plinthH - 0.14));
    addBay(cx, bayW, h, h >= 1.45, i === 0);
  }

  // 2. Tall wardrobe/pantry bays under the loft landing — lowered by 1/3 height
  // so overhead stove flue pipes have clean clearance to run straight into the chimney wall.
  for (let j = 0; j < extBays; j += 1) {
    const cx = (sign >= 0 ? safeRun / 2 : -safeRun / 2) + sign * (extBayW * (j + 0.5));
    addBay(cx, extBayW, extTallH, extTallH >= 1.45);
  }

  const storage = model.finish('Built-in under-stair storage');
  if (woodLogs.length > 0) {
    const logs = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 12),
      [
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94 }),
        new THREE.MeshStandardMaterial({ color: '#d2ad7c', roughness: 0.94 })
      ],
      woodLogs.length
    );
    logs.name = 'under_stair_wood_logs';
    logs.userData.logCount = woodLogs.length;
    logs.castShadow = true;
    logs.receiveShadow = true;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    for (let index = 0; index < woodLogs.length; index++) {
      const log = woodLogs[index];
      position.set(log.x, log.y, log.z);
      scale.set(log.radius, log.length, log.radius);
      matrix.compose(position, rotation, scale);
      logs.setMatrixAt(index, matrix);
      logs.setColorAt(index, new THREE.Color(log.color));
    }
    logs.instanceMatrix.needsUpdate = true;
    if (logs.instanceColor) logs.instanceColor.needsUpdate = true;
    logs.computeBoundingSphere();
    storage.add(logs);
  }
  return storage;
}
