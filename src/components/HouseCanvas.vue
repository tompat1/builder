<template>
  <div
    class="relative w-full h-full"
    :class="{
      'measuring-active': store.measuring,
      'painting-active': store.paintBrushActive
    }"
  >
    <div
      ref="canvasContainer"
      class="w-full h-full absolute inset-0 z-0"
      :class="{ 'cursor-crosshair': store.measuring || store.paintBrushActive }"
    ></div>

    <div
      v-if="selectedGardenItem && gardenSelection?.visible && gardenSelection.id === selectedGardenItem.id && !store.doorWalkthroughActive"
      id="garden-selection-label"
      class="selected-item-label-bob pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-full border border-white/80 bg-[#173D35]/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg"
      :style="{ left: `${gardenSelection.x}px`, top: `${gardenSelection.y}px` }"
      role="status"
    >
      <span class="flex max-w-48 items-center gap-1.5 whitespace-nowrap">
        <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF5A00]" aria-hidden="true"></span>
        <span class="truncate">{{ t(`garden.item_${selectedGardenItem.type}`) }}</span>
      </span>
      <span class="absolute left-1/2 top-full h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#173D35]" aria-hidden="true"></span>
    </div>

    <div
      v-if="selectedInteriorFurniture && furnitureSelection?.visible && furnitureSelection.id === selectedInteriorFurniture.id && !store.doorWalkthroughActive"
      id="interior-furniture-selection-label"
      class="selected-item-label-bob pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-full border border-white/80 bg-[#173D35]/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg"
      :style="{ left: `${furnitureSelection.x}px`, top: `${furnitureSelection.y}px` }"
      role="status"
    >
      <span class="flex max-w-48 items-center gap-1.5 whitespace-nowrap">
        <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF5A00]" aria-hidden="true"></span>
        <span class="truncate">{{ t(selectedInteriorFurniture.labelKey) }}</span>
      </span>
      <span class="absolute left-1/2 top-full h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#173D35]" aria-hidden="true"></span>
    </div>

    <div
      v-if="!store.doorWalkthroughActive"
      class="pointer-events-none absolute left-3 top-24 z-20 flex items-center gap-2.5 md:left-6 md:top-28"
    >
      <div
        v-if="store.viewMode === 'utsida'"
        id="compass-rose"
        class="compass-rose relative shrink-0"
        role="img"
        :aria-label="t('tools.facing')"
      >
        <span
          v-for="mark in compassMarks"
          :key="mark.id"
          class="compass-mark"
          :class="{ 'compass-north': mark.id === 'n' }"
          :style="{ transform: `translate(-50%, -50%) translate(${mark.x}px, ${mark.y}px)` }"
        >{{ mark.letter }}</span>
        <span class="compass-needle" :style="{ transform: `rotate(${compassDial}deg)` }" aria-hidden="true"></span>
        <span class="compass-hub" aria-hidden="true"></span>
      </div>

      <!-- 4-way horizontal / vertical view shift control (pans without rotating) -->
      <div
        id="view-pan-pad"
        class="view-pan-pad pointer-events-auto hidden grid-cols-3 grid-rows-3 place-items-center md:grid"
        role="group"
        :aria-label="t('tools.panViewGroup')"
      >
        <span aria-hidden="true"></span>
        <button
          id="btn-pan-up"
          type="button"
          class="view-pan-btn"
          :title="t('tools.panUp')"
          :aria-label="t('tools.panUp')"
          @click="panView(0, 1)"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
        </button>
        <span aria-hidden="true"></span>

        <button
          id="btn-pan-left"
          type="button"
          class="view-pan-btn"
          :title="t('tools.panLeft')"
          :aria-label="t('tools.panLeft')"
          @click="panView(-1, 0)"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <button
          id="btn-pan-center"
          type="button"
          class="view-pan-center"
          :title="t('tools.panCenter')"
          :aria-label="t('tools.panCenter')"
          @click="centerInViewport()"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
        </button>
        <button
          id="btn-pan-right"
          type="button"
          class="view-pan-btn"
          :title="t('tools.panRight')"
          :aria-label="t('tools.panRight')"
          @click="panView(1, 0)"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
        </button>

        <span aria-hidden="true"></span>
        <button
          id="btn-pan-down"
          type="button"
          class="view-pan-btn"
          :title="t('tools.panDown')"
          :aria-label="t('tools.panDown')"
          @click="panView(0, -1)"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <span aria-hidden="true"></span>
      </div>
    </div>

    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="fixturePowerReadout"
        id="fixture-power-readout"
        class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-full border border-slate-200/80 bg-white/95 px-3 py-1.5 text-xs font-bold tabular-nums text-slate-900 shadow-md"
        :style="{ left: `${fixturePowerReadout.x}px`, top: `${fixturePowerReadout.y - 12}px` }"
        role="status"
      >
        {{ fixturePowerReadout.label }}
      </div>
    </transition>

    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="hoveredFixture && !selectedFixture && !store.isDragging"
        id="fixture-hover-pill"
        class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-2xl border border-amber-400/35 bg-slate-950/95 px-3.5 py-2 text-white shadow-xl backdrop-blur-md"
        :style="hoveredFixtureStyle"
        role="status"
      >
        <div class="flex items-center gap-2">
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 18h6" />
              <path d="M10 22h4" />
              <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V18h6v-1.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z" />
            </svg>
          </span>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="truncate text-xs font-bold leading-tight text-white">
                {{ formatFixtureName(hoveredFixture.id, hoveredFixture.label) }}
              </span>
              <span class="whitespace-nowrap rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-amber-200">
                {{ hoveredFixture.powerLabel }}
              </span>
            </div>
            <p class="mt-0.5 whitespace-nowrap text-[11px] font-medium leading-tight text-amber-100/85">
              {{ locale === 'en' ? 'Click to edit · Drag to move' : 'Klicka för val · Dra för att flytta' }}
            </p>
          </div>
        </div>
      </div>
    </transition>

    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-if="selectedFixture"
        id="fixture-selection-toolbar"
        class="absolute left-1/2 top-28 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-2xl bg-slate-950/95 p-2 pl-3 text-white shadow-xl"
        role="toolbar"
        :aria-label="locale === 'en' ? 'Selected light controls' : 'Reglage för vald lampa'"
      >
        <div class="min-w-0 pr-1">
          <p class="truncate text-sm font-bold leading-tight">{{ formatFixtureName(selectedFixture.id, selectedFixture.label) }}</p>
          <p class="whitespace-nowrap text-[11px] leading-tight text-slate-300">
            {{ locale === 'en' ? 'Drag to move · Delete to remove' : 'Dra för att flytta · Delete för att ta bort' }}
          </p>
        </div>
        <button
          type="button"
          class="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-white/10 px-3 text-xs font-bold transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          @click="engine?.cycleSelectedFixturePower()"
        >
          {{ locale === 'en' ? 'Power' : 'Effekt' }}
        </button>
        <button
          type="button"
          class="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-red-500 px-3 text-xs font-bold text-white transition hover:bg-red-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
          @click="engine?.deleteSelectedFixture()"
        >
          {{ locale === 'en' ? 'Delete' : 'Ta bort' }}
        </button>
        <button
          type="button"
          class="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          :aria-label="locale === 'en' ? 'Deselect light' : 'Avmarkera lampa'"
          @click="engine?.clearFixtureSelection()"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </transition>

    <!-- Interior Walkthrough Dimension Pills (when toggled on) -->
    <div
      v-if="walkthroughState.active && showWalkthroughDimensions"
      id="walkthrough-interior-dimensions"
      class="pointer-events-none absolute inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      <div
        v-for="item in visibleInteriorDimensions"
        :key="item.id"
        class="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-orange-400/50 bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold tabular-nums text-white shadow-lg"
        :style="{ left: `${item.x}px`, top: `${item.y}px` }"
      >
        <span class="mr-1.5 text-orange-300">{{ interiorDimLabel(item.kind) }}</span>
        <span>{{ formatInteriorMm(item.valueMm) }}</span>
      </div>
    </div>

    <!-- Door Fly-In Interior Walkthrough HUD -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-2 scale-95"
    >
      <div
        v-if="walkthroughState.active"
        id="door-walkthrough-hud"
        class="pointer-events-auto absolute bottom-20 left-1/2 z-40 flex w-[min(94vw,480px)] -translate-x-1/2 flex-col gap-2.5 rounded-2xl border border-slate-700/60 bg-slate-950/95 px-4 py-3 text-white shadow-2xl md:bottom-7"
        role="region"
        :aria-label="t('walkthrough.title')"
      >
        <div class="flex items-center justify-between gap-2.5">
          <div class="min-w-0">
            <p class="text-[10px] font-bold uppercase tracking-wider text-orange-400">
              {{ t('walkthrough.title') }}
            </p>
            <p class="truncate text-sm font-bold leading-snug text-white">
              {{ walkthroughStageLabel }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              id="btn-walkthrough-measures"
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              :class="showWalkthroughDimensions ? 'bg-white text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'"
              :aria-pressed="showWalkthroughDimensions"
              :aria-label="t('walkthrough.measures')"
              :title="t('walkthrough.measures')"
              @click="toggleWalkthroughDimensions()"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
                <path d="m14.5 12.5 2-2" />
                <path d="m11.5 9.5 2-2" />
                <path d="m8.5 6.5 2-2" />
                <path d="m17.5 15.5 2-2" />
              </svg>
            </button>
            <button
              id="btn-walkthrough-settings"
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              :class="showWalkthroughSettings ? 'bg-white text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'"
              :aria-expanded="showWalkthroughSettings"
              :aria-label="t('walkthrough.settings')"
              :title="t('walkthrough.settings')"
              @click="showWalkthroughSettings = !showWalkthroughSettings"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
                <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
                <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
                <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
              </svg>
            </button>
            <button
              v-if="!walkthroughState.completed"
              id="btn-walkthrough-pause"
              type="button"
              class="flex h-9 items-center justify-center rounded-xl bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              @click="engine?.toggleWalkthroughPause()"
            >
              {{ walkthroughState.paused ? t('walkthrough.resume') : t('walkthrough.pause') }}
            </button>
            <button
              id="btn-walkthrough-replay"
              type="button"
              class="flex h-9 items-center justify-center rounded-xl bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              @click="engine?.replayWalkthrough()"
            >
              {{ t('walkthrough.replay') }}
            </button>
            <button
              id="btn-walkthrough-exit"
              type="button"
              class="flex h-9 items-center justify-center rounded-xl bg-[#FF5A00] px-3 text-xs font-bold text-white transition hover:bg-[#e65000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              @click="engine?.exitWalkthrough()"
            >
              {{ t('walkthrough.exit') }}
            </button>
          </div>
        </div>

        <div class="h-1 w-full overflow-hidden rounded-full bg-white/15" aria-hidden="true">
          <div
            class="h-full rounded-full bg-[#FF5A00] transition-all duration-150"
            :style="{ width: `${Math.round(walkthroughState.progress * 100)}%` }"
          ></div>
        </div>

        <!-- Tour Speed, Camera Angle (FOV), Camera Level & Zoom-Out Controls -->
        <div
          v-if="showWalkthroughSettings"
          id="door-walkthrough-settings"
          class="grid grid-cols-2 gap-2.5 border-t border-white/10 pt-2.5 text-[11px]"
        >
          <!-- Speed -->
          <div class="space-y-1">
            <span class="block font-semibold text-slate-300">{{ t('walkthrough.speed') }}</span>
            <div class="grid grid-cols-4 gap-1 rounded-xl bg-white/10 p-0.5">
              <button
                v-for="spd in [0.5, 1, 1.5, 2]"
                :key="spd"
                type="button"
                class="rounded-lg py-1 text-[11px] font-bold tabular-nums transition"
                :class="walkthroughState.settings.speed === spd ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/10'"
                @click="updateWalkthroughSettings({ speed: spd })"
              >
                {{ spd }}×
              </button>
            </div>
          </div>

          <!-- Wide-Angle FOV -->
          <div class="space-y-1">
            <span class="block font-semibold text-slate-300">{{ t('walkthrough.cameraAngle') }}</span>
            <div class="grid grid-cols-3 gap-1 rounded-xl bg-white/10 p-0.5">
              <button
                v-for="opt in [
                  { fov: 44, key: 'walkthrough.angleNormal' },
                  { fov: 48, key: 'walkthrough.angleWide' },
                  { fov: 58, key: 'walkthrough.angleUltra' }
                ]"
                :key="opt.fov"
                type="button"
                class="rounded-lg py-1 text-[11px] font-bold transition"
                :class="walkthroughState.settings.fov === opt.fov ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/10'"
                @click="updateWalkthroughSettings({ fov: opt.fov })"
              >
                {{ t(opt.key) }}
              </button>
            </div>
          </div>

          <!-- Camera Level (Eye Height) -->
          <div class="space-y-1">
            <span class="block font-semibold text-slate-300">{{ t('walkthrough.cameraLevel') }}</span>
            <div class="grid grid-cols-3 gap-1 rounded-xl bg-white/10 p-0.5">
              <button
                v-for="lvl in [
                  { offset: -0.25, key: 'walkthrough.levelLow' },
                  { offset: 0, key: 'walkthrough.levelEye' },
                  { offset: 0.35, key: 'walkthrough.levelHigh' }
                ]"
                :key="lvl.offset"
                type="button"
                class="rounded-lg py-1 text-[11px] font-bold transition"
                :class="walkthroughState.settings.eyeLevelOffset === lvl.offset ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/10'"
                @click="updateWalkthroughSettings({ eyeLevelOffset: lvl.offset })"
              >
                {{ t(lvl.key) }}
              </button>
            </div>
          </div>

          <!-- Zoom-Out Mode -->
          <div class="space-y-1">
            <span class="block font-semibold text-slate-300">{{ t('walkthrough.zoomOutMode') }}</span>
            <button
              id="btn-walkthrough-zoomout"
              type="button"
              role="switch"
              :aria-checked="walkthroughState.settings.zoomOutMode"
              class="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition"
              :class="walkthroughState.settings.zoomOutMode ? 'bg-[#FF5A00] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
              @click="updateWalkthroughSettings({ zoomOutMode: !walkthroughState.settings.zoomOutMode })"
            >
              <span>{{ walkthroughState.settings.zoomOutMode ? t('walkthrough.zoomOutOn') : t('walkthrough.zoomOutOff') }}</span>
              <span
                class="inline-block h-2 w-2 rounded-full"
                :class="walkthroughState.settings.zoomOutMode ? 'bg-white' : 'bg-slate-400'"
                aria-hidden="true"
              ></span>
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Drag to orbit hint -->
    <transition
      enter-active-class="transition duration-500 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-500 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="showDragHint && store.cameraNavMode === 'orbit'"
        class="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
      >
        <div class="flex items-center gap-2.5 bg-ivory/95 backdrop-blur-md text-slate-700 px-4 py-2.5 rounded-full shadow-[0_2px_12px_rgba(0,0,0,0.08)] border border-slate-200/60">
          <svg class="w-[18px] h-[18px] text-slate-500 animate-[spin_8s_linear_infinite]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <!-- Top Right -->
            <path d="M12 3a9 9 0 0 1 7.7 4.3" />
            <polyline points="16 7.3 19.7 7.3 19.7 3.5" />
            <!-- Bottom Right -->
            <path d="M21 12a9 9 0 0 1-4.3 7.7" />
            <polyline points="16.7 16 16.7 19.7 20.5 19.7" />
            <!-- Bottom Left -->
            <path d="M12 21a9 9 0 0 1-7.7-4.3" />
            <polyline points="8 16.7 4.3 16.7 4.3 20.5" />
            <!-- Top Left -->
            <path d="M3 12a9 9 0 0 1 4.3-7.7" />
            <polyline points="7.3 8 7.3 4.3 3.5 4.3" />
          </svg>
          <span class="text-sm font-semibold tracking-wide"><Cms k="canvas.orbit" fallback="Drag to orbit" /></span>
        </div>
      </div>
    </transition>

    <!-- Framing Walkthrough Component Inspector Tooltip -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-1 scale-95"
    >
      <div
        v-if="store.framingWalkthrough && hoveredFramingItem"
        data-testid="framing-hover-tooltip"
        class="fixed z-50 pointer-events-none select-none max-w-xs sm:max-w-sm rounded-xl p-3 shadow-2xl backdrop-blur-xl border transition-all duration-75"
        :style="framingTooltipStyle"
        style="background: rgba(15, 23, 42, 0.90); border-color: rgba(245, 158, 11, 0.45); box-shadow: 0 16px 36px -4px rgba(0, 0, 0, 0.55), 0 0 20px -2px rgba(245, 158, 11, 0.2);"
      >
        <div class="flex items-center gap-2 mb-1">
          <span
            v-if="hoveredFramingItem.step"
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
            {{ locale === 'en' ? `Step ${hoveredFramingItem.step}` : `Steg ${hoveredFramingItem.step}` }}
          </span>
          <span class="text-[11px] font-medium text-slate-400 truncate">
            {{ locale === 'en' ? hoveredFramingItem.nameSv : hoveredFramingItem.nameEn }}
          </span>
        </div>

        <h4 class="text-sm font-bold text-white tracking-tight leading-snug drop-shadow-sm">
          {{ locale === 'en' ? hoveredFramingItem.nameEn : hoveredFramingItem.nameSv }}
        </h4>

        <div
          v-if="hoveredFramingItem.dimension"
          class="mt-2 flex items-center gap-1.5 pt-1.5 border-t border-slate-700/60 text-xs font-medium text-amber-200/90"
        >
          <svg class="w-3.5 h-3.5 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
          <span class="font-mono text-[11px] tracking-wide">{{ hoveredFramingItem.dimension }}</span>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { HouseScene, type FramingHoverItem } from '../three-engine/HouseScene';
import {
  DEFAULT_WALKTHROUGH_SETTINGS,
  type WalkthroughSettings,
  type WalkthroughState
} from '../three-engine/walkthroughTour';
import { useConfigStore } from '../store/useConfigStore';
import { isStuganV4 } from '../store/stuganV4';
import { isWidthFallPulpet, type RoofId } from '../store/roof';
import { noteTargetId, noteVisibleInView } from '../notes/board';
import { fitRoom, innerHalf } from '../three-engine/roomWalls';
import { isLoftRoom, loftDeckBounds } from '../three-engine/loftLevel';
import { useLabels } from '../i18n';
import { roofOverhangsForEdge } from '../outside/roofOverhang';
import Cms from './Cms.vue';

const canvasContainer = ref<HTMLElement | null>(null);
const store = useConfigStore();
const { t, locale } = useLabels();
let engine: HouseScene | null = null;
/** Fingerprint of loft rooms that affect open-edge rails (avoids rebuilding mid-drag). */
let lastLoftRailKey = '';
const showDragHint = ref(false);
const compassDial = ref(0);
const showWalkthroughSettings = ref(false);
const showWalkthroughDimensions = ref(false);
const interiorDimensions = ref<{
  id: string;
  kind: 'width' | 'depth' | 'highWall' | 'lowWall' | 'underLoft';
  valueMm: number;
  x: number;
  y: number;
  visible: boolean;
}[]>([]);
const visibleInteriorDimensions = computed(() =>
  interiorDimensions.value.filter((item) => item.visible)
);

function toggleWalkthroughDimensions() {
  showWalkthroughDimensions.value = !showWalkthroughDimensions.value;
  engine?.setWalkthroughDimensionsVisible(showWalkthroughDimensions.value);
}

function interiorDimLabel(kind: 'width' | 'depth' | 'highWall' | 'lowWall' | 'underLoft') {
  return t(`walkthrough.dim.${kind}`);
}

function formatInteriorMm(mm: number) {
  const m = (mm / 1000).toFixed(2);
  return locale.value === 'sv' ? `${m.replace('.', ',')} m` : `${m} m`;
}
let fullscreenBeforeWalkthrough: boolean | null = null;
const walkthroughState = ref<WalkthroughState>({
  active: false,
  paused: false,
  completed: false,
  enteredInterior: false,
  stageIndex: 0,
  stageCount: 0,
  stageId: '',
  labelKey: '',
  progress: 0,
  settings: { ...DEFAULT_WALKTHROUGH_SETTINGS }
});

function updateWalkthroughSettings(patch: Partial<WalkthroughSettings>) {
  engine?.setWalkthroughSettings(patch);
}

const walkthroughStageLabel = computed(() => {
  const { labelKey, roomType, paused, completed } = walkthroughState.value;
  if (paused && !completed) return t('walkthrough.pausedHint');
  if (roomType && labelKey === 'walkthrough.viewingRoom') {
    const roomName = t(`walkthrough.room.${roomType}`);
    return t('walkthrough.viewingRoom', { room: roomName });
  }
  return labelKey ? t(labelKey) : '';
});
const hoveredFramingItem = ref<FramingHoverItem | null>(null);
const fixturePowerReadout = ref<{ label: string; x: number; y: number } | null>(null);
const hoveredFixture = ref<{
  id: string;
  label: string;
  powerLabel: string;
  x: number;
  y: number;
} | null>(null);
const selectedFixture = ref<{ id: string; label: string } | null>(null);
const gardenSelection = ref<{ id: string; x: number; y: number; visible: boolean } | null>(null);
const selectedGardenItem = computed(() => store.gardenItems.find((item) => item.id === store.selectedGardenItemId) ?? null);
const furnitureSelection = ref<{ id: string; x: number; y: number; visible: boolean } | null>(null);
const selectedInteriorFurniture = computed(
  () => store.interiorFurnitureItems.find((item) => item.id === store.selectedInteriorFurnitureId) ?? null
);
let fixturePowerTimer: ReturnType<typeof setTimeout> | null = null;

function formatFixtureName(id: string, fallback: string) {
  if (locale.value === 'en') return fallback;
  if (id.startsWith('garden-')) return 'Trädgårdslampa';
  if (id.startsWith('terrace-deck-')) return 'Altanspotlight';
  if (id.startsWith('terrace-rim-')) return 'Altanlist (LED)';
  if (id.startsWith('led-canopy-')) return 'LED-list skärmtak';
  if (id.startsWith('led-eave-')) return 'LED-list takfot';
  if (id.startsWith('door-')) return 'Dörrlampa';
  if (id.startsWith('updown-')) return 'Upp/ner-fasadlampa';
  if (id.includes('-cabin-')) return 'Bastulampa';
  return 'Fasadlampa';
}

const hoveredFixtureStyle = computed(() => {
  if (!hoveredFixture.value) return {};
  const width = canvasContainer.value?.clientWidth || 800;
  const height = canvasContainer.value?.clientHeight || 600;
  const clampedX = Math.min(Math.max(hoveredFixture.value.x, 120), Math.max(120, width - 120));
  const clampedY = Math.min(Math.max(hoveredFixture.value.y - 14, 68), Math.max(68, height - 24));
  return {
    left: `${clampedX}px`,
    top: `${clampedY}px`
  };
});

function showFixturePowerReadout(info: { label: string; x: number; y: number }) {
  if (fixturePowerTimer) clearTimeout(fixturePowerTimer);
  fixturePowerReadout.value = { label: info.label, x: info.x, y: info.y };
  fixturePowerTimer = setTimeout(() => {
    fixturePowerReadout.value = null;
    fixturePowerTimer = null;
  }, 1800);
}

const framingTooltipStyle = computed(() => {
  if (!hoveredFramingItem.value) return {};
  const { screenX, screenY } = hoveredFramingItem.value;
  const tooltipWidth = 280;
  const tooltipHeight = 90;
  const padding = 16;

  let left = screenX + 16;
  let top = screenY + 16;

  if (typeof window !== 'undefined') {
    if (left + tooltipWidth > window.innerWidth - padding) {
      left = screenX - tooltipWidth - 16;
    }
    if (top + tooltipHeight > window.innerHeight - padding) {
      top = screenY - tooltipHeight - 16;
    }
  }

  return {
    left: `${Math.max(padding, left)}px`,
    top: `${Math.max(padding, top)}px`
  };
});
const compassMarks = computed(() => {
  const turn = (compassDial.value * Math.PI) / 180;
  const radius = 26;
  return [
    { id: 'n', letter: t('tools.letterNorth'), angle: 0 },
    { id: 'e', letter: t('tools.letterEast'), angle: Math.PI / 2 },
    { id: 's', letter: t('tools.letterSouth'), angle: Math.PI },
    { id: 'w', letter: t('tools.letterWest'), angle: -Math.PI / 2 }
  ].map((mark) => {
    const angle = mark.angle + turn;
    return {
      id: mark.id,
      letter: mark.letter,
      x: Math.sin(angle) * radius,
      y: -Math.cos(angle) * radius
    };
  });
});

function noteTargetIds() {
  if (!store.showNotes) return [];
  return [...new Set(
    store.notes
      .filter((note) => noteVisibleInView(note, store.viewMode))
      .map((note) => noteTargetId(note.link))
      .filter((id): id is string => Boolean(id))
  )];
}

function syncNotePins() {
  engine?.setNotePins(
    store.showNotes
      ? store.notes
        .filter((note) => noteVisibleInView(note, store.viewMode))
        .flatMap((note) => (note.pin ? [{ id: note.id, ...note.pin }] : []))
      : []
  );
}

onMounted(() => {
  // Check if this is the first time visiting the canvas
  if (typeof window !== 'undefined' && !localStorage.getItem('builder_has_orbited')) {
    showDragHint.value = true;
  }

  function handleInteraction() {
    if (showDragHint.value) {
      showDragHint.value = false;
      if (typeof window !== 'undefined') {
        localStorage.setItem('builder_has_orbited', '1');
      }
    }
  }

  if (canvasContainer.value) {
    canvasContainer.value.addEventListener('mousedown', handleInteraction, { once: true });
    canvasContainer.value.addEventListener('touchstart', handleInteraction, { once: true });

    engine = new HouseScene(canvasContainer.value, {
      widthMm: store.dimensions.width,
      depthMm: store.dimensions.depth,
      heightMm: store.dimensions.height,
      wallThicknessMm: store.wallThicknessMm,
      roofType: store.activeRoof as RoofId,
      roofCovering: store.roofCovering,
      hasLoft: store.hasLoft,
      stageWalkthroughHome: !['size-sauna', 'size-shed', 'size-garage'].includes(store.selectedSizeId),
      furnitureOverrides: store.furnitureOverrides,
      removedFurnitureIds: store.removedFurnitureIds,
      placedInteriorFurniture: store.placedInteriorFurniture,
      hearthItems: store.hearthItems,
      gardenPlot: store.gardenPlot,
      gardenGround: store.gardenGround,
      gardenGrowthYears: store.gardenGrowthYears,
      gardenItems: store.gardenItems,
      gardenTopDown: store.gardenTopDown,
      cameraNavMode: store.cameraNavMode,
      loftCount: store.loftCount,
      loftPlacement: store.loftPlacement,
      loftAreaSqMeters: store.selectedLoftSize,
      hasLoftStair: store.hasLoftStair,
      loftStairType: store.loftStairType,
      loftStairPosition: store.loftStairPosition,
      interactionMode: store.interactionMode,
      viewMode: store.viewMode,
      loftView: store.selectedCategory === 'loft',
      interiorView: store.selectedCategory === 'interior',
      roofView: store.selectedCategory === 'roof',
      material: store.activeMaterial,
      customHex: store.paintPreview ?? store.customPaint?.hex ?? null,
      panelOrientation: store.panelOrientation,
      verticalDoorBay: store.verticalDoorBay,
      cornerColor: store.cornerColor,
      frameColor: store.frameColor,
      fasciaTrimColor: store.fasciaTrimColor,
      cornerBoards: store.cornerBoards,
      panelWidthMm: store.claddingSizeId === '22x95'
        ? 95
        : store.claddingSizeId === '22x120'
          ? 120
          : store.claddingSizeId === '22x170'
            ? 170
            : 145,
      showDimensions: store.showDimensions,
      showInnerWalls: store.showInnerWalls,
      selectedSlotId: store.selectedSlotId,
      wallSlots: store.wallSlots,
      doorCanopy: store.doorCanopy,
      houseLights: { ...store.houseLights },
      houseLightEdits: { ...store.houseLightEdits },
      daylightMode: store.daylightMode,
      flushRoof: store.flushRoof,
      roofOverhangVersion: store.roofOverhangVersion,
      terraces: store.terraces.map((item) => ({ ...item })),
      concreteBase: store.selectedSizeId === 'size-paabyggnad',
      concreteWidthMm: store.concreteWidth,
      concreteDepthMm: store.concreteDepth,
      concreteHeightMm: store.concreteHeight,
      concreteWalls: store.concreteWalls.map((wall) => ({ ...wall })),
      concreteColor: store.concreteColor,
      framingWalkthrough: store.framingWalkthrough,
      framingStep: store.framingStep,
      walkthroughMode: store.walkthroughMode,
      assemblyLayerStep: store.assemblyLayerStep,
      roofFallAxis: isWidthFallPulpet(store.pulpetOrientation) ? 'width' : 'depth',
      pulpetOrientation: store.pulpetOrientation,
      pulpetPitchDeg: store.selectedSizeId === 'size-stugan-v4' ? 10 : undefined,
      roofOverhangs: roofOverhangsForEdge(store.roofEdge)
    });

    (window as any).__houseScene = engine;
    (window as any).__configStore = store;

    // Wire raycast clicks & hover from 3D scene to store
    engine.onPanelClick = (slotId) => {
      const slot = store.wallSlots[slotId];
      if (slot?.type === 'door' && store.selectedCategory !== 'doors' && !store.framingWalkthrough) {
        store.deselectSlot();
        engine?.startDoorWalkthrough(slotId);
        return;
      }
      store.selectSlot(slotId);
      if (slot?.type === 'door' || slot?.type === 'gate') store.selectCategory('doors');
      else if (slot?.type === 'window') store.selectCategory('windows');
    };

    engine.onInteriorDimensions = (items) => {
      interiorDimensions.value = items;
    };

    engine.onWalkthroughState = (state) => {
      const prevEntered = walkthroughState.value.enteredInterior;
      const prevActive = walkthroughState.value.active;
      walkthroughState.value = state;
      store.setDoorWalkthroughActive(state.active);

      // Once entering the house, switch automatically to fullscreen
      if (state.active && state.enteredInterior && !prevEntered) {
        if (fullscreenBeforeWalkthrough === null) {
          fullscreenBeforeWalkthrough = store.isFullscreen;
        }
        if (!store.isFullscreen) {
          store.setIsFullscreen(true);
        }
      } else if (!state.active && prevActive && fullscreenBeforeWalkthrough !== null) {
        store.setIsFullscreen(fullscreenBeforeWalkthrough);
        fullscreenBeforeWalkthrough = null;
      }
    };

    engine.onSlotMove = (fromSlotId, toSlotId) => {
      return store.moveSlotItem(fromSlotId, toSlotId);
    };

    engine.onDragStateChange = (val) => {
      store.setDragging(val);
    };

    engine.onPanelHover = (slotId, x, y) => {
      store.setHoveredSlot(slotId, slotId && x && y ? { x, y } : null);
    };

    engine.onFramingItemHover = (item) => {
      hoveredFramingItem.value = item;
    };

    engine.onSlotScreenPositionUpdate = (pos) => {
      store.setSlotScreenPosition(pos);
    };
    engine.onWindowFitOffers = (ids) => {
      store.setWindowFitOffers(ids);
    };
    engine.publishWindowFitOffers();

    engine.onDimensionLabels = (labels) => {
      store.setDimensionLabels(labels);
    };

    engine.onNoteAnchors = (anchors) => {
      store.setNoteAnchors(anchors);
    };
    engine.onNotePlanes = (camera, planes) => {
      store.setNotePlanes(camera, planes);
    };

    engine.onMeasurePick = (point) => {
      store.placeMeasurePoint(point);
    };
    engine.onMeasureCursor = (point) => {
      store.setMeasureCursor(point);
    };
    engine.onMeasureScreen = (screen) => {
      store.setMeasureScreen(screen);
    };
    engine.onPaintPick = (target) => {
      store.applyPaintBrush(target);
    };
    engine.onFixturePowerReadout = (info) => {
      showFixturePowerReadout(info);
    };
    engine.onFixtureSelect = (info) => {
      selectedFixture.value = info;
      if (info) hoveredFixture.value = null;
    };
    engine.onFixtureHover = (info) => {
      hoveredFixture.value = info;
    };
    engine.onFixtureMove = (id, edit) => {
      store.moveHouseLight(id, edit);
    };
    engine.onFurnitureMove = (id, pos) => {
      store.setFurnitureOverride(id, pos);
    };
    engine.onFurnitureSelect = (id) => {
      store.selectInteriorFurniture(id);
    };
    engine.onFurnitureInventoryChange = (items) => {
      store.setInteriorFurnitureItems(items);
    };
    engine.onFurnitureScreenPositionUpdate = (position) => {
      furnitureSelection.value = position;
    };
    engine.publishFurnitureInventory();
    engine.setSelectedFurniture(store.selectedInteriorFurnitureId);
    engine.onHearthItemMove = (id, pos) => {
      store.moveHearthItem(id, pos);
    };
    engine.onHearthItemSelect = (id) => {
      store.selectHearthItem(id);
    };
    engine.onGardenItemMove = (id, pos) => {
      store.moveGardenItem(id, pos);
    };
    engine.onGardenItemSelect = (id) => {
      store.selectGardenItem(id);
    };
    engine.onGardenItemScreenPositionUpdate = (position) => {
      gardenSelection.value = position;
    };
    engine.setSelectedGardenItem(store.selectedGardenItemId);
    engine.onFixtureDelete = (id) => {
      store.deleteHouseLight(id);
    };
    engine.onRoomPlaced = (id, type, w, d, x, y, z) => {
      store.placedRooms[id] = { type, w, d, x, y, z, wallsVisible: true };
      store.selectRoom(id);
      store.commitRooms();
    };
    engine.onRoomResize = (id, w, d, x, y, z) => {
      if (store.placedRooms[id]) {
        store.placedRooms[id].w = w;
        store.placedRooms[id].d = d;
        store.placedRooms[id].x = x;
        store.placedRooms[id].y = y;
        store.placedRooms[id].z = z;
        store.commitRooms();
      }
    };
    engine.onRoomSelect = (id) => {
      store.selectRoom(id);
    };
    engine.onUtilityCoreChange = (present) => {
      store.setHasUtilityCore(present);
    };
    engine.onInteractionComplete = () => {
      store.setInteractionMode('default');
    };
    engine.setNoteTargets(noteTargetIds());
    syncNotePins();

    engine.onCompassDial = (degrees) => {
      compassDial.value = degrees;
    };
    engine.setDaylight(store.sunHour, store.facing, compassLabels(), store.daylightMode);
    engine.setDefaultView(store.defaultView);
    if (typeof window !== 'undefined') {
      (window as any).__houseScene = engine;
    }
    syncPlacedRooms();
    window.addEventListener('keydown', onRoomKey);
  }
});

function onRoomKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
  if (event.key === 'Escape' && walkthroughState.value.active) {
    event.preventDefault();
    engine?.exitWalkthrough();
    return;
  }
  if (event.key === 'Escape' && selectedFixture.value) {
    event.preventDefault();
    engine?.clearFixtureSelection();
    return;
  }
  if (event.key !== 'Delete' && event.key !== 'Backspace') return;
  if (selectedFixture.value) {
    event.preventDefault();
    engine?.deleteSelectedFixture();
    return;
  }
  if (store.selectedCategory !== 'interior' || !store.selectedRoomId) return;
  event.preventDefault();
  store.removePlacedRoom(store.selectedRoomId);
}

function compassLabels() {
  return {
    north: t('tools.letterNorth'),
    east: t('tools.letterEast'),
    south: t('tools.letterSouth'),
    west: t('tools.letterWest')
  };
}

function syncPlacedRooms() {
  if (!engine) return;
  engine.pruneRooms(Object.keys(store.placedRooms));
  const { hx, hz } = innerHalf(store.dimensions.width / 1000, store.dimensions.depth / 1000);
  const loftBounds = store.activeLoft && store.activeLoft !== 'none'
    ? loftDeckBounds(
        store.dimensions.width / 1000,
        store.dimensions.depth / 1000,
        store.selectedLoftSize ?? 10.95,
        store.loftPlacement ?? 'vanster',
        store.loftCount === 'tva',
        store.selectedSizeId === 'size-paabyggnad'
      )
    : null;
  const roomEntries = Object.entries(store.placedRooms).sort(
    ([, a], [, b]) => Number(b.type === 'bathroom') - Number(a.type === 'bathroom')
  );
  for (const [id, info] of roomEntries) {
    const bounds = isLoftRoom(info.y) && loftBounds
      ? { minX: loftBounds.minX, maxX: loftBounds.maxX, minZ: loftBounds.minZ, maxZ: loftBounds.maxZ }
      : undefined;
    const fitted = fitRoom({ x: info.x, z: info.z, w: info.w, d: info.d }, hx, hz, bounds);
    if (
      Math.abs(fitted.w - info.w) > 1e-4
      || Math.abs(fitted.d - info.d) > 1e-4
      || Math.abs(fitted.x - info.x) > 1e-4
      || Math.abs(fitted.z - info.z) > 1e-4
    ) {
      info.w = fitted.w;
      info.d = fitted.d;
      info.x = fitted.x;
      info.z = fitted.z;
    }
    const masterRoom = store.placedRooms.bedroom_1;
    const kitchenRunAlignment =
      isStuganV4(store.selectedSizeId)
      && id === 'kitchen_1'
      && info.type === 'kitchen'
      && masterRoom
      && isLoftRoom(masterRoom.y)
        ? { width: masterRoom.w, centerX: masterRoom.x - fitted.x }
        : undefined;
    engine.updateRoomSize(
      id,
      info.type,
      fitted.w,
      fitted.d,
      fitted.x,
      info.y,
      fitted.z,
      info.wallsVisible,
      info.doorSide,
      kitchenRunAlignment
    );
  }
  // Rails along the open loft edge follow walled bedrooms; refresh when those rooms change.
  const loftRailKey = Object.entries(store.placedRooms)
    .filter(([, room]) => isLoftRoom(room.y))
    .map(([id, room]) =>
      `${id}:${room.wallsVisible !== false}:${Math.round(room.x * 2)}:${Math.round(room.z * 2)}:${Math.round(room.w * 2)}:${Math.round(room.d * 2)}`
    )
    .sort()
    .join('|');
  if (loftRailKey !== lastLoftRailKey) {
    lastLoftRailKey = loftRailKey;
    engine.rebuildLoftStructure();
  }
}

// Watch show dimensions toggle
watch(
  () => [
    store.measuring,
    store.measureStart,
    store.measureEnd,
    store.measureCursor
  ],
  () => {
    const start = store.measureStart;
    const end = store.measureEnd ?? (store.measuring ? store.measureCursor : null);
    engine?.setMeasureMode(store.measuring, Boolean(start && store.measureEnd));
    engine?.setMeasureLine(start, start && end ? end : null);
  }
);

watch(
  () => store.paintBrushActive,
  (active) => {
    engine?.setPaintMode(active);
  }
);

watch(
  () => store.showDimensions,
  (show) => {
    engine?.updateConfig({ showDimensions: show });
  }
);

watch(
  () => store.showInnerWalls,
  (show) => {
    engine?.updateConfig({ showInnerWalls: show });
  }
);

// Watch view mode and interaction mode
watch(
  [() => store.viewMode, () => store.selectedCategory, () => store.interactionMode],
  ([mode, category, interaction], [, previousCategory]) => {
    engine?.updateConfig({
      viewMode: mode,
      interactionMode: interaction,
      loftView: category === 'loft',
      interiorView: category === 'interior',
      roofView: category === 'roof'
    });
    if (
      previousCategory !== category
      && (category === 'doors' || category === 'windows' || category === 'gates')
    ) {
      engine?.resetView();
    }
  }
);

watch(
  () => store.generateElectricalSignal,
  () => {
    engine?.generateStandardElectrical();
  }
);

watch(
  () => store.clearUtilityCoreSignal,
  () => {
    engine?.removeUtilityCore();
  }
);

watch(
  () => store.doorWalkthroughSignal,
  () => {
    store.deselectSlot();
    engine?.startDoorWalkthrough();
  }
);

watch(
  () => store.interiorFocusSignal,
  () => {
    engine?.reframeInterior();
  }
);

// Watch material and cladding boards
watch(
  [
    () => store.activeMaterial,
    () => store.paintPreview ?? store.customPaint?.hex ?? null,
    () => store.panelOrientation,
    () => store.verticalDoorBay,
    () => store.claddingSizeId,
    () => store.cornerColor,
    () => store.frameColor,
    () => store.cornerBoards
  ],
  ([mat, customHex, orientation, verticalDoorBay, sizeId, cornerColor, frameColor, cornerBoards]) => {
    const width = sizeId === '22x95' ? 95 : sizeId === '22x120' ? 120 : sizeId === '22x170' ? 170 : 145;
    engine?.updateConfig({
      material: mat,
      customHex,
      panelOrientation: orientation,
      verticalDoorBay,
      panelWidthMm: width,
      cornerColor,
      frameColor,
      cornerBoards
    });
  }
);

// Watch dimensions & wall thickness
watch(
  [() => store.furnitureOverrides, () => store.removedFurnitureIds, () => store.placedInteriorFurniture] as const,
  ([furnitureOverrides, removedFurnitureIds, placedInteriorFurniture]) => {
    engine?.updateConfig({ furnitureOverrides, removedFurnitureIds, placedInteriorFurniture });
  },
  { deep: true }
);

watch(
  () => store.selectedInteriorFurnitureId,
  (id) => {
    engine?.setSelectedFurniture(id);
  }
);

watch(
  () => store.hearthItems,
  (hearthItems) => {
    engine?.updateConfig({ hearthItems });
  },
  { deep: true }
);

watch(
  [() => store.gardenPlot, () => store.gardenGround, () => store.gardenGrowthYears, () => store.gardenItems, () => store.gardenTopDown] as const,
  ([gardenPlot, gardenGround, gardenGrowthYears, gardenItems, gardenTopDown]) => {
    engine?.updateConfig({ gardenPlot, gardenGround, gardenGrowthYears, gardenItems, gardenTopDown });
  },
  { deep: true }
);

watch(
  () => store.cameraNavMode,
  (cameraNavMode) => {
    engine?.updateConfig({ cameraNavMode });
  }
);

watch(
  () => store.selectedGardenItemId,
  (id) => {
    engine?.setSelectedGardenItem(id);
  }
);

watch(
  () => store.viewMode,
  (mode) => {
    if (mode !== 'utsida' && store.gardenTopDown) {
      store.setGardenTopDown(false);
    }
  }
);

watch(
  [() => store.dimensions, () => store.wallThicknessMm] as const,
  ([dims, wallThicknessMm]) => {
    engine?.updateConfig({
      widthMm: dims.width,
      depthMm: dims.depth,
      heightMm: dims.height,
      wallThicknessMm
    });
  },
  { deep: true }
);

watch(
  () => [
    store.selectedSizeId,
    store.concreteWidth,
    store.concreteDepth,
    store.concreteHeight,
    store.concreteWalls.map((wall) => `${wall.id}:${wall.axis}:${wall.offsetMm}`).join('|'),
    store.concreteColor
  ] as const,
  ([id, width, depth, height]) => {
    engine?.updateConfig({
      concreteBase: id === 'size-paabyggnad',
      stageWalkthroughHome: !['size-sauna', 'size-shed', 'size-garage'].includes(id),
      furnitureOverrides: store.furnitureOverrides,
      removedFurnitureIds: store.removedFurnitureIds,
      gardenPlot: store.gardenPlot,
      gardenGround: store.gardenGround,
      gardenGrowthYears: store.gardenGrowthYears,
      gardenItems: store.gardenItems,
      gardenTopDown: store.gardenTopDown,
      cameraNavMode: store.cameraNavMode,
      concreteWidthMm: width,
      concreteDepthMm: depth,
      concreteHeightMm: height,
      concreteWalls: store.concreteWalls.map((wall) => ({ ...wall })),
      concreteColor: store.concreteColor,
      roofFallAxis: isWidthFallPulpet(store.pulpetOrientation) ? 'width' : 'depth',
      pulpetOrientation: store.pulpetOrientation,
      pulpetPitchDeg: id === 'size-stugan-v4' ? 10 : undefined,
      roofOverhangs: roofOverhangsForEdge(store.roofEdge)
    });
  }
);

// Watch roof type / edge / pulpet orientation
watch(
  [
    () => store.activeRoof,
    () => store.pulpetOrientation,
    () => store.roofEdge,
    () => store.flushRoof,
    () => store.roofOverhangVersion
  ],
  ([roof, pulpetOrientation, edge, flushRoof, overhangVersion]) => {
    engine?.updateConfig({
      roofType: roof as RoofId,
      pulpetOrientation,
      roofFallAxis: isWidthFallPulpet(pulpetOrientation) ? 'width' : 'depth',
      flushRoof,
      roofOverhangVersion: overhangVersion,
      roofOverhangs: roofOverhangsForEdge(edge)
    });
  }
);

watch(
  () => store.roofCovering,
  (covering) => {
    engine?.updateConfig({ roofCovering: covering });
  }
);

watch(
  () => store.fasciaTrimColor,
  (fasciaTrimColor) => {
    engine?.updateConfig({ fasciaTrimColor });
  }
);

watch(() => store.placedRooms, syncPlacedRooms, { deep: true });

// Watch loft toggle and settings
watch(
  [
    () => store.hasLoft,
    () => store.loftPlacement,
    () => store.selectedLoftSize,
    () => store.hasLoftStair,
    () => store.loftStairType,
    () => store.loftStairPosition,
    () => store.loftCount
  ],
  ([loft, placement, size, stair, stairType, stairPosition, count]) => {
    engine?.updateConfig({
      hasLoft: loft,
      loftPlacement: placement,
      loftAreaSqMeters: size,
      hasLoftStair: stair,
      loftStairType: stairType,
      loftStairPosition: stairPosition,
      loftCount: count
    });
  }
);

// Watch wall slots (doors, windows, gates placement)
watch(
  () => store.wallSlots,
  (slots) => {
    engine?.updateConfig({ wallSlots: slots });
  },
  { deep: true }
);

watch(
  () => [
    store.sunHour,
    store.facing,
    store.daylightMode,
    t('tools.letterNorth'),
    t('tools.letterEast'),
    t('tools.letterSouth'),
    t('tools.letterWest')
  ],
  () => {
    engine?.setDaylight(store.sunHour, store.facing, compassLabels(), store.daylightMode);
  }
);

watch(
  () => store.defaultView,
  (view) => {
    engine?.setDefaultView(view);
  },
  { deep: true }
);

watch(
  [
    () => store.doorCanopy,
    () => store.houseLights,
    () => store.houseLightEdits,
    () => store.terraces.map((item) => `${item.side}:${item.depth}:${item.span}:${item.roof ? 1 : 0}:${item.building ?? 'none'}:${item.hotTub ? 1 : 0}:${item.buildingPlacement ?? 'right'}:${item.buildingRoof ?? 'pulpet'}:${item.buildingTurn ?? 0}:${item.buildingColor ?? 'natural'}:${item.buildingDoor ?? 'glass'}:${item.buildingDoorWall ?? 'auto'}:${item.buildingYardDoor ? 1 : 0}:${item.buildingWindow ?? 'panorama'}:${item.buildingWindowPlacement ?? 'yard'}:${item.buildingSize ?? 'standard'}:${item.buildingWindowSize ?? 'standard'}`).join('|')
  ],
  () => {
    engine?.updateConfig({
      doorCanopy: store.doorCanopy,
      houseLights: { ...store.houseLights },
      houseLightEdits: { ...store.houseLightEdits },
      terraces: store.terraces.map((item) => ({ ...item }))
    });
  },
  { deep: true }
);

watch(
  () => noteTargetIds().join('|'),
  (key) => {
    engine?.setNoteTargets(key ? key.split('|') : []);
  }
);

watch(
  () => store.notes.map((note) => (note.pin ? `${note.id}:${note.pin.x},${note.pin.y},${note.pin.z},${note.pin.nx ?? ''},${note.pin.ny ?? ''},${note.pin.nz ?? ''},${note.pin.scope ?? ''}` : '')).join('|')
    + `:${store.viewMode}`
    + (store.showNotes ? ':on' : ':off'),
  () => syncNotePins()
);

watch(
  () => store.selectedRoomId,
  (id) => {
    engine?.setSelectedRoom(id);
  }
);

// Watch selected slot highlight
watch(
  () => store.selectedSlotId,
  (slotId) => {
    engine?.setSelectedSlot(slotId);
  }
);

// Watch fullscreen mode
watch(
  () => store.isFullscreen,
  (isFull) => {
    if (isFull) {
      store.selectSlot(null);
    }
    engine?.updateConfig({ isFullscreen: isFull });
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 50);
  }
);

// Watch structural framing walkthrough & step / assembly layers
watch(
  [() => store.framingWalkthrough, () => store.framingStep, () => store.walkthroughMode, () => store.assemblyLayerStep],
  ([walkthrough, step, mode, layerStep]) => {
    if (!walkthrough) {
      hoveredFramingItem.value = null;
    }
    engine?.updateConfig({
      framingWalkthrough: walkthrough,
      framingStep: step,
      walkthroughMode: mode,
      assemblyLayerStep: layerStep
    });
    if (walkthrough) {
      if (mode === 'layers') engine?.frameAssemblyLayer?.(layerStep);
      else engine?.frameFramingStep(step);
    }
  }
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onRoomKey);
  if (fixturePowerTimer) clearTimeout(fixturePowerTimer);
  fixturePowerReadout.value = null;
  hoveredFixture.value = null;
  selectedFixture.value = null;
  hoveredFramingItem.value = null;
  engine?.destroy();
});

function panView(dx: number, dy: number) {
  engine?.panView(dx, dy);
}

function centerInViewport() {
  engine?.centerInViewport();
}

defineExpose({
  getCanvas: () => engine?.getCanvas(),
  zoomIn: () => engine?.zoomIn(),
  zoomOut: () => engine?.zoomOut(),
  panView,
  centerInViewport,
  startDoorWalkthrough: (slotId?: string) => engine?.startDoorWalkthrough(slotId),
  exitWalkthrough: () => engine?.exitWalkthrough(),
  resetView: () => engine?.resetView(),
  reframeInterior: () => engine?.reframeInterior(),
  frameFramingStep: (step: number) => engine?.frameFramingStep(step),
  markView: () => {
    const view = engine?.captureView();
    if (view) store.markDefaultView(view);
  }
});
</script>

<style scoped>
.selected-item-label-bob {
  animation: selected-item-label-bob 2.4s ease-in-out infinite;
}

@keyframes selected-item-label-bob {
  0%, 100% {
    translate: 0 0;
  }

  50% {
    translate: 0 -4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .selected-item-label-bob {
    animation: none;
  }
}

.compass-rose {
  width: 72px;
  height: 72px;
  border-radius: 999px;
  border: 1.5px solid #173d35;
  background: rgb(245 243 236 / 0.94);
  box-shadow: 0 8px 18px rgb(23 61 53 / 0.12);
}

.compass-mark {
  position: absolute;
  left: 50%;
  top: 50%;
  color: #173d35;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.compass-north {
  color: #ff5a00;
}

.compass-needle {
  position: absolute;
  left: 50%;
  top: calc(50% - 18px);
  width: 2px;
  height: 18px;
  margin-left: -1px;
  border-radius: 1px;
  background: #ff5a00;
  transform-origin: center bottom;
}

.compass-hub {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 999px;
  background: #173d35;
}

.view-pan-pad {
  width: 72px;
  height: 72px;
  padding: 3px;
  border-radius: 18px;
  border: 1.5px solid rgb(23 61 53 / 0.22);
  background: rgb(245 243 236 / 0.94);
  box-shadow: 0 8px 18px rgb(23 61 53 / 0.12);
}

.view-pan-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  color: #173d35;
  transition: background-color 140ms ease, color 140ms ease, transform 100ms ease;
}

.view-pan-btn:hover {
  background: rgb(23 61 53 / 0.1);
}

.view-pan-btn:active {
  transform: scale(0.92);
  background: #173d35;
  color: #ffffff;
}

.view-pan-btn:focus-visible,
.view-pan-center:focus-visible {
  outline: 2px solid #173d35;
  outline-offset: 1px;
}

.view-pan-center {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  color: rgb(23 61 53 / 0.55);
  transition: background-color 140ms ease, color 140ms ease;
}

.view-pan-center:hover {
  background: rgb(23 61 53 / 0.1);
  color: #ff5a00;
}

.measuring-active,
.measuring-active :deep(canvas) {
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none'%3E%3Cpath d='M12 3v18M3 12h18' stroke='%23ffffff' stroke-width='3.5' stroke-linecap='square'/%3E%3Cpath d='M12 3v18M3 12h18' stroke='%230f172a' stroke-width='1.5' stroke-linecap='square'/%3E%3C/svg%3E") 12 12, crosshair !important;
}

.painting-active,
.painting-active :deep(canvas) {
  cursor: crosshair !important;
}
</style>
