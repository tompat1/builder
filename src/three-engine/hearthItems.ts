import * as THREE from 'three';

export type HearthItemType = 'chimney_stack' | 'wood_burner';
export type ChimneyHeightMode = 'full' | 'custom';
export type ChimneyFlueExit = 'roof' | 'wall';

export interface HearthItem {
  id: string;
  type: HearthItemType;
  x: number;
  z: number;
  yaw: number;
  widthM?: number;
  depthM?: number;
  heightMode?: ChimneyHeightMode;
  customHeightM?: number;
  flueExit?: ChimneyFlueExit;
}

export const HEARTH_ITEM_TYPES = new Set<HearthItemType>(['chimney_stack', 'wood_burner']);
export const CHIMNEY_SIZE_LIMITS = { min: 0.4, max: 1.2 } as const;
export const CHIMNEY_HEIGHT_LIMITS = { min: 1, max: 8 } as const;

export function acceptHearthItems(value: unknown): HearthItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const accepted: HearthItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<HearthItem>;
    if (typeof item.id !== 'string' || seen.has(item.id)
      || !HEARTH_ITEM_TYPES.has(item.type as HearthItemType)
      || !Number.isFinite(item.x) || !Number.isFinite(item.z)) continue;
    seen.add(item.id);
    accepted.push({
      id: item.id,
      type: item.type as HearthItemType,
      x: Number(item.x),
      z: Number(item.z),
      yaw: Number.isFinite(item.yaw) ? Number(item.yaw) : 0,
      ...(item.type === 'chimney_stack' ? {
        widthM: Math.max(CHIMNEY_SIZE_LIMITS.min, Math.min(CHIMNEY_SIZE_LIMITS.max, Number(item.widthM) || 0.65)),
        depthM: Math.max(CHIMNEY_SIZE_LIMITS.min, Math.min(CHIMNEY_SIZE_LIMITS.max, Number(item.depthM) || 0.65)),
        heightMode: item.heightMode === 'custom' ? 'custom' as const : 'full' as const,
        customHeightM: Math.max(CHIMNEY_HEIGHT_LIMITS.min, Math.min(CHIMNEY_HEIGHT_LIMITS.max, Number(item.customHeightM) || 2.4)),
        flueExit: item.flueExit === 'wall' ? 'wall' as const : 'roof' as const
      } : {})
    });
  }
  return accepted;
}

export function hearthFootprint(item: HearthItem): { widthM: number; depthM: number } {
  return item.type === 'chimney_stack'
    ? { widthM: item.widthM ?? 0.65, depthM: item.depthM ?? 0.65 }
    : { widthM: 0.62, depthM: 0.62 };
}

export function rotatedHearthFootprint(item: HearthItem): { widthM: number; depthM: number } {
  const { widthM, depthM } = hearthFootprint(item);
  const cosine = Math.abs(Math.cos(item.yaw));
  const sine = Math.abs(Math.sin(item.yaw));
  return {
    widthM: widthM * cosine + depthM * sine,
    depthM: widthM * sine + depthM * cosine
  };
}

export function chimneyShaftHeight(item: HearthItem, houseHeightM: number): number {
  return item.heightMode === 'custom'
    ? Math.max(CHIMNEY_HEIGHT_LIMITS.min, Math.min(CHIMNEY_HEIGHT_LIMITS.max, item.customHeightM ?? 2.4))
    : Math.max(2.4, houseHeightM + 0.1);
}

const shadow = <T extends THREE.Mesh>(mesh: T): T => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

export function buildHearthItemModel(item: HearthItem, houseHeightM: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.interiorItemId = item.id;
  group.userData.interiorItemType = item.type;

  if (item.type === 'chimney_stack') {
    const { widthM, depthM } = hearthFootprint(item);
    const shaftHeight = chimneyShaftHeight(item, houseHeightM);
    const mortar = new THREE.MeshStandardMaterial({ color: '#cfc5b8', roughness: 0.96 });
    const brick = new THREE.MeshStandardMaterial({ color: '#9b503c', roughness: 0.93 });
    const edge = new THREE.MeshStandardMaterial({ color: '#8b8378', roughness: 0.9 });
    const opening = new THREE.MeshStandardMaterial({ color: '#282723', roughness: 0.92 });
    const shaft = shadow(new THREE.Mesh(new THREE.BoxGeometry(widthM, shaftHeight, depthM), mortar));
    shaft.name = 'chimney_mortar_core';
    shaft.position.y = shaftHeight / 2;
    group.add(shaft);
    const brickLength = 0.22;
    const courseHeight = 0.073;
    const coursePitch = 0.087;
    const faceDepth = 0.018;
    const brickGeometry = new THREE.BoxGeometry(1, 1, 1);
    const brickCount = Math.ceil(shaftHeight / coursePitch)
      * (Math.ceil(widthM / brickLength) + Math.ceil(depthM / brickLength) + 4)
      * 2;
    const bricks = shadow(new THREE.InstancedMesh(brickGeometry, brick, brickCount));
    bricks.name = 'chimney_brick_courses';
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const tones = ['#9b503c', '#a75a42', '#8e4838', '#ad6047'].map((value) => new THREE.Color(value));
    let instance = 0;
    const addFaceCourses = (span: number, alongX: boolean, sign: -1 | 1) => {
      for (let course = 0, y = courseHeight / 2; y < shaftHeight; course++, y += coursePitch) {
        const height = Math.min(courseHeight, shaftHeight - (y - courseHeight / 2));
        const offset = course % 2 === 0 ? 0 : brickLength / 2;
        for (let start = -span / 2 - offset; start < span / 2; start += brickLength) {
          const end = Math.min(span / 2, start + brickLength);
          const visibleStart = Math.max(-span / 2, start);
          const visibleLength = end - visibleStart - 0.006;
          if (visibleLength <= 0.025) continue;
          const center = visibleStart + (end - visibleStart) / 2;
          position.set(
            alongX ? center : sign * (widthM / 2 + faceDepth / 2 - 0.001),
            y,
            alongX ? sign * (depthM / 2 + faceDepth / 2 - 0.001) : center
          );
          scale.set(alongX ? visibleLength : faceDepth, height - 0.004, alongX ? faceDepth : visibleLength);
          matrix.compose(position, new THREE.Quaternion(), scale);
          bricks.setMatrixAt(instance, matrix);
          bricks.setColorAt(instance, color.copy(tones[(course + instance) % tones.length]));
          instance++;
        }
      }
    };
    addFaceCourses(widthM, true, -1);
    addFaceCourses(widthM, true, 1);
    addFaceCourses(depthM, false, -1);
    addFaceCourses(depthM, false, 1);
    bricks.count = instance;
    bricks.instanceMatrix.needsUpdate = true;
    if (bricks.instanceColor) bricks.instanceColor.needsUpdate = true;
    bricks.computeBoundingSphere();
    group.add(bricks);
    const crown = shadow(new THREE.Mesh(new THREE.BoxGeometry(widthM + 0.1, 0.11, depthM + 0.1), edge));
    crown.position.y = shaftHeight + 0.04;
    group.add(crown);
    const flue = new THREE.Mesh(new THREE.BoxGeometry(widthM * 0.58, 0.008, depthM * 0.58), opening);
    flue.position.y = shaftHeight + 0.1;
    group.add(flue);
  } else {
    const graphite = new THREE.MeshStandardMaterial({ color: '#383b3c', metalness: 0.65, roughness: 0.36 });
    const trim = new THREE.MeshStandardMaterial({ color: '#171a1b', metalness: 0.6, roughness: 0.42 });
    const fire = new THREE.MeshStandardMaterial({
      color: '#ff9d35',
      emissive: '#ff5a00',
      emissiveIntensity: 2.4,
      toneMapped: false
    });
    const glass = new THREE.MeshStandardMaterial({ color: '#b25b2c', emissive: '#e25c13', emissiveIntensity: 0.38, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.9, 32), graphite));
    body.position.y = 0.48;
    group.add(body);
    const top = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.055, 32), trim));
    top.position.y = 0.95;
    group.add(top);
    const fireGlow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), fire);
    fireGlow.name = 'wood_burner_flame';
    fireGlow.scale.set(1.05, 0.85, 0.25);
    fireGlow.position.set(0, 0.5, 0.274);
    group.add(fireGlow);
    for (const [index, x] of [-0.07, 0.01, 0.075].entries()) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.25 + index * 0.045, 8), fire);
      tip.name = `wood_burner_flame_tip_${index}`;
      tip.position.set(x, 0.57 + index * 0.015, 0.278);
      group.add(tip);
    }
    const fireLight = new THREE.PointLight('#ff8133', 2.2, 1.7, 1.8);
    fireLight.name = 'wood_burner_fire_light';
    fireLight.position.set(0, 0.5, 0.4);
    group.add(fireLight);
    const window = new THREE.Mesh(new THREE.CylinderGeometry(0.298, 0.298, 0.42, 24, 1, true, -0.72, 1.44), glass);
    window.position.y = 0.58;
    group.add(window);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.035), trim);
    handle.position.set(0, 0.27, 0.305);
    group.add(handle);
    const pipe = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 20), trim));
    pipe.position.y = 1.08;
    group.add(pipe);
  }
  return group;
}

function pipeBetween(from: THREE.Vector3, to: THREE.Vector3, name: string) {
  const direction = to.clone().sub(from);
  const material = new THREE.MeshStandardMaterial({ color: '#222729', metalness: 0.76, roughness: 0.32 });
  const pipe = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, direction.length(), 20), material));
  pipe.name = name;
  pipe.position.copy(from).add(to).multiplyScalar(0.5);
  pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return pipe;
}

function curvedPipe(curve: THREE.Curve<THREE.Vector3>, name: string) {
  const material = new THREE.MeshStandardMaterial({ color: '#222729', metalness: 0.76, roughness: 0.32 });
  const pipe = shadow(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.075, 20, false), material));
  pipe.name = name;
  return pipe;
}

/** Polished stainless roof terminal, based on the smaller silver fitting in the reference photo. */
function buildSilverRoofTerminal(x: number, z: number, pipeTopY: number, id: string): THREE.Group {
  const terminal = new THREE.Group();
  terminal.name = `chimney_silver_roof_terminal_${id}`;
  // The rain cap is the top of the roof outlet, one metre above the roof peak.
  terminal.position.set(x, pipeTopY - 0.6075, z);
  const steel = new THREE.MeshStandardMaterial({ color: '#cbd3d8', metalness: 0.72, roughness: 0.22 });
  const rimSteel = new THREE.MeshStandardMaterial({ color: '#e1e6e8', metalness: 0.72, roughness: 0.18 });
  const shadowGap = new THREE.MeshStandardMaterial({ color: '#252a2c', metalness: 0.35, roughness: 0.55 });

  const sleeve = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.35, 32), steel));
  sleeve.name = 'silver_pipe_sleeve';
  sleeve.position.y = 0.175;
  terminal.add(sleeve);
  const collar = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.07, 32), rimSteel));
  collar.name = 'silver_pipe_collar';
  collar.position.y = 0.34;
  terminal.add(collar);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.12, 32), shadowGap);
  vent.position.y = 0.43;
  terminal.add(vent);
  for (let index = 0; index < 3; index++) {
    const angle = index * Math.PI * 2 / 3;
    const support = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), steel));
    support.position.set(Math.cos(angle) * 0.12, 0.43, Math.sin(angle) * 0.12);
    terminal.add(support);
  }
  const cap = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.2, 0.115, 32), rimSteel));
  cap.name = 'silver_rain_cap';
  cap.position.y = 0.55;
  terminal.add(cap);
  const capLip = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 32), steel));
  capLip.position.y = 0.497;
  terminal.add(capLip);
  return terminal;
}

/** Smoke outlets and stove connections follow the saved floor-plan positions. */
export function buildHearthFlues(
  items: HearthItem[],
  houseHeightM: number,
  houseWidthM: number,
  houseDepthM: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hearth_flues';
  const stacks = items.filter((item) => item.type === 'chimney_stack');
  for (const stack of stacks) {
    const topY = 0.3 + chimneyShaftHeight(stack, houseHeightM) + 0.1;
    if (stack.flueExit === 'wall') {
      const { widthM, depthM } = rotatedHearthFootprint(stack);
      const halfW = houseWidthM / 2;
      const halfD = houseDepthM / 2;
      const xGap = halfW - Math.abs(stack.x);
      const zGap = halfD - Math.abs(stack.z);
      const exitY = Math.max(1.2, Math.min(topY - 0.05, houseHeightM - 0.6));
      const from = xGap <= zGap
        ? new THREE.Vector3(stack.x + Math.sign(stack.x || 1) * widthM / 2, exitY, stack.z)
        : new THREE.Vector3(stack.x, exitY, stack.z + Math.sign(stack.z || 1) * depthM / 2);
      const to = xGap <= zGap
        ? new THREE.Vector3(Math.sign(stack.x || 1) * (halfW + 0.3), exitY, stack.z)
        : new THREE.Vector3(stack.x, exitY, Math.sign(stack.z || 1) * (halfD + 0.3));
      group.add(pipeBetween(from, to, `chimney_wall_exit_${stack.id}`));
    } else {
      const from = new THREE.Vector3(stack.x, topY, stack.z);
      const to = new THREE.Vector3(stack.x, Math.max(topY + 0.15, houseHeightM + 1), stack.z);
      group.add(pipeBetween(from, to, `chimney_roof_exit_${stack.id}`));
      group.add(buildSilverRoofTerminal(stack.x, stack.z, to.y, stack.id));
    }
  }

  for (const burner of items.filter((item) => item.type === 'wood_burner')) {
    const stack = stacks.reduce<HearthItem | null>((nearest, candidate) => {
      if (!nearest) return candidate;
      const distance = (candidate.x - burner.x) ** 2 + (candidate.z - burner.z) ** 2;
      const nearestDistance = (nearest.x - burner.x) ** 2 + (nearest.z - burner.z) ** 2;
      return distance < nearestDistance ? candidate : nearest;
    }, null);
    if (!stack) continue;
    const burnerTopY = 0.3 + 1.17;
    const stackTopY = 0.3 + chimneyShaftHeight(stack, houseHeightM);
    const junctionY = Math.min(2.2, stackTopY - 0.15);
    const burnerTop = new THREE.Vector3(burner.x, burnerTopY, burner.z);
    const riseTop = new THREE.Vector3(burner.x, junctionY, burner.z);
    const stackSide = new THREE.Vector3(stack.x, junctionY, stack.z);
    const horizontal = stackSide.clone().sub(riseTop);
    horizontal.y = 0;
    const horizontalDistance = horizontal.length();
    const verticalRise = junctionY - burnerTopY;
    if (horizontalDistance <= 0.12) {
      if (verticalRise > 0.03) group.add(pipeBetween(burnerTop, riseTop, `burner_riser_${burner.id}`));
      continue;
    }
    if (verticalRise <= 0.03) {
      group.add(pipeBetween(burnerTop, stackSide, `burner_to_chimney_${burner.id}`));
      continue;
    }

    const dx = stack.x - burner.x;
    const dz = stack.z - burner.z;
    const orthogonalCorner = Math.abs(dx) > 0.15 && Math.abs(dz) > 0.15;

    if (orthogonalCorner) {
      // Route orthogonally just outside the bathroom wall above the lowered under-stair storage:
      // 1) Rise vertically from the stove, bend 90° along X outside the bathroom wall,
      // 2) Run straight to stack.x, bend 90° along Z directly through the bathroom wall into the chimney stack.
      const dirX = new THREE.Vector3(Math.sign(dx), 0, 0);
      const dirZ = new THREE.Vector3(0, 0, Math.sign(dz));
      const lenX = Math.abs(dx);
      const lenZ = Math.abs(dz);
      const vBendR = Math.min(0.22, lenX * 0.4, verticalRise * 0.45);
      const hBendR = Math.min(0.22, lenX * 0.4, lenZ * 0.45);
      const vHandle = vBendR * 0.55228475;
      const hHandle = hBendR * 0.55228475;

      const vStart = new THREE.Vector3(burner.x, junctionY - vBendR, burner.z);
      const vEnd = new THREE.Vector3(burner.x, junctionY, burner.z).addScaledVector(dirX, vBendR);
      if (vStart.y - burnerTopY > 0.03) {
        group.add(pipeBetween(burnerTop, vStart, `burner_riser_${burner.id}`));
      }
      group.add(
        curvedPipe(
          new THREE.CubicBezierCurve3(
            vStart,
            vStart.clone().add(new THREE.Vector3(0, vHandle, 0)),
            vEnd.clone().addScaledVector(dirX, -vHandle),
            vEnd
          ),
          `burner_elbow_${burner.id}`
        )
      );

      const corner = new THREE.Vector3(stack.x, junctionY, burner.z);
      const hStart = corner.clone().addScaledVector(dirX, -hBendR);
      const hEnd = corner.clone().addScaledVector(dirZ, hBendR);
      if (vEnd.distanceTo(hStart) > 0.04) {
        group.add(pipeBetween(vEnd, hStart, `burner_run_x_${burner.id}`));
      }
      group.add(
        curvedPipe(
          new THREE.CubicBezierCurve3(
            hStart,
            hStart.clone().addScaledVector(dirX, hHandle),
            hEnd.clone().addScaledVector(dirZ, -hHandle),
            hEnd
          ),
          `burner_corner_elbow_${burner.id}`
        )
      );
      if (hEnd.distanceTo(stackSide) > 0.04) {
        group.add(pipeBetween(hEnd, stackSide, `burner_to_chimney_${burner.id}`));
      }
      continue;
    }

    const direction = horizontal.normalize();
    const bendRadius = Math.min(0.24, horizontalDistance * 0.45, verticalRise * 0.45);
    const bendStart = new THREE.Vector3(burner.x, junctionY - bendRadius, burner.z);
    const bendEnd = new THREE.Vector3(burner.x, junctionY, burner.z).addScaledVector(direction, bendRadius);
    const handle = bendRadius * 0.55228475;
    const curve = new THREE.CubicBezierCurve3(
      bendStart,
      bendStart.clone().add(new THREE.Vector3(0, handle, 0)),
      bendEnd.clone().addScaledVector(direction, -handle),
      bendEnd
    );
    if (bendStart.y - burnerTopY > 0.03) {
      group.add(pipeBetween(burnerTop, bendStart, `burner_riser_${burner.id}`));
    }
    group.add(curvedPipe(curve, `burner_elbow_${burner.id}`));
    if (bendEnd.distanceTo(stackSide) > 0.12) {
      group.add(pipeBetween(bendEnd, stackSide, `burner_to_chimney_${burner.id}`));
    }
  }
  return group;
}
