<template>
  <div id="house-rag-chat" class="flex h-full min-h-0 flex-col">
    <!-- Live 3D House Metrics Strip -->
    <div
      class="grid grid-cols-3 gap-1.5 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-center"
      :aria-label="t('houseChat.liveSpecs')"
    >
      <div class="rounded-lg bg-white px-2 py-1.5 border border-slate-200/70">
        <p class="text-[10px] font-semibold text-slate-500 leading-tight">{{ t('houseChat.metricArea') }}</p>
        <p class="mt-0.5 text-xs font-extrabold tabular-nums text-slate-900">{{ areaStat }}</p>
      </div>
      <div class="rounded-lg bg-white px-2 py-1.5 border border-slate-200/70">
        <p class="text-[10px] font-semibold text-slate-500 leading-tight">
          {{ metrics.hasLoft ? t('houseChat.metricLoftHeight') : t('houseChat.metricHeight') }}
        </p>
        <p class="mt-0.5 text-xs font-extrabold tabular-nums text-slate-900">{{ heightStat }}</p>
      </div>
      <div class="rounded-lg bg-white px-2 py-1.5 border border-slate-200/70">
        <p class="text-[10px] font-semibold text-slate-500 leading-tight">{{ t('houseChat.metricPrice') }}</p>
        <p class="mt-0.5 text-xs font-extrabold tabular-nums text-slate-900">{{ priceStat }}</p>
      </div>
    </div>

    <!-- Scrollable Messages Area -->
    <div
      ref="scrollEl"
      class="flex-1 min-h-[240px] max-h-[380px] overflow-y-auto overscroll-contain px-4 py-3 space-y-3"
      aria-live="polite"
    >
      <!-- Empty State & Suggested Questions -->
      <div v-if="messages.length === 0" class="space-y-3">
        <p class="text-xs leading-relaxed text-slate-600">
          {{ t('houseChat.intro') }}
        </p>
        <div class="space-y-1.5">
          <p class="text-[11px] font-bold text-slate-700">{{ t('houseChat.tryAsking') }}</p>
          <div class="flex flex-col gap-1.5">
            <button
              v-for="(key, idx) in starterKeys"
              :key="key"
              type="button"
              :id="`house-chat-starter-${idx}`"
              class="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              @click="send(t(key))"
            >
              {{ t(key) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Chat Thread -->
      <template v-else>
        <div
          v-for="msg in messages"
          :key="msg.id"
          class="flex flex-col"
          :class="msg.role === 'user' ? 'items-end' : 'items-start'"
        >
          <div
            class="max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line"
            :class="msg.role === 'user'
              ? 'rounded-br-sm bg-slate-900 text-white'
              : 'rounded-bl-sm border border-slate-200/90 bg-slate-50 text-slate-900'"
          >
            {{ msg.content }}
          </div>

          <!-- Grounded Source Chips -->
          <div
            v-if="msg.role === 'assistant' && msg.sources?.length"
            class="mt-1.5 flex flex-wrap items-center gap-1 px-0.5"
          >
            <span
              v-for="(src, sIdx) in msg.sources"
              :key="`${msg.id}-src-${sIdx}`"
              class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
              :class="src.kind === 'knowledge'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                : 'bg-slate-100 text-slate-700 border border-slate-200/70'"
            >
              <a
                v-if="src.url"
                :href="src.url"
                target="_blank"
                rel="noopener noreferrer"
                class="underline underline-offset-2 hover:text-slate-950"
              >
                {{ src.title }}
              </a>
              <span v-else>{{ src.title }}</span>
            </span>
          </div>
        </div>

        <!-- Skeleton Loading State -->
        <div v-if="busy" class="flex items-start" role="status" :aria-label="t('houseChat.thinking')">
          <div class="w-4/5 space-y-1.5 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-slate-50 px-3.5 py-3">
            <div class="h-2.5 w-3/4 animate-pulse rounded bg-slate-200"></div>
            <div class="h-2.5 w-1/2 animate-pulse rounded bg-slate-200"></div>
          </div>
        </div>
      </template>
    </div>

    <!-- Composer Footer -->
    <div class="shrink-0 border-t border-slate-100 bg-white px-3.5 py-3 space-y-2">
      <div v-if="messages.length > 0" class="flex items-center justify-between">
        <span class="text-[10px] font-semibold text-slate-500">
          {{ t('houseChat.groundedNote') }}
        </span>
        <button
          id="btn-house-chat-clear"
          type="button"
          class="text-[11px] font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded px-1"
          @click="clearChat"
        >
          {{ t('houseChat.clear') }}
        </button>
      </div>

      <form class="flex items-center gap-2" @submit.prevent="send(draft)">
        <label for="house-chat-input" class="sr-only">{{ t('houseChat.placeholder') }}</label>
        <input
          id="house-chat-input"
          v-model="draft"
          type="text"
          autocomplete="off"
          :disabled="busy"
          :placeholder="t('houseChat.placeholder')"
          class="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-500 transition-colors focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:opacity-60"
        />
        <button
          id="btn-house-chat-send"
          type="submit"
          :disabled="busy || !draft.trim()"
          :aria-label="t('houseChat.send')"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useConfigStore } from '../store/useConfigStore';
import { useLabels } from '../i18n';
import { computeHouseRagMetrics, type RagLang } from '../services/houseRagContext';
import {
  askHouseRagChat,
  snapshotFromConfigStore,
  type HouseChatMessage
} from '../services/houseRagChat';

const store = useConfigStore();
const { t, locale } = useLabels();

const draft = ref('');
const busy = ref(false);
const messages = ref<HouseChatMessage[]>([]);
const scrollEl = ref<HTMLElement | null>(null);
let seq = 0;

const lang = computed<RagLang>(() => (locale.value === 'en' ? 'en' : 'sv'));
const snapshot = computed(() => snapshotFromConfigStore(store));
const metrics = computed(() => computeHouseRagMetrics(snapshot.value));

const starterKeys = [
  'houseChat.qLoftHeight',
  'houseChat.qTotalArea',
  'houseChat.qMaterialsBom',
  'houseChat.qTerraceSauna'
] as const;

const areaStat = computed(() => {
  const val = metrics.value.hasLoft
    ? metrics.value.totalFootprintPlusLoftSqM
    : metrics.value.footprintSqM;
  const s = val.toFixed(1);
  return `${lang.value === 'sv' ? s.replace('.', ',') : s} m²`;
});

const heightStat = computed(() => {
  if (
    metrics.value.hasLoft
    && metrics.value.loftHeadroomMinM != null
    && metrics.value.loftHeadroomMaxM != null
  ) {
    const lo = metrics.value.loftHeadroomMinM.toFixed(2);
    const hi = metrics.value.loftHeadroomMaxM.toFixed(2);
    return lang.value === 'sv'
      ? `${lo.replace('.', ',')}–${hi.replace('.', ',')} m`
      : `${lo}–${hi} m`;
  }
  const h = metrics.value.heightM.toFixed(2);
  return `${lang.value === 'sv' ? h.replace('.', ',') : h} m`;
});

const priceStat = computed(() =>
  `${Math.round(metrics.value.totalPrice).toLocaleString(lang.value === 'sv' ? 'sv-SE' : 'en-US')} kr`
);

function scrollToBottom() {
  nextTick(() => {
    if (scrollEl.value) {
      scrollEl.value.scrollTop = scrollEl.value.scrollHeight;
    }
  });
}

function clearChat() {
  messages.value = [];
  draft.value = '';
}

async function send(text: string) {
  const question = text.trim();
  if (!question || busy.value) return;

  const history = messages.value.map(({ role, content }) => ({ role, content }));
  messages.value.push({
    id: `u-${++seq}`,
    role: 'user',
    content: question
  });
  draft.value = '';
  busy.value = true;
  scrollToBottom();

  try {
    const reply = await askHouseRagChat({
      question,
      lang: lang.value,
      snapshot: snapshot.value,
      history
    });
    messages.value.push({
      id: `a-${++seq}`,
      role: 'assistant',
      content: reply.answer,
      sources: reply.sources,
      via: reply.via
    });
  } finally {
    busy.value = false;
    scrollToBottom();
  }
}
</script>
