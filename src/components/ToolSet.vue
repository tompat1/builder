<template>
  <div
    id="tool-dock"
    class="pointer-events-none z-20 flex w-full max-w-full touch-manipulation flex-col items-stretch gap-2 transition-all duration-300 min-[1180px]:absolute min-[1180px]:w-auto min-[1180px]:items-start"
    @pointerover="onTipOver"
    @pointerout="onTipOut"
    @pointerdown="onTipDown"
    @focusin="onTipFocus"
    @focusout="onTipBlur"
    :class="store.isFullscreen ? 'absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-3 min-[1180px]:bottom-[max(1.5rem,env(safe-area-inset-bottom))] min-[1180px]:left-6 min-[1180px]:right-auto' : 'relative w-full min-[1180px]:bottom-[max(1.5rem,env(safe-area-inset-bottom))] min-[1180px]:left-6 min-[1180px]:w-auto'"
    :aria-label="t('tools.label')"
  >
    <div
      class="pointer-events-auto flex min-w-0 items-end min-[1180px]:contents"
      :class="toolsOpen
        ? 'w-full rounded-2xl border border-slate-200/80 bg-white/95 p-1 shadow-md'
        : 'w-auto self-start'"
    >
      <button
        id="btn-toggle-tools"
        type="button"
        class="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-[#173D35] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A00] min-[1180px]:hidden"
        :class="toolsOpen ? 'hover:bg-[#F5F3EC]' : 'border border-slate-200/80 bg-white/95 shadow-md hover:bg-[#F5F3EC]'"
        :aria-expanded="toolsOpen"
        :aria-label="toolsOpen ? t('tools.collapse') : t('tools.expand')"
        @click="toggleTools"
      >
        <svg v-if="toolsOpen" class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
        <svg v-else class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      </button>
      <div
        ref="toolScroll"
        class="flex min-w-0 flex-1 cursor-pointer items-end gap-1 overflow-x-auto overscroll-x-contain min-[1180px]:contents"
        :class="toolsOpen ? '' : 'max-[1179px]:hidden'"
        @scroll.passive="onToolScroll"
      >
    <!-- Camera toolbar: cursor mode (orbit/hand), daylight, top-down, zoom, fullscreen, view -->
    <div class="flex shrink-0 flex-row items-end gap-1 min-[1180px]:w-fit min-[1180px]:flex-col min-[1180px]:items-start min-[1180px]:self-start min-[1180px]:rounded-2xl min-[1180px]:border min-[1180px]:border-slate-200/80 min-[1180px]:bg-white/95 min-[1180px]:p-1.5 min-[1180px]:shadow-md min-[1180px]:backdrop-blur-md">
      <button
        type="button"
        id="btn-tool-cursor-mode"
        @click="store.toggleCameraNavMode()"
        :class="[
          'group relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors',
          store.cameraNavMode === 'pan'
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
        ]"
        :aria-label="store.cameraNavMode === 'pan' ? t('tools.cursorHand') : t('tools.cursorOrbit')"
        :aria-pressed="store.cameraNavMode === 'pan'"
      >
        <!-- Hand icon when in free-pan/drag mode -->
        <svg
          v-if="store.cameraNavMode === 'pan'"
          class="w-6 h-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M18 11V6a2 2 0 0 0-4 0v4" />
          <path d="M14 10V4a2 2 0 0 0-4 0v6" />
          <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
          <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
        </svg>
        <!-- Pointer arrow icon when in orbit/rotate mode -->
        <svg
          v-else
          class="w-6 h-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M5 3l14 9-6.5 1.8L10 20 5 3z" />
        </svg>
        <span class="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#FF5A00] ring-2 ring-white" aria-hidden="true"></span>
        <span class="tool-tip"><Cms :k="store.cameraNavMode === 'pan' ? 'tools.cursorHand' : 'tools.cursorOrbit'" /></span>
      </button>

      <div class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>

      <div ref="sunBox" class="relative">
        <div
          id="sun-timebox"
          ref="sunTray"
          class="z-30 origin-bottom-left transition-[opacity,left] duration-200 ease-out"
          :class="narrow && sunOpen
            ? 'relative w-[240px] max-w-full opacity-100'
            : ['absolute bottom-[calc(100%+8px)] left-0 w-[240px] min-[1180px]:bottom-auto min-[1180px]:top-0 min-[1180px]:origin-left', sunOpen ? 'min-[1180px]:left-14 opacity-100' : 'pointer-events-none opacity-0 min-[1180px]:left-0']"
          :inert="!sunOpen"
          :aria-hidden="!sunOpen"
        >
          <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 px-2.5 py-2">
            <div class="flex items-center justify-between gap-2">
              <button
                type="button"
                id="btn-tool-sun-show"
                @click="store.toggleSunShown()"
                :class="[
                  ...toolButton(store.showSun && store.daylightMode !== 'neutral'),
                  'shrink-0',
                  store.daylightMode === 'neutral' ? 'pointer-events-none opacity-35' : ''
                ]"
                :disabled="store.daylightMode === 'neutral'"
                :aria-label="t('tools.sun')"
                :aria-pressed="store.showSun && store.daylightMode !== 'neutral'"
              >
                <svg v-if="store.showSun" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                  <circle cx="12" cy="12" r="2.2" />
                  <path d="M4 6.5 20 17.5" />
                </svg>
                <svg v-else class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                  <circle cx="12" cy="12" r="2.2" />
                </svg>
                <span class="tool-tip"><Cms k="tools.sun" /></span>
              </button>
              <span class="min-w-0 flex-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <Cms k="tools.daylightMode" />
              </span>
              <span
                v-if="store.daylightMode !== 'neutral'"
                id="sun-time-label"
                class="text-[11px] font-bold tabular-nums text-slate-900"
              >{{ sunClock }}</span>
            </div>
            <div
              class="mt-1.5 grid grid-cols-3 gap-1"
              role="radiogroup"
              :aria-label="t('tools.daylightMode')"
            >
              <button
                v-for="mode in daylightModes"
                :key="mode.id"
                type="button"
                :id="`daylight-${mode.id}`"
                role="radio"
                :aria-checked="store.daylightMode === mode.id"
                :aria-label="t(mode.label)"
                :title="t(mode.hint)"
                @click="store.setDaylightMode(mode.id)"
                :class="[
                  'flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                  store.daylightMode === mode.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                ]"
              >
                <svg
                  v-if="mode.id === 'sun'"
                  class="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <circle cx="12" cy="12" r="3.5" />
                  <path d="M12 2.5v2M12 19.5V22M4.2 4.2l1.5 1.5M18.3 18.3l1.5 1.5M2.5 12H4.5M19.5 12H21.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5" />
                </svg>
                <svg
                  v-else-if="mode.id === 'moon'"
                  class="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3a6.8 6.8 0 0 0 11.5 11.5Z" />
                </svg>
                <svg
                  v-else
                  class="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M4 12h2M18 12h2" />
                </svg>
                <Cms :k="mode.label" />
              </button>
            </div>
            <div class="mt-1.5 grid grid-cols-4 gap-1" role="group" :aria-label="t('tools.facing')">
              <button
                v-for="bearing in bearings"
                :key="bearing.id"
                type="button"
                :id="`facing-${bearing.id}`"
                @click="store.setFacing(bearing.id)"
                :aria-label="t(bearing.name)"
                :aria-pressed="store.facing === bearing.id"
                :class="[
                  'flex h-7 items-center justify-center rounded-lg border text-[11px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                  store.facing === bearing.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                ]"
              >
                <Cms :k="bearing.letter" />
              </button>
            </div>
            <label
              class="mt-2 block"
              :class="store.daylightMode === 'neutral' ? 'pointer-events-none opacity-35' : ''"
            >
              <span class="sr-only"><Cms k="tools.sunTime" /></span>
              <input
                id="sun-hour"
                type="range"
                min="5"
                max="21"
                step="0.25"
                :value="store.sunHour"
                class="sun-hour h-1.5 w-full accent-slate-900"
                :class="store.daylightMode === 'neutral' ? 'cursor-not-allowed' : 'cursor-pointer'"
                :disabled="store.daylightMode === 'neutral'"
                :aria-disabled="store.daylightMode === 'neutral'"
                @input="onSunInput"
                @change="onSunCommit"
              />
            </label>
          </div>
        </div>
        <button
          type="button"
          id="btn-tool-sun"
          @click="toggleSun"
          :class="toolButton(sunOpen)"
          :aria-label="t('tools.sunTime')"
          :aria-expanded="sunOpen"
          aria-controls="sun-timebox"
        >
          <svg
            v-if="store.daylightMode === 'moon'"
            class="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3a6.8 6.8 0 0 0 11.5 11.5Z" />
          </svg>
          <svg
            v-else-if="store.daylightMode === 'neutral'"
            class="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M4 12h2M18 12h2" />
          </svg>
          <svg
            v-else
            class="w-6 h-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
          </svg>
          <span
            v-if="!sunOpen"
            class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
            :class="
              store.daylightMode === 'moon'
                ? 'bg-sky-700'
                : store.daylightMode === 'neutral'
                  ? 'bg-slate-400'
                  : 'bg-[#8a6a2f]'
            "
            aria-hidden="true"
          ></span>
          <span class="tool-tip"><Cms k="tools.sunTime" /></span>
        </button>
      </div>

      <div class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>

      <button
        v-if="store.viewMode === 'utsida'"
        type="button"
        id="btn-tool-topdown"
        @click="store.toggleGardenTopDown()"
        :class="[
          'group relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors',
          store.gardenTopDown
            ? 'bg-emerald-800 text-white shadow-2xs'
            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
        ]"
        :aria-label="t('garden.viewTopDown')"
        :aria-pressed="store.gardenTopDown"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <rect x="8" y="8" width="8" height="8" rx="1" />
          <path d="M12 3v5M12 16v5M3 12h5M16 12h5" opacity="0.5" />
        </svg>
        <span class="tool-tip"><Cms k="garden.viewTopDown" /></span>
      </button>

      <div v-if="store.viewMode === 'utsida'" class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>

      <button
        type="button"
        id="btn-tool-zoom-in"
        @click="$emit('zoom-in')"
        class="group relative w-12 h-12 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        :aria-label="t('tools.zoomIn')"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
          <line x1="11" y1="8" x2="11" y2="14" />
          <line x1="8" y1="11" x2="14" y2="11" />
        </svg>
        <span class="tool-tip"><Cms k="tools.zoomIn" /></span>
      </button>

      <div class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>

      <button
        type="button"
        id="btn-tool-zoom-out"
        @click="$emit('zoom-out')"
        class="group relative w-12 h-12 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        :aria-label="t('tools.zoomOut')"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
          <line x1="8" y1="11" x2="14" y2="11" />
        </svg>
        <span class="tool-tip"><Cms k="tools.zoomOut" /></span>
      </button>

      <template v-if="showFullscreenButton">
      <div class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>

      <button
        type="button"
        id="btn-tool-fullscreen"
        @click="toggleFullscreen"
        :class="[
          'group relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors',
          store.isFullscreen
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
        ]"
        :aria-label="store.isFullscreen ? t('tools.exitFullscreen') : t('tools.fullscreen')"
        :aria-pressed="store.isFullscreen"
      >
        <svg v-if="store.isFullscreen" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="4 14 10 14 10 20" />
          <polyline points="20 10 14 10 14 4" />
          <line x1="14" y1="10" x2="21" y2="3" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
        <svg v-else class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
        <span class="tool-tip"><Cms :k="store.isFullscreen ? 'tools.exitFullscreen' : 'tools.fullscreen'" /></span>
      </button>

      <div class="mx-1 hidden h-px bg-slate-100 min-[1180px]:block"></div>
      </template>

      <button
        v-if="store.isFullscreen"
        id="btn-tool-walkthrough-fullscreen"
        type="button"
        class="group relative flex h-12 w-12 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
        :aria-label="t('header.walkthrough')"
        @click="store.triggerDoorWalkthrough()"
      >
        <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M13 4h3a2 2 0 0 1 2 2v14" />
          <path d="M2 20h3" />
          <path d="M13 20h9" />
          <path d="M10 12v.01" />
          <path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z" />
        </svg>
        <span class="tool-tip"><Cms k="header.walkthrough" /></span>
      </button>

      <div ref="viewBox" class="relative">
        <div
          id="view-tools"
          ref="viewTray"
          class="z-30 origin-bottom-left transition-[opacity,left] duration-200 ease-out"
          :class="narrow && viewOpen
            ? 'relative w-fit opacity-100'
            : ['absolute bottom-[calc(100%+8px)] left-0 min-[1180px]:bottom-auto min-[1180px]:top-1/2 min-[1180px]:-translate-y-1/2 min-[1180px]:origin-left', viewOpen ? 'min-[1180px]:left-14 opacity-100' : 'pointer-events-none opacity-0']"
          :inert="!viewOpen"
          :aria-hidden="!viewOpen"
        >
          <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 p-1.5 flex items-center gap-1">
            <button
              type="button"
              id="btn-tool-reset-apply"
              @click="resetAndClose"
              class="group relative w-12 h-12 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              :aria-label="t('tools.resetView')"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span class="tool-tip"><Cms k="tools.resetView" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-mark-view"
              @click="markAndClose"
              :aria-pressed="Boolean(store.defaultView)"
              :aria-label="t('tools.markView')"
              :class="toolButton(Boolean(store.defaultView))"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <line x1="12" y1="9" x2="12" y2="15" />
                <line x1="9" y1="12" x2="15" y2="12" />
              </svg>
              <span class="tool-tip"><Cms k="tools.markView" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-inner-walls"
              @click="store.toggleInnerWalls()"
              :aria-pressed="store.showInnerWalls"
              :aria-label="store.showInnerWalls ? t('interior.hideInnerWalls') : t('interior.showInnerWalls')"
              :class="toolButton(store.showInnerWalls)"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M3 15h18M9 3v6M15 9v6M9 15v6" />
              </svg>
              <span class="tool-tip"><Cms k="interior.innerWalls" fallback="Innerväggar (gips)" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-framing"
              @click="store.framingWalkthrough ? store.stopFramingWalkthrough() : store.startFramingWalkthrough()"
              :aria-pressed="store.framingWalkthrough"
              :aria-label="t('header.framing')"
              :class="toolButton(store.framingWalkthrough)"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 7v14" />
                <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
              </svg>
              <span class="tool-tip"><Cms k="header.framing" fallback="Byggguide" /></span>
            </button>
          </div>
        </div>
        <button
          type="button"
          id="btn-tool-reset-view"
          @click="toggleView"
          :class="toolButton(viewOpen)"
          :aria-label="t('tools.resetView')"
          :aria-expanded="viewOpen"
          aria-controls="view-tools"
        >
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 7V5a2 2 0 0 1 2-2h2" />
            <path d="M17 3h2a2 2 0 0 1 2 2v2" />
            <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
            <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span
            v-if="!viewOpen"
            class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8a6a2f]"
            aria-hidden="true"
          ></span>
          <span class="tool-tip"><Cms k="tools.resetView" /></span>
        </button>
      </div>
    </div>

      <div class="mx-0.5 h-7 w-px shrink-0 bg-slate-200/70 min-[1180px]:hidden"></div>
    <!-- Bottom Button Row: Ruler toolbox / Undo / Redo / Notes -->
    <div class="tool-row pointer-events-auto flex shrink-0 items-end gap-1 min-[1180px]:items-center min-[1180px]:rounded-2xl min-[1180px]:border min-[1180px]:border-slate-200/80 min-[1180px]:bg-white/95 min-[1180px]:p-1.5 min-[1180px]:shadow-md min-[1180px]:backdrop-blur-md">
      <div ref="rulerBox" class="relative">
        <div
          id="ruler-tools"
          ref="rulerTray"
          class="z-30 origin-bottom-left transition-[opacity,left] duration-200 ease-out"
          :class="narrow && rulerOpen
            ? 'relative w-fit opacity-100'
            : ['absolute bottom-[calc(100%+8px)]', rulerOpen ? 'left-16 opacity-100' : 'pointer-events-none left-0 opacity-0']"
          :inert="!rulerOpen"
          :aria-hidden="!rulerOpen"
        >
          <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 p-1.5 flex items-center gap-1">
            <button
              type="button"
              id="btn-tool-dimensions"
              @click="store.toggleDimensions()"
              :class="toolButton(store.showDimensions)"
              :aria-label="t('tools.dimensions')"
              :aria-pressed="store.showDimensions"
            >
              <svg v-if="store.showDimensions" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                <circle cx="12" cy="12" r="2.2" />
                <path d="M4 6.5 20 17.5" />
              </svg>
              <svg v-else class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                <circle cx="12" cy="12" r="2.2" />
              </svg>
              <span class="tool-tip"><Cms k="tools.dimensions" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-tape"
              @click="store.toggleMeasure()"
              :class="[toolButton(store.measuring), store.measuring ? '!cursor-crosshair' : '']"
              :aria-label="t('tools.tape')"
              :aria-pressed="store.measuring"
            >
              <svg class="h-8 w-12" viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23.3 17.8V6.6l1.5-1.7.1-2.3h-3.4l-.2 2.3C20.4 3.4 17.2 1.5 12.6 1.5 6.4 1.5 2.2 5.8 2.2 11.2V19.5c0 1.6 1.6 2.9 3.8 2.9H46.2V17.8H23.3z" />
                <circle cx="12.7" cy="12.2" r="4.5" />
                <path stroke-linecap="butt" d="M26.4 22.4v-1.55M29.8 22.4v-1.55M33.2 22.4v-1.55M36.6 22.4v-1.55M40 22.4v-1.55M43.4 22.4v-1.55" />
              </svg>
              <span class="tool-tip"><Cms k="tools.tape" /></span>
            </button>
          </div>
        </div>
        <button
          type="button"
          id="btn-tool-measure"
          @click="toggleRuler"
          :class="toolButton(rulerOpen || store.measuring)"
          :aria-label="t('tools.ruler')"
          :aria-expanded="rulerOpen"
          aria-controls="ruler-tools"
        >
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
            <path d="m14.5 12.5 2-2" />
            <path d="m11.5 9.5 2-2" />
            <path d="m8.5 6.5 2-2" />
          </svg>
          <span
            v-if="!rulerOpen"
            class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8a6a2f]"
            aria-hidden="true"
          ></span>
          <span class="tool-tip"><Cms k="tools.ruler" /></span>
        </button>
      </div>

      <div class="w-px h-7 bg-slate-200/60 my-auto"></div>

      <!-- Undo -->
      <button
        type="button"
        id="btn-tool-undo"
        @click="store.undo()"
        class="group relative w-12 h-12 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors disabled:opacity-40"
        :class="store.canUndo ? '' : 'opacity-40'"
        :aria-label="t('tools.undo')"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="1 4 1 10 7 10" />
          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
        </svg>
        <span class="tool-tip"><Cms k="tools.undo" /></span>
      </button>

      <!-- Redo -->
      <button
        type="button"
        id="btn-tool-redo"
        @click="store.redo()"
        class="group relative w-12 h-12 rounded-xl flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        :class="store.canRedo ? '' : 'opacity-40'"
        :aria-label="t('tools.redo')"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </svg>
        <span class="tool-tip"><Cms k="tools.redo" /></span>
      </button>

      <div class="w-px h-7 bg-slate-200/60 my-auto"></div>

      <div ref="notesBox" class="relative">
        <div
          id="note-tools"
          ref="notesTray"
          class="z-30 origin-bottom-left transition-[opacity,left] duration-200 ease-out"
          :class="narrow && notesOpen
            ? 'relative w-fit opacity-100'
            : ['absolute bottom-[calc(100%+8px)]', notesOpen ? 'left-16 opacity-100' : 'pointer-events-none left-0 opacity-0']"
          :inert="!notesOpen"
          :aria-hidden="!notesOpen"
        >
          <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 p-1.5 flex items-center gap-1">
            <button
              type="button"
              id="btn-tool-notes-show"
              @click="store.showNotes = !store.showNotes"
              :class="toolButton(store.showNotes)"
              :aria-label="t('notes.tool')"
              :aria-pressed="store.showNotes"
            >
              <svg v-if="store.showNotes" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                <circle cx="12" cy="12" r="2.2" />
                <path d="M4 6.5 20 17.5" />
              </svg>
              <svg v-else class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2.8 12S6.2 7 12 7s9.2 5 9.2 5-3.4 5-9.2 5S2.8 12 2.8 12Z" />
                <circle cx="12" cy="12" r="2.2" />
              </svg>
              <span class="tool-tip"><Cms k="notes.tool" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-add-note"
              @click="store.addNote()"
              :class="[...toolButton(false), 'disabled:opacity-40']"
              :disabled="store.notes.length >= NOTE_LIMIT"
              :aria-label="store.notes.length >= NOTE_LIMIT ? t('notes.limit') : t('notes.add')"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              <span class="tool-tip"><Cms :k="store.notes.length >= NOTE_LIMIT ? 'notes.limit' : 'notes.add'" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-mood"
              @click="toggleMood"
              :class="toolButton(store.showMood)"
              :aria-label="t('mood.tool')"
              :aria-pressed="store.showMood"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
                <rect x="3.5" y="4" width="9" height="7.5" rx="1.2" />
                <rect x="11.5" y="9" width="9" height="7.5" rx="1.2" />
                <path d="M6.5 13.5h6.2V20H6.5z" />
              </svg>
              <span class="tool-tip"><Cms k="mood.tool" /></span>
            </button>
            <div class="w-px h-7 bg-slate-200/60"></div>
            <button
              type="button"
              id="btn-tool-expenses"
              @click="openExpensesView"
              class="relative flex items-center justify-center w-11 h-11 rounded-2xl transition-all duration-200 text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 active:scale-95"
              :aria-label="locale === 'en' ? 'Expense Tracker' : 'Kostnadsuppföljning'"
            >
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
              <span class="tool-tip">{{ locale === 'en' ? 'Expenses' : 'Kostnader' }}</span>
            </button>
          </div>
        </div>
        <button
          type="button"
          id="btn-tool-notes"
          @click="toggleNotesTray"
          :class="toolButton(notesOpen || store.showNotes || store.showMood)"
          :aria-label="t('notes.toolTray')"
          :aria-expanded="notesOpen"
          aria-controls="note-tools"
        >
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 4.5h9.5L19 8v11.5H6z" />
            <path d="M15 4.5V8h4" />
            <path d="M8.5 12h7" />
            <path d="M8.5 15.5h5" />
          </svg>
          <span
            v-if="!notesOpen"
            class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8a6a2f]"
            aria-hidden="true"
          ></span>
          <span class="tool-tip"><Cms k="notes.toolTray" /></span>
        </button>
      </div>

      <div class="w-px h-7 bg-slate-200/60 my-auto"></div>

      <div ref="colorBox" class="relative">
        <div
          id="color-tools"
          ref="colorTray"
          class="z-30 origin-bottom-left transition-[opacity,left] duration-200 ease-out"
          :class="narrow && colorOpen
            ? 'relative w-[min(320px,calc(100vw-2rem))] max-w-full opacity-100'
            : ['absolute bottom-[calc(100%+8px)]', colorOpen ? 'left-16 opacity-100' : 'pointer-events-none left-0 opacity-0']"
          :inert="!colorOpen"
          :aria-hidden="!colorOpen"
        >
          <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 p-2.5 w-[min(320px,calc(100vw-2rem))] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <Cms k="tools.colors" />
              </span>
              <button
                type="button"
                id="btn-tool-paint-brush"
                @click="store.togglePaintBrush()"
                :class="[...toolButton(store.paintBrushActive), 'shrink-0 !w-10 !h-10']"
                :aria-label="t('tools.paintBrush')"
                :aria-pressed="store.paintBrushActive"
              >
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M9.5 21a3.5 3.5 0 0 1-3.5-3.5V14l8.5-8.5 3.5 3.5L9.5 17.5" />
                  <path d="m14.5 5.5 3.5 3.5" />
                  <path d="M5 21h4" />
                </svg>
                <span class="tool-tip"><Cms k="tools.paintBrush" /></span>
              </button>
            </div>

            <div
              class="grid grid-cols-4 gap-1"
              role="radiogroup"
              :aria-label="t('tools.paintTarget')"
            >
              <button
                v-for="target in paintTargets"
                :key="target.id"
                type="button"
                :id="`paint-target-${target.id}`"
                role="radio"
                :aria-checked="store.paintBrushTarget === target.id"
                :aria-label="t(target.label)"
                @click="store.setPaintBrushTarget(target.id)"
                :class="[
                  'h-7 rounded-lg border text-[10px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900',
                  store.paintBrushTarget === target.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                ]"
              >
                <Cms :k="target.label" />
              </button>
            </div>

            <div>
              <p class="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <Cms k="tools.paintSwatches" />
              </p>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="mat in MATERIAL_OPTIONS"
                  :key="mat.id"
                  type="button"
                  :id="`paint-swatch-${mat.id}`"
                  class="h-8 w-8 rounded-lg border shadow-xs transition ring-offset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  :class="store.paintBrushColor === mat.id
                    ? 'border-slate-900 ring-2 ring-slate-900'
                    : 'border-slate-300 hover:border-slate-400'"
                  :style="{ backgroundColor: mat.colorHex }"
                  :aria-label="mat.name"
                  :aria-pressed="store.paintBrushColor === mat.id"
                  @click="store.setPaintBrushColor(mat.id)"
                />
                <button
                  v-for="paint in store.savedPaints"
                  :key="paint.id"
                  type="button"
                  :id="`paint-swatch-saved-${paint.id}`"
                  class="h-8 w-8 rounded-lg border shadow-xs transition ring-offset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  :class="store.paintBrushColor === paint.id || store.paintBrushColor === paint.hex
                    ? 'border-slate-900 ring-2 ring-slate-900'
                    : 'border-slate-300 hover:border-slate-400'"
                  :style="{ backgroundColor: paint.hex }"
                  :aria-label="paint.hex"
                  :aria-pressed="store.paintBrushColor === paint.id || store.paintBrushColor === paint.hex"
                  @click="store.setPaintBrushColor(paint.id)"
                />
                <label
                  class="relative h-8 w-8 cursor-pointer overflow-hidden rounded-lg border border-dashed border-slate-300 hover:border-slate-400"
                  :aria-label="t('tools.paintCustom')"
                >
                  <span
                    class="absolute inset-0"
                    :style="{ background: store.paintBrushColor?.startsWith('#') ? store.paintBrushColor : 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }"
                  />
                  <input
                    id="paint-swatch-custom"
                    type="color"
                    class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    :value="store.paintBrushColor?.startsWith('#') ? store.paintBrushColor : '#64748b'"
                    @input="onPaintCustomColor"
                  />
                </label>
              </div>
            </div>

            <div v-if="store.savedColorCombos.length">
              <p class="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <Cms k="tools.paintCombos" />
              </p>
              <div class="flex max-h-28 flex-col gap-1 overflow-y-auto">
                <button
                  v-for="combo in store.savedColorCombos"
                  :key="combo.id"
                  type="button"
                  :id="`paint-combo-${combo.id}`"
                  class="flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  :class="store.activeColorComboId === combo.id
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'"
                  @click="applyComboFromTray(combo.id)"
                >
                  <span class="flex shrink-0 -space-x-1" aria-hidden="true">
                    <span
                      class="h-5 w-5 rounded-md border border-slate-300"
                      :style="{ backgroundColor: trayComboFacadeHex(combo) }"
                    />
                    <span
                      class="h-5 w-5 rounded-md border border-slate-300"
                      :style="{ backgroundColor: trayComboTrimHex(combo.cornerColor, trayComboFacadeHex(combo)) }"
                    />
                    <span
                      class="h-5 w-5 rounded-md border border-slate-300"
                      :style="{ backgroundColor: trayComboTrimHex(combo.frameColor, trayComboFacadeHex(combo)) }"
                    />
                  </span>
                  <span class="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-900">{{ combo.name }}</span>
                </button>
              </div>
            </div>

            <p class="text-[10px] leading-snug text-slate-500">
              <Cms k="tools.paintBrushHint" />
            </p>
          </div>
        </div>
        <button
          type="button"
          id="btn-tool-colors"
          @click="toggleColorTray"
          :class="toolButton(colorOpen || store.paintBrushActive)"
          :aria-label="t('tools.colors')"
          :aria-expanded="colorOpen"
          aria-controls="color-tools"
        >
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a9 9 0 1 0 0 18c.7 0 1.2-.6 1-1.2-.3-.9.2-1.8 1.1-2.1A3.5 3.5 0 0 0 17 11a5 5 0 0 0-5-8Z" />
            <circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
            <circle cx="10" cy="7.8" r="1" fill="currentColor" stroke="none" />
            <circle cx="14.2" cy="7.8" r="1" fill="currentColor" stroke="none" />
          </svg>
          <span
            v-if="!colorOpen"
            class="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8a6a2f]"
            aria-hidden="true"
          ></span>
          <span class="tool-tip"><Cms k="tools.colors" /></span>
        </button>
      </div>

      <div class="w-px h-7 bg-slate-200/60 my-auto"></div>

      <button
        type="button"
        id="btn-tool-house-chat"
        @click="toggleHouseChat"
        :class="[
          ...toolButton(false),
          chatOpen ? 'bg-orange-50 text-[#f25e0d] ring-1 ring-inset ring-[#f25e0d]' : ''
        ]"
        :aria-label="t('tools.houseChat')"
        :aria-expanded="chatOpen"
        aria-controls="house-chat-panel"
      >
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 9h8" />
          <path d="M8 13h5" />
        </svg>
        <span class="tool-tip"><Cms k="tools.houseChat" /></span>
      </button>

      <div class="w-px h-7 bg-slate-200/60 my-auto"></div>

      <button
        type="button"
        id="btn-tool-ai-concierge"
        @click="toggleAi"
        :class="[
          ...toolButton(false),
          aiOpen ? 'bg-orange-50 ring-1 ring-inset ring-[#f25e0d]' : ''
        ]"
        :aria-label="t('tools.aiConcierge')"
        :aria-expanded="aiOpen"
        aria-controls="ai-concierge-panel"
      >
        <img src="/brand/icon_aiconcierge.svg" alt="" class="h-8 w-9 object-contain" />
        <span class="tool-tip"><Cms k="tools.aiConcierge" /></span>
      </button>
    </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { MATERIAL_OPTIONS, useConfigStore, type PaintBrushTarget } from '../store/useConfigStore';
import { NOTE_LIMIT } from '../notes/board';
import { formatSunHour } from '../three-engine/sunPosition';
import { useLabels } from '../i18n';
import Cms from './Cms.vue';
import { searchAction, searchRequest } from '../search/run';

const store = useConfigStore();
const sunClock = computed(() => formatSunHour(store.sunHour));
const bearings = [
  { id: 'north', letter: 'tools.letterNorth', name: 'tools.north' },
  { id: 'east', letter: 'tools.letterEast', name: 'tools.east' },
  { id: 'south', letter: 'tools.letterSouth', name: 'tools.south' },
  { id: 'west', letter: 'tools.letterWest', name: 'tools.west' }
] as const;
const daylightModes = [
  { id: 'sun', label: 'tools.daylightSun', hint: 'tools.daylightSunHint' },
  { id: 'moon', label: 'tools.daylightMoon', hint: 'tools.daylightMoonHint' },
  { id: 'neutral', label: 'tools.daylightNeutral', hint: 'tools.daylightNeutralHint' }
] as const;
const paintTargets: { id: PaintBrushTarget; label: string }[] = [
  { id: 'auto', label: 'tools.paintTargetAuto' },
  { id: 'facade', label: 'tools.paintTargetFacade' },
  { id: 'frame', label: 'tools.paintTargetFrame' },
  { id: 'corner', label: 'tools.paintTargetCorner' }
];

function onSunInput(event: Event) {
  store.previewSunHour(Number((event.target as HTMLInputElement).value));
}

function onSunCommit(event: Event) {
  store.commitSunHour(Number((event.target as HTMLInputElement).value));
}

function onPaintCustomColor(event: Event) {
  const value = (event.target as HTMLInputElement).value;
  if (value) store.setPaintBrushColor(value);
}

function trayComboFacadeHex(combo: { material: string; paintHex: string | null }) {
  if (combo.paintHex) return combo.paintHex;
  return MATERIAL_OPTIONS.find((item) => item.id === combo.material)?.colorHex ?? '#e8d8be';
}

function trayComboTrimHex(key: string, facadeHex: string) {
  if (key === 'same') return facadeHex;
  if (key.startsWith('#')) return key;
  return MATERIAL_OPTIONS.find((item) => item.id === key)?.colorHex ?? facadeHex;
}

function applyComboFromTray(id: string) {
  store.applyColorCombo(id);
  store.setPaintBrushActive(false);
}
const router = useRouter();
const { t, locale } = useLabels();
const rulerOpen = ref(false);
const sunOpen = ref(false);
const viewOpen = ref(false);
const notesOpen = ref(false);
const colorOpen = ref(false);
const rulerBox = ref<HTMLElement | null>(null);
const sunBox = ref<HTMLElement | null>(null);
const viewBox = ref<HTMLElement | null>(null);
const notesBox = ref<HTMLElement | null>(null);
const colorBox = ref<HTMLElement | null>(null);
const sunTray = ref<HTMLElement | null>(null);
const viewTray = ref<HTMLElement | null>(null);
const rulerTray = ref<HTMLElement | null>(null);
const notesTray = ref<HTMLElement | null>(null);
const colorTray = ref<HTMLElement | null>(null);
const toolScroll = ref<HTMLElement | null>(null);
let tipFromPointer = false;
const toolsOpen = ref(true);
const narrow = ref(typeof window !== 'undefined' && window.matchMedia('(max-width: 1179px)').matches);
let manualFullscreen = false;

const { aiOpen, chatOpen } = defineProps<{
  aiOpen: boolean;
  chatOpen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'zoom-in'): void;
  (e: 'zoom-out'): void;
  (e: 'reset-view'): void;
  (e: 'mark-view'): void;
  (e: 'toggle-ai'): void;
  (e: 'close-ai'): void;
  (e: 'toggle-chat'): void;
  (e: 'close-chat'): void;
}>();

function tipButton(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const host = target.closest('button');
  if (!host?.classList.contains('group') || !host.querySelector(':scope > .tool-tip')) return null;
  return host;
}

function onTipOver(event: PointerEvent) {
  const host = tipButton(event.target);
  if (!host) return;
  if (host.getAttribute('aria-expanded') === 'true') {
    host.classList.remove('tip-open');
    return;
  }
  host.classList.add('tip-open');
}

function onTipOut(event: PointerEvent) {
  const host = tipButton(event.target);
  if (!host) return;
  const next = event.relatedTarget;
  if (next instanceof Node && host.contains(next)) return;
  host.classList.remove('tip-open');
}

function onTipDown(event: PointerEvent) {
  if (tipButton(event.target)) tipFromPointer = true;
}

function onTipFocus(event: FocusEvent) {
  const host = tipButton(event.target);
  const fromPointer = tipFromPointer;
  tipFromPointer = false;
  if (!host || fromPointer || host.getAttribute('aria-expanded') === 'true') return;
  host.classList.add('tip-open');
}

function onTipBlur(event: FocusEvent) {
  tipButton(event.target)?.classList.remove('tip-open');
}

function clearPointerTip() {
  tipFromPointer = false;
}

function toolButton(active: boolean) {
  return [
    'group relative w-12 h-12 cursor-pointer touch-manipulation rounded-xl flex items-center justify-center transition-colors',
    active
      ? 'bg-slate-900 text-white shadow-2xs'
      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
  ];
}

function narrowTools() {
  return window.matchMedia('(max-width: 1179px)').matches;
}

function resetTrayStyle(tray: HTMLElement | null) {
  if (!tray) return;
  tray.style.position = '';
  tray.style.left = '';
  tray.style.right = '';
  tray.style.top = '';
  tray.style.bottom = '';
  tray.style.marginLeft = '';
}

function clampTray(tray: HTMLElement | null, open: boolean) {
  if (!tray) return;
  if (!narrowTools()) {
    tray.style.transform = '';
    return;
  }
  if (!open) return;
  tray.style.transform = '';
  const bounds = toolScroll.value?.getBoundingClientRect();
  if (!bounds) return;
  const rect = tray.getBoundingClientRect();
  const pad = 4;
  let shift = 0;
  const overflowRight = rect.right - bounds.right;
  if (overflowRight > 1) shift -= overflowRight + pad;
  const overflowLeft = bounds.left - (rect.left + shift);
  if (overflowLeft > 1) shift += overflowLeft + pad;
  if (Math.abs(shift) > 1) tray.style.transform = `translateX(${Math.round(shift)}px)`;
}

async function anchorOpenTray() {
  await nextTick();
  resetTrayStyle(sunTray.value);
  resetTrayStyle(viewTray.value);
  resetTrayStyle(rulerTray.value);
  resetTrayStyle(notesTray.value);
  resetTrayStyle(colorTray.value);
  clampTray(sunTray.value, sunOpen.value);
  clampTray(viewTray.value, viewOpen.value);
  clampTray(rulerTray.value, rulerOpen.value);
  clampTray(notesTray.value, notesOpen.value);
  clampTray(colorTray.value, colorOpen.value);
}

function closeTrays() {
  sunOpen.value = false;
  viewOpen.value = false;
  rulerOpen.value = false;
  notesOpen.value = false;
  colorOpen.value = false;
  resetTrayStyle(sunTray.value);
  resetTrayStyle(viewTray.value);
  resetTrayStyle(rulerTray.value);
  resetTrayStyle(notesTray.value);
  resetTrayStyle(colorTray.value);
}

function toggleTools() {
  toolsOpen.value = !toolsOpen.value;
  if (!toolsOpen.value) closeTrays();
}

let scrollLeft = 0;
let ignoreToolScroll = false;

function noteScrollLeft() {
  scrollLeft = toolScroll.value?.scrollLeft ?? 0;
}

function holdScrollClose() {
  ignoreToolScroll = true;
  void nextTick(() => {
    requestAnimationFrame(() => {
      noteScrollLeft();
      ignoreToolScroll = false;
    });
  });
}

function onToolScroll() {
  if (!narrowTools() || !toolScroll.value) return;
  const left = toolScroll.value.scrollLeft;
  const moved = Math.abs(left - scrollLeft) > 2;
  scrollLeft = left;
  if (ignoreToolScroll || !moved) return;
  if (sunOpen.value || viewOpen.value || rulerOpen.value || notesOpen.value || colorOpen.value) closeTrays();
}

function toggleSun() {
  holdScrollClose();
  sunOpen.value = !sunOpen.value;
  if (sunOpen.value) {
    emit('close-ai');
    viewOpen.value = false;
    rulerOpen.value = false;
    notesOpen.value = false;
    colorOpen.value = false;
  }
  void anchorOpenTray();
}

function toggleView() {
  holdScrollClose();
  viewOpen.value = !viewOpen.value;
  if (viewOpen.value) {
    emit('close-ai');
    sunOpen.value = false;
    rulerOpen.value = false;
    notesOpen.value = false;
    colorOpen.value = false;
  }
  void anchorOpenTray();
}

function toggleRuler() {
  holdScrollClose();
  rulerOpen.value = !rulerOpen.value;
  if (rulerOpen.value) {
    emit('close-ai');
    sunOpen.value = false;
    viewOpen.value = false;
    notesOpen.value = false;
    colorOpen.value = false;
  }
  void anchorOpenTray();
}

function toggleNotesTray() {
  holdScrollClose();
  notesOpen.value = !notesOpen.value;
  if (notesOpen.value) {
    emit('close-ai');
    sunOpen.value = false;
    viewOpen.value = false;
    rulerOpen.value = false;
    colorOpen.value = false;
  }
  void anchorOpenTray();
}

function toggleColorTray() {
  holdScrollClose();
  colorOpen.value = !colorOpen.value;
  if (colorOpen.value) {
    emit('close-ai');
    sunOpen.value = false;
    viewOpen.value = false;
    rulerOpen.value = false;
    notesOpen.value = false;
  }
  void anchorOpenTray();
}

function toggleMood() {
  emit('close-ai');
  store.showMood = !store.showMood;
}

function openExpensesView() {
  emit('close-ai');
  void router.push('/expenses');
}

function toggleAi() {
  sunOpen.value = false;
  viewOpen.value = false;
  rulerOpen.value = false;
  notesOpen.value = false;
  colorOpen.value = false;
  store.showMood = false;
  emit('close-chat');
  emit('toggle-ai');
}

function toggleHouseChat() {
  sunOpen.value = false;
  viewOpen.value = false;
  rulerOpen.value = false;
  notesOpen.value = false;
  colorOpen.value = false;
  store.showMood = false;
  emit('close-ai');
  emit('toggle-chat');
}

function resetAndClose() {
  viewOpen.value = false;
  emit('reset-view');
}

function markAndClose() {
  viewOpen.value = false;
  emit('mark-view');
}

let tourTray: string | null = null;

function applySearchNavigation() {
  const action = searchAction.value;
  if (!action || action.path !== '/build') return;
  const tool = action.tool;
  sunOpen.value = tool === 'sun';
  viewOpen.value = tool === 'view';
  rulerOpen.value = tool === 'ruler';
  notesOpen.value = tool === 'notes';
  colorOpen.value = tool === 'color';
  if (tool === 'sun' || tool === 'view' || tool === 'ruler' || tool === 'notes' || tool === 'color') {
    if (narrowTools()) toolsOpen.value = true;
    void anchorOpenTray();
  } else {
    closeTrays();
  }
}

watch(searchRequest, applySearchNavigation);

function onTourTools(event: Event) {
  const tray = (event as CustomEvent<{ tray?: string }>).detail?.tray ?? 'none';
  tourTray = tray === 'none' ? null : tray;
  const showTools = tray === 'dock' || tray === 'sun' || tray === 'view' || tray === 'ruler' || tray === 'notes' || tray === 'color';
  if (narrowTools() && showTools) toolsOpen.value = true;
  sunOpen.value = tray === 'sun';
  viewOpen.value = tray === 'view';
  rulerOpen.value = tray === 'ruler';
  notesOpen.value = tray === 'notes';
  colorOpen.value = tray === 'color';
  store.showMood = tray === 'mood';
  if (tray !== 'ai') emit('close-ai');
  void anchorOpenTray();
}

function onDocumentPointerDown(event: PointerEvent) {
  if (tourTray) return;
  const target = event.target;
  if (!(target instanceof Node)) return;
  window.setTimeout(() => {
    if (!(target instanceof Node)) return;
    if (rulerOpen.value && !rulerBox.value?.contains(target)) rulerOpen.value = false;
    if (sunOpen.value && !sunBox.value?.contains(target)) sunOpen.value = false;
    if (viewOpen.value && !viewBox.value?.contains(target)) viewOpen.value = false;
    if (notesOpen.value && !notesBox.value?.contains(target)) notesOpen.value = false;
    if (colorOpen.value && !colorBox.value?.contains(target)) colorOpen.value = false;
  }, 0);
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || tourTray) return;
  closeTrays();
  store.setPaintBrushActive(false);
  emit('close-ai');
  if (manualFullscreen) exitManualFullscreen();
}

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenRoot = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function fullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenRoot;
  const request = typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function';
  return request && (document.fullscreenEnabled || doc.webkitFullscreenEnabled === true);
}

const canFullscreen = ref(fullscreenSupported());
const showFullscreenButton = computed(() => store.isFullscreen || (canFullscreen.value && !narrow.value));

function nativeFullscreenElement() {
  const doc = document as FullscreenDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function resizeAfterFullscreen() {
  window.setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
}

function enterManualFullscreen() {
  manualFullscreen = true;
  store.setIsFullscreen(true);
  resizeAfterFullscreen();
}

function exitManualFullscreen() {
  manualFullscreen = false;
  store.setIsFullscreen(false);
  resizeAfterFullscreen();
}

function syncFullscreen() {
  if (manualFullscreen) return;
  store.setIsFullscreen(nativeFullscreenElement() != null);
  resizeAfterFullscreen();
}

async function toggleFullscreen() {
  closeTrays();
  if (manualFullscreen) {
    exitManualFullscreen();
    return;
  }
  if (nativeFullscreenElement()) {
    const doc = document as FullscreenDocument;
    const exit = document.exitFullscreen?.bind(document) ?? doc.webkitExitFullscreen?.bind(document);
    if (exit) await exit();
    return;
  }
  const root = document.documentElement as FullscreenRoot;
  const request = root.requestFullscreen?.bind(root) ?? root.webkitRequestFullscreen?.bind(root);
  const doc = document as FullscreenDocument;
  const enabled = document.fullscreenEnabled || doc.webkitFullscreenEnabled === true;
  if (!request || !enabled) {
    enterManualFullscreen();
    return;
  }
  try {
    await request();
  } catch {
    enterManualFullscreen();
  }
}

onMounted(() => {
  narrow.value = narrowTools();
  noteScrollLeft();
  syncFullscreen();
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('pointerdown', onDocumentPointerDown);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onToolResize);
  window.addEventListener('pointerup', clearPointerTip);
  window.addEventListener('builder:onboarding-tools', onTourTools);
  applySearchNavigation();
});

function onToolResize() {
  narrow.value = narrowTools();
  void anchorOpenTray();
}

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncFullscreen);
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('builder:onboarding-tools', onTourTools);
  window.removeEventListener('resize', onToolResize);
  window.removeEventListener('pointerup', clearPointerTip);
});

</script>

<style scoped>
button {
  cursor: pointer;
  touch-action: manipulation;
}
.tool-tip {
  pointer-events: none;
  position: absolute;
  left: calc(100% + 8px);
  top: 50%;
  z-index: 30;
  transform: translateY(-50%);
  white-space: nowrap;
  border-radius: 8px;
  background: #0f172a;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  padding: 6px 8px;
  opacity: 0;
  box-shadow: 0 8px 18px rgb(15 23 42 / 0.18);
}
.group.tip-open > .tool-tip {
  opacity: 1;
}
.group[aria-expanded='true'] > .tool-tip {
  opacity: 0;
}
@media (min-width: 1180px) {
  .tool-row .tool-tip,
  #sun-timebox .tool-tip,
  #view-tools .tool-tip,
  #ruler-tools .tool-tip,
  #note-tools .tool-tip,
  #color-tools .tool-tip {
    top: auto;
    bottom: calc(100% + 8px);
    left: 50%;
    transform: translateX(-50%);
  }
}
@media (max-width: 1179px) {
  .tool-tip {
    display: none;
  }
}
</style>
