<template>
  <div class="space-y-4">
    <!-- Blueprint Active Alert -->
    <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
      <p class="text-xs font-semibold text-emerald-900 mb-1"><Cms k="interior.blueprintMode" fallback="Blueprint-läge Aktivt" /></p>
      <p class="text-[11px] text-emerald-800 leading-snug">
        <Cms k="interior.blueprintDesc" fallback="Klicka och dra i vyn för att rita, eller be AI-assistenten generera en planlösning." />
      </p>
    </div>

    <!-- Inner Walls / Drywall Toggle Switch -->
    <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      <div class="min-w-0 pr-2">
        <h4 class="text-xs font-bold text-slate-800"><Cms k="interior.innerWalls" fallback="Innerväggar (gips)" /></h4>
        <p class="text-[11px] text-slate-500 leading-snug"><Cms k="interior.innerWallsHint" fallback="Visa eller dölj vita gipsväggar" /></p>
      </div>
      <button
        type="button"
        role="switch"
        id="toggle-inner-walls"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        :class="store.showInnerWalls ? 'bg-slate-900' : 'bg-slate-300'"
        :aria-checked="store.showInnerWalls"
        :aria-label="store.showInnerWalls ? t('interior.hideInnerWalls') : t('interior.showInnerWalls')"
        @click="store.toggleInnerWalls()"
      >
        <span
          class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out"
          :class="store.showInnerWalls ? 'translate-x-5' : 'translate-x-0'"
        ></span>
      </button>
    </div>

    <!-- Concrete house inner partition walls (Påbyggnad betong only) -->
    <div
      v-if="store.selectedSizeId === 'size-paabyggnad' && store.concreteHeight > CONCRETE_FOUNDATION_HEIGHT_MM"
      class="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
    >
      <div class="flex items-center justify-between gap-3">
        <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Cms k="category.concreteWalls" />
        </h4>
        <button
          type="button"
          id="btn-add-concrete-wall"
          class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="store.concreteWalls.length >= 8"
          @click="store.addConcreteWall()"
        >
          <Cms k="category.addConcreteWall" />
        </button>
      </div>
      <p class="mt-1.5 text-[11px] leading-snug text-slate-500">
        <Cms k="category.concreteWallsHint" />
      </p>
      <div
        v-for="wall in store.concreteWalls"
        :key="wall.id"
        class="mt-2.5 grid grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_auto] items-end gap-2 border-t border-slate-100 pt-2"
      >
        <div class="min-w-0">
          <span class="mb-1 block text-[11px] font-semibold text-slate-600">
            <Cms k="category.concreteWallRun" />
          </span>
          <div class="flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              class="min-h-7 flex-1 rounded-md px-1.5 text-[11px] font-bold focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-900"
              :class="wall.axis === 'x' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'"
              :aria-pressed="wall.axis === 'x'"
              @click="store.setConcreteWall(wall.id, { axis: 'x' })"
            >
              <Cms k="category.concreteWallAcross" />
            </button>
            <button
              type="button"
              class="min-h-7 flex-1 rounded-md px-1.5 text-[11px] font-bold focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-900"
              :class="wall.axis === 'z' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'"
              :aria-pressed="wall.axis === 'z'"
              @click="store.setConcreteWall(wall.id, { axis: 'z' })"
            >
              <Cms k="category.concreteWallAlong" />
            </button>
          </div>
        </div>
        <label class="block min-w-0">
          <span class="mb-1 block text-[11px] font-semibold text-slate-600">
            <Cms k="category.concreteWallPlace" />
            <span class="font-medium text-slate-400"> ({{ t('category.unitCm') }})</span>
          </span>
          <input
            type="number"
            class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-slate-900"
            :min="concreteWallLimit(wall.axis, 'min')"
            :max="concreteWallLimit(wall.axis, 'max')"
            step="1"
            :value="centimetres(wall.offsetMm)"
            @change="commitConcreteWall(wall.id, $event)"
          />
        </label>
        <button
          type="button"
          class="mb-px flex h-[30px] w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-900"
          :aria-label="t('category.removeConcreteWall')"
          @click="store.removeConcreteWall(wall.id)"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
    </div>
    <p
      v-else-if="store.selectedSizeId === 'size-paabyggnad'"
      class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-snug text-slate-600"
    >
      <Cms k="category.concreteWallsRemoved" />
    </p>

    <!-- Interior Sub-tabs -->
    <div class="flex border-b border-slate-200 gap-4 mb-2">
      <button
        type="button"
        @click="interiorTab = 'layout'"
        :class="interiorTabClass('layout')"
      >
        <Cms k="interior.layout" fallback="Planlösning" />
      </button>
      <button
        type="button"
        id="interior-tab-furniture"
        @click="interiorTab = 'furniture'"
        :class="interiorTabClass('furniture')"
      >
        <Cms k="interior.furnitureTab" />
      </button>
      <button
        type="button"
        :disabled="!floorPlanOpen"
        :aria-disabled="!floorPlanOpen"
        :title="floorPlanOpen ? undefined : t('interior.planLocked')"
        @click="openInteriorTab('plumbing')"
        :class="interiorTabClass('plumbing', !floorPlanOpen)"
      >
        <Cms k="interior.plumbing" fallback="Våtrum & VVS" />
      </button>
      <button
        type="button"
        :disabled="!floorPlanOpen"
        :aria-disabled="!floorPlanOpen"
        :title="floorPlanOpen ? undefined : t('interior.planLocked')"
        @click="openInteriorTab('electrical')"
        :class="interiorTabClass('electrical', !floorPlanOpen)"
      >
        <Cms k="interior.electrical" fallback="El & Ljus" />
      </button>
    </div>

    <div v-if="interiorTab === 'layout'" class="space-y-2">
      <button
        type="button"
        class="h-11 w-full rounded-xl text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed"
        :class="Object.keys(store.placedRooms).length === 0
          ? 'bg-slate-100 text-slate-400'
          : store.floorPlanDone
            ? 'bg-slate-900 text-white'
            : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'"
        :disabled="Object.keys(store.placedRooms).length === 0"
        :aria-pressed="store.floorPlanDone"
        @click="store.setFloorPlanDone(!store.floorPlanDone)"
      >
        <Cms k="interior.planDone" fallback="Planlösningen är klar" />
      </button>
      <p v-if="!floorPlanOpen" class="text-[11px] leading-relaxed text-slate-500">
        <Cms k="interior.planDoneHint" fallback="Placera rummen, markera sedan planlösningen som klar." />
      </p>
    </div>

    <!-- Layout Content -->
    <template v-if="interiorTab === 'layout'">
      <div>
        <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2"><Cms k="interior.rooms" fallback="Dra & Släpp Rum" /></h4>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'place_room_bedroom' ? 'default' : 'place_room_bedroom')"
            :class="[
              'p-2 border rounded-lg text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors',
              store.interactionMode === 'place_room_bedroom'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            ]"
          >
            <div class="flex flex-col items-center">
              <span><Cms k="interior.bedroom" fallback="Sovrum" /></span>
              <span class="text-[10px] font-normal opacity-75">3.0 x 3.0 m</span>
            </div>
          </button>
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'place_room_bathroom' ? 'default' : 'place_room_bathroom')"
            :class="[
              'p-2 border rounded-lg text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors',
              store.interactionMode === 'place_room_bathroom'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            ]"
          >
            <div class="flex flex-col items-center">
              <span><Cms k="interior.bathroom" fallback="Badrum" /></span>
              <span class="text-[10px] font-normal opacity-75">2.0 x 2.0 m</span>
            </div>
          </button>
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'place_room_kitchen' ? 'default' : 'place_room_kitchen')"
            :class="[
              'p-2 border rounded-lg text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors',
              store.interactionMode === 'place_room_kitchen'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            ]"
          >
            <div class="flex flex-col items-center">
              <span><Cms k="interior.kitchen" fallback="Kök / Pentry" /></span>
              <span class="text-[10px] font-normal opacity-75">3.0 x 2.0 m</span>
            </div>
          </button>
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'place_room_storage' ? 'default' : 'place_room_storage')"
            :class="[
              'p-2 border rounded-lg text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors',
              store.interactionMode === 'place_room_storage'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            ]"
          >
            <div class="flex flex-col items-center">
              <span><Cms k="interior.storage" fallback="Förråd" /></span>
              <span class="text-[10px] font-normal opacity-75">1.5 x 1.5 m</span>
            </div>
          </button>
        </div>
        <p class="text-[11px] text-slate-500 mt-2"><Cms k="interior.layoutHint" fallback="Dra in zoner för att automatiskt generera innerväggar runt dem." /></p>

        <div v-if="Object.keys(store.placedRooms).length > 0" class="mt-4 pt-4 border-t border-slate-200">
          <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider"><Cms k="interior.placedRooms" fallback="Placerade Rum" /></h4>
          <p class="mb-2 mt-1 text-[11px] leading-relaxed text-slate-500"><Cms k="interior.placedRoomsHint" fallback="Dra rummet i vyn. Ändra storlek här." /></p>
          <div
            v-for="(room, id) in store.placedRooms"
            :key="id"
            class="mb-3 space-y-1 rounded-lg px-1.5 py-1"
            :class="store.selectedRoomId === id ? 'bg-slate-50' : ''"
          >
            <div class="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
              <button type="button" class="min-w-0 text-left capitalize" @click="store.selectRoom(String(id))">
                <Cms v-if="room.type === 'bedroom'" k="interior.bedroom" fallback="Sovrum" />
                <Cms v-else-if="room.type === 'bathroom'" k="interior.bathroom" fallback="Badrum" />
                <Cms v-else-if="room.type === 'kitchen'" k="interior.kitchen" fallback="Kök / Pentry" />
                <Cms v-else k="interior.storage" fallback="Förråd" />
                {{ id.split('_')[1] }}
              </button>
              <span class="flex shrink-0 items-center gap-2">
                <span class="text-[10px] tabular-nums">{{ room.w.toFixed(1) }} × {{ room.d.toFixed(1) }} m</span>
                <button
                  type="button"
                  class="text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                  :title="t('interior.maximizeRoomHint')"
                  @click="store.maximizePlacedRoom(String(id))"
                >
                  <Cms k="interior.maximizeRoom" fallback="Maximera" />
                </button>
                <button
                  type="button"
                  class="text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                  @click="store.removePlacedRoom(String(id))"
                >
                  <Cms k="interior.deleteRoom" fallback="Ta bort" />
                </button>
              </span>
            </div>
            <div class="flex gap-2">
              <label class="flex-1 flex items-center gap-2 text-[10px] font-medium text-slate-600">
                <Cms k="interior.width" fallback="Bredd:" />
                <input type="range" min="1.0" max="6.0" step="0.1" v-model.number="room.w" class="w-full accent-slate-900" @change="store.commitRooms()" />
              </label>
              <label class="flex-1 flex items-center gap-2 text-[10px] font-medium text-slate-600">
                <Cms k="interior.depth" fallback="Djup:" />
                <input type="range" min="1.0" max="6.0" step="0.1" v-model.number="room.d" class="w-full accent-slate-900" @change="store.commitRooms()" />
              </label>
            </div>
            <button
              type="button"
              role="switch"
              class="flex min-h-11 w-full items-center justify-between rounded-lg px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              :aria-checked="room.wallsVisible"
              :aria-label="room.wallsVisible ? t('interior.hideRoomWalls') : t('interior.showRoomWalls')"
              @click="store.toggleRoomWalls(String(id))"
            >
              <Cms k="interior.roomWalls" fallback="Väggar" />
              <span
                class="relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out"
                :class="room.wallsVisible ? 'bg-slate-900' : 'bg-slate-300'"
                aria-hidden="true"
              >
                <span
                  class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out"
                  :class="room.wallsVisible ? 'translate-x-5' : 'translate-x-0'"
                ></span>
              </span>
            </button>
          </div>
        </div>
      </div>

    </template>

    <template v-if="interiorTab === 'furniture'">
      <section id="interior-furniture-inventory" class="mt-4 space-y-2 border-t border-slate-200 pt-4">
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-800"><Cms k="interior.furnitureTitle" /></h4>
          <p class="mt-1 text-[11px] leading-relaxed text-slate-500"><Cms k="interior.furnitureHint" /></p>
        </div>
        <button
          id="interior-add-modern-armchair"
          type="button"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          @click="store.addModernArmchair()"
        >
          + {{ t('interior.addModernArmchair') }}
        </button>
        <p v-if="store.interiorFurnitureItems.length === 0" class="text-[11px] text-slate-500">
          <Cms k="interior.furnitureEmpty" />
        </p>
        <ul v-else class="divide-y divide-slate-200">
          <template v-for="group in furnitureGroups" :key="group.category">
            <li
              v-if="group.category === 'bathroom'"
              id="interior-furniture-group-bathroom"
              class="border-t border-slate-200 pb-1 pt-3 first:border-t-0 first:pt-0"
            >
              <h5 class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Cms k="interior.furnitureBathroomGroup" />
              </h5>
            </li>
            <li
              v-for="item in group.items"
              :key="item.id"
              class="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
            >
              <button
                type="button"
                :id="`interior-furniture-${item.id}`"
                class="min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                :class="store.selectedInteriorFurnitureId === item.id ? 'bg-slate-100 text-slate-950' : ''"
                :aria-pressed="store.selectedInteriorFurnitureId === item.id"
                @click="store.selectInteriorFurniture(item.id)"
              >
                {{ t(item.labelKey) }}
              </button>
              <div class="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  :id="`interior-furniture-rotate-${item.id}`"
                  class="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  :aria-label="`${t('garden.rotate')} ${t(item.labelKey)} 45°`"
                  @click="store.rotateInteriorFurniture(item.id)"
                >
                  {{ t('garden.rotate') }} 45°
                </button>
                <button
                  type="button"
                  :id="`interior-furniture-remove-${item.id}`"
                  class="rounded-md border border-rose-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-rose-700 transition-colors hover:border-rose-400 hover:bg-rose-50 hover:text-rose-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700"
                  :aria-label="`${t('garden.remove')} ${t(item.labelKey)}`"
                  @click="store.removeInteriorFurniture(item.id)"
                >
                  {{ t('garden.remove') }}
                </button>
              </div>
            </li>
          </template>
        </ul>
      </section>
    </template>

    <template v-if="interiorTab === 'layout'">
      <div class="mt-4 space-y-2 border-t border-slate-200 pt-4">
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-800"><Cms k="interior.hearthTitle" fallback="Skorsten & kamin" /></h4>
        <p class="text-[11px] leading-relaxed text-slate-500"><Cms k="interior.hearthHint" fallback="Placera den befintliga skorstenen i planritningen, lägg till en kamin och dra dem till rätt plats." /></p>
        <div class="grid grid-cols-2 gap-2">
          <button
            id="interior-add-chimney-stack"
            type="button"
            class="rounded-lg border border-slate-300 bg-white p-2 text-left text-xs font-bold text-slate-700 hover:border-emerald-700 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="store.hearthItems.some((item) => item.type === 'chimney_stack')"
            @click="store.addHearthItem('chimney_stack')"
          >
            <Cms k="interior.chimneyStack" fallback="Befintlig skorsten" />
          </button>
          <button
            id="interior-add-wood-burner"
            type="button"
            class="rounded-lg border border-slate-300 bg-white p-2 text-left text-xs font-bold text-slate-700 hover:border-emerald-700 hover:text-emerald-900"
            @click="store.addHearthItem('wood_burner')"
          >
            <Cms k="interior.woodBurner" fallback="Braskamin" />
          </button>
        </div>
        <div
          v-for="item in store.hearthItems"
          :key="item.id"
          class="space-y-2 rounded-lg border p-2"
          :class="store.selectedHearthItemId === item.id ? 'border-emerald-700 bg-emerald-50/50' : 'border-slate-200 bg-white'"
          @click="store.selectHearthItem(item.id)"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-slate-800">{{ t(item.type === 'chimney_stack' ? 'interior.chimneyStack' : 'interior.woodBurner') }}</span>
            <div class="flex shrink-0 gap-1">
              <button type="button" class="rounded border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-700" @click.stop="store.rotateHearthItem(item.id)">{{ t('garden.rotate') }} 45°</button>
              <button type="button" class="rounded border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700" @click.stop="store.removeHearthItem(item.id)">{{ t('garden.remove') }}</button>
            </div>
          </div>
          <div v-if="item.type === 'chimney_stack'" class="grid grid-cols-2 gap-2" @click.stop>
            <label class="text-[10px] font-medium text-slate-600">
              {{ t('interior.width') }} (m)
              <input :id="`hearth-width-${item.id}`" type="number" min="0.4" max="1.2" step="0.05" class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs" :value="item.widthM ?? 0.65" @change="store.resizeChimneyStack(item.id, Number(($event.target as HTMLInputElement).value), item.depthM ?? 0.65)" />
            </label>
            <label class="text-[10px] font-medium text-slate-600">
              {{ t('interior.depth') }} (m)
              <input :id="`hearth-depth-${item.id}`" type="number" min="0.4" max="1.2" step="0.05" class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs" :value="item.depthM ?? 0.65" @change="store.resizeChimneyStack(item.id, item.widthM ?? 0.65, Number(($event.target as HTMLInputElement).value))" />
            </label>
            <label class="col-span-2 text-[10px] font-medium text-slate-600">
              {{ t('interior.chimneyHeightMode') }}
              <select :id="`hearth-height-mode-${item.id}`" class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs" :value="item.heightMode ?? 'full'" @change="store.updateChimneyStack(item.id, { heightMode: ($event.target as HTMLSelectElement).value as 'full' | 'custom' })">
                <option value="full">{{ t('interior.chimneyFullHeight') }}</option>
                <option value="custom">{{ t('interior.chimneyCustomHeight') }}</option>
              </select>
            </label>
            <label v-if="item.heightMode === 'custom'" class="col-span-2 text-[10px] font-medium text-slate-600">
              {{ t('interior.chimneyCustomHeight') }} (m)
              <input :id="`hearth-custom-height-${item.id}`" type="number" min="1" max="8" step="0.1" class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs" :value="item.customHeightM ?? 2.4" @change="store.updateChimneyStack(item.id, { customHeightM: Number(($event.target as HTMLInputElement).value) })" />
            </label>
            <label class="col-span-2 text-[10px] font-medium text-slate-600">
              {{ t('interior.chimneyFlueExit') }}
              <select :id="`hearth-flue-exit-${item.id}`" class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs" :value="item.flueExit ?? 'roof'" @change="store.updateChimneyStack(item.id, { flueExit: ($event.target as HTMLSelectElement).value as 'roof' | 'wall' })">
                <option value="roof">{{ t('interior.chimneyRoofExit') }}</option>
                <option value="wall">{{ t('interior.chimneyNearestWallExit') }}</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div class="pt-2">
        <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2"><Cms k="interior.manual" fallback="Manuella Verktyg" /></h4>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'draw_wall' ? 'default' : 'draw_wall')"
            :class="[
              'p-2 border rounded-lg text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors',
              store.interactionMode === 'draw_wall'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            ]"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h18v18H3z"/><path d="M3 9h18M9 21V9"/></svg>
            <Cms k="interior.drawWall" fallback="Rita Vägg" />
          </button>
          <button type="button" class="p-2 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center justify-center gap-2">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21h16M5 21V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v17M12 4c5 0 7 2 7 8v9"/><circle cx="10" cy="12" r="1" fill="currentColor"/></svg>
            <Cms k="interior.innerDoor" fallback="Innerdörr" />
          </button>
        </div>
      </div>
    </template>

    <!-- Plumbing Content -->
    <template v-if="interiorTab === 'plumbing'">
      <div>
        <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2"><Cms k="interior.utilityCore" fallback="Placera VVS-Kärna" /></h4>
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center mb-3">
          <p class="text-[11px] text-slate-600 mb-2"><Cms k="interior.utilityCoreDesc" fallback="Placera kärnan i huset. Systemet drar automatiskt avlopp och tappvatten dit." /></p>
          <button
            type="button"
            @click="store.setInteractionMode(store.interactionMode === 'place_utility' ? 'default' : 'place_utility')"
            :class="[
              'w-full p-2 border rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2',
              store.interactionMode === 'place_utility'
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                : 'border-emerald-600 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            ]"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>
            <Cms k="interior.placeCore" fallback="Placera Huvudstam" />
          </button>
          <button
            v-if="store.hasUtilityCore"
            type="button"
            id="btn-remove-utility-core"
            @click="store.triggerClearUtilityCore()"
            class="mt-2 w-full p-2 border border-rose-200 rounded-lg bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors flex items-center justify-center gap-2"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
            <Cms k="interior.removeCore" fallback="Ta bort huvudstam" />
          </button>
        </div>
      </div>
    </template>

    <!-- Electrical Content -->
    <template v-if="interiorTab === 'electrical'">
      <div>
        <div class="flex items-center justify-between mb-2">
          <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider"><Cms k="interior.smartElec" fallback="Smart El-layout" /></h4>
          <span class="text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded">AI</span>
        </div>
        <div class="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-3">
          <p class="text-[11px] text-blue-800 mb-2">
            <Cms k="interior.smartElecDesc" fallback="Vi kan auto-placera uttag varannan meter och brytare vid dörrar enligt svensk standard." />
          </p>
          <button
            type="button"
            @click="store.triggerGenerateElectrical()"
            class="w-full p-2 border border-blue-600 rounded-lg bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <Cms k="interior.generateElec" fallback="Generera Standard-El" />
          </button>
        </div>
        <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2"><Cms k="interior.manual" fallback="Manuella Verktyg" /></h4>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class="p-2 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center justify-center gap-2">
            <Cms k="interior.outlet" fallback="Eluttag" />
          </button>
          <button type="button" class="p-2 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center justify-center gap-2">
            <Cms k="interior.switch" fallback="Strömbrytare" />
          </button>
          <button type="button" class="p-2 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center justify-center gap-2">
            <Cms k="interior.ceilingLamp" fallback="Taklampa" />
          </button>
          <button type="button" class="p-2 border border-slate-300 rounded-lg bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center justify-center gap-2">
            <Cms k="interior.facadeLighting" fallback="Fasadbelysning" />
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useConfigStore } from '../../store/useConfigStore';
import { CONCRETE_FOUNDATION_HEIGHT_MM } from '../../store/paabyggnad';
import { useLabels } from '../../i18n';
import Cms from '../Cms.vue';

const store = useConfigStore();
const { t } = useLabels();

const interiorTab = ref<'layout' | 'furniture' | 'plumbing' | 'electrical'>('layout');
const floorPlanOpen = computed(() => store.floorPlanDone && Object.keys(store.placedRooms).length > 0);
const furnitureGroups = computed(() => (['home', 'bathroom'] as const)
  .map((category) => ({
    category,
    items: store.interiorFurnitureItems.filter((item) => item.category === category)
  }))
  .filter((group) => group.items.length > 0));

function interiorTabClass(id: 'layout' | 'furniture' | 'plumbing' | 'electrical', locked = false) {
  if (locked) {
    return 'text-xs font-bold pb-2 border-b-2 border-transparent text-slate-300 cursor-not-allowed';
  }
  return interiorTab.value === id
    ? 'text-xs font-bold pb-2 border-b-2 border-emerald-800 text-slate-900'
    : 'text-xs font-bold pb-2 border-b-2 border-transparent text-slate-400 hover:text-slate-600';
}

function openInteriorTab(id: 'plumbing' | 'electrical') {
  if (!floorPlanOpen.value) return;
  interiorTab.value = id;
}

watch(floorPlanOpen, (open) => {
  if (!open && interiorTab.value !== 'layout') interiorTab.value = 'layout';
});

function concreteWallLimit(axis: 'x' | 'z', edge: 'min' | 'max') {
  const span = axis === 'x' ? store.concreteDepth : store.concreteWidth;
  const max = Math.max(0, span / 2 - 400) / 10;
  return edge === 'min' ? -max : max;
}

function commitConcreteWall(id: string, event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  store.setConcreteWall(id, { offsetMm: Math.round(raw * 10) });
  const wall = store.concreteWalls.find((item) => item.id === id);
  if (wall) (event.target as HTMLInputElement).value = centimetres(wall.offsetMm);
}

function centimetres(millimetres: number) {
  const cm = millimetres / 10;
  return Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
}
</script>
