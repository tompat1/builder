import {
  DOORS_OPTIONS,
  GATES_OPTIONS,
  LOFT_OPTIONS,
  ROOF_OPTIONS,
  WINDOWS_OPTIONS,
  type useConfigStore
} from '../store/useConfigStore';
import {
  answerHouseQuestionLocally,
  buildHouseRagChunks,
  computeHouseRagMetrics,
  retrieveHouseChunks,
  type HouseRagSnapshot,
  type RagLang
} from './houseRagContext';

type ConfigStore = ReturnType<typeof useConfigStore>;

export interface HouseChatSource {
  title: string;
  kind: 'house' | 'knowledge';
  url?: string;
}

export interface HouseChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: HouseChatSource[];
  via?: 'worker-ai' | 'local';
}

/** Build a pure live 3D house snapshot from the active Pinia store. */
export function snapshotFromConfigStore(store: ConfigStore): HouseRagSnapshot {
  const catalogNames: Record<string, string> = {};
  for (const item of [...DOORS_OPTIONS, ...WINDOWS_OPTIONS, ...GATES_OPTIONS]) {
    catalogNames[item.id] = item.name;
  }

  const roofObj = ROOF_OPTIONS.find((r) => r.id === store.activeRoof);
  const loftObj = LOFT_OPTIONS.find((l) => l.id === store.activeLoft);

  return {
    sizeId: store.selectedSizeId,
    sizeName: store.currentSize.name,
    widthMm: store.dimensions.width,
    depthMm: store.dimensions.depth,
    heightMm: store.dimensions.height,
    wallThicknessMm: store.wallThicknessMm,
    roofType: store.activeRoof,
    roofName: roofObj?.name ?? store.activeRoof,
    roofCovering: store.roofCovering,
    pulpetOrientation: store.pulpetOrientation,
    flushRoof: store.flushRoof,
    roofEdge: store.roofEdge,
    hasLoft: store.hasLoft,
    loftName: loftObj?.name ?? store.activeLoft,
    loftCount: store.loftCount,
    loftPlacement: store.loftPlacement,
    loftAreaSqMeters: store.selectedLoftSize,
    hasLoftStair: store.hasLoftStair,
    loftStairType: store.loftStairType,
    loftStairPosition: store.loftStairPosition,
    materialName: store.currentMaterial.name,
    customPaintName: store.customPaint?.ral || store.customPaint?.pantone || null,
    customPaintHex: store.customPaint?.hex ?? null,
    panelOrientation: store.panelOrientation,
    claddingSizeId: store.claddingSizeId,
    cornerColor: store.cornerColor,
    frameColor: store.frameColor,
    fasciaTrimColor: store.fasciaTrimColor,
    concreteBase: store.selectedSizeId === 'size-paabyggnad',
    concreteWidthMm: store.concreteWidth,
    concreteDepthMm: store.concreteDepth,
    concreteHeightMm: store.concreteHeight,
    wallSlots: store.wallSlots,
    placedRooms: store.placedRooms,
    terraces: store.terraces,
    houseLights: store.houseLights,
    doorCanopy: store.doorCanopy,
    totalPrice: store.totalPriceSek,
    catalogNames
  };
}

function parseSources(raw: unknown): HouseChatSource[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): HouseChatSource[] => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { title?: unknown; kind?: unknown; url?: unknown };
    const title = typeof row.title === 'string' ? row.title.trim().slice(0, 140) : '';
    const kind: 'house' | 'knowledge' = row.kind === 'knowledge' ? 'knowledge' : 'house';
    const url = typeof row.url === 'string' && /^https:\/\//i.test(row.url) ? row.url.slice(0, 2000) : undefined;
    if (!title) return [];
    return [{ title, kind, url }];
  }).slice(0, 5);
}

/**
 * Ask the live 3D house RAG chat assistant.
 * Sends retrieved live house chunks + conversation history to Worker `/api/chat`,
 * and falls back cleanly to local deterministic RAG when offline or unavailable.
 */
export async function askHouseRagChat(args: {
  question: string;
  lang: RagLang;
  snapshot: HouseRagSnapshot;
  history: Pick<HouseChatMessage, 'role' | 'content'>[];
}): Promise<{ answer: string; sources: HouseChatSource[]; via: 'worker-ai' | 'local' }> {
  const { question, lang, snapshot, history } = args;
  const metrics = computeHouseRagMetrics(snapshot);
  const { chunks, summary } = buildHouseRagChunks(snapshot, metrics, lang);
  const relevantChunks = retrieveHouseChunks(chunks, question, 6);

  const base = import.meta.env.VITE_CLOUDFLARE_WORKER_URL
    || 'https://builder-knowledge.thomasrynell.workers.dev';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        lang,
        houseSummary: summary,
        houseChunks: relevantChunks.map(({ id, title, text }) => ({ id, title, text })),
        history: history.slice(-6).map(({ role, content }) => ({ role, content }))
      }),
      signal: controller.signal
    });
    if (response.ok) {
      const data = (await response.json()) as { answer?: unknown; sources?: unknown };
      const answer = typeof data.answer === 'string' ? data.answer.trim() : '';
      if (answer) {
        return {
          answer,
          sources: parseSources(data.sources),
          via: 'worker-ai'
        };
      }
    }
  } catch {
    // Fall back to deterministic local RAG engine below
  } finally {
    clearTimeout(timer);
  }

  const local = answerHouseQuestionLocally(metrics, chunks, question, lang);
  return {
    answer: local.answer,
    sources: local.sources,
    via: 'local'
  };
}
