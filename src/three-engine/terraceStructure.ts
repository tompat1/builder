import * as THREE from 'three';
import { terraceBoardLayout, terraceRoofSpec } from '../outside/terrace';

/** Rafters, a wall plate, and separate roof boards, sized per Swedish timber standards (max 3.6 m span). */
export function addTerraceRoof(
  group: THREE.Group,
  door: { head: number },
  timber: THREE.Material,
  roofMat: THREE.Material,
  along: number,
  width: number,
  deckDepth: number,
  deckTop: number,
  outward: number
) {
  const spec = terraceRoofSpec(deckDepth, door.head, deckTop);
  const depth = spec.depth;
  const pitch = spec.pitchRad;
  const wallY = spec.wallY;
  const outerY = spec.outerY;
  const midY = (wallY + outerY) / 2;
  const midZ = outward * (depth / 2 + 0.04);
  const upY = Math.cos(pitch);
  const upZ = Math.sin(pitch) * outward;
  const roofW = width + 0.08;

  const plate = new THREE.Mesh(new THREE.BoxGeometry(roofW, spec.rafterHeight, 0.07), timber);
  plate.position.set(along, wallY - 0.02, outward * 0.06);
  plate.castShadow = true;
  group.add(plate);

  const rafterCount = Math.max(2, Math.ceil(width / 0.6) + 1);
  const rafterLen = depth + 0.12;
  for (let i = 0; i < rafterCount; i++) {
    const x = rafterCount === 1
      ? 0
      : -width / 2 + 0.06 + (i * (width - 0.12)) / (rafterCount - 1);
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.045, spec.rafterHeight, rafterLen), timber);
    rafter.position.set(along + x, midY, midZ);
    rafter.rotation.x = outward * pitch;
    rafter.castShadow = true;
    group.add(rafter);
  }

  // Roof boards start tight against the wall and extend to the outer eave
  const slopeTotal = (depth + 0.06) / Math.cos(pitch);
  const boardCount = Math.max(6, Math.round(slopeTotal / 0.13));
  const boardStep = slopeTotal / boardCount;
  const boardLift = spec.rafterHeight / 2 + 0.014;
  for (let i = 0; i < boardCount; i++) {
    const distAlong = boardStep * (i + 0.5);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(roofW - 0.02, 0.022, Math.max(0.04, boardStep - 0.006)),
      roofMat
    );
    board.position.set(
      along,
      wallY + upY * boardLift - Math.sin(pitch) * distAlong,
      outward * (Math.cos(pitch) * distAlong) + upZ * boardLift
    );
    board.rotation.x = outward * pitch;
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);
  }

  // Wall apron flashing (vägganslutningsplåt) seals the junction between wall and terrace roof
  const flashingMat = new THREE.MeshStandardMaterial({
    color: '#2a3036',
    roughness: 0.42,
    metalness: 0.65
  });
  const flashing = new THREE.Mesh(
    new THREE.BoxGeometry(roofW + 0.02, 0.12, 0.22),
    flashingMat
  );
  flashing.position.set(along, wallY + spec.rafterHeight * 0.4, outward * 0.09);
  flashing.rotation.x = outward * pitch;
  flashing.castShadow = true;
  group.add(flashing);

  const outerZ = outward * (depth - 0.02);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.4, width - 0.16), spec.beamHeight, spec.beamWidth),
    timber
  );
  beam.position.set(along, outerY - spec.beamHeight * 0.55, outerZ);
  beam.castShadow = true;
  group.add(beam);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.02, spec.rafterHeight + 0.02, 0.022), timber);
  fascia.position.set(along, outerY + 0.02, outward * (depth + 0.06));
  fascia.castShadow = true;
  group.add(fascia);

  const postTopY = outerY - spec.beamHeight;
  const postH = Math.max(1.2, postTopY - deckTop);
  const postCount = Math.max(2, Math.ceil(width / 2.4) + 1);
  for (let i = 0; i < postCount; i++) {
    const x = -width / 2 + 0.1 + (i * (width - 0.2)) / (postCount - 1);
    const post = new THREE.Mesh(new THREE.BoxGeometry(spec.postWidth, postH, spec.postWidth), timber);
    post.position.set(along + x, deckTop + postH / 2, outerZ);
    post.castShadow = true;
    group.add(post);
  }
}


export function buildCornerDeck(
  signX: 1 | -1,
  signZ: 1 | -1,
  depthX: number,
  depthZ: number,
  w: number,
  d: number,
  deckMat: THREE.Material,
  deckAlt: THREE.Material,
  timber: THREE.Material
) {
  const deckTop = 0.28;
  const boardT = 0.028;
  const rimH = deckTop - boardT;
  // Full terraces start at the middle of the 25 mm cladding. Subtracting
  // that half-thickness here makes the corner finish on their exact outer
  // edges while beginning flush at the building corner.
  const facadeAnchorInset = 0.025 / 2;
  const spanX = Math.max(0.3, depthX - facadeAnchorInset);
  const spanZ = Math.max(0.3, depthZ - facadeAnchorInset);
  const group = new THREE.Group();
  group.position.set(signX * (w / 2), 0, signZ * (d / 2));

  const boardLayout = terraceBoardLayout(spanZ);
  for (let i = 0; i < boardLayout.count; i += 1) {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(spanX, boardT, boardLayout.depth),
      i % 2 === 0 ? deckMat : deckAlt
    );
    board.position.set(
      signX * (spanX / 2),
      deckTop - boardT / 2,
      signZ * boardLayout.centers[i]
    );
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);
  }

  // Outer rims extend from ground y = 0 up to deck boards so the deck is never floating
  const rimX = new THREE.Mesh(new THREE.BoxGeometry(0.028, rimH, spanZ), timber);
  rimX.position.set(signX * (spanX - 0.014), rimH / 2, signZ * (spanZ / 2));
  rimX.castShadow = true;
  group.add(rimX);
  const rimZ = new THREE.Mesh(new THREE.BoxGeometry(spanX, rimH, 0.028), timber);
  rimZ.position.set(signX * (spanX / 2), rimH / 2, signZ * (spanZ - 0.014));
  rimZ.castShadow = true;
  group.add(rimZ);

  group.userData.skipNote = true;
  group.userData.outsideAddition = true;
  return group;
}
