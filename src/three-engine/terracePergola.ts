import * as THREE from 'three';

/** An open, wall-mounted timber pergola sized to the terrace roof footprint. */
export function buildTerracePergola(input: {
  along: number;
  width: number;
  depth: number;
  deckTop: number;
  doorHeadY: number;
  outward: number;
}): THREE.Group {
  const { along, width, deckTop, doorHeadY, outward } = input;
  const depth = input.depth;
  const topY = Math.max(doorHeadY + 0.26, deckTop + 2.34);
  const beamHeight = depth > 2.4 ? 0.19 : 0.16;
  const beamWidth = depth > 2.4 ? 0.12 : 0.1;
  const postWidth = depth > 2.4 ? 0.12 : 0.105;
  const frontZ = outward * (depth - 0.06);
  const timber = new THREE.MeshStandardMaterial({ color: '#584a3c', roughness: 0.86 });
  const group = new THREE.Group();
  group.name = 'terrace_pergola';

  const member = (name: string, size: [number, number, number], position: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), timber);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // The house wall carries the inner edge; posts carry the outer beam.
  member('wall_ledger', [width + 0.12, beamHeight, beamWidth], [along, topY - beamHeight / 2, outward * 0.07]);
  member('front_beam', [width + 0.12, beamHeight, beamWidth], [along, topY - beamHeight / 2, frontZ]);
  const postCount = Math.max(2, Math.ceil(width / 2.4) + 1);
  const postHeight = topY - beamHeight - deckTop;
  for (let index = 0; index < postCount; index++) {
    const x = along - width / 2 + 0.07 + index * (width - 0.14) / (postCount - 1);
    member(`front_post_${index}`, [postWidth, postHeight, postWidth], [x, deckTop + postHeight / 2, frontZ]);
  }

  // Narrow rafters and generous gaps leave the sky visibly open, like the reference.
  const slatCount = Math.max(2, Math.ceil(width / 0.42) + 1);
  for (let index = 0; index < slatCount; index++) {
    const x = along - width / 2 + 0.05 + index * (width - 0.1) / (slatCount - 1);
    member(`open_slat_${index}`, [0.07, 0.11, depth + 0.16], [x, topY + 0.055, outward * depth / 2]);
  }
  return group;
}
