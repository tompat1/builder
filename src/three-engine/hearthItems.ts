import * as THREE from 'three';

export type HearthItemType = 'chimney_stack' | 'wood_burner';

export interface HearthItem {
  id: string;
  type: HearthItemType;
  x: number;
  z: number;
  yaw: number;
  widthM?: number;
  depthM?: number;
}

export const HEARTH_ITEM_TYPES = new Set<HearthItemType>(['chimney_stack', 'wood_burner']);
export const CHIMNEY_SIZE_LIMITS = { min: 0.4, max: 1.2 } as const;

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
        depthM: Math.max(CHIMNEY_SIZE_LIMITS.min, Math.min(CHIMNEY_SIZE_LIMITS.max, Number(item.depthM) || 0.65))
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
    const shaftHeight = Math.max(2.8, houseHeightM + 0.5);
    const plaster = new THREE.MeshStandardMaterial({ color: '#b8afa4', roughness: 0.94 });
    const edge = new THREE.MeshStandardMaterial({ color: '#8b8378', roughness: 0.9 });
    const opening = new THREE.MeshStandardMaterial({ color: '#282723', roughness: 0.92 });
    const shaft = shadow(new THREE.Mesh(new THREE.BoxGeometry(widthM, shaftHeight, depthM), plaster));
    shaft.position.y = shaftHeight / 2;
    group.add(shaft);
    const crown = shadow(new THREE.Mesh(new THREE.BoxGeometry(widthM + 0.1, 0.11, depthM + 0.1), edge));
    crown.position.y = shaftHeight + 0.04;
    group.add(crown);
    const flue = new THREE.Mesh(new THREE.BoxGeometry(widthM * 0.58, 0.008, depthM * 0.58), opening);
    flue.position.y = shaftHeight + 0.1;
    group.add(flue);
  } else {
    const graphite = new THREE.MeshStandardMaterial({ color: '#383b3c', metalness: 0.65, roughness: 0.36 });
    const trim = new THREE.MeshStandardMaterial({ color: '#171a1b', metalness: 0.6, roughness: 0.42 });
    const fire = new THREE.MeshStandardMaterial({ color: '#f9771e', emissive: '#ff5a00', emissiveIntensity: 1.3 });
    const glass = new THREE.MeshStandardMaterial({ color: '#b25b2c', emissive: '#e25c13', emissiveIntensity: 0.38, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.9, 32), graphite));
    body.position.y = 0.48;
    group.add(body);
    const top = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.055, 32), trim));
    top.position.y = 0.95;
    group.add(top);
    const fireGlow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), fire);
    fireGlow.scale.set(1.05, 0.85, 0.25);
    fireGlow.position.set(0, 0.5, 0.274);
    group.add(fireGlow);
    const window = new THREE.Mesh(new THREE.CylinderGeometry(0.298, 0.298, 0.42, 24, 1, true, -0.72, 1.44), glass);
    window.position.y = 0.58;
    group.add(window);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.035), trim);
    handle.position.set(0, 0.27, 0.305);
    group.add(handle);
    const pipe = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.18, 20), trim));
    pipe.position.y = 1.56;
    group.add(pipe);
  }
  return group;
}
