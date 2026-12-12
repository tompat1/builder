import * as THREE from 'three';

export function addSouthCanopyFraming(
  targetGroup: THREE.Group,
  w: number,
  d: number,
  _h: number,
  frontOverhang: number,
  angleRad: number,
  yMid: number
) {
  const timber = new THREE.MeshStandardMaterial({
    color: '#b8956a',
    roughness: 0.68,
    metalness: 0.04
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    color: '#8f734f',
    roughness: 0.7,
    metalness: 0.05
  });
  const metal = new THREE.MeshStandardMaterial({
    color: '#9aa3af',
    roughness: 0.35,
    metalness: 0.85
  });

  // Nominal sizes (m): 150² posts, 90×225 header, 45×195 rafters, 90² braces.
  const postSize = 0.15;
  const beamH = 0.225;
  const beamD = 0.09;
  const ledgerH = 0.195;
  const ledgerD = 0.045;
  const rafterW = 0.045;
  const rafterH = 0.195;
  const braceSize = 0.09;
  const blockH = 0.145;
  const blockD = 0.045;
  const rafterClear = 0.012;
  const eavePast = 0.28;
  const postInset = eavePast + beamD / 2;
  const postZ = d / 2 + frontOverhang - postInset;
  const wallFaceZ = d / 2;
  const ledgerZ = wallFaceZ + ledgerD / 2 + 0.01;
  const deckTop = 0.32;
  const shoeH = 0.1;
  const braceReach = 0.5;

  const plateY = (x: number) => yMid + x * Math.tan(angleRad);
  // Rafters sit on the header; header underside is the post seat.
  const headerTop = (x: number) => plateY(x) - rafterClear - rafterH;
  const headerBottom = (x: number) => headerTop(x) - beamH;
  const headerCentreY = yMid - rafterClear - rafterH - beamH / 2;

  const mark = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.outsideAddition = true;
    targetGroup.add(mesh);
  };

  /**
   * Knee brace in the eave plane (constant Z): long axis along X before rotation.z.
   * Ends overlap the post face and header underside so nothing floats.
   */
  const addEaveBrace = (x0: number, y0: number, x1: number, y1: number, z: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.1) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, braceSize, braceSize), timber);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    mesh.rotation.z = Math.atan2(dy, dx);
    mark(mesh);
  };

  const postMargin = Math.max(postSize, 0.3);
  const clearW = Math.max(postSize * 2, w - postMargin * 2);
  const postCount = Math.max(3, Math.ceil(clearW / 2.0) + 1);
  const postXs: number[] = [];
  for (let i = 0; i < postCount; i++) {
    postXs.push(-clearW / 2 + (i * clearW) / (postCount - 1));
  }

  // —— Header (pitched) ——
  const beamLen = (clearW + postSize * 1.4) / Math.cos(angleRad);
  const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, beamH, beamD), darkTimber);
  eaveBeam.position.set(0, headerCentreY, postZ);
  eaveBeam.rotation.z = angleRad;
  mark(eaveBeam);

  // —— Wall ledger ——
  const ledgerLen = (w - 0.1) / Math.cos(angleRad);
  const ledgerCentreY = yMid - rafterClear - rafterH / 2 - ledgerH / 2;
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(ledgerLen, ledgerH, ledgerD), darkTimber);
  ledger.position.set(0, ledgerCentreY, ledgerZ);
  ledger.rotation.z = angleRad;
  mark(ledger);

  // —— Posts, shoes, straps, knee braces ——
  for (let pi = 0; pi < postXs.length; pi++) {
    const x = postXs[pi]!;
    const seatY = headerBottom(x);
    const postBottom = deckTop + shoeH;
    const postH = Math.max(1.2, seatY - postBottom);

    // Galvanized post base
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(postSize + 0.05, shoeH * 0.35, postSize + 0.05),
      metal
    );
    shoe.position.set(x, deckTop + shoeH * 0.2, postZ);
    mark(shoe);
    const shoePost = new THREE.Mesh(
      new THREE.BoxGeometry(postSize + 0.02, shoeH * 0.55, 0.008),
      metal
    );
    shoePost.position.set(x, deckTop + shoeH * 0.55, postZ + postSize / 2 + 0.004);
    mark(shoePost);

    const post = new THREE.Mesh(new THREE.BoxGeometry(postSize, postH, postSize), darkTimber);
    post.position.set(x, postBottom + postH / 2, postZ);
    mark(post);

    // Post–beam strap (ties uplift)
    for (const side of [-1, 1] as const) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.28, 0.04), metal);
      strap.position.set(
        x + side * (postSize / 2 + 0.003),
        seatY + beamH * 0.15,
        postZ
      );
      mark(strap);
    }
    // Through-bolts at the seat
    for (const by of [0.04, 0.14]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, postSize + 0.02, 8), metal);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(x, seatY + by, postZ);
      mark(bolt);
    }

    // Y knee braces in the eave plane: ±X post face → header underside (with bite into both).
    for (const dir of [-1, 1] as const) {
      if (dir < 0 && pi === 0) continue;
      if (dir > 0 && pi === postXs.length - 1) continue;
      const bite = 0.025;
      const xPost = x + dir * (postSize / 2 - bite);
      const yPost = seatY - braceReach + bite;
      const xBeam = x + dir * braceReach;
      const yBeam = headerBottom(xBeam) + bite;
      // Same Z as header/post centreline so ends land in the timber, not beside it.
      addEaveBrace(xPost, yPost, xBeam, yBeam, postZ);
    }
  }

  // —— Rafters on ledger + header, past the eave ——
  const rafterMargin = 0.14;
  const rafterSpan = Math.max(rafterW * 2, w - rafterMargin * 2);
  const rafterCount = Math.max(5, Math.floor(rafterSpan / 0.6) + 1);
  const rafterInnerZ = ledgerZ + ledgerD / 2;
  const rafterOuterZ = postZ + beamD / 2 + eavePast;
  const rafterLen = Math.max(0.6, rafterOuterZ - rafterInnerZ);
  const rafterMidZ = (rafterInnerZ + rafterOuterZ) / 2;
  const rafterXs: number[] = [];
  for (let i = 0; i < rafterCount; i++) {
    rafterXs.push(
      rafterCount === 1 ? 0 : -rafterSpan / 2 + (i * rafterSpan) / (rafterCount - 1)
    );
  }

  for (const x of rafterXs) {
    const ry = plateY(x) - rafterClear - rafterH / 2;
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(rafterW, rafterH, rafterLen), timber);
    rafter.position.set(x, ry, rafterMidZ);
    mark(rafter);

    // Joist hanger at the ledger (U-clip)
    const hanger = new THREE.Mesh(
      new THREE.BoxGeometry(rafterW + 0.03, rafterH * 0.55, 0.012),
      metal
    );
    hanger.position.set(x, ry - rafterH * 0.12, rafterInnerZ + 0.01);
    mark(hanger);

    // Hurricane tie at the header crossing
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), metal);
    tie.position.set(x, headerTop(x) - 0.01, postZ);
    mark(tie);
  }

  // —— Blocking between rafters (wall bay + mid-span) ——
  const blockZs = [
    rafterInnerZ + 0.12,
    (rafterInnerZ + postZ) / 2,
    postZ - beamD / 2 - 0.08
  ];
  for (const bz of blockZs) {
    for (let i = 0; i < rafterXs.length - 1; i++) {
      const a = rafterXs[i]!;
      const b = rafterXs[i + 1]!;
      const gap = b - a - rafterW;
      if (gap < 0.08) continue;
      const midX = (a + b) / 2;
      const by = plateY(midX) - rafterClear - rafterH + blockH / 2 + 0.01;
      const block = new THREE.Mesh(new THREE.BoxGeometry(gap - 0.004, blockH, blockD), timber);
      block.position.set(midX, by, bz);
      mark(block);
    }
  }

  // —— Sub-fascia capping rafter tails ——
  const fasciaLen = rafterSpan + rafterW + 0.08;
  const fasciaX = 0;
  // Fascia follows the pitch: rotate like the header.
  const fasciaH = rafterH + 0.02;
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(fasciaLen / Math.cos(angleRad), fasciaH, 0.028), darkTimber);
  const fasciaY = yMid - rafterClear - rafterH / 2;
  fascia.position.set(fasciaX, fasciaY, rafterOuterZ + 0.012);
  fascia.rotation.z = angleRad;
  mark(fascia);
}


export function addShallowRoof(
  targetGroup: THREE.Group,
  w: number,
  d: number,
  h: number,
  overhang: number,
  pitchDeg: number,
  roofMat: THREE.Material,
  trimMat: THREE.Material
) {
  const angleRad = (pitchDeg * Math.PI) / 180;
  const roofThick = 0.07;
  const slopeLen = (d + overhang * 2) / Math.cos(angleRad);
  const roofW = w + overhang * 2;
  const yMid = h;
  const roofCenterY = yMid + (roofThick / 2) / Math.cos(angleRad);

  const assembly = new THREE.Group();
  assembly.position.set(0, roofCenterY, 0);
  assembly.rotation.x = -angleRad;

  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofThick, slopeLen), roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  assembly.add(roofMesh);

  const fasciaT = 0.028;
  const soffitT = 0.016;
  const drop = 0.14;
  const frameH = roofThick + drop;
  const frameY = -drop / 2 + 0.01;
  const band = (width: number, height: number, depth: number, x: number, z: number) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), trimMat);
    piece.position.set(x, frameY, z);
    piece.castShadow = true;
    assembly.add(piece);
  };

  band(roofW + fasciaT * 2, frameH, fasciaT, 0, slopeLen / 2 + fasciaT / 2);
  band(roofW + fasciaT * 2, frameH, fasciaT, 0, -(slopeLen / 2 + fasciaT / 2));
  band(fasciaT, frameH, slopeLen + fasciaT * 2, -(roofW / 2 + fasciaT / 2), 0);
  band(fasciaT, frameH, slopeLen + fasciaT * 2, roofW / 2 + fasciaT / 2, 0);

  // Perimeter coping capping strips (krönplåt / krönbeslag) seal the parapet top,
  // capping the fascia band and overlapping the roof surface by 6 cm to prevent any visible gap or exposed framing.
  const copingH = 0.014;
  const copingOverhang = 0.06;
  const copingY = frameY + frameH / 2 + copingH / 2;

  const frontCoping = new THREE.Mesh(
    new THREE.BoxGeometry(roofW + fasciaT * 2 + 0.008, copingH, fasciaT + copingOverhang),
    trimMat
  );
  frontCoping.position.set(0, copingY, slopeLen / 2 + fasciaT / 2 - copingOverhang / 2);
  frontCoping.castShadow = true;
  assembly.add(frontCoping);

  const rearCoping = new THREE.Mesh(
    new THREE.BoxGeometry(roofW + fasciaT * 2 + 0.008, copingH, fasciaT + copingOverhang),
    trimMat
  );
  rearCoping.position.set(0, copingY, -(slopeLen / 2 + fasciaT / 2 - copingOverhang / 2));
  rearCoping.castShadow = true;
  assembly.add(rearCoping);

  const sideCopingGeo = new THREE.BoxGeometry(fasciaT + copingOverhang, copingH, slopeLen + fasciaT * 2 + 0.008);
  const leftCoping = new THREE.Mesh(sideCopingGeo, trimMat);
  leftCoping.position.set(-(roofW / 2 + fasciaT / 2 - copingOverhang / 2), copingY, 0);
  leftCoping.castShadow = true;
  assembly.add(leftCoping);

  const rightCoping = new THREE.Mesh(sideCopingGeo, trimMat);
  rightCoping.position.set(roofW / 2 + fasciaT / 2 - copingOverhang / 2, copingY, 0);
  rightCoping.castShadow = true;
  assembly.add(rightCoping);

  if (overhang > 0.04) {
    const soffitMat = new THREE.MeshStandardMaterial({
      color: '#f7f5f1',
      roughness: 0.72,
      emissive: '#f3f0ea',
      emissiveIntensity: 0.45
    });
    const soffitY = frameY - frameH / 2 + soffitT / 2;
    const zWallFront = (d / 2) / Math.cos(angleRad);
    const zWallRear = -(d / 2) / Math.cos(angleRad);

    const frontSoffitLen = Math.max(0.04, slopeLen / 2 - (zWallFront - 0.02));
    const frontSoffit = new THREE.Mesh(new THREE.BoxGeometry(roofW, soffitT, frontSoffitLen), soffitMat);
    frontSoffit.position.set(0, soffitY, slopeLen / 2 - frontSoffitLen / 2);
    assembly.add(frontSoffit);

    const rearSoffitLen = Math.max(0.04, (zWallRear + 0.02) - (-slopeLen / 2));
    const rearSoffit = new THREE.Mesh(new THREE.BoxGeometry(roofW, soffitT, rearSoffitLen), soffitMat);
    rearSoffit.position.set(0, soffitY, -slopeLen / 2 + rearSoffitLen / 2);
    assembly.add(rearSoffit);

    const sideReach = overhang;
    const sideSoffitGeo = new THREE.BoxGeometry(sideReach, soffitT, slopeLen);
    for (const sign of [-1, 1]) {
      const sideSoffit = new THREE.Mesh(sideSoffitGeo, soffitMat);
      sideSoffit.position.set(sign * (w / 2 + sideReach / 2), soffitY, 0);
      assembly.add(sideSoffit);
    }
  } else {
    const closureT = 0.02;
    const closureY = frameY - frameH / 2 + closureT / 2;
    const bandClosureFront = new THREE.Mesh(new THREE.BoxGeometry(roofW, closureT, 0.04), trimMat);
    bandClosureFront.position.set(0, closureY, slopeLen / 2 - 0.02);
    assembly.add(bandClosureFront);
    const bandClosureRear = new THREE.Mesh(new THREE.BoxGeometry(roofW, closureT, 0.04), trimMat);
    bandClosureRear.position.set(0, closureY, -slopeLen / 2 + 0.02);
    assembly.add(bandClosureRear);
    const sideClosureGeo = new THREE.BoxGeometry(0.04, closureT, slopeLen);
    for (const sign of [-1, 1]) {
      const sideClosure = new THREE.Mesh(sideClosureGeo, trimMat);
      sideClosure.position.set(sign * (roofW / 2 - 0.02), closureY, 0);
      assembly.add(sideClosure);
    }
  }

  targetGroup.add(assembly);
}


export function addSouthOverhangSideWalls(
  targetGroup: THREE.Group,
  w: number,
  d: number,
  frontOverhang: number,
  angleRad: number,
  yMid: number
) {
  const shellMat = new THREE.MeshStandardMaterial({
    color: '#1a1a1a',
    roughness: 0.66,
    metalness: 0.04
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#c79a64',
    roughness: 0.72,
    metalness: 0.02
  });
  const grooveMat = new THREE.MeshStandardMaterial({
    color: '#71583d',
    roughness: 0.8,
    metalness: 0.01
  });
  const shellGrooveMat = new THREE.MeshStandardMaterial({
    color: '#34312d',
    roughness: 0.78,
    metalness: 0.02
  });

  const wallT = 0.16;
  const deckTop = 0.32;
  const soffitT = 0.018;
  const wallDepth = Math.max(0.6, frontOverhang - 0.08);
  const wallZ = d / 2 + 0.02 + wallDepth / 2;
  const linerT = 0.014;
  const linerInset = 0.055;
  const groovePitch = 0.16;

  const mark = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.outsideAddition = true;
    targetGroup.add(mesh);
  };

  for (const sign of [-1, 1] as const) {
    const wallX = sign * (w / 2 - wallT / 2);
    const soffitUndersideY = yMid + wallX * Math.tan(angleRad) - soffitT / Math.cos(angleRad);
    const wallH = Math.max(1.8, soffitUndersideY - deckTop);
    const wallY = deckTop + wallH / 2;

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, wallH, wallDepth),
      shellMat
    );
    wall.position.set(wallX, wallY, wallZ);
    mark(wall);

    // Warm timber lining on the terrace-facing side, inset to leave a black frame.
    const linerH = Math.max(0.5, wallH - linerInset * 2);
    const linerDepth = Math.max(0.4, wallDepth - linerInset * 2);
    const linerX = wallX - sign * (wallT / 2 + linerT / 2);
    const liner = new THREE.Mesh(
      new THREE.BoxGeometry(linerT, linerH, linerDepth),
      timberMat
    );
    liner.position.set(linerX, wallY, wallZ);
    mark(liner);

    // Fine vertical board joints keep the lining architectural rather than slab-like.
    const grooveCount = Math.max(1, Math.floor(linerDepth / groovePitch));
    const grooveStartZ = wallZ - ((grooveCount - 1) * groovePitch) / 2;
    for (let i = 0; i < grooveCount; i++) {
      const grooveZ = grooveStartZ + i * groovePitch;
      const groove = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, linerH, 0.008),
        grooveMat
      );
      groove.position.set(
        linerX - sign * (linerT / 2 + 0.002),
        wallY,
        grooveZ
      );
      mark(groove);

      const shellGroove = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, wallH - 0.02, 0.008),
        shellGrooveMat
      );
      shellGroove.position.set(
        wallX + sign * (wallT / 2 + 0.002),
        wallY,
        grooveZ
      );
      mark(shellGroove);
    }
  }
}
