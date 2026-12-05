import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  answerHouseQuestionLocally,
  buildHouseRagChunks,
  computeHouseRagMetrics,
  retrieveHouseChunks
} from '../src/services/houseRagContext.ts';
import { createWallSlots, stuganV4WallSlots } from '../src/store/wallSlots.ts';
import {
  buildChatMessages,
  handleChat,
  sanitizeChatHistory,
  sanitizeHouseChunks
} from '../workers/chat.js';

function baseSnapshot(overrides = {}) {
  return {
    sizeId: 'size-30',
    sizeName: 'Attefallshus 30 m²',
    widthMm: 6040,
    depthMm: 4950,
    heightMm: 5000,
    roofType: 'pulpettak',
    roofName: 'Pulpettak',
    roofCovering: 'metal',
    pulpetOrientation: 'south',
    flushRoof: false,
    roofEdge: 'overhang',
    hasLoft: true,
    loftName: 'Sovloft',
    loftCount: 'ett',
    loftPlacement: 'vanster',
    loftAreaSqMeters: 10.95,
    hasLoftStair: true,
    loftStairType: 'straight',
    loftStairPosition: 'middle',
    materialName: 'Obehandlad träpanel',
    customPaintName: null,
    customPaintHex: null,
    panelOrientation: 'staende',
    claddingSizeId: '22x145',
    cornerColor: 'white',
    frameColor: 'white',
    fasciaTrimColor: 'white',
    concreteBase: false,
    concreteWidthMm: 5200,
    concreteDepthMm: 5200,
    concreteHeightMm: 2500,
    wallSlots: createWallSlots(6040, 4950),
    placedRooms: {},
    terraces: [{ side: 'front', depth: 2.0, span: 'full', roof: false }],
    houseLights: {
      facadeLights: true,
      facadeUpDownLights: false,
      doorLight: true,
      ledStrips: false,
      terraceLights: false,
      gardenLights: false
    },
    doorCanopy: false,
    totalPrice: 285000,
    catalogNames: {
      STEHAG: 'Stehag',
      'standard-single': '3-glas Vridfönster',
      overlight: 'Fast överljus',
      panorama: 'Fast Panoramafönster'
    },
    ...overrides
  };
}

test('computeHouseRagMetrics computes accurate loft headroom (lowest to highest) and total square area', () => {
  const snap = baseSnapshot();
  const metrics = computeHouseRagMetrics(snap);

  assert.equal(metrics.footprintSqM, 29.9);
  assert.equal(metrics.loftAreaSqM, 11.0);
  assert.equal(metrics.totalFootprintPlusLoftSqM, 40.9);
  assert.ok(metrics.totalInteriorUsableSqM > 35 && metrics.totalInteriorUsableSqM < 41);
  assert.equal(metrics.terraceTotalSqM, 12.1);

  assert.equal(metrics.hasLoft, true);
  assert.ok(metrics.loftHeadroomMinM != null && metrics.loftHeadroomMaxM != null);
  assert.ok(
    metrics.loftHeadroomMaxM > metrics.loftHeadroomMinM + 0.4,
    `Expected sloped loft headroom range, got ${metrics.loftHeadroomMinM}..${metrics.loftHeadroomMaxM}`
  );
  assert.ok(metrics.loftHeadroomMinM >= 0.7 && metrics.loftHeadroomMaxM <= 2.3);

  // Stugan V4 width-fall 10° pulpet with east loft: loft sits on the high east side
  const stugan = baseSnapshot({
    sizeId: 'size-stugan-v4',
    sizeName: 'Stugan V4',
    widthMm: 6000,
    depthMm: 6600,
    heightMm: 6000,
    pulpetOrientation: 'east',
    loftPlacement: 'hoger',
    loftAreaSqMeters: 16.0,
    wallSlots: stuganV4WallSlots()
  });
  const stuganMetrics = computeHouseRagMetrics(stugan);
  assert.equal(stuganMetrics.footprintSqM, 39.6);
  assert.equal(stuganMetrics.roofPitchDeg, 10);
  assert.ok(stuganMetrics.loftHeadroomMinM != null && stuganMetrics.loftHeadroomMaxM != null);
  assert.ok(stuganMetrics.loftHeadroomMaxM > 2.5, 'Stugan V4 east loft has standing headroom at high east wall');
  assert.ok(stuganMetrics.loftHeadroomMaxM > stuganMetrics.loftHeadroomMinM);

  // Gable roof (sadeltak) peaks at center ridge above the loft
  const gable = baseSnapshot({
    roofType: 'sadeltak',
    roofName: 'Sadeltak'
  });
  const gableMetrics = computeHouseRagMetrics(gable);
  assert.equal(gableMetrics.roofPitchDeg, 22);
  assert.ok(gableMetrics.loftHeadroomMaxM != null && gableMetrics.loftHeadroomMinM != null);
  assert.ok(gableMetrics.loftHeadroomMaxM > gableMetrics.loftHeadroomMinM);
});

test('local RAG retrieval and answering returns exact loft height range and total square area in EN and SV', () => {
  const snap = baseSnapshot();
  const metrics = computeHouseRagMetrics(snap);

  const en = buildHouseRagChunks(snap, metrics, 'en');
  const loftRetrieved = retrieveHouseChunks(en.chunks, 'how high is the roof on the loft, from lowest to highest?', 3);
  assert.equal(loftRetrieved[0].id, 'house-loft');

  const loftReply = answerHouseQuestionLocally(
    metrics,
    en.chunks,
    'how high is the roof on the loft, from lowest to highest?',
    'en'
  );
  assert.match(loftReply.answer, new RegExp(metrics.loftHeadroomMinM.toFixed(2)));
  assert.match(loftReply.answer, new RegExp(metrics.loftHeadroomMaxM.toFixed(2)));
  assert.ok(loftReply.sources.some((s) => s.title === 'Loft & Loft Ceiling Height'));

  const areaReply = answerHouseQuestionLocally(metrics, en.chunks, 'whats the total square area?', 'en');
  assert.match(areaReply.answer, /29\.9 m²/);
  assert.match(areaReply.answer, /40\.9 m²/);

  const sv = buildHouseRagChunks(snap, metrics, 'sv');
  const svReply = answerHouseQuestionLocally(metrics, sv.chunks, 'Hur högt är taket på loftet?', 'sv');
  assert.match(svReply.answer, /lägsta stället/);
  assert.match(svReply.answer, /högsta stället/);
});

test('Worker /api/chat handler grounds AI replies in live house chunks and returns structured sources', async () => {
  const chunks = sanitizeHouseChunks([
    { id: 'house-loft', title: 'Loft & Loft Ceiling Height', text: 'Loft ceiling height is 0.90 m to 1.85 m.' },
    { id: 'bad', title: '', text: 'ignored' }
  ]);
  assert.equal(chunks.length, 1);

  const history = sanitizeChatHistory([
    { role: 'user', content: 'Hi' },
    { role: 'system', content: 'ignored' },
    { role: 'assistant', content: 'Hello' }
  ]);
  assert.equal(history.length, 2);

  const msgs = buildChatMessages({
    question: 'How high is the loft?',
    lang: 'en',
    houseSummary: 'Attefallshus 30 m²',
    houseChunks: chunks,
    knowledgePassages: [],
    history
  });
  assert.equal(msgs[0].role, 'system');
  assert.match(msgs[msgs.length - 1].content, /LIVE_HOUSE_DATA/);

  let capturedInput = null;
  const mockEnv = {
    AI: {
      run: async (_model, input) => {
        capturedInput = input;
        return { response: 'On the loft, the ceiling ranges from 0.90 m at the lowest point to 1.85 m at the highest point.' };
      }
    }
  };

  const req = new Request('https://builder-knowledge.example/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'How high is the roof on the loft, from lowest to highest?',
      lang: 'en',
      houseSummary: 'Attefallshus 30 m²',
      houseChunks: chunks,
      history
    })
  });
  const res = await handleChat(req, mockEnv, {});
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.via, 'worker-ai');
  assert.match(data.answer, /0\.90 m/);
  assert.match(data.answer, /1\.85 m/);
  assert.equal(data.sources[0].title, 'Loft & Loft Ceiling Height');
  assert.ok(capturedInput);

  // Empty question returns 400
  const badRes = await handleChat(
    new Request('https://builder-knowledge.example/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: '   ', lang: 'en' })
    }),
    mockEnv,
    {}
  );
  assert.equal(badRes.status, 400);
});

test('House RAG chat UI and Worker route are wired end-to-end', () => {
  const chatVue = readFileSync(new URL('../src/components/HouseRagChat.vue', import.meta.url), 'utf8');
  const toolSet = readFileSync(new URL('../src/components/ToolSet.vue', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/components/ConfiguratorUI.vue', import.meta.url), 'utf8');
  const worker = readFileSync(new URL('../workers/knowledge.ts', import.meta.url), 'utf8');

  assert.match(chatVue, /id="house-rag-chat"/);
  assert.match(chatVue, /askHouseRagChat/);
  assert.match(toolSet, /id="btn-tool-house-chat"/);
  assert.match(ui, /id="house-chat-panel"/);
  assert.match(ui, /<HouseRagChat/);
  assert.match(worker, /url\.pathname === '\/api\/chat'/);
  assert.match(worker, /handleChat\(/);
});
