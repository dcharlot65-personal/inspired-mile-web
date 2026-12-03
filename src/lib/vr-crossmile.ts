/**
 * Pure, zero-network Cross-Mile deep-link parser & spatial stage lighting palette
 * for `/vr` (`src/pages/vr.astro` & `src/lib/vr-engine.ts`).
 *
 * - Decodes `?card=WS1-...`, `#card=WS1-...`, `?ws=WS1-...`, `#ws=WS1-...`,
 *   `?card=IM1-...` / `#card=IM1-...`, and `?card=IM2-...` / `#card=IM2-...`
 *   locally in the browser using `src/lib/story-mode.ts` (CRC-8 & Base64URL).
 * - Parses `#tale=<motif>&seed=<N>` and `?tale=<motif>&seed=<N>`, mapping the
 *   8 *1001 Nights* / Globe stage motifs (`lantern`, `crown`, `rose`, `dagger`,
 *   `tempest`, `lute`, `mask`, `banner`), `ws1` Meiji brass-gold, and Waysong /
 *   Chess Fighter keywords to deterministic Babylon.js WebXR gallery lighting.
 * - Zero network requests at any point (100% COPPA pre-age-gate safe).
 */

import {
  type SovereignCardSummary,
  type VoxelCampAt1Summary,
  type VoxelCampDm1Summary,
  type VoxelCampMp1Summary,
  type VoxelCampPv1Summary,
  type VoxelCampPv2Summary,
  type VoxelCampRp1Summary,
  type VoxelCampSb1Summary,
  type VoxelCampSp1Summary,
  type VoxelCampTr1Summary,
  type VoxelCampVc1Op,
  type VoxelCampVc1Summary,
  type VoxelCampWb1Summary,
  appendSisterMileLang,
  decodeAt1AttestationToken,
  decodeDm1DioramaToken,
  decodeMp1ManuscriptToken,
  decodePv1PassportToken,
  decodePv2ConvoyToken,
  decodeRp1ReplayToken,
  decodeSb1BundleToken,
  decodeSovereignDigiCard,
  decodeSp1Token,
  decodeTr1BracketToken,
  decodeVoxelCampVc1Token,
  decodeVoxelCampWb1Token,
  extractDigiCardToken,
  formatCallsignWithAlias,
  formatRp1CallsignsWithAlias,
  getAttestationDiplomaSvgUrl,
  getBlueprint3mfUrl,
  getBlueprintGlbUrl,
  getBlueprintStlUrl,
  getBlueprintUsdzUrl,
  getBracketWallchartSvgUrl,
  getBundleFolioSvgUrl,
  getChessFighterMonumentUrl,
  getChessFighterStoryUrl,
  getConvoyCharterSvgUrl,
  getEffectiveVc1RenderOps,
  getInspiredMileCardLedgerUrl,
  getReplayStoryboardSvgUrl,
  getVoxelCampUrl,
  getWaysongUrl,
  resolveActiveCrossMileAlias,
  resolveCrossMileLocale,
} from './story-mode';

export type CrossMileStageMotif =
  | 'default'
  | 'lantern'
  | 'crown'
  | 'rose'
  | 'dagger'
  | 'tempest'
  | 'lute'
  | 'mask'
  | 'banner'
  | 'ws1'
  | 'vc1';

export const QUICK_STAGE_MOTIFS = ['lantern', 'lute', 'tempest', 'crown'] as const;
export type QuickStageMotif = (typeof QUICK_STAGE_MOTIFS)[number];

export interface CrossMileStagePalette {
  motif: CrossMileStageMotif;
  accentHex: string;
  clearColor: readonly [number, number, number, number];
  hemiDiffuse: readonly [number, number, number];
  hemiGround: readonly [number, number, number];
  hemiIntensity: number;
  rimDiffuse: readonly [number, number, number];
  rimIntensity: number;
  ringEmissive: readonly [number, number, number];
  ringDiffuse: readonly [number, number, number];
  pedestalEmissive: readonly [number, number, number];
  floorEmissive: readonly [number, number, number];
  floorSpecular: readonly [number, number, number];
}

export const STAGE_MOTIF_PALETTES: Readonly<Record<CrossMileStageMotif, CrossMileStagePalette>> = {
  default: {
    motif: 'default',
    accentHex: '#a855f7',
    clearColor: [0.03, 0.03, 0.06, 1],
    hemiDiffuse: [1, 1, 1],
    hemiGround: [0.15, 0.1, 0.05],
    hemiIntensity: 0.9,
    rimDiffuse: [1, 1, 1],
    rimIntensity: 0.4,
    ringEmissive: [0.22, 0.17, 0.09],
    ringDiffuse: [0.35, 0.28, 0.14],
    pedestalEmissive: [0.05, 0.04, 0.02],
    floorEmissive: [0.02, 0.015, 0.03],
    floorSpecular: [0.1, 0.08, 0.12],
  },
  lantern: {
    motif: 'lantern',
    accentHex: '#f59e0b',
    clearColor: [0.062, 0.036, 0.014, 1],
    hemiDiffuse: [1.0, 0.86, 0.62],
    hemiGround: [0.28, 0.16, 0.04],
    hemiIntensity: 0.96,
    rimDiffuse: [1.0, 0.65, 0.22],
    rimIntensity: 0.56,
    ringEmissive: [0.92, 0.56, 0.14],
    ringDiffuse: [0.96, 0.68, 0.24],
    pedestalEmissive: [0.24, 0.14, 0.04],
    floorEmissive: [0.06, 0.035, 0.012],
    floorSpecular: [0.22, 0.14, 0.06],
  },
  crown: {
    motif: 'crown',
    accentHex: '#eab308',
    clearColor: [0.056, 0.042, 0.012, 1],
    hemiDiffuse: [1.0, 0.92, 0.68],
    hemiGround: [0.26, 0.2, 0.05],
    hemiIntensity: 1.0,
    rimDiffuse: [0.96, 0.78, 0.26],
    rimIntensity: 0.58,
    ringEmissive: [0.95, 0.76, 0.22],
    ringDiffuse: [0.98, 0.84, 0.34],
    pedestalEmissive: [0.25, 0.19, 0.05],
    floorEmissive: [0.055, 0.042, 0.014],
    floorSpecular: [0.24, 0.2, 0.08],
  },
  rose: {
    motif: 'rose',
    accentHex: '#e11d48',
    clearColor: [0.066, 0.018, 0.032, 1],
    hemiDiffuse: [1.0, 0.78, 0.84],
    hemiGround: [0.26, 0.06, 0.1],
    hemiIntensity: 0.93,
    rimDiffuse: [0.95, 0.26, 0.42],
    rimIntensity: 0.56,
    ringEmissive: [0.88, 0.2, 0.35],
    ringDiffuse: [0.94, 0.32, 0.46],
    pedestalEmissive: [0.22, 0.05, 0.09],
    floorEmissive: [0.06, 0.015, 0.028],
    floorSpecular: [0.22, 0.07, 0.11],
  },
  dagger: {
    motif: 'dagger',
    accentHex: '#93c5fd',
    clearColor: [0.022, 0.036, 0.066, 1],
    hemiDiffuse: [0.82, 0.9, 1.0],
    hemiGround: [0.09, 0.15, 0.26],
    hemiIntensity: 0.94,
    rimDiffuse: [0.56, 0.76, 0.98],
    rimIntensity: 0.56,
    ringEmissive: [0.58, 0.78, 0.96],
    ringDiffuse: [0.7, 0.86, 1.0],
    pedestalEmissive: [0.1, 0.16, 0.24],
    floorEmissive: [0.02, 0.035, 0.06],
    floorSpecular: [0.14, 0.2, 0.28],
  },
  tempest: {
    motif: 'tempest',
    accentHex: '#06b6d4',
    clearColor: [0.014, 0.048, 0.068, 1],
    hemiDiffuse: [0.76, 0.96, 1.0],
    hemiGround: [0.05, 0.22, 0.28],
    hemiIntensity: 0.96,
    rimDiffuse: [0.14, 0.86, 0.96],
    rimIntensity: 0.6,
    ringEmissive: [0.12, 0.82, 0.94],
    ringDiffuse: [0.22, 0.9, 1.0],
    pedestalEmissive: [0.04, 0.2, 0.25],
    floorEmissive: [0.015, 0.048, 0.062],
    floorSpecular: [0.08, 0.24, 0.28],
  },
  lute: {
    motif: 'lute',
    accentHex: '#10b981',
    clearColor: [0.016, 0.052, 0.036, 1],
    hemiDiffuse: [0.78, 0.98, 0.86],
    hemiGround: [0.05, 0.24, 0.14],
    hemiIntensity: 0.95,
    rimDiffuse: [0.18, 0.86, 0.54],
    rimIntensity: 0.56,
    ringEmissive: [0.16, 0.82, 0.5],
    ringDiffuse: [0.26, 0.9, 0.6],
    pedestalEmissive: [0.04, 0.21, 0.12],
    floorEmissive: [0.015, 0.046, 0.03],
    floorSpecular: [0.08, 0.24, 0.15],
  },
  mask: {
    motif: 'mask',
    accentHex: '#8b5cf6',
    clearColor: [0.046, 0.02, 0.072, 1],
    hemiDiffuse: [0.9, 0.8, 1.0],
    hemiGround: [0.18, 0.07, 0.28],
    hemiIntensity: 0.94,
    rimDiffuse: [0.68, 0.36, 0.98],
    rimIntensity: 0.58,
    ringEmissive: [0.64, 0.32, 0.94],
    ringDiffuse: [0.74, 0.44, 0.98],
    pedestalEmissive: [0.16, 0.07, 0.25],
    floorEmissive: [0.042, 0.018, 0.065],
    floorSpecular: [0.18, 0.1, 0.26],
  },
  banner: {
    motif: 'banner',
    accentHex: '#3b82f6',
    clearColor: [0.018, 0.032, 0.076, 1],
    hemiDiffuse: [0.78, 0.86, 1.0],
    hemiGround: [0.06, 0.12, 0.3],
    hemiIntensity: 0.95,
    rimDiffuse: [0.24, 0.48, 0.98],
    rimIntensity: 0.58,
    ringEmissive: [0.22, 0.46, 0.95],
    ringDiffuse: [0.34, 0.58, 1.0],
    pedestalEmissive: [0.05, 0.11, 0.26],
    floorEmissive: [0.018, 0.032, 0.068],
    floorSpecular: [0.1, 0.16, 0.28],
  },
  ws1: {
    motif: 'ws1',
    accentHex: '#d97706',
    clearColor: [0.058, 0.038, 0.016, 1],
    hemiDiffuse: [1.0, 0.9, 0.66],
    hemiGround: [0.27, 0.18, 0.06],
    hemiIntensity: 0.98,
    rimDiffuse: [0.92, 0.68, 0.24],
    rimIntensity: 0.58,
    ringEmissive: [0.88, 0.64, 0.2],
    ringDiffuse: [0.94, 0.72, 0.28],
    pedestalEmissive: [0.23, 0.16, 0.05],
    floorEmissive: [0.052, 0.035, 0.014],
    floorSpecular: [0.22, 0.16, 0.07],
  },
  vc1: {
    motif: 'vc1',
    accentHex: '#0ea5e9',
    clearColor: [0.014, 0.04, 0.076, 1],
    hemiDiffuse: [0.76, 0.93, 1.0],
    hemiGround: [0.05, 0.19, 0.28],
    hemiIntensity: 0.97,
    rimDiffuse: [0.12, 0.75, 0.98],
    rimIntensity: 0.6,
    ringEmissive: [0.08, 0.72, 0.98],
    ringDiffuse: [0.18, 0.82, 1.0],
    pedestalEmissive: [0.04, 0.18, 0.27],
    floorEmissive: [0.014, 0.042, 0.068],
    floorSpecular: [0.08, 0.22, 0.29],
  },
};

const TALE_HASH_CYCLE: readonly Exclude<CrossMileStageMotif, 'default' | 'ws1' | 'vc1'>[] = [
  'lantern',
  'crown',
  'rose',
  'dagger',
  'tempest',
  'lute',
  'mask',
  'banner',
];

const KEYWORD_ALIASES: Readonly<Record<string, CrossMileStageMotif>> = {
  default: 'default',
  none: 'default',
  obsidian: 'default',
  reset: 'default',
  // Primary 9 motifs
  lantern: 'lantern',
  crown: 'crown',
  rose: 'rose',
  dagger: 'dagger',
  tempest: 'tempest',
  lute: 'lute',
  mask: 'mask',
  banner: 'banner',
  ws1: 'ws1',
  vc1: 'vc1',
  // VoxelCamp Fourth-Mile Kruzhok & Blueprint keywords
  voxelcamp: 'vc1',
  kruzhok: 'vc1',
  polymath: 'vc1',
  shadowbox: 'vc1',
  dynamo: 'vc1',
  prism: 'vc1',
  atelier: 'vc1',
  // Waysong Ezo Road-Song transits & LP keywords
  waysong: 'ws1',
  vinyl: 'ws1',
  lp: 'ws1',
  meiji: 'ws1',
  brass: 'ws1',
  coupe: 'ws1',
  'steam-coupe': 'ws1',
  steam: 'ws1',
  roadster: 'ws1',
  karakuri: 'ws1',
  rickshaw: 'ws1',
  'mail-cab': 'ws1',
  ezo: 'ws1',
  horseback: 'ws1',
  footpath: 'ws1',
  omnibus: 'lute',
  bamboo: 'lute',
  forest: 'lute',
  arden: 'lute',
  jade: 'lute',
  herb: 'lute',
  skiff: 'tempest',
  river: 'tempest',
  kite: 'tempest',
  'wind-kite': 'tempest',
  parasol: 'tempest',
  tengu: 'tempest',
  wolf: 'tempest',
  sled: 'tempest',
  'wolf-sled': 'tempest',
  storm: 'tempest',
  rain: 'tempest',
  sea: 'tempest',
  island: 'tempest',
  ayibobo: 'tempest',
  oxcart: 'lantern',
  'ox-cart': 'lantern',
  torch: 'lantern',
  lamp: 'lantern',
  candle: 'lantern',
  amber: 'lantern',
  forge: 'lantern',
  manbo: 'lantern',
  // Chess Fighter martial & Spoken Sanctuary keywords
  king: 'crown',
  queen: 'crown',
  anpere: 'crown',
  sovereign: 'crown',
  throne: 'crown',
  sanctum: 'crown',
  globe: 'crown',
  gold: 'crown',
  iron: 'dagger',
  knight: 'dagger',
  chevalye: 'dagger',
  blade: 'dagger',
  sword: 'dagger',
  mikiri: 'dagger',
  steel: 'dagger',
  silver: 'dagger',
  im1: 'dagger',
  im2: 'dagger',
  citadelle: 'banner',
  rook: 'banner',
  tower: 'banner',
  towers: 'banner',
  castle: 'banner',
  elsinore: 'banner',
  chess: 'banner',
  chessfighter: 'banner',
  cobalt: 'banner',
  shadow: 'mask',
  phantom: 'mask',
  ghost: 'mask',
  kurosawa: 'mask',
  bishop: 'mask',
  theatre: 'mask',
  stage: 'mask',
  veil: 'mask',
  crimson: 'rose',
  velvet: 'rose',
  verona: 'rose',
  romeo: 'rose',
  juliet: 'rose',
  heart: 'rose',
};

/**
 * Resolve any stage motif name, *1001 Nights* `#tale` keyword, Waysong transit keyword,
 * or Chess Fighter martial keyword to a deterministic `CrossMileStageMotif`.
 */
export function resolveCrossMileStageMotif(raw: string | null | undefined): CrossMileStageMotif {
  if (!raw) return 'default';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (!cleaned) return 'default';
  const direct = KEYWORD_ALIASES[cleaned];
  if (direct) return direct;

  // Substring match against multi-part keywords such as "meiji-steam-coupe" or "jade-lute"
  for (const part of cleaned.split(/[-_]+/)) {
    if (part && KEYWORD_ALIASES[part] && KEYWORD_ALIASES[part] !== 'default') {
      return KEYWORD_ALIASES[part];
    }
  }

  // Deterministic hash fallback over the 8 *1001 Nights* motifs so any valid #tale word resonates
  let hash = 0x811c9dc5;
  for (let i = 0; i < cleaned.length; i++) {
    hash ^= cleaned.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return TALE_HASH_CYCLE[hash % TALE_HASH_CYCLE.length];
}

export function getCrossMileStagePalette(motif: string | null | undefined): CrossMileStagePalette {
  const resolved = resolveCrossMileStageMotif(motif);
  return STAGE_MOTIF_PALETTES[resolved];
}

export interface VrCrossMileContext {
  kind: 'vc1' | 'ws1' | 'im' | 'tale';
  stageMotif: Exclude<CrossMileStageMotif, 'default'>;
  palette: CrossMileStagePalette;
  token?: string;
  summary?: SovereignCardSummary | null;
  vc1Summary?: VoxelCampVc1Summary | null;
  wb1Summary?: VoxelCampWb1Summary | null;
  sp1Summary?: VoxelCampSp1Summary | null;
  mp1Summary?: VoxelCampMp1Summary | null;
  dm1Summary?: VoxelCampDm1Summary | null;
  pv1Summary?: VoxelCampPv1Summary | null;
  pv2Summary?: VoxelCampPv2Summary | null;
  tr1Summary?: VoxelCampTr1Summary | null;
  rp1Summary?: VoxelCampRp1Summary | null;
  at1Summary?: VoxelCampAt1Summary | null;
  sb1Summary?: VoxelCampSb1Summary | null;
  displayName?: string | null;
  vc1Ops?: VoxelCampVc1Op[];
  keyword?: string;
  seed?: number;
  chipText: string;
  theatreHref: string;
  storyHref: string;
  voxelcampHref?: string;
  usdzHref?: string | null;
  glbHref?: string | null;
  stlHref?: string | null;
  threeMfHref?: string | null;
  charterSvgHref?: string | null;
  wallchartSvgHref?: string | null;
  storyboardSvgHref?: string | null;
  diplomaSvgHref?: string | null;
  folioSvgHref?: string | null;
  chessHref: string;
  waysongHref: string;
  ledgerHref: string;
}

/**
 * Parse incoming Cross-Mile deep-links in `/vr` purely locally (zero network calls!).
 *
 * Supported URL / hash forms:
 * - `?vc=VC1-...`, `#vc=VC1-...`, `?card=VC1-...`, `#card=VC1-...`
 * - `?at1=AT1-...`, `#at1=AT1-...`, `?card=AT1-...`, `#card=AT1-...`
 * - `?rp1=RP1-...`, `#rp1=RP1-...`, `?card=RP1-...`, `#card=RP1-...`
 * - `?tr1=TR1-...`, `#tr1=TR1-...`, `?card=TR1-...`, `#card=TR1-...`
 * - `?card=WS1-...`, `#card=WS1-...`, `?ws=WS1-...`, `#ws=WS1-...`
 * - `?card=IM1-...`, `#card=IM1-...`, `?card=IM2-...`, `#card=IM2-...`
 * - `#tale=<motif>&seed=<N>`, `?tale=<motif>&seed=<N>`
 *
 * If a valid card token is present in URL/hash and `storage` is supplied, binds
 * `cf-digicard` in `localStorage` so navigating to `/story` keeps the card bound.
 */
export function parseVrCrossMileContext(
  loc: { search?: string; hash?: string } | null | undefined,
  storage?: Pick<Storage, 'setItem'> | null,
  langOverride?: string | null,
): VrCrossMileContext | null {
  if (!loc) return null;
  try {
    const searchParams = new URLSearchParams(loc.search ?? '');
    const hashParams = new URLSearchParams((loc.hash ?? '').replace(/^#/, ''));
    const displayName = resolveActiveCrossMileAlias(undefined, loc);
    const urlLang = resolveCrossMileLocale(langOverride, loc);
    const explicitUrlLang = resolveCrossMileLocale(undefined, loc);
    const aliasQuerySuffix = displayName ? `&alias=${encodeURIComponent(displayName)}` : '';
    const langQuerySuffix = explicitUrlLang ? `&lang=${encodeURIComponent(explicitUrlLang)}` : '';

    const cardToken =
      extractDigiCardToken(searchParams.get('card')) ??
      extractDigiCardToken(searchParams.get('sb1')) ??
      extractDigiCardToken(searchParams.get('sb')) ??
      extractDigiCardToken(searchParams.get('bundle')) ??
      extractDigiCardToken(searchParams.get('vc')) ??
      extractDigiCardToken(searchParams.get('wb1')) ??
      extractDigiCardToken(searchParams.get('sp')) ??
      extractDigiCardToken(searchParams.get('sp1')) ??
      extractDigiCardToken(searchParams.get('mp')) ??
      extractDigiCardToken(searchParams.get('mp1')) ??
      extractDigiCardToken(searchParams.get('dm')) ??
      extractDigiCardToken(searchParams.get('dm1')) ??
      extractDigiCardToken(searchParams.get('at1')) ??
      extractDigiCardToken(searchParams.get('at')) ??
      extractDigiCardToken(searchParams.get('rp1')) ??
      extractDigiCardToken(searchParams.get('rp')) ??
      extractDigiCardToken(searchParams.get('tr1')) ??
      extractDigiCardToken(searchParams.get('tr')) ??
      extractDigiCardToken(searchParams.get('pv2')) ??
      extractDigiCardToken(searchParams.get('pv')) ??
      extractDigiCardToken(searchParams.get('pv1')) ??
      extractDigiCardToken(searchParams.get('ws')) ??
      extractDigiCardToken(hashParams.get('card')) ??
      extractDigiCardToken(hashParams.get('sb1')) ??
      extractDigiCardToken(hashParams.get('sb')) ??
      extractDigiCardToken(hashParams.get('bundle')) ??
      extractDigiCardToken(hashParams.get('vc')) ??
      extractDigiCardToken(hashParams.get('wb1')) ??
      extractDigiCardToken(hashParams.get('sp')) ??
      extractDigiCardToken(hashParams.get('sp1')) ??
      extractDigiCardToken(hashParams.get('mp')) ??
      extractDigiCardToken(hashParams.get('mp1')) ??
      extractDigiCardToken(hashParams.get('dm')) ??
      extractDigiCardToken(hashParams.get('dm1')) ??
      extractDigiCardToken(hashParams.get('at1')) ??
      extractDigiCardToken(hashParams.get('at')) ??
      extractDigiCardToken(hashParams.get('rp1')) ??
      extractDigiCardToken(hashParams.get('rp')) ??
      extractDigiCardToken(hashParams.get('tr1')) ??
      extractDigiCardToken(hashParams.get('tr')) ??
      extractDigiCardToken(hashParams.get('pv2')) ??
      extractDigiCardToken(hashParams.get('pv')) ??
      extractDigiCardToken(hashParams.get('pv1')) ??
      extractDigiCardToken(hashParams.get('ws'));

    const rawTale = hashParams.get('tale') ?? searchParams.get('tale');
    const cleanKeyword = rawTale ? rawTale.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) : '';
    const rawSeed = hashParams.get('seed') ?? searchParams.get('seed');
    const seedNum =
      rawSeed && /^\d+$/.test(rawSeed.trim()) && Number(rawSeed.trim()) > 0
        ? Math.trunc(Number(rawSeed.trim()))
        : undefined;
    const seedSuffix = seedNum ? `&seed=${encodeURIComponent(String(seedNum))}` : '';

    if (cardToken) {
      try {
        storage?.setItem('cf-digicard', cardToken);
      } catch {
        /* ignore quota / private mode */
      }
      const summary = decodeSovereignDigiCard(cardToken);
      const isSb1 = summary?.format === 'SB1' || cardToken.startsWith('SB1-');
      const isAt1 = !isSb1 && (summary?.format === 'AT1' || cardToken.startsWith('AT1-'));
      const isRp1 =
        !isSb1 && !isAt1 && (summary?.format === 'RP1' || cardToken.startsWith('RP1-'));
      const isTr1 =
        !isSb1 && !isAt1 && !isRp1 && (summary?.format === 'TR1' || cardToken.startsWith('TR1-'));
      const isPv2 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        (summary?.format === 'PV2' || cardToken.startsWith('PV2-'));
      const isPv1 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        (summary?.format === 'PV1' || cardToken.startsWith('PV1-'));
      const isDm1 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        !isPv1 &&
        (summary?.format === 'DM1' || cardToken.startsWith('DM1-'));
      const isMp1 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        !isPv1 &&
        !isDm1 &&
        (summary?.format === 'MP1' || cardToken.startsWith('MP1-'));
      const isSp1 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        !isPv1 &&
        !isDm1 &&
        !isMp1 &&
        (summary?.format === 'SP1' || cardToken.startsWith('SP1-'));
      const isWb1 =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        !isPv1 &&
        !isDm1 &&
        !isMp1 &&
        !isSp1 &&
        (summary?.format === 'WB1' || cardToken.startsWith('WB1-'));
      const isVc1 =
        isSb1 ||
        isAt1 ||
        isRp1 ||
        isTr1 ||
        isPv2 ||
        isPv1 ||
        isDm1 ||
        isMp1 ||
        isSp1 ||
        isWb1 ||
        summary?.format === 'VC1' ||
        cardToken.startsWith('VC1-');
      const isWs1 = !isVc1 && (summary?.format === 'WS1' || cardToken.startsWith('WS1-'));
      const explicitMotif = cleanKeyword ? resolveCrossMileStageMotif(cleanKeyword) : 'default';
      const defaultCardMotif: Exclude<CrossMileStageMotif, 'default'> = isVc1
        ? 'vc1'
        : isWs1
          ? 'ws1'
          : (summary?.stage ?? 1) >= 4
            ? 'crown'
            : 'dagger';
      const stageMotif: Exclude<CrossMileStageMotif, 'default'> =
        explicitMotif !== 'default' ? explicitMotif : defaultCardMotif;

      const rawSb1Summary = isSb1 ? decodeSb1BundleToken(cardToken) : null;
      const rawAt1Summary = isAt1 ? decodeAt1AttestationToken(cardToken) : null;
      const rawRp1Summary = isRp1 ? decodeRp1ReplayToken(cardToken) : null;
      const rawTr1Summary = isTr1 ? decodeTr1BracketToken(cardToken) : null;
      const sb1Summary =
        rawSb1Summary && displayName ? { ...rawSb1Summary, displayName } : rawSb1Summary;
      const at1Summary =
        rawAt1Summary && displayName ? { ...rawAt1Summary, displayName } : rawAt1Summary;
      const rp1Summary =
        rawRp1Summary && displayName ? { ...rawRp1Summary, displayName } : rawRp1Summary;
      const tr1Summary =
        rawTr1Summary && displayName ? { ...rawTr1Summary, displayName } : rawTr1Summary;
      const summaryWithAlias =
        summary && displayName
          ? {
              ...summary,
              displayName,
              ...(sb1Summary ? { sb1Summary } : {}),
              ...(at1Summary ? { at1Summary } : {}),
              ...(rp1Summary ? { rp1Summary } : {}),
              ...(tr1Summary ? { tr1Summary } : {}),
            }
          : summary;
      const pv2Summary = isPv2 ? decodePv2ConvoyToken(cardToken) : null;
      const pv1Summary = isPv1 ? decodePv1PassportToken(cardToken) : null;
      const dm1Summary = isDm1 ? decodeDm1DioramaToken(cardToken) : null;
      const mp1Summary = isMp1 ? decodeMp1ManuscriptToken(cardToken) : null;
      const sp1Summary = isSp1 ? decodeSp1Token(cardToken) : null;
      const baseChip =
        isSb1 && sb1Summary
          ? `SB1 · ${sb1Summary.catalogId} · ${sb1Summary.entryCount}-relic · ★ ${formatCallsignWithAlias(sb1Summary.cleanCallsign, displayName)} · #${sb1Summary.bundleDigestHex.slice(0, 8)}`
          : isAt1 && at1Summary
            ? `AT1 · ${at1Summary.catalogId} · ${at1Summary.cleanSeason} · ★ ${formatCallsignWithAlias(at1Summary.cleanCallsign, displayName)} · ELO ${at1Summary.eloAfter} (${at1Summary.eloDeltaLabel}) · #${at1Summary.merkleRootHex.slice(0, 8)}`
            : isRp1 && rp1Summary
              ? `RP1 · ${rp1Summary.catalogId} · ${rp1Summary.totalFrames}f@${rp1Summary.tickRateHz}Hz · ${formatRp1CallsignsWithAlias(rp1Summary, displayName)} · #${rp1Summary.replayHash.slice(0, 8)}`
              : isTr1 && tr1Summary
                ? `TR1 · ${tr1Summary.catalogId} · ${tr1Summary.entrantCount}-seed · ★ ${formatCallsignWithAlias(tr1Summary.championCallsign, displayName)} · #${tr1Summary.bracketHash.slice(0, 8)}`
                : isPv2 && pv2Summary
                  ? `PV2 · ${pv2Summary.catalogId} · ${pv2Summary.memberCount} members · ${pv2Summary.formationName} · #${pv2Summary.charterHash.slice(0, 8)}`
                  : isPv1 && pv1Summary
                    ? `PV1 · ${pv1Summary.catalogId} · ${pv1Summary.slotCount}/7 slots · ${pv1Summary.milesCount}/5 miles · ${(pv1Summary.totalUj / 1_000_000).toFixed(2)} J`
                    : isDm1 && dm1Summary
                      ? `DM1 · ${dm1Summary.catalogId} · ${dm1Summary.occupiedCount}/16 bays · ${dm1Summary.squaresLabel}`
                      : isMp1 && mp1Summary
                        ? `MP1 · ${mp1Summary.categoryName} · ${summary?.mp1Summary?.authorTag ?? mp1Summary.authorTag} · R² ${(mp1Summary.rSquaredBp / 10000).toFixed(4)} · N=${mp1Summary.nTrials}`
                        : isSp1 && sp1Summary
                          ? `SP1 · ${sp1Summary.catalogId} · ${sp1Summary.slotCount}/6 slots · SYN ${sp1Summary.synthesizedCount}/4`
                          : isWb1 && summary
                            ? `WB1 · ${summary.vcCatalogId ?? 'WB-01'} · ${summary.vcVoxelCount ?? 0} cells · ${summary.wb1BondCount ?? 0} bonds`
                            : isVc1 && summary
                              ? `VC1 · ${summary.vcCatalogId ?? 'VC-01'} · ${summary.vcSovereignRank ?? 'Wayfarer Apprentice'} · ${summary.vcMasteredCount ?? 0}/12`
                              : isWs1 && summary
                                ? `WS1 · ${summary.waysongTransit ?? 'Footpath'} · ${(summary.waysongMiles ?? 0).toFixed(2)} mi · ${summary.waysongScore ?? 0} pts · #${summary.uid}`
                                : summary
                                  ? `${summary.format} · #${summary.uid} · ${summary.elo} ELO · ${summary.rarity}`
                                  : cardToken.slice(0, 20);
      const chipText = cleanKeyword ? `${baseChip} · [${cleanKeyword}]` : baseChip;

      const storyHash = cleanKeyword ? `#tale=${encodeURIComponent(cleanKeyword)}${seedSuffix}` : '';
      const paramName = isSb1
        ? 'sb1'
        : isAt1
          ? 'at1'
          : isRp1
            ? 'rp1'
            : isTr1
              ? 'tr1'
              : isPv2
                ? 'pv2'
                : isPv1
                  ? 'pv'
                  : isDm1
                    ? 'dm'
                    : isMp1
                      ? 'mp'
                      : isSp1
                        ? 'sp'
                        : isWb1
                          ? 'wb1'
                          : isVc1
                            ? 'vc'
                            : 'card';
      const vc1Summary =
        !isSb1 &&
        !isAt1 &&
        !isRp1 &&
        !isTr1 &&
        !isPv2 &&
        !isPv1 &&
        !isDm1 &&
        !isMp1 &&
        !isSp1 &&
        !isWb1 &&
        isVc1
          ? decodeVoxelCampVc1Token(cardToken)
          : null;
      const wb1Summary = isWb1 ? decodeVoxelCampWb1Token(cardToken) : null;
      return {
        kind: isVc1 ? 'vc1' : isWs1 ? 'ws1' : 'im',
        stageMotif,
        palette: STAGE_MOTIF_PALETTES[stageMotif],
        token: cardToken,
        summary: summaryWithAlias,
        vc1Summary,
        wb1Summary,
        sp1Summary,
        mp1Summary,
        dm1Summary,
        pv1Summary,
        pv2Summary,
        tr1Summary,
        rp1Summary,
        at1Summary,
        sb1Summary,
        ...(displayName ? { displayName } : {}),
        vc1Ops: vc1Summary ? getEffectiveVc1RenderOps(vc1Summary) : undefined,
        keyword: cleanKeyword || undefined,
        seed: seedNum,
        chipText,
        theatreHref: `/theatre?${paramName}=${encodeURIComponent(cardToken)}${aliasQuerySuffix}${langQuerySuffix}`,
        storyHref: `/story?${paramName}=${encodeURIComponent(cardToken)}${aliasQuerySuffix}${langQuerySuffix}${storyHash}`,
        voxelcampHref: getVoxelCampUrl(cardToken, urlLang),
        usdzHref: isVc1 || isWs1 ? getBlueprintUsdzUrl(cardToken) : null,
        glbHref: isVc1 || isWs1 ? getBlueprintGlbUrl(cardToken) : null,
        stlHref: isVc1 || isWs1 ? getBlueprintStlUrl(cardToken) : null,
        threeMfHref: isVc1 || isWs1 ? getBlueprint3mfUrl(cardToken) : null,
        charterSvgHref: isPv2 ? getConvoyCharterSvgUrl(cardToken) : null,
        wallchartSvgHref: isTr1 ? getBracketWallchartSvgUrl(cardToken) : null,
        storyboardSvgHref: isRp1 ? getReplayStoryboardSvgUrl(cardToken) : null,
        diplomaSvgHref: isAt1 ? getAttestationDiplomaSvgUrl(cardToken, displayName) : null,
        folioSvgHref: isSb1 ? getBundleFolioSvgUrl(cardToken, displayName) : null,
        chessHref: isVc1
          ? getChessFighterMonumentUrl(cardToken, urlLang)
          : getChessFighterStoryUrl(1, cardToken, urlLang),
        waysongHref: getWaysongUrl(cardToken, urlLang),
        ledgerHref: getInspiredMileCardLedgerUrl(cardToken, urlLang),
      };
    }

    if (cleanKeyword) {
      const resolved = resolveCrossMileStageMotif(cleanKeyword);
      const stageMotif: Exclude<CrossMileStageMotif, 'default'> =
        resolved === 'default' ? 'lantern' : resolved;
      const taleFragment = `tale=${encodeURIComponent(cleanKeyword)}${seedSuffix}`;
      const taleLangPrefix = explicitUrlLang ? `?lang=${encodeURIComponent(explicitUrlLang)}` : '';
      return {
        kind: 'tale',
        stageMotif,
        palette: STAGE_MOTIF_PALETTES[stageMotif],
        keyword: cleanKeyword,
        seed: seedNum,
        chipText: seedNum ? `[${cleanKeyword}] · seed ${seedNum}` : `[${cleanKeyword}]`,
        theatreHref: `/theatre${taleLangPrefix}#${taleFragment}`,
        storyHref: `/story${taleLangPrefix}#${taleFragment}`,
        chessHref: appendSisterMileLang(`https://chessfighter.inspiredmile.com/#${taleFragment}`, urlLang, loc),
        waysongHref: appendSisterMileLang(`https://waysong.inspiredmile.com/#${taleFragment}`, urlLang, loc),
        ledgerHref: appendSisterMileLang(`https://inspiredmile.com/card#${taleFragment}`, urlLang, loc),
      };
    }
  } catch {
    return null;
  }
  return null;
}
