import { test, expect } from "@playwright/test";

test.describe("3D Modular House Configurator", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/build");
  });

  test("renders 3D canvas and header UI controls with Builder branding", async ({ page }) => {
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    // Canvas WebGL element rendered
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();

    // Brand title & quick-action buttons
    await expect(page.locator("text=Builder")).toBeVisible();
    await expect(page.locator("#toggle-utsida")).toBeVisible();
    await expect(page.locator("#toggle-insida")).toBeVisible();

    // Initial View Mode: Utsida
    const utsidaBtn = page.locator("#toggle-utsida");
    const insidaBtn = page.locator("#toggle-insida");
    await expect(utsidaBtn).toHaveAttribute("aria-selected", "true");
    await expect(insidaBtn).toHaveAttribute("aria-selected", "false");

    // Toggle to Insida
    await insidaBtn.click();
    await expect(insidaBtn).toHaveAttribute("aria-selected", "true");
    await expect(utsidaBtn).toHaveAttribute("aria-selected", "false");
  });

  test("uses cursor modes instead of the directional pan pad on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();

    const compass = page.locator("#compass-rose");
    const panPad = page.locator("#view-pan-pad");
    const cursorMode = page.locator("#btn-tool-cursor-mode");
    await expect(compass).toBeVisible();
    await expect(panPad).toBeHidden();
    await expect(cursorMode).toBeVisible();
    const before = await cursorMode.getAttribute("aria-pressed");
    await cursorMode.click();
    await expect(cursorMode).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
    await expect(panPad).toBeHidden();

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(panPad).toBeVisible();
  });

  test("keeps the orbit camera above the stage grid", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();

    await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      if (!scene) throw new Error("House scene unavailable");
      scene.camera.position.y = -0.5;
      scene.controls.target.y = -2;
      scene.requestRender();
    });
    const cameraHeight = () => page.evaluate(() => (window as any).__houseScene.camera.position.y);
    await expect.poll(cameraHeight).toBeGreaterThanOrEqual(0.15);
  });

  test("moves a placed garden item in both cursor modes without Shift", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop garden canvas gives the item a stable drag target");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();

    await page.locator("#category-garden").click();
    await page.locator("#garden-add-planter_box").click();
    const label = page.locator("#garden-selection-label");
    await expect(label).toBeVisible();
    await expect(label).toHaveCSS("animation-name", /selected-item-label-bob/);
    const gardenPosition = () => page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: { gardenItems: { x: number; z: number }[] } } };
      };
      const item = stage.__vueParentComponent?.setupState?.store?.gardenItems[0];
      return item ? { x: item.x, z: item.z } : null;
    });
    for (const mode of ["orbit", "pan"] as const) {
      if (mode === "pan") await page.locator("#btn-tool-cursor-mode").click();
      const before = await gardenPosition();
      expect(before).not.toBeNull();
      const canvas = await page.locator("canvas").first().boundingBox();
      const style = await label.getAttribute("style");
      expect(canvas).not.toBeNull();
      expect(style).not.toBeNull();
      const x = canvas!.x + Number(style!.match(/left: ([\d.]+)px/)?.[1]);
      const y = canvas!.y + Number(style!.match(/top: ([\d.]+)px/)?.[1]) + 75;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (mode === "orbit" ? -100 : 100), y - 20, { steps: 10 });
      await page.mouse.up();
      await expect.poll(gardenPosition).not.toEqual(before);
      if (mode === "orbit") await expect.poll(() => label.getAttribute("style")).not.toBe(style);
    }
  });

  for (const view of ["interior", "loft"] as const) {
    for (const cursor of ["orbit", "pan"] as const) {
      test(`drags a ${view} room with the ${cursor} cursor`, async ({ page, isMobile }) => {
        test.skip(isMobile, "The desktop room has a stable canvas drag target");
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.evaluate(() => {
          localStorage.setItem("builder.onboarding", "seen");
          localStorage.setItem("builder.cookies.consent", "essential");
          localStorage.setItem("builder.sound.consent", "denied");
        });
        await page.reload();
        const moodClose = page.locator("#btn-mood-close");
        if (await moodClose.isVisible()) await moodClose.click();
        await page.evaluate((targetView) => {
          const stage = document.querySelector("#house-stage") as HTMLElement & {
            __vueParentComponent?: { setupState?: { store?: {
              selectLoft: (id: string) => void;
              selectCategory: (category: string) => void;
              placedRooms: Record<string, unknown>;
              commitRooms: () => void;
            } } };
          };
          const store = stage.__vueParentComponent?.setupState?.store;
          if (!store) throw new Error("Builder store unavailable");
          if (targetView === "loft") store.selectLoft("sleeping");
          store.selectCategory(targetView);
          store.placedRooms.bedroom_1 = {
            type: "bedroom", w: targetView === "loft" ? 1.5 : 2,
            d: targetView === "loft" ? 1.5 : 2,
            x: -1, z: 0, y: targetView === "loft" ? 2.8 : 0.3,
            wallsVisible: true
          };
          store.commitRooms();
        }, view);
        if (cursor === "pan") await page.locator("#btn-tool-cursor-mode").click();
        await page.waitForTimeout(1700);

        const roomPosition = () => page.evaluate(() => {
          const stage = document.querySelector("#house-stage") as HTMLElement & {
            __vueParentComponent?: { setupState?: { store?: {
              placedRooms: Record<string, { x: number; z: number }>;
              isDragging: boolean;
            } } };
          };
          const store = stage.__vueParentComponent?.setupState?.store;
          const room = store?.placedRooms.bedroom_1;
          return room ? { x: room.x, z: room.z, dragging: store?.isDragging } : null;
        });
        const before = await roomPosition();
        expect(before).not.toBeNull();
        const start = view === "loft" ? { x: 550, y: 210 } : { x: 540, y: 500 };
        const end = view === "loft" ? { x: 550, y: 290 } : { x: 600, y: 540 };
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await expect.poll(async () => (await roomPosition())?.dragging).toBe(true);
        await page.mouse.move(end.x, end.y, { steps: 10 });
        await page.mouse.up();
        await expect.poll(async () => {
          const room = await roomPosition();
          return room && { x: room.x, z: room.z };
        }).not.toEqual({ x: before!.x, z: before!.z });
      });
    }
  }

  for (const cursor of ["orbit", "pan"] as const) {
    test(`drags staged furniture with the ${cursor} cursor`, async ({ page, isMobile }) => {
      test.skip(isMobile, "The desktop table has a stable canvas drag target");
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate(() => {
        localStorage.setItem("builder.onboarding", "seen");
        localStorage.setItem("builder.cookies.consent", "essential");
        localStorage.setItem("builder.sound.consent", "denied");
      });
      await page.reload();
      const moodClose = page.locator("#btn-mood-close");
      if (await moodClose.isVisible()) await moodClose.click();
      await page.locator("#toggle-insida").click();
      if (cursor === "pan") await page.locator("#btn-tool-cursor-mode").click();
      await page.waitForTimeout(1700);
      await page.mouse.move(900, 450);
      await page.mouse.down();
      const furnitureState = () => page.evaluate(() => {
        const stage = document.querySelector("#house-stage") as HTMLElement & {
          __vueParentComponent?: { setupState?: { store?: {
            isDragging: boolean;
            furnitureOverrides: Record<string, { x: number; z: number }>;
          } } };
        };
        const store = stage.__vueParentComponent?.setupState?.store;
        return { dragging: store?.isDragging, table: store?.furnitureOverrides.living_table ?? null };
      });
      await expect.poll(async () => (await furnitureState()).dragging).toBe(true);
      await page.mouse.move(850, 500, { steps: 10 });
      await page.mouse.up();
      await expect.poll(async () => (await furnitureState()).table).not.toBeNull();
    });
  }

  test("lists staged furniture with selection, rotation, removal, and an undoable restore", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#toggle-insida").click();
    await page.locator("#category-interior").click();
    await page.locator("#interior-tab-furniture").click();

    const sofa = page.locator("#interior-furniture-living_sofa");
    const selectedLabel = page.locator("#interior-furniture-selection-label");
    await expect(sofa).toBeVisible();
    await sofa.click();
    await expect(sofa).toHaveAttribute("aria-pressed", "true");
    await expect(selectedLabel).toBeVisible();
    await expect(selectedLabel).toHaveCSS("animation-name", /selected-item-label-bob/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(selectedLabel).toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "no-preference" });

    const sofaYaw = () => page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: { interiorFurnitureItems: { id: string; yaw: number }[] } } };
      };
      return stage.__vueParentComponent?.setupState?.store?.interiorFurnitureItems.find((item) => item.id === "living_sofa")?.yaw ?? null;
    });
    const before = await sofaYaw();
    expect(before).not.toBeNull();
    await page.locator("#interior-furniture-rotate-living_sofa").click();
    await expect.poll(sofaYaw).not.toBe(before);

    await page.locator("#interior-furniture-remove-living_sofa").click();
    await expect(sofa).toHaveCount(0);
    await expect(selectedLabel).toHaveCount(0);
    await page.locator("#btn-tool-undo").click();
    await expect(sofa).toBeVisible();
  });

  test("lists movable bathroom fixtures under Bathroom with rotation, removal, and undo", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#category-interior").click();
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          dimensions: { width: number; depth: number };
          placedRooms: Record<string, unknown>;
          commitRooms: () => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      const w = 2.2;
      const d = 2.2;
      store.placedRooms["e2e-bathroom"] = {
        type: "bathroom",
        w,
        d,
        x: -store.dimensions.width / 2000 + 0.17 + w / 2,
        y: 0.3,
        z: -store.dimensions.depth / 2000 + 0.17 + d / 2,
        wallsVisible: true,
        doorSide: "right"
      };
      store.commitRooms();
    });
    await page.locator("#interior-tab-furniture").click();

    const bathroomGroup = page.locator("#interior-furniture-group-bathroom");
    const shower = page.locator('[id="interior-furniture-bathroom:e2e-bathroom:shower"]');
    const towelHeater = page.locator('[id="interior-furniture-bathroom:e2e-bathroom:towel-heater"]');
    const saunaDoor = page.locator('[id="interior-furniture-bathroom:e2e-bathroom:sauna-door"]');
    const fixtures = () => page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          interiorFurnitureItems: { id: string; category: string; yaw: number }[];
        } } };
      };
      return stage.__vueParentComponent?.setupState?.store?.interiorFurnitureItems
        .filter((item) => item.category === "bathroom") ?? [];
    });

    await expect(bathroomGroup).toBeVisible();
    await expect.poll(async () => (await fixtures()).length).toBe(5);
    await expect(shower).toBeVisible();
    await expect(towelHeater).toBeVisible();
    await expect(saunaDoor).toBeVisible();
    await expect(page.locator('[id="interior-furniture-rotate-bathroom:e2e-bathroom:towel-heater"]')).toBeVisible();
    await expect(page.locator('[id="interior-furniture-remove-bathroom:e2e-bathroom:sauna-door"]')).toBeVisible();
    const shellWallOpenings = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const room = scene?.interiorGroup?.children.find((child: any) => child.userData.roomId === "e2e-bathroom");
      if (!room) return null;
      const partitions: Record<string, number> = {};
      room.traverse((child: any) => {
        const side = child.userData.partition;
        if (typeof side === "string") partitions[side] = (partitions[side] ?? 0) + 1;
      });
      return {
        saunaWall: room.userData.bathroomSaunaDoorWall,
        openSides: room.userData.openSides,
        partitions
      };
    });
    expect(shellWallOpenings?.saunaWall).toBe("back");
    expect(shellWallOpenings?.openSides.back).toBe(true);
    expect(shellWallOpenings?.partitions.back).toBeGreaterThanOrEqual(3);
    expect(shellWallOpenings?.partitions.left).toBeGreaterThan(0);
    const bathroomLayout = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const room = scene?.interiorGroup?.children.find((child: any) => child.userData.roomId === "e2e-bathroom");
      if (!room) return null;
      return Object.fromEntries(
        room.children
          .filter((child: any) => child.userData.bathroomFixtureTemplate)
          .map((child: any) => [child.userData.bathroomFixtureType, child.position.toArray()])
      );
    });
    expect(bathroomLayout?.shower[0]).toBeLessThan(-0.4);
    expect(bathroomLayout?.["towel-heater"]?.[2]).toBeLessThan(-0.4);
    expect(bathroomLayout?.vanity[0]).toBeGreaterThan(0.15);
    expect(bathroomLayout?.toilet[0]).toBeGreaterThan(0.5);
    await shower.click();
    await expect(shower).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#interior-furniture-selection-label")).toBeVisible();

    const showerYaw = () => fixtures().then((items) => items.find((item) => item.id === "bathroom:e2e-bathroom:shower")?.yaw ?? null);
    const before = await showerYaw();
    expect(before).not.toBeNull();
    await page.locator('[id="interior-furniture-rotate-bathroom:e2e-bathroom:shower"]').click();
    await expect.poll(showerYaw).not.toBe(before);

    await page.locator('[id="interior-furniture-remove-bathroom:e2e-bathroom:shower"]').click();
    await expect(shower).toHaveCount(0);
    await expect.poll(async () => (await fixtures()).length).toBe(4);
    await page.locator("#btn-tool-undo").click();
    await expect(shower).toBeVisible();
    await expect.poll(async () => (await fixtures()).length).toBe(5);

    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          dimensions: { width: number; depth: number };
          placedRooms: Record<string, unknown>;
          commitRooms: () => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      const w = 2.2;
      const d = 2.2;
      store.placedRooms["e2e-bathroom"] = {
        type: "bathroom",
        w,
        d,
        x: store.dimensions.width / 2000 - 0.17 - w / 2,
        y: 0.3,
        z: -store.dimensions.depth / 2000 + 0.17 + d / 2,
        wallsVisible: true,
        doorSide: "front"
      };
      store.commitRooms();
    });
    const saunaDoorAlignment = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const room = scene?.interiorGroup?.children.find((child: any) => child.userData.roomId === "e2e-bathroom");
      const door = room?.children.find((child: any) =>
        child.userData.bathroomFixtureTemplate && child.userData.bathroomFixtureType === "sauna-door"
      );
      const stagedDoors = scene?.walkthroughFurniture?.children.filter((child: any) =>
        child.userData.furnitureId === "bathroom:e2e-bathroom:sauna-door"
      );
      return {
        wall: room?.userData.bathroomSaunaDoorWall,
        openSides: room?.userData.openSides,
        doorZ: door?.position.z,
        doorCount: stagedDoors?.length
      };
    });
    expect(saunaDoorAlignment?.wall).toBe("right");
    expect(saunaDoorAlignment?.openSides.right).toBe(true);
    expect(saunaDoorAlignment?.openSides.back).toBe(true);
    expect(saunaDoorAlignment?.doorZ).toBeCloseTo(-0.05);
    expect(saunaDoorAlignment?.doorCount).toBe(1);
  });

  test("adds, rotates, and removes the modern armchair in the interior", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop furniture panel gives the chair a stable selection target");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#category-interior").click();
    await page.locator("#interior-tab-furniture").click();
    await page.locator("#interior-add-modern-armchair").click();
    const chair = page.locator('[id^="interior-furniture-modern_armchair_"]').first();
    await expect(chair).toBeVisible();
    const state = () => page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & { __vueParentComponent?: { setupState?: { store?: {
        exportHouse: () => { placedInteriorFurniture: { id: string }[]; furnitureOverrides: Record<string, { yaw: number }> };
      } } } };
      return stage.__vueParentComponent?.setupState?.store?.exportHouse();
    });
    const id = (await state())!.placedInteriorFurniture[0].id;
    await expect.poll(() => page.evaluate((chairId) => !!(window as any).__houseScene?.walkthroughFurniture?.children.find((item: any) => item.userData.furnitureId === chairId), id)).toBe(true);
    await page.locator(`[id="interior-furniture-rotate-${id}"]`).click();
    await expect.poll(async () => (await state())?.furnitureOverrides[id]?.yaw).toBeCloseTo(Math.PI / 4, 2);
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & { __vueParentComponent?: { setupState?: { store?: {
        exportHouse: () => unknown;
        importHouse: (snapshot: unknown) => void;
      } } } };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      store.importHouse(JSON.parse(JSON.stringify(store.exportHouse())));
    });
    await expect.poll(async () => (await state())?.placedInteriorFurniture[0]?.id).toBe(id);
    await page.locator(`[id="interior-furniture-remove-${id}"]`).click();
    await expect(chair).toHaveCount(0);
    await expect.poll(async () => (await state())?.placedInteriorFurniture.length).toBe(0);
  });

  test("keeps one opening glass door at a connected sauna", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop walkthrough exposes the connected door rig");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          exportHouse: () => any;
          importHouse: (snapshot: unknown) => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      const snapshot = store.exportHouse();
      snapshot.wallSlots["back-1"] = { ...snapshot.wallSlots["back-1"], type: "door", itemId: "BASTUDORR" };
      snapshot.terraces = [{ side: "back", depth: 2, span: "door", roof: false, building: "sauna" }];
      snapshot.placedRooms = {};
      store.importHouse(snapshot);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__houseScene?.saunaDoors?.size)).toBe(1);
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          exportHouse: () => any;
          importHouse: (snapshot: unknown) => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      const scene = (window as any).__houseScene;
      if (!store || !scene) throw new Error("Builder scene unavailable");
      const rig = scene.doorRigs.get("back-1");
      if (!rig) throw new Error("Connected sauna door unavailable");
      rig.parent.updateWorldMatrix(true, false);
      const hostPosition = rig.localCenter.clone().applyMatrix4(rig.parent.matrixWorld);
      scene.houseGroup.worldToLocal(hostPosition);
      const snapshot = store.exportHouse();
      snapshot.placedRooms = {
        "linked-bathroom": {
          type: "bathroom",
          w: 2,
          d: 2,
          x: hostPosition.x,
          y: 0.3,
          z: -1.3,
          wallsVisible: true,
          doorSide: "right"
        }
      };
      store.importHouse(snapshot);
    });
    const linked = () => page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const rig = scene.doorRigs.get("back-1");
      const entry = scene.saunaDoors.get("back-1");
      const bathroom = scene.interiorGroup.children.find((child: any) => child.userData.roomId === "linked-bathroom");
      const hostDoorPanel = scene.wallsGroup.children.find((child: any) => child.userData.slotId === "back-1");
      rig?.parent.updateWorldMatrix(true, false);
      const hostPosition = rig?.localCenter.clone().applyMatrix4(rig.parent.matrixWorld);
      if (hostPosition) scene.houseGroup.worldToLocal(hostPosition);
      const saunaHeader = bathroom?.children.find((child: any) =>
        child.userData.partition === "back"
        && child.geometry?.parameters?.height < 0.4
        && Math.abs(child.geometry?.parameters?.width - rig?.doorWidth) < 0.01
      );
      return {
        visibleLeaves: rig?.pivot.children.filter((child: any) => child.visible).length,
        glassLeaves: rig?.pivot.children.filter((child: any) => child.visible && child.userData.connectedSaunaDoorLeaf).length,
        visibleDoorCasings: hostDoorPanel?.children.filter((child: any) =>
          child.userData.connectedSaunaDoorCasing && child.visible
        ).length ?? 0,
        cabinLeaf: entry?.saunaDoorGroup?.visible ?? false,
        bathroomLeaves: scene.walkthroughFurniture.children.filter((child: any) => String(child.userData.furnitureId).endsWith(":sauna-door")).length,
        bathroomSaunaSlotId: bathroom?.userData.bathroomSaunaDoorSlotId,
        bathroomOpeningCenter: bathroom?.userData.bathroomSaunaDoorCenter,
        hostOpeningCenter: hostPosition ? hostPosition.x - bathroom.position.x : undefined,
        hostDoorWidth: rig?.doorWidth,
        partitionHeaderCenter: saunaHeader?.position.x,
        partitionHeaderWidth: saunaHeader?.geometry?.parameters?.width,
        openAmount: entry?.openAmount ?? 0,
        leafAngle: rig?.pivot.rotation.y ?? 0
      };
    });
    await expect.poll(async () => (await linked()).glassLeaves).toBe(1);
    const alignment = await linked();
    expect(alignment).toMatchObject({
      visibleLeaves: 1,
      glassLeaves: 1,
      visibleDoorCasings: 0,
      cabinLeaf: false,
      bathroomLeaves: 0
    });
    expect(alignment.bathroomSaunaSlotId).toBe("back-1");
    if (
      typeof alignment.bathroomOpeningCenter !== "number"
      || typeof alignment.hostOpeningCenter !== "number"
      || typeof alignment.partitionHeaderCenter !== "number"
      || typeof alignment.partitionHeaderWidth !== "number"
      || typeof alignment.hostDoorWidth !== "number"
    ) throw new Error("Connected sauna doorway alignment was not rendered");
    expect(alignment.bathroomOpeningCenter).toBeCloseTo(alignment.hostOpeningCenter, 5);
    expect(alignment.partitionHeaderCenter).toBeCloseTo(alignment.hostOpeningCenter, 5);
    expect(alignment.partitionHeaderWidth).toBeCloseTo(alignment.hostDoorWidth, 5);

    const doorClick = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const rig = scene.doorRigs.get("back-1");
      const glassLeaf = rig?.pivot.children.find((child: any) => child.userData.connectedSaunaDoorLeaf);
      if (!rig || !glassLeaf) throw new Error("Connected sauna glass door unavailable");
      let targetMesh: any;
      glassLeaf.traverse((child: any) => {
        if (!targetMesh && child.isMesh) targetMesh = child;
      });
      if (!targetMesh) throw new Error("Connected sauna glass door has no interactive mesh");

      scene.startDoorWalkthrough("back-1");
      scene.walkthrough.paused = true;
      scene.walkthrough.enteredInterior = true;
      rig.parent.updateWorldMatrix(true, true);
      const target = targetMesh.getWorldPosition(targetMesh.position.clone().set(0, 0, 0));
      scene.camera.position.set(target.x, target.y, target.z + 1);
      scene.controls.target.copy(target);
      scene.camera.lookAt(target);
      scene.controls.update();
      scene.camera.updateMatrixWorld(true);

      const projected = target.project(scene.camera);
      const rect = scene.container.getBoundingClientRect();
      const x = rect.left + ((projected.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - projected.y) / 2) * rect.height;
      return { x, y, slotId: scene.doorSlotAt(x, y) };
    });
    expect(doorClick.slotId).toBe("back-1");
    await page.mouse.click(doorClick.x, doorClick.y);
    await expect.poll(async () => (await linked()).openAmount).toBeGreaterThan(0.8);
    const traversal = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const rig = scene.doorRigs.get("back-1");
      const doorPosition = rig.localCenter.clone().applyMatrix4(rig.parent.matrixWorld);
      const startZ = scene.camera.position.z;
      const startX = scene.camera.position.x;
      scene.navKeys.add("ArrowUp");
      for (let step = 0; step < 40; step += 1) {
        scene.lastNavStepNow = performance.now() - 50;
        scene.stepWalkthroughKeyboard();
      }
      scene.navKeys.delete("ArrowUp");
      return {
        doorX: doorPosition.x,
        doorZ: doorPosition.z,
        startX,
        endX: scene.camera.position.x,
        startZ,
        endZ: scene.camera.position.z,
        leafAngle: rig.pivot.rotation.y
      };
    });
    expect(traversal.leafAngle).toBeGreaterThan(0);
    expect(traversal.endZ, JSON.stringify(traversal)).toBeLessThan(traversal.doorZ - 0.4);
  });

  test("opens the sauna yard door and walks onto the hot tub terrace", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop walkthrough exposes the sauna yard door");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          exportHouse: () => any;
          importHouse: (snapshot: unknown) => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      const snapshot = store.exportHouse();
      snapshot.wallSlots["back-1"] = { ...snapshot.wallSlots["back-1"], type: "door", itemId: "BASTUDORR" };
      snapshot.terraces = [{ side: "back", depth: 5, span: "full", roof: false,
        building: "sauna", buildingPlacement: "left", hotTub: true }];
      snapshot.placedRooms = {};
      store.importHouse(snapshot);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__houseScene?.terraceWalks?.[0]?.yardDoorMeshes?.length)).toBeGreaterThan(0);
    const click = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const terrace = scene.terraceWalks[0];
      const leaf = terrace.yardDoorMeshes.find((mesh: any) => mesh.userData.saunaDoorLeaf);
      if (!leaf) throw new Error("Sauna yard door leaf unavailable");
      scene.startDoorWalkthrough("back-1");
      scene.walkthrough.paused = true;
      scene.walkthrough.enteredInterior = true;
      const sauna = scene.saunaDoors.get("back-1");
      sauna.openAmount = 0.92;
      sauna.targetOpen = 0.92;
      scene.applyDoorOpen("back-1", 0.92);
      leaf.updateWorldMatrix(true, false);
      const target = leaf.getWorldPosition(leaf.position.clone().set(0, 0, 0));
      scene.camera.position.set(target.x, target.y, target.z + 0.8);
      scene.controls.target.copy(target);
      scene.camera.lookAt(target);
      scene.controls.update();
      scene.camera.updateMatrixWorld(true);
      const projected = target.project(scene.camera);
      const rect = scene.container.getBoundingClientRect();
      return {
        x: rect.left + ((projected.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - projected.y) / 2) * rect.height,
        startZ: scene.camera.position.z
      };
    });
    await page.mouse.click(click.x, click.y);
    await expect.poll(() => page.evaluate(() => (window as any).__houseScene.terraceWalks[0].yardDoorOpen)).toBeGreaterThan(0.8);
    expect(await page.evaluate(() => (window as any).__houseScene.terraceWalks[0].yardDoor.rotation.y)).toBeGreaterThan(1);
    const walk = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const terrace = scene.terraceWalks[0];
      const startZ = scene.camera.position.z;
      scene.navKeys.add("ArrowUp");
      for (let step = 0; step < 40; step += 1) {
        scene.lastNavStepNow = performance.now() - 50;
        scene.stepWalkthroughKeyboard();
      }
      scene.navKeys.delete("ArrowUp");
      return {
        startZ,
        endZ: scene.camera.position.z,
        deckMinZ: terrace.deckZone.minZ,
        deckMaxZ: terrace.deckZone.maxZ,
        tubDistance: Math.hypot(scene.camera.position.x - terrace.hotTub.x,
          scene.camera.position.z - terrace.hotTub.z),
        tubRadius: terrace.hotTub.radius
      };
    });
    expect(walk.endZ, JSON.stringify(walk)).toBeLessThan(walk.deckMaxZ - 0.3);
    expect(walk.endZ).toBeGreaterThanOrEqual(walk.deckMinZ);
    expect(walk.tubDistance).toBeGreaterThanOrEqual(walk.tubRadius);
    const closedDoorWalk = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const terrace = scene.terraceWalks[0];
      terrace.yardDoorOpen = 0;
      terrace.yardDoorTarget = 0;
      terrace.yardDoor.rotation.y = 0;
      scene.navKeys.add("ArrowDown");
      scene.lastNavStepNow = performance.now() - 50;
      scene.stepWalkthroughKeyboard();
      scene.navKeys.delete("ArrowDown");
      return { z: scene.camera.position.z, deckMaxZ: terrace.deckZone.maxZ };
    });
    expect(closedDoorWalk.z).toBeLessThan(closedDoorWalk.deckMaxZ);
    const deckPick = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const terrace = scene.terraceWalks[0];
      const point = scene.camera.position.clone().set(
        (terrace.deckZone.minX + terrace.deckZone.maxX) / 2,
        terrace.floorY + 0.006,
        terrace.deckZone.minZ + 0.4
      );
      scene.camera.position.set(point.x, point.y + 1.5, point.z + 0.8);
      scene.camera.lookAt(point);
      scene.camera.updateMatrixWorld(true);
      const rect = scene.container.getBoundingClientRect();
      return {
        picked: scene.walkablePointAt(rect.left + rect.width / 2, rect.top + rect.height / 2),
        point: { x: point.x, y: point.y, z: point.z },
        zone: terrace.deckZone,
        tub: terrace.hotTub
      };
    });
    expect(deckPick.picked?.inTerrace, JSON.stringify(deckPick)).toBe(true);
    const returnClick = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const terrace = scene.terraceWalks[0];
      const leaf = terrace.yardDoorMeshes.find((mesh: any) => mesh.userData.saunaDoorLeaf);
      leaf.updateWorldMatrix(true, false);
      const target = leaf.getWorldPosition(scene.camera.position.clone().set(0, 0, 0));
      scene.camera.position.set(target.x, target.y, target.z - 0.8);
      scene.controls.target.copy(target);
      scene.camera.lookAt(target);
      scene.controls.update();
      scene.camera.updateMatrixWorld(true);
      const doorZ = target.z;
      const projected = target.project(scene.camera);
      const rect = scene.container.getBoundingClientRect();
      return {
        x: rect.left + ((projected.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - projected.y) / 2) * rect.height,
        doorZ
      };
    });
    await page.mouse.click(returnClick.x, returnClick.y);
    await expect.poll(() => page.evaluate(() => {
      const scene = (window as any).__houseScene;
      return { open: scene.terraceWalks[0].yardDoorOpen, target: scene.terraceWalks[0].yardDoorTarget };
    })).toMatchObject({ open: expect.any(Number), target: 0.92 });
    const reopened = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      for (let step = 0; step < 25; step += 1) {
        scene.terraceWalks[0].lastDoorStepNow = performance.now() - 50;
        scene.stepTerraceDoors();
      }
      return scene.terraceWalks[0].yardDoorOpen;
    });
    expect(reopened).toBeGreaterThan(0.8);
    const returnWalk = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      scene.navKeys.add("ArrowUp");
      for (let step = 0; step < 20; step += 1) {
        scene.lastNavStepNow = performance.now() - 50;
        scene.stepWalkthroughKeyboard();
      }
      scene.navKeys.delete("ArrowUp");
      return { x: scene.camera.position.x, z: scene.camera.position.z };
    });
    expect(returnWalk.z).toBeGreaterThan(returnClick.doorZ + 0.2);
  });

  test("switches a terrace between solid roof and open pergola", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop terrace panel exposes the roof choices");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#category-extras").click();
    await page.locator("#btn-add-terrace").click();
    const pergola = page.locator("#terrace-front-roof-pergola");
    await pergola.click();
    await expect(pergola).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.evaluate(() => !!(window as any).__houseScene?.houseGroup?.getObjectByName("terrace_pergola"))).toBe(true);
    await page.locator("#terrace-front-roof").click();
    await expect(pergola).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => page.evaluate(() => !!(window as any).__houseScene?.houseGroup?.getObjectByName("terrace_pergola"))).toBe(false);
  });

  test("flickers the wood burner flame and local glow", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop interior exposes the hearth controls");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#category-interior").click();
    await page.locator("#interior-add-wood-burner").click();
    const samples = await page.evaluate(() => {
      const scene = (window as any).__houseScene;
      const burner = scene.hearthGroup.children.find((item: any) => item.userData.interiorItemType === "wood_burner");
      const flame = burner.getObjectByName("wood_burner_flame");
      const light = burner.getObjectByName("wood_burner_fire_light");
      scene.stepWoodBurnerFire(1000);
      const first = { flame: flame.scale.y, light: light.intensity };
      scene.stepWoodBurnerFire(1250);
      return { first, second: { flame: flame.scale.y, light: light.intensity }, castsShadows: light.castShadow };
    });
    expect(samples.second.flame).not.toBe(samples.first.flame);
    expect(samples.second.light).not.toBe(samples.first.light);
    expect(samples.castsShadows).toBe(false);
  });

  test("places and moves the original chimney stack and wood burner", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop floor plan gives both items stable drag targets");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
      localStorage.setItem("builder_has_orbited", "1");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();
    await page.locator("#category-interior").click();
    await page.locator("#interior-add-chimney-stack").click();
    await page.locator("#interior-add-wood-burner").click();
    await page.locator("#btn-tool-cursor-mode").click();
    const items = () => page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          exportHouse: () => { hearthItems: { type: string; x: number; z: number; widthM?: number; heightMode?: string; customHeightM?: number; flueExit?: string }[] };
        } } };
      };
      return stage.__vueParentComponent?.setupState?.store?.exportHouse().hearthItems ?? [];
    });
    await expect.poll(async () => (await items()).length).toBe(2);
    const width = page.locator('[id^="hearth-width-"]').first();
    await width.fill("0.8");
    await width.press("Tab");
    await expect.poll(async () => (await items())[0]?.widthM).toBe(0.8);
    await page.locator('[id^="hearth-height-mode-"]').selectOption('custom');
    await page.locator('[id^="hearth-custom-height-"]').fill('3.2');
    await page.locator('[id^="hearth-custom-height-"]').press('Tab');
    await page.locator('[id^="hearth-flue-exit-"]').selectOption('wall');
    await expect.poll(async () => (await items())[0]?.customHeightM).toBe(3.2);
    await expect.poll(async () => (await items())[0]?.flueExit).toBe('wall');
    await page.waitForTimeout(1200);

    const hearthScreenPoint = (index: number, heightM: number) => page.evaluate(({ index, heightM }) => {
      const scene = (window as any).__houseScene;
      const model = scene.hearthGroup.children[index];
      const point = model.position.clone().setY(0.3 + heightM).project(scene.camera);
      const rect = scene.container.getBoundingClientRect();
      return { x: rect.left + (point.x + 1) * rect.width / 2, y: rect.top + (1 - point.y) * rect.height / 2 };
    }, { index, heightM });

    const before = await items();
    const stackPoint = await hearthScreenPoint(0, 3.3);
    await page.mouse.move(stackPoint.x, stackPoint.y);
    await page.mouse.down();
    await page.mouse.move(stackPoint.x - 50, stackPoint.y + 35, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await items())[0]?.x).not.toBe(before[0].x);

    const burnerPoint = await hearthScreenPoint(1, 0.98);
    await page.mouse.move(burnerPoint.x, burnerPoint.y);
    await page.mouse.down();
    await page.mouse.move(burnerPoint.x + 40, burnerPoint.y + 40, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await items())[1]?.x).not.toBe(before[1].x);

    const saved = await items();
    await page.evaluate(() => {
      const stage = document.querySelector("#house-stage") as HTMLElement & {
        __vueParentComponent?: { setupState?: { store?: {
          exportHouse: () => unknown;
          importHouse: (snapshot: unknown) => void;
        } } };
      };
      const store = stage.__vueParentComponent?.setupState?.store;
      if (!store) throw new Error("Builder store unavailable");
      store.importHouse(JSON.parse(JSON.stringify(store.exportHouse())));
    });
    await expect.poll(items).toEqual(saved);
  });

  test("supports material selection with Wood as default in the first right panel", async ({ page }) => {
    // Ensure size category (first panel) is open
    await page.locator("#category-size").click();
    await page.locator("#size-tab-facade").click();
    await expect(page.locator("text=Fasadmaterial & Panel")).toBeVisible();

    // Wood is default material, on the facade tab
    const woodBtn = page.locator("#material-wood");
    await expect(woodBtn).toBeVisible();
    await expect(page.locator("text=Vald: Obehandlad Gran")).toBeVisible();

    // Select Faluröd on the colour tab
    await page.locator("#size-tab-colour").click();
    const falurodBtn = page.locator("#material-falurod");
    await falurodBtn.scrollIntoViewIfNeeded();
    await falurodBtn.click();
    await expect(page.locator("text=Vald: Falu Rödfärg")).toBeVisible();
  });

  test("provides lower-left floating toolset with zoom, measure, and undo/redo", async ({ page }) => {
    // Toolset buttons
    const zoomInBtn = page.locator("#btn-tool-zoom-in");
    const zoomOutBtn = page.locator("#btn-tool-zoom-out");
    const measureBtn = page.locator("#btn-tool-measure");
    const undoBtn = page.locator("#btn-tool-undo");
    const redoBtn = page.locator("#btn-tool-redo");
    const notesBtn = page.locator("#btn-tool-notes");
    const notesTray = page.locator("#note-tools");
    const moodBtn = notesTray.locator("#btn-tool-mood");

    await expect(zoomInBtn).toBeVisible();
    await expect(zoomOutBtn).toBeVisible();
    await expect(measureBtn).toBeVisible();
    await expect(undoBtn).toBeVisible();
    await expect(redoBtn).toBeVisible();

    // Click zoom in and out
    await zoomInBtn.click();
    await zoomOutBtn.click();

    // Toggle measurements
    await measureBtn.click();
    await measureBtn.click();

    // Mood board belongs to the Notes tray rather than taking its own toolbar slot.
    await expect(page.locator("#btn-tool-mood")).toHaveCount(1);
    await expect(notesTray).toHaveAttribute("aria-hidden", "true");
    await notesBtn.click();
    await expect(notesTray).toHaveAttribute("aria-hidden", "false");
    await moodBtn.click();
    await expect(moodBtn).toHaveAttribute("aria-pressed", "true");
    await page.locator("#btn-mood-close").click();
    await expect(moodBtn).toHaveAttribute("aria-pressed", "false");
  });

  test("starts and exits the walkthrough from fullscreen", async ({ page, isMobile }) => {
    test.skip(isMobile, "The fullscreen toolbar is desktop-only");
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.cookies.consent", "essential");
      localStorage.setItem("builder.sound.consent", "denied");
    });
    await page.reload();
    const moodClose = page.locator("#btn-mood-close");
    if (await moodClose.isVisible()) await moodClose.click();

    await page.locator("#btn-tool-cursor-mode").click();
    await page.locator("#btn-tool-fullscreen").click();
    const walkthroughButton = page.locator("#btn-tool-walkthrough-fullscreen");
    await expect(walkthroughButton).toBeVisible();
    await walkthroughButton.click();
    await expect(page.locator("#door-walkthrough-hud")).toBeVisible();
    await page.locator("#btn-walkthrough-exit").click();
    await expect(walkthroughButton).toBeVisible();
    await expect(page.locator("#btn-tool-cursor-mode")).toHaveAttribute("aria-pressed", "true");
  });

  test("opens AI concierge from the toolbar instead of the configuration panel", async ({ page }) => {
    const conciergeButton = page.locator("#btn-tool-ai-concierge");
    const conciergePanel = page.locator("#ai-concierge-panel");

    await expect(conciergeButton).toBeVisible();
    await expect(page.locator("#house-import")).toHaveCount(0);

    await conciergeButton.click();
    await expect(conciergeButton).toHaveAttribute("aria-expanded", "true");
    await expect(conciergePanel).toBeVisible();
    await expect(conciergePanel.locator("#house-import")).toBeVisible();

    await page.locator("#btn-close-ai-concierge").click();
    await expect(conciergePanel).toHaveCount(0);
  });

  test("places the configured 3D house into an uploaded site photo", async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.sound.consent", "denied");
      localStorage.setItem("builder.cookies.consent", "essential");
    });
    await page.reload();

    let requestBody: {
      scene?: { mode?: string; placement?: { x?: number; y?: number }; houseWidthPercent?: number; facing?: string };
      images?: unknown[];
      facts?: string;
    } | null = null;
    await page.route("**/api/render", async (route) => {
      requestBody = route.request().postDataJSON();
      await route.fulfill({
        json: { image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XxQYVwAAAABJRU5ErkJggg==" }
      });
    });

    await page.locator("#btn-tool-ai-concierge").evaluate((button: HTMLButtonElement) => button.click());
    await page.locator("#import-site-photos").setInputFiles("public/homes/home-29-9m2.webp");
    await expect(page.locator("#site-placement-photo")).toBeVisible();
    await page.locator("#site-facing-back").click();
    await page.locator("#import-site-render").click();

    await expect(page.locator("#site-picture-result")).toBeVisible({ timeout: 30_000 });
    const body = requestBody as {
      scene?: { mode?: string; placement?: { x?: number; y?: number }; houseWidthPercent?: number; facing?: string };
      images?: unknown[];
      facts?: string;
    } | null;
    expect(body?.scene?.mode).toBe("site");
    expect(body?.images).toHaveLength(4);
    expect(body?.images?.[0]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.images?.[1]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.images?.[2]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.images?.[3]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.facts).toContain("6040 × 4950 × 5000 mm");
    expect(body?.scene?.placement?.x).toBe(50);
    expect(body?.scene?.placement?.y).toBe(68);
    expect(body?.scene?.houseWidthPercent).toBe(55);
    expect(body?.scene?.facing).toBe("back");
  });

  test("renders only the configured 3D house without an uploaded image", async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem("builder.onboarding", "seen");
      localStorage.setItem("builder.sound.consent", "denied");
      localStorage.setItem("builder.cookies.consent", "essential");
    });
    await page.reload();

    const requestBodies: Array<{
      scene?: { mode?: string; facing?: string };
      images?: unknown[];
      facts?: string;
    }> = [];
    const renderCounts = new Map<string, number>();
    const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XxQYVwAAAABJRU5ErkJggg==";
    await page.route("**/api/render", async (route) => {
      const body = route.request().postDataJSON() as {
        scene?: { mode?: string; facing?: string };
        images?: unknown[];
        facts?: string;
      };
      requestBodies.push(body);
      const side = body.scene?.facing ?? "unknown";
      const count = (renderCounts.get(side) ?? 0) + 1;
      renderCounts.set(side, count);
      await route.fulfill({
        json: { image: `${pixel}#${side}-${count}` }
      });
    });

    await page.locator("#btn-tool-ai-concierge").evaluate((button: HTMLButtonElement) => button.click());
    await page.locator("#import-mode-house").click();
    await expect(page.locator("#true-house-render")).toBeEnabled();
    await page.locator("#true-house-facing-right").click();
    await page.locator("#true-house-render").click();

    await expect(page.locator("#true-house-result")).toBeVisible({ timeout: 30_000 });
    const rightFirst = await page.locator("#true-house-result img").getAttribute("src");
    const body = requestBodies[0];
    expect(body?.scene?.mode).toBe("house");
    expect(body?.scene?.facing).toBe("right");
    expect(body?.images).toHaveLength(2);
    expect(body?.images?.[0]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.images?.[1]).toMatch(/^data:image\/jpeg;base64,/);
    expect(body?.facts).toContain("6040 × 4950 × 5000 mm");

    await page.locator("#true-house-facing-front").click();
    await expect(page.locator("#true-house-result")).toHaveCount(0);
    await page.locator("#true-house-render").click();
    await expect(page.locator("#true-house-result")).toBeVisible({ timeout: 30_000 });
    const front = await page.locator("#true-house-result img").getAttribute("src");
    expect(front).not.toBe(rightFirst);

    await page.locator("#true-house-facing-right").click();
    await expect(page.locator("#true-house-result img")).toHaveAttribute("src", rightFirst!);
    await page.locator("#true-house-render").click();
    await expect(page.locator("#true-house-result img")).not.toHaveAttribute("src", rightFirst!);

    await page.locator("#true-house-facing-front").click();
    await expect(page.locator("#true-house-result img")).toHaveAttribute("src", front!);

    await page.locator("#import-mode-site").click();
    await page.locator("#import-mode-house").click();
    await expect(page.locator("#true-house-result img")).toHaveAttribute("src", front!);
    expect(requestBodies.map((request) => request.scene?.facing)).toEqual(["right", "front", "right"]);
  });

  test("displays 3D architectural dimension annotations", async ({ page }) => {
    await page.locator("#btn-tool-measure").click();
    await page.locator("#btn-tool-dimensions").click();
    await expect(page.locator("#dim-width")).toHaveText(/6040 mm/);
    await expect(page.locator("#dim-area")).toHaveText(/21.2 m²/);

    // Roof angle annotation (12° for pulpettak)
    await expect(page.locator("#dim-roof-angle")).toHaveText(/12°/);
  });

  test("interacts with wall slots by mouse or touch to choose doors or windows", async ({ page, isMobile }) => {
    if (isMobile) {
      const toggleMobileBtn = page.locator("#btn-toggle-mobile-sheet");
      if (await toggleMobileBtn.isVisible()) {
        await toggleMobileBtn.click();
      }
    }

    // The door/window picker stays hidden until a wall panel is selected.
    const canvas = page.locator("canvas");
    if (isMobile) {
      const bounds = await canvas.boundingBox();
      expect(bounds).not.toBeNull();
      await page.touchscreen.tap(bounds!.x + 280, bounds!.y + 320);
    } else {
      await canvas.click({ position: { x: 280, y: 320 } });
    }

    const chooseDoorBtn = page.locator("#btn-choose-door");
    const chooseWinBtn = page.locator("#btn-choose-window");

    await expect(chooseDoorBtn).toBeVisible();
    await expect(chooseWinBtn).toBeVisible();

    // Click Välj fönster switches to windows category
    await chooseWinBtn.click();
    await expect(page.locator("text=Fönsterpartier")).toBeVisible();
  });

  test("navigates through configuration categories and updates options", async ({ page }) => {
    // 1. Size Category
    await page.locator("#category-size").scrollIntoViewIfNeeded();
    await page.locator("#category-size").click();
    await expect(page.locator("text=Storlek & Grundmått")).toBeVisible();
    await expect(page.locator("#option-size-15")).toBeVisible();
    await expect(page.locator("#option-size-30")).toBeVisible();

    // 2. Roof Category
    await page.locator("#category-roof").scrollIntoViewIfNeeded();
    await page.locator("#category-roof").click();
    await expect(page.locator("text=Taktyp & Vinkel")).toBeVisible();
    await expect(page.locator("#option-sadeltak")).toBeVisible();
    await expect(page.locator("#option-pulpettak")).toBeVisible();

    // 3. Loft Category
    await page.locator("#category-loft").scrollIntoViewIfNeeded();
    await page.locator("#category-loft").click();
    await expect(page.locator("text=Loft & Rymd")).toBeVisible();
    await expect(page.locator("#option-sleeping")).toBeVisible();

    // 4. Doors Category
    await page.locator("#category-doors").scrollIntoViewIfNeeded();
    await page.locator("#category-doors").click();
    await expect(page.locator("h4:has-text('Ytterdörrar')")).toBeVisible();
    await expect(page.locator("#option-STEHAG")).toBeVisible();
    await expect(page.locator("#option-SVANSHALL")).toBeVisible();
  });

  test("updates total price dynamically when selecting options", async ({ page }) => {
    // Get initial price text
    const priceLocator = page.locator("header span.tabular-nums");
    const initialPrice = await priceLocator.textContent();
    expect(initialPrice).toContain("kr");

    // Select Sadeltak (+14 800 kr)
    await page.locator("#category-roof").scrollIntoViewIfNeeded();
    await page.locator("#category-roof").click();
    await page.locator("#option-sadeltak").scrollIntoViewIfNeeded();
    await page.locator("#option-sadeltak").click();

    // Price should have updated
    const updatedPrice = await priceLocator.textContent();
    expect(updatedPrice).not.toEqual(initialPrice);
  });

  test("AI assistant interprets suggestions and updates configurator", async ({ page }) => {
    const aiBtn = page.locator("button:has-text('Sadeltak + Sovloft')");
    await aiBtn.scrollIntoViewIfNeeded();
    await aiBtn.click();

    // Feedback confirms action
    await expect(page.locator("text=Sadeltak och sovloft aktiverat")).toBeVisible();
  });

  test("opens and displays export modal with download options", async ({ page }) => {
    const nextBtn = page.locator("#btn-next-step");
    await nextBtn.scrollIntoViewIfNeeded();
    await nextBtn.click();

    await expect(page.locator("text=Exportera Byggsatshandlingar")).toBeVisible();
    await expect(page.locator("text=2D Planritning (SVG)")).toBeVisible();
    await expect(page.locator("text=Högupplöst 3D-rendering (PNG)")).toBeVisible();

    // Close modal
    await page.locator("#btn-close-modal").click();
    await expect(page.locator("text=Exportera Byggsatshandlingar")).not.toBeVisible();
  });

  test("displays and places narrow-tall window from window catalog", async ({ page, isMobile }) => {
    const canvas = page.locator("canvas");
    if (isMobile) {
      const bounds = await canvas.boundingBox();
      expect(bounds).not.toBeNull();
      await page.touchscreen.tap(bounds!.x + 280, bounds!.y + 320);
    } else {
      await canvas.click({ position: { x: 280, y: 320 } });
    }

    const chooseWinBtn = page.locator("#btn-choose-window");
    await chooseWinBtn.click();
    await expect(page.locator("text=Fönsterpartier")).toBeVisible();

    const narrowTallBtn = page.locator("#option-narrow-tall");
    await expect(narrowTallBtn).toBeVisible();
    await expect(narrowTallBtn).toContainText("Smalhögt fönster");
    await expect(narrowTallBtn).toContainText("6×18");
    await narrowTallBtn.click();
  });
});
