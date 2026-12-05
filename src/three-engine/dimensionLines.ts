import * as THREE from 'three';
import { eaveLiftMm, isGableRoof } from '../store/roof';
import type { HouseTerrace, TerraceSide } from '../outside/terrace';

export interface DimensionLinesContext {
  dimensionsGroup: THREE.Group;
  dimensionAnchors: Map<string, THREE.Vector3>;
  w: number;
  d: number;
  h: number;
  heightMm: number;
  roofType: string;
  terraces: HouseTerrace[];
  showDimensions: boolean;
  roofFallsAlongWidth: boolean;
  pulpetFallSign: number;
  pulpetPitchRad: number;
}

export function buildDimensionLines(ctx: DimensionLinesContext): void {
  const { w, d, h } = ctx;
  const dimMat = new THREE.LineBasicMaterial({ color: '#1e293b', linewidth: 1.5 });
  const offset = 0.65;
  const totalH = ctx.heightMm / 1000;
  ctx.dimensionAnchors.clear();

  const terraces = ctx.terraces ?? [];
  const reachOnSide = (side: TerraceSide) =>
    terraces
      .filter((t) => t.side === side)
      .reduce((max, t) => Math.max(max, t.depth || 0), 0);
  const frontReach = reachOnSide('front');
  const backReach = reachOnSide('back');
  const leftReach = reachOnSide('left');
  const rightReach = reachOnSide('right');

  // 1a. Front & Back Width Dimension Lines (placed outside any front/back terrace so decks never bury them)
  const yFront = 0.05;
  const zFront = d / 2 + frontReach + 0.5;
  const frontLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-w / 2, yFront, zFront),
    new THREE.Vector3(w / 2, yFront, zFront)
  ]);
  ctx.dimensionsGroup.add(new THREE.Line(frontLineGeo, dimMat));
  ctx.dimensionAnchors.set('width', new THREE.Vector3(0, yFront, zFront));
  ctx.dimensionAnchors.set('widthFront', new THREE.Vector3(0, yFront, zFront));

  for (const xCorner of [-w / 2, w / 2]) {
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(xCorner, yFront, d / 2 + 0.1),
          new THREE.Vector3(xCorner, yFront, zFront + 0.15)
        ]),
        dimMat
      )
    );
  }

  if (frontReach > 0.05) {
    const yDeck = 0.30;
    const zDeck = d / 2 + 0.45;
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2, yDeck, zDeck),
          new THREE.Vector3(w / 2, yDeck, zDeck)
        ]),
        dimMat
      )
    );
    for (const xCorner of [-w / 2, w / 2]) {
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(xCorner, yDeck, d / 2 + 0.08),
            new THREE.Vector3(xCorner, yDeck, zDeck + 0.12)
          ]),
          dimMat
        )
      );
    }
    ctx.dimensionAnchors.set('widthDeck', new THREE.Vector3(0, yDeck, zDeck));
  }

  const zBack = -d / 2 - backReach - 0.5;
  const backLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-w / 2, yFront, zBack),
    new THREE.Vector3(w / 2, yFront, zBack)
  ]);
  ctx.dimensionsGroup.add(new THREE.Line(backLineGeo, dimMat));
  ctx.dimensionAnchors.set('widthBack', new THREE.Vector3(0, yFront, zBack));

  for (const xCorner of [-w / 2, w / 2]) {
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(xCorner, yFront, -d / 2 - 0.1),
          new THREE.Vector3(xCorner, yFront, zBack - 0.15)
        ]),
        dimMat
      )
    );
  }

  // 1b. Left & Right Length/Depth Dimension Lines (outside any side terrace)
  const xLeftDepth = -w / 2 - leftReach - offset;
  const leftDepthGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(xLeftDepth, yFront, -d / 2),
    new THREE.Vector3(xLeftDepth, yFront, d / 2)
  ]);
  ctx.dimensionsGroup.add(new THREE.Line(leftDepthGeo, dimMat));
  ctx.dimensionAnchors.set('depthLeft', new THREE.Vector3(xLeftDepth, yFront, 0));
  ctx.dimensionAnchors.set('depthLeftFront', new THREE.Vector3(xLeftDepth, yFront, d * 0.28));
  ctx.dimensionAnchors.set('depthLeftBack', new THREE.Vector3(xLeftDepth, yFront, -d * 0.28));

  for (const zCorner of [-d / 2, d / 2]) {
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, yFront, zCorner),
          new THREE.Vector3(xLeftDepth - 0.15, yFront, zCorner)
        ]),
        dimMat
      )
    );
  }

  const xRightDepth = w / 2 + rightReach + offset;
  const rightDepthGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(xRightDepth, yFront, -d / 2),
    new THREE.Vector3(xRightDepth, yFront, d / 2)
  ]);
  ctx.dimensionsGroup.add(new THREE.Line(rightDepthGeo, dimMat));
  ctx.dimensionAnchors.set('depthRight', new THREE.Vector3(xRightDepth, yFront, 0));
  ctx.dimensionAnchors.set('depthRightFront', new THREE.Vector3(xRightDepth, yFront, d * 0.28));
  ctx.dimensionAnchors.set('depthRightBack', new THREE.Vector3(xRightDepth, yFront, -d * 0.28));

  for (const zCorner of [-d / 2, d / 2]) {
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, yFront, zCorner),
          new THREE.Vector3(xRightDepth + 0.15, yFront, zCorner)
        ]),
        dimMat
      )
    );
  }

  const xRight = w / 2 + offset;
  const xLeft = -w / 2 - offset;

  if (isGableRoof(ctx.roofType)) {
    // 2. Ridge Height / Total Height Dimension Line (at z = 0, ground to highest roof point)
    const rightRidgeGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xRight, 0, 0),
      new THREE.Vector3(xRight, totalH, 0)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(rightRidgeGeo, dimMat));
    ctx.dimensionAnchors.set('ridgeHeightRight', new THREE.Vector3(xRight, totalH / 2, 0));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, 0, 0),
          new THREE.Vector3(xRight + 0.15, 0, 0)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, totalH, 0),
          new THREE.Vector3(xRight + 0.15, totalH, 0)
        ]),
        dimMat
      )
    );

    const leftRidgeGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xLeft, 0, 0),
      new THREE.Vector3(xLeft, totalH, 0)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(leftRidgeGeo, dimMat));
    ctx.dimensionAnchors.set('ridgeHeightLeft', new THREE.Vector3(xLeft, totalH / 2, 0));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, 0, 0),
          new THREE.Vector3(xLeft - 0.15, 0, 0)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, totalH, 0),
          new THREE.Vector3(xLeft - 0.15, totalH, 0)
        ]),
        dimMat
      )
    );

    // 3. Eave Height Dimension Line (at zRight = d / 2, ground to eave plate)
    const zRight = d / 2;
    const rightHeightGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xRight, 0, zRight),
      new THREE.Vector3(xRight, h, zRight)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(rightHeightGeo, dimMat));
    ctx.dimensionAnchors.set('frontHeightRight', new THREE.Vector3(xRight, h / 2, zRight));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, 0, zRight),
          new THREE.Vector3(xRight + 0.15, 0, zRight)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, h, zRight),
          new THREE.Vector3(xRight + 0.15, h, zRight)
        ]),
        dimMat
      )
    );

    const leftHeightGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xLeft, 0, zRight),
      new THREE.Vector3(xLeft, h, zRight)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(leftHeightGeo, dimMat));
    ctx.dimensionAnchors.set('frontHeightLeft', new THREE.Vector3(xLeft, h / 2, zRight));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, 0, zRight),
          new THREE.Vector3(xLeft - 0.15, 0, zRight)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, h, zRight),
          new THREE.Vector3(xLeft - 0.15, h, zRight)
        ]),
        dimMat
      )
    );
  } else if (ctx.roofType === 'pulpettak') {
    // 2. High End / Low End Dimension Lines & Pitch Indicator for Pulpettak
    const angleRad = ctx.pulpetPitchRad;
    const widthFall = ctx.roofFallsAlongWidth;
    const fallSign = ctx.pulpetFallSign;
    const drop = Math.tan(angleRad) * (widthFall ? w : d);
    const rearH = Math.max(h - drop, 1.8);
    const midY = (h + rearH) / 2;
    const angleMat = new THREE.LineBasicMaterial({ color: '#0f172a', linewidth: 2 });

    if (widthFall) {
      const xHigh = fallSign > 0 ? xRight : xLeft;
      const xLow = fallSign > 0 ? xLeft : xRight;
      const wallHighX = fallSign > 0 ? w / 2 + 0.1 : -w / 2 - 0.1;
      const tickHighOut = fallSign > 0 ? xRight + 0.15 : xLeft - 0.15;
      const wallLowX = fallSign > 0 ? -w / 2 - 0.1 : w / 2 + 0.1;
      const tickLowOut = fallSign > 0 ? xLeft - 0.15 : xRight + 0.15;
      const zFront = d / 2;
      const zRear = -d / 2;

      // High wall height lines (front and rear corners on high X side)
      for (const [zPos, anchorKey] of [[zFront, 'frontHeightRight'], [zRear, 'frontHeightLeft']] as const) {
        ctx.dimensionsGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(xHigh, 0, zPos),
              new THREE.Vector3(xHigh, totalH, zPos)
            ]),
            dimMat
          )
        );
        ctx.dimensionAnchors.set(anchorKey, new THREE.Vector3(xHigh, totalH / 2, zPos));
        for (const yTick of [0, totalH]) {
          ctx.dimensionsGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(wallHighX, yTick, zPos),
                new THREE.Vector3(tickHighOut, yTick, zPos)
              ]),
              dimMat
            )
          );
        }
      }

      // Low wall height lines (front and rear corners on low X side)
      for (const [zPos, anchorKey] of [[zFront, 'rearHeightLeft'], [zRear, 'rearHeightRight']] as const) {
        ctx.dimensionsGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(xLow, 0, zPos),
              new THREE.Vector3(xLow, rearH, zPos)
            ]),
            dimMat
          )
        );
        ctx.dimensionAnchors.set(anchorKey, new THREE.Vector3(xLow, rearH / 2, zPos));
        for (const yTick of [0, rearH]) {
          ctx.dimensionsGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(wallLowX, yTick, zPos),
                new THREE.Vector3(tickLowOut, yTick, zPos)
              ]),
              dimMat
            )
          );
        }
      }

      // Pitch indicator on front and rear walls (sloping along X)
      const xHighPitch = fallSign * 0.4;
      const xLowPitch = -fallSign * 0.4;
      const yHighPitch = midY + 0.35;
      const yLowPitch = midY + 0.35 - Math.tan(angleRad) * 0.8;
      for (const [zPitch, key] of [[d / 2 + 0.35, 'pitchRight'], [-d / 2 - 0.35, 'pitchLeft']] as const) {
        const pA = new THREE.Vector3(xHighPitch, yHighPitch, zPitch);
        const pB = new THREE.Vector3(xLowPitch, yLowPitch, zPitch);
        ctx.dimensionsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA, pB]), angleMat));
        ctx.dimensionsGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(xHighPitch, yLowPitch, zPitch),
              pB
            ]),
            dimMat
          )
        );
        ctx.dimensionAnchors.set(key, pA.clone().lerp(pB, 0.5));
      }
    } else {
      const zHigh = fallSign > 0 ? d / 2 : -d / 2;
      const zLow = fallSign > 0 ? -d / 2 : d / 2;
      const rightHeightGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xRight, 0, zHigh),
        new THREE.Vector3(xRight, totalH, zHigh)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(rightHeightGeo, dimMat));
      ctx.dimensionAnchors.set('frontHeightRight', new THREE.Vector3(xRight, totalH / 2, zHigh));

      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(w / 2 + 0.1, 0, zHigh),
            new THREE.Vector3(xRight + 0.15, 0, zHigh)
          ]),
          dimMat
        )
      );
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(w / 2 + 0.1, totalH, zHigh),
            new THREE.Vector3(xRight + 0.15, totalH, zHigh)
          ]),
          dimMat
        )
      );

      const leftHeightGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xLeft, 0, zHigh),
        new THREE.Vector3(xLeft, totalH, zHigh)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(leftHeightGeo, dimMat));
      ctx.dimensionAnchors.set('frontHeightLeft', new THREE.Vector3(xLeft, totalH / 2, zHigh));

      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-w / 2 - 0.1, 0, zHigh),
            new THREE.Vector3(xLeft - 0.15, 0, zHigh)
          ]),
          dimMat
        )
      );
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-w / 2 - 0.1, totalH, zHigh),
            new THREE.Vector3(xLeft - 0.15, totalH, zHigh)
          ]),
          dimMat
        )
      );

      // Low Wall Height Dimension Line (at zLow)
      const rearHeightGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xLeft, 0, zLow),
        new THREE.Vector3(xLeft, rearH, zLow)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(rearHeightGeo, dimMat));
      ctx.dimensionAnchors.set(
        'rearHeightLeft',
        new THREE.Vector3(xLeft, rearH / 2, zLow)
      );

      const rearRightGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xRight, 0, zLow),
        new THREE.Vector3(xRight, rearH, zLow)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(rearRightGeo, dimMat));
      ctx.dimensionAnchors.set(
        'rearHeightRight',
        new THREE.Vector3(xRight, rearH / 2, zLow)
      );
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(w / 2 + 0.1, 0, zLow),
            new THREE.Vector3(xRight + 0.15, 0, zLow)
          ]),
          dimMat
        )
      );
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(w / 2 + 0.1, rearH, zLow),
            new THREE.Vector3(xRight + 0.15, rearH, zLow)
          ]),
          dimMat
        )
      );

      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-w / 2 - 0.1, 0, zLow),
            new THREE.Vector3(xLeft - 0.15, 0, zLow)
          ]),
          dimMat
        )
      );
      ctx.dimensionsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-w / 2 - 0.1, rearH, zLow),
            new THREE.Vector3(xLeft - 0.15, rearH, zLow)
          ]),
          dimMat
        )
      );

      // Roof pitch angle indicator lines
      const zHighPitch = fallSign * 0.4;
      const zLowPitch = -fallSign * 0.4;
      const roofAngleLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xLeft, midY + 0.35, zHighPitch),
        new THREE.Vector3(xLeft, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(roofAngleLineGeo, angleMat));

      const baseAngleLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xLeft, midY + 0.35 - Math.tan(angleRad) * 0.8, zHighPitch),
        new THREE.Vector3(xLeft, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(baseAngleLineGeo, dimMat));

      const pitchA = new THREE.Vector3(xLeft, midY + 0.35, zHighPitch);
      const pitchB = new THREE.Vector3(xLeft, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch);
      ctx.dimensionAnchors.set('pitchLeft', pitchA.clone().lerp(pitchB, 0.5));

      const rightPitchGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xRight, midY + 0.35, zHighPitch),
        new THREE.Vector3(xRight, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(rightPitchGeo, angleMat));
      const rightBaseGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(xRight, midY + 0.35 - Math.tan(angleRad) * 0.8, zHighPitch),
        new THREE.Vector3(xRight, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch)
      ]);
      ctx.dimensionsGroup.add(new THREE.Line(rightBaseGeo, dimMat));
      const pitchC = new THREE.Vector3(xRight, midY + 0.35, zHighPitch);
      const pitchD = new THREE.Vector3(xRight, midY + 0.35 - Math.tan(angleRad) * 0.8, zLowPitch);
      ctx.dimensionAnchors.set('pitchRight', pitchC.clone().lerp(pitchD, 0.5));
    }
  } else {
    // Shallow / flackt: Total Height Dimension Line
    const zRight = d / 2;
    const rightHeightGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xRight, 0, zRight),
      new THREE.Vector3(xRight, totalH, zRight)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(rightHeightGeo, dimMat));
    ctx.dimensionAnchors.set('frontHeightRight', new THREE.Vector3(xRight, totalH / 2, zRight));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, 0, zRight),
          new THREE.Vector3(xRight + 0.15, 0, zRight)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(w / 2 + 0.1, totalH, zRight),
          new THREE.Vector3(xRight + 0.15, totalH, zRight)
        ]),
        dimMat
      )
    );

    const leftHeightGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xLeft, 0, zRight),
      new THREE.Vector3(xLeft, totalH, zRight)
    ]);
    ctx.dimensionsGroup.add(new THREE.Line(leftHeightGeo, dimMat));
    ctx.dimensionAnchors.set('frontHeightLeft', new THREE.Vector3(xLeft, totalH / 2, zRight));

    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, 0, zRight),
          new THREE.Vector3(xLeft - 0.15, 0, zRight)
        ]),
        dimMat
      )
    );
    ctx.dimensionsGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-w / 2 - 0.1, totalH, zRight),
          new THREE.Vector3(xLeft - 0.15, totalH, zRight)
        ]),
        dimMat
      )
    );
  }

  const ceilingY = 2.2 + eaveLiftMm(ctx.roofType) / 1000;
  ctx.dimensionAnchors.set('ceiling', new THREE.Vector3(0, ceilingY, 0));
  ctx.dimensionsGroup.visible = ctx.showDimensions;
}
