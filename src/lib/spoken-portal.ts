/**
 * Cross-Mile `CFW1` Spoken Sanctuary, `WS1` Vinyl LP & *1001 Nights* Chronicle Portal
 * for `sonnetman.inspiredmile.com` (`inspired-mile-web`).
 *
 * - Renders 4 curated `CFW1`/`CFDR1` worlds plus 1 CRC-8-verified `WS1` Waysong LP and
 *   2 curated *1001 Nights* Cross-Mile Chronicle verses immediately with zero network wait,
 *   then hydrates live items from `https://chessfighter.inspiredmile.com/ws/*` ONLY once
 *   the visitor has passed the COPPA age check (`adult` or `teen-consented`).
 * - Surfaces a Bound Cross-Mile Card / Tale Banner (`#sonnet-crossmile-banner`) when the
 *   visitor arrives via `?card=WS1-...`, `?card=IM...`, `#ws=WS1-...`, or `#tale=<kw>&seed=<N>`.
 * - Re-renders all localized interface badges and action links whenever the visitor switches
 *   among the 16 supported languages.
 */

import { t } from '../i18n';
import { num } from '../i18n/pages/runtime';
import {
  type SovereignCardSummary,
  appendSisterMileLang,
  decodeSovereignDigiCard,
  extractDigiCardToken,
  formatCallsignWithAlias,
  formatRp1CallsignsWithAlias,
  getActiveDigiCardToken,
  getChessFighterMonumentUrl,
  getChessFighterStoryUrl,
  getInspiredMileCardLedgerUrl,
  getVoxelCampUrl,
  getWaysongUrl,
  resolveActiveCrossMileAlias,
  resolveCrossMileLocale,
} from './story-mode';

export interface SonnetCfw1World {
  world_id: string;
  code: string;
  title: string;
  spoken_prompt: string;
  author: string;
  paint_stage: 'simple' | 'painted';
  upvotes: number;
}

export type ChronicleWorld = 'sonnetman' | 'waysong' | 'chessfighter';

export interface SonnetWaysongLp {
  record_id: string;
  ws_code: string;
  album_title: string;
  handle: string;
  transit_label: string;
  miles: number;
  score: number;
  spins: number;
}

export interface SonnetChronicleVerse {
  verse_id: string;
  world: ChronicleWorld;
  handle: string;
  keyword: string;
  story: string;
  seed?: number;
  upvotes: number;
}

export interface InboundCrossMileCarry {
  kind: 'vc1' | 'ws1' | 'im' | 'tale';
  token?: string;
  summary?: SovereignCardSummary | null;
  keyword?: string;
  seed?: number;
  chipText: string;
  storyHref: string;
  voxelcampHref?: string;
  waysongHref: string;
  chessHref: string;
  ledgerHref: string;
}

const CHESSFIGHTER_ORIGIN = 'https://chessfighter.inspiredmile.com';
const WORLDS_ENDPOINT = `${CHESSFIGHTER_ORIGIN}/ws/worlds`;
const REELS_ENDPOINT = `${CHESSFIGHTER_ORIGIN}/ws/reels`;
const WAYSONG_RECORDS_ENDPOINT = `${CHESSFIGHTER_ORIGIN}/ws/waysong/records`;
const CHRONICLER_ENDPOINT = `${CHESSFIGHTER_ORIGIN}/ws/chronicler`;
const AGENT_MORF_ENDPOINT = `${CHESSFIGHTER_ORIGIN}/ws/agent/morf`;
const DEFAULT_WISH = 'rainy night obsidian forge low gravity four towers painted';

export const CURATED_SONNET_WORLDS: ReadonlyArray<SonnetCfw1World> = [
  {
    world_id: 'WLD-03',
    code: 'CFW1-AgICAAH1',
    title: 'GOLDEN SANCTUM CINEMA',
    spoken_prompt: 'golden sanctum pyramid platforms jade staffs painted orbit camera',
    author: 'AITOMAGIC_DIRECTOR',
    paint_stage: 'painted',
    upvotes: 31,
  },
  {
    world_id: 'WLD-01',
    code: 'CFW1-AgMCAAH8',
    title: 'MOONLIT LOW-G TOWERS',
    spoken_prompt: 'obsidian forge wire-fu low gravity four towers painted',
    author: 'SPOKEN_ARCHITECT',
    paint_stage: 'painted',
    upvotes: 26,
  },
  {
    world_id: 'WLD-02',
    code: 'CFW1-AQEBAgF5',
    title: 'GREYBOX WIRE-FU DOJO',
    spoken_prompt: 'simple greybox twin platforms low gravity pure kung-fu',
    author: 'MORF_SENSEI',
    paint_stage: 'simple',
    upvotes: 19,
  },
  {
    world_id: 'REL-01',
    code: 'CFDR1-RFIBKgkREAQsIHM',
    title: 'KUROSAWA MIKIRI CRANE',
    spoken_prompt: 'kurosawa rain crane cut 0.32x mikiri blade-pin director reel',
    author: 'KUROSAWA_DIRECTOR',
    paint_stage: 'painted',
    upvotes: 28,
  },
];

export const CURATED_WAYSONG_LP: SonnetWaysongLp = {
  record_id: 'WLP-01',
  ws_code: 'WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEE',
  album_title: 'Summer Rain Over Brass Roadster — Side A',
  handle: 'EZO_WAYFARER',
  transit_label: 'Meiji Survey Steam-Coupe',
  miles: 1,
  score: 3420,
  spins: 22,
};

export const CURATED_CHRONICLE_VERSES: ReadonlyArray<SonnetChronicleVerse> = [
  {
    verse_id: 'VRS-01',
    world: 'sonnetman',
    handle: 'GLOBE_LAUREATE',
    keyword: 'lute',
    story: 'Moonlight silvered the courtyard [lute] as rival bards traded couplets across the arch.',
    upvotes: 18,
  },
  {
    verse_id: 'VRS-02',
    world: 'waysong',
    handle: 'EZO_WAYFARER',
    keyword: 'omnibus',
    story: 'Passengers peered through six brass windows as the green timber [omnibus] climbed into the mist.',
    seed: 778899,
    upvotes: 15,
  },
];

function ageCleared(): boolean {
  try {
    const v = localStorage.getItem('inspired-mile-age-verified');
    return v === 'adult' || v === 'teen-consented';
  } catch {
    return false;
  }
}

export function buildArenaDeepLink(code: string, wish: string, modelId: string): string {
  const cleanCode = code.trim();
  const cleanWish = (wish.trim() || DEFAULT_WISH).slice(0, 180);
  const cleanModel = modelId.trim() || 'inkling-2-mini';
  if (cleanCode.startsWith('CFDR1-')) {
    return appendSisterMileLang(
      `${CHESSFIGHTER_ORIGIN}/#mode=spoken&reel=${encodeURIComponent(cleanCode)}&model=${encodeURIComponent(cleanModel)}`,
    );
  }
  return appendSisterMileLang(
    `${CHESSFIGHTER_ORIGIN}/#mode=spoken&cfw1=${encodeURIComponent(cleanCode)}&model=${encodeURIComponent(cleanModel)}&wish=${encodeURIComponent(cleanWish)}`,
  );
}

export function buildWishDeepLink(wish: string, modelId: string): string {
  const cleanWish = (wish.trim() || DEFAULT_WISH).slice(0, 180);
  const cleanModel = modelId.trim() || 'inkling-2-mini';
  return appendSisterMileLang(
    `${CHESSFIGHTER_ORIGIN}/#mode=spoken&model=${encodeURIComponent(cleanModel)}&wish=${encodeURIComponent(cleanWish)}`,
  );
}

export function buildAgentMorfCurl(wish: string, modelId: string): string {
  const agentModel = !modelId || modelId === 'tier0-rust' ? 'inkling-2-mini' : modelId;
  const cleanWish = (wish.trim() || DEFAULT_WISH).replace(/["'\\]/g, '').slice(0, 120);
  return `curl -X POST ${AGENT_MORF_ENDPOINT} -H "Content-Type: application/json" -d '{"room":"SANCTUM","model":"${agentModel}","wish":"${cleanWish}"}'`;
}

export function buildWaysongLpDeepLink(wsOrCardToken: string): string {
  return getWaysongUrl(wsOrCardToken);
}

export function buildCardLedgerDeepLink(wsOrCardToken: string): string {
  return getInspiredMileCardLedgerUrl(wsOrCardToken);
}

export function buildChronicleDeepLink(
  world: ChronicleWorld,
  keyword: string,
  seed?: number | null,
  langOverride?: string | null,
): string {
  const cleanKeyword = (keyword.trim() || 'lute').slice(0, 48);
  const hasSeed = typeof seed === 'number' && Number.isFinite(seed) && seed > 0;
  const seedSuffix = hasSeed ? `&seed=${encodeURIComponent(String(Math.trunc(seed)))}` : '';
  if (world === 'waysong') {
    return appendSisterMileLang(
      `https://waysong.inspiredmile.com/#tale=${encodeURIComponent(cleanKeyword)}${seedSuffix}`,
      langOverride,
    );
  }
  if (world === 'chessfighter') {
    return appendSisterMileLang(
      `${CHESSFIGHTER_ORIGIN}/#tale=${encodeURIComponent(cleanKeyword)}${seedSuffix}`,
      langOverride,
    );
  }
  return `/story#tale=${encodeURIComponent(cleanKeyword)}${seedSuffix}`;
}

export function parseInboundCrossMileCarry(
  loc: { search?: string; hash?: string } | null | undefined,
): InboundCrossMileCarry | null {
  if (!loc) return null;
  try {
    const searchParams = new URLSearchParams(loc.search ?? '');
    const hashParams = new URLSearchParams((loc.hash ?? '').replace(/^#/, ''));
    const displayName = resolveActiveCrossMileAlias(undefined, loc);
    const urlLang = resolveCrossMileLocale(undefined, loc);
    const aliasSuffix = displayName ? `&alias=${encodeURIComponent(displayName)}` : '';
    const langSuffix = urlLang ? `&lang=${encodeURIComponent(urlLang)}` : '';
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

    if (cardToken) {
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
      const chipText =
        isSb1 && summary?.sb1Summary
          ? `SB1 · ${summary.sb1Summary.catalogId} · ${summary.sb1Summary.entryCount}-relic · ★ ${formatCallsignWithAlias(summary.sb1Summary.cleanCallsign, displayName)} · #${summary.sb1Summary.bundleDigestHex.slice(0, 8)}`
          : isAt1 && summary?.at1Summary
            ? `AT1 · ${summary.at1Summary.catalogId} · ${summary.at1Summary.cleanSeason} · ★ ${formatCallsignWithAlias(summary.at1Summary.cleanCallsign, displayName)} · ELO ${summary.at1Summary.eloAfter} (${summary.at1Summary.eloDeltaLabel}) · #${summary.at1Summary.merkleRootHex.slice(0, 8)}`
            : isRp1 && summary?.rp1Summary
              ? `RP1 · ${summary.rp1Summary.catalogId} · ${summary.rp1Summary.totalFrames}f@${summary.rp1Summary.tickRateHz}Hz · ${formatRp1CallsignsWithAlias(summary.rp1Summary, displayName)} · #${summary.rp1Summary.replayHash.slice(0, 8)}`
              : isTr1 && summary?.tr1Summary
                ? `TR1 · ${summary.tr1Summary.catalogId} · ${summary.tr1Summary.entrantCount}-seed · ★ ${formatCallsignWithAlias(summary.tr1Summary.championCallsign, displayName)} · #${summary.tr1Summary.bracketHash.slice(0, 8)}`
                : isPv2 && summary?.pv2Summary
                  ? `PV2 · ${summary.pv2Summary.catalogId} · ${summary.pv2Summary.memberCount} members · ${summary.pv2Summary.formationName} · #${summary.pv2Summary.charterHash.slice(0, 8)}`
                  : isPv1 && summary?.pv1Summary
                    ? `PV1 · ${summary.pv1Summary.catalogId} · ${summary.pv1Summary.slotCount}/7 slots · ${summary.pv1Summary.milesCount}/5 miles · ${(summary.pv1Summary.totalUj / 1_000_000).toFixed(2)} J`
                    : isDm1 && summary?.dm1Summary
                      ? `DM1 · ${summary.dm1Summary.catalogId} · ${summary.dm1Summary.occupiedCount}/16 bays · ${summary.dm1Summary.squaresLabel}`
                      : isMp1 && summary?.mp1Summary
                        ? `MP1 · ${summary.mp1Summary.categoryName} · ${summary.mp1Summary.authorTag} · R² ${(summary.mp1Summary.rSquaredBp / 10000).toFixed(4)} · N=${summary.mp1Summary.nTrials}`
                        : isSp1 && summary?.sp1Summary
                          ? `SP1 · ${summary.sp1Summary.catalogId} · ${summary.sp1Summary.slotCount}/6 slots · SYN ${summary.sp1Summary.synthesizedCount}/4`
                          : isWb1 && summary
                            ? `WB1 · ${summary.vcCatalogId ?? 'WB-01'} · ${summary.vcVoxelCount ?? 0} cells · ${summary.wb1BondCount ?? 0} bonds`
                            : isVc1 && summary
                              ? `VC1 · ${summary.vcCatalogId ?? 'VC-01'} · ${summary.vcSovereignRank ?? 'Wayfarer Apprentice'} · ${summary.vcMasteredCount ?? 0}/12`
                              : isWs1 && summary
                                ? `WS1 · ${summary.waysongTransit ?? 'Footpath'} · ${(summary.waysongMiles ?? 0).toFixed(2)} mi · ${summary.waysongScore ?? 0} pts · #${summary.uid}`
                                : summary
                                  ? `${summary.format} · #${summary.uid} · ${summary.elo} ELO · ${summary.rarity}`
                                  : cardToken.slice(0, 20);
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
      return {
        kind: isVc1 ? 'vc1' : isWs1 ? 'ws1' : 'im',
        token: cardToken,
        summary: summary && displayName ? { ...summary, displayName } : summary,
        chipText,
        storyHref: `/story?${paramName}=${encodeURIComponent(cardToken)}${aliasSuffix}${langSuffix}`,
        voxelcampHref: getVoxelCampUrl(cardToken, urlLang),
        waysongHref: getWaysongUrl(cardToken, urlLang),
        chessHref: isVc1
          ? getChessFighterMonumentUrl(cardToken, urlLang)
          : getChessFighterStoryUrl(1, cardToken, urlLang),
        ledgerHref: getInspiredMileCardLedgerUrl(cardToken, urlLang),
      };
    }

    const rawTale = hashParams.get('tale') ?? searchParams.get('tale');
    if (rawTale) {
      const keyword = rawTale.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      if (keyword) {
        const rawSeed = hashParams.get('seed') ?? searchParams.get('seed');
        const seedNum = rawSeed && /^\d+$/.test(rawSeed.trim()) ? Number(rawSeed.trim()) : undefined;
        const seedQuery = seedNum && seedNum > 0 ? `&seed=${encodeURIComponent(String(seedNum))}` : '';
        return {
          kind: 'tale',
          keyword,
          seed: seedNum,
          chipText: seedNum ? `[${keyword}] · seed ${seedNum}` : `[${keyword}]`,
          storyHref: buildChronicleDeepLink('sonnetman', keyword, seedNum, urlLang),
          waysongHref: buildChronicleDeepLink('waysong', keyword, seedNum, urlLang),
          chessHref: buildChronicleDeepLink('chessfighter', keyword, seedNum, urlLang),
          ledgerHref: appendSisterMileLang(
            `https://inspiredmile.com/card#tale=${encodeURIComponent(keyword)}${seedQuery}`,
            urlLang,
            loc,
          ),
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeChronicleWorld(raw: unknown): ChronicleWorld {
  if (typeof raw !== 'string') return 'sonnetman';
  const v = raw.trim().toLowerCase();
  if (v === 'waysong') return 'waysong';
  if (v === 'chessfighter') return 'chessfighter';
  return 'sonnetman';
}

export interface SpokenPortalHandle {
  refreshLocale: () => void;
}

export function initSonnetSpokenPortal(): SpokenPortalHandle {
  const root = document.getElementById('spoken-sanctuary');
  if (!root) {
    return { refreshLocale: () => {} };
  }

  const modelSelect = root.querySelector<HTMLSelectElement>('[data-spoken-model]');
  const wishInput = root.querySelector<HTMLInputElement>('[data-spoken-wish]');
  const launchLink = root.querySelector<HTMLAnchorElement>('[data-spoken-launch]');
  const micBtn = root.querySelector<HTMLButtonElement>('[data-spoken-mic]');
  const statusEl = root.querySelector<HTMLElement>('[data-spoken-status]');
  const curlEl = root.querySelector<HTMLElement>('[data-spoken-curl]');
  const copyBtn = root.querySelector<HTMLButtonElement>('[data-spoken-copy]');

  const bannerEl = document.getElementById('sonnet-crossmile-banner');
  const bannerPillEl = bannerEl?.querySelector<HTMLElement>('[data-crossmile-banner-pill]');
  const bannerDotEl = bannerEl?.querySelector<HTMLElement>('[data-crossmile-banner-dot]');
  const bannerKickerEl = bannerEl?.querySelector<HTMLElement>('[data-crossmile-banner-kicker]');
  const bannerChipEl = bannerEl?.querySelector<HTMLElement>('[data-crossmile-banner-summary]');
  const bannerBodyEl = bannerEl?.querySelector<HTMLElement>('[data-crossmile-banner-body]');
  const bannerStoryLink = bannerEl?.querySelector<HTMLAnchorElement>('[data-crossmile-link-story]');
  const bannerVoxelCampLink = bannerEl?.querySelector<HTMLAnchorElement>('[data-crossmile-link-voxelcamp]');
  const bannerWaysongLink = bannerEl?.querySelector<HTMLAnchorElement>('[data-crossmile-link-waysong]');
  const bannerChessLink = bannerEl?.querySelector<HTMLAnchorElement>('[data-crossmile-link-chessfighter]');
  const bannerLedgerLink = bannerEl?.querySelector<HTMLAnchorElement>('[data-crossmile-link-ledger]');

  const lpCard = root.querySelector<HTMLElement>('[data-ws1-lp-card]');
  const chronicleCards = root.querySelectorAll<HTMLElement>('[data-chronicle-card]');

  let worlds: ReadonlyArray<SonnetCfw1World> = CURATED_SONNET_WORLDS;
  let activeLp: SonnetWaysongLp = CURATED_WAYSONG_LP;
  let chronicles: ReadonlyArray<SonnetChronicleVerse> = CURATED_CHRONICLE_VERSES;
  let isLive = false;
  let hydratedOnce = false;

  const getModel = () => modelSelect?.value || 'inkling-2-mini';
  const getWish = () => wishInput?.value || '';

  const syncUrls = () => {
    const model = getModel();
    const wish = getWish();
    if (launchLink) launchLink.href = buildWishDeepLink(wish, model);
    if (curlEl) curlEl.textContent = buildAgentMorfCurl(wish, model);
    const cards = root.querySelectorAll<HTMLElement>('[data-spoken-card]');
    cards.forEach((card, idx) => {
      const w = worlds[idx];
      if (!w) return;
      const link = card.querySelector<HTMLAnchorElement>('[data-spoken-world-link]');
      if (link) {
        link.href = buildArenaDeepLink(w.code, w.spoken_prompt, model);
      }
    });
  };

  const renderCrossMileBannerAndShelf = () => {
    // Persist any valid ?card= / #ws= URL token into localStorage so /story keeps it bound
    getActiveDigiCardToken();
    const inbound = parseInboundCrossMileCarry(window.location);

    if (bannerEl) {
      const isVc1 = inbound?.kind === 'vc1';
      if (inbound) {
        bannerEl.classList.remove('hidden');
        bannerEl.className = isVc1
          ? 'mb-4 rounded-xl border border-cyan-500/50 bg-linear-to-r from-cyan-950/50 via-obsidian-950/85 to-emerald-950/45 p-3 sm:p-3.5'
          : 'mb-4 rounded-xl border border-amber-500/45 bg-linear-to-r from-amber-950/45 via-obsidian-950/85 to-emerald-950/40 p-3 sm:p-3.5';
        if (bannerPillEl) {
          bannerPillEl.className = isVc1
            ? 'inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider rtl:tracking-normal px-2.5 py-0.5 rounded-full border border-cyan-500/45 bg-cyan-500/15 text-cyan-300'
            : 'inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider rtl:tracking-normal px-2.5 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300';
        }
        if (bannerDotEl) {
          bannerDotEl.className = isVc1
            ? 'w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse'
            : 'w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse';
        }
        if (bannerChipEl) {
          bannerChipEl.className = isVc1
            ? 'max-w-full text-[11px] font-mono px-2 py-0.5 rounded bg-obsidian-950/90 border border-cyan-500/40 text-cyan-200 break-all'
            : 'max-w-full text-[11px] font-mono px-2 py-0.5 rounded bg-obsidian-950/90 border border-gold-500/35 text-gold-300 break-all';
          bannerChipEl.textContent = inbound.chipText;
        }
        if (bannerKickerEl) {
          bannerKickerEl.textContent =
            inbound.kind === 'vc1'
              ? t('home.spoken.bannerVc1Kicker')
              : inbound.kind === 'ws1'
                ? t('home.spoken.bannerWs1Kicker')
                : inbound.kind === 'im'
                  ? t('home.spoken.bannerImKicker')
                  : t('home.spoken.bannerTaleKicker');
        }
        if (bannerStoryLink) bannerStoryLink.href = inbound.storyHref;
        if (bannerVoxelCampLink) {
          bannerVoxelCampLink.href = inbound.voxelcampHref ?? getVoxelCampUrl(inbound.token ?? null);
          bannerVoxelCampLink.classList.toggle('hidden', !isVc1);
        }
        if (bannerWaysongLink) bannerWaysongLink.href = inbound.waysongHref;
        if (bannerChessLink) {
          bannerChessLink.href = inbound.chessHref;
          bannerChessLink.classList.remove('hidden');
        }
        if (bannerLedgerLink) bannerLedgerLink.href = inbound.ledgerHref;
      } else {
        bannerEl.classList.add('hidden');
        if (bannerKickerEl) bannerKickerEl.textContent = t('home.spoken.bannerWs1Kicker');
        bannerVoxelCampLink?.classList.add('hidden');
        bannerChessLink?.classList.remove('hidden');
      }
      if (bannerBodyEl) bannerBodyEl.textContent = t('home.spoken.bannerBody');
      const storyLabel = bannerStoryLink?.querySelector<HTMLElement>('[data-crossmile-label]');
      if (storyLabel) storyLabel.textContent = t('home.spoken.linkStory');
      const vcLabel = bannerVoxelCampLink?.querySelector<HTMLElement>('[data-crossmile-label]');
      if (vcLabel) vcLabel.textContent = t('home.spoken.linkVoxelCamp');
      const waysongLabel = bannerWaysongLink?.querySelector<HTMLElement>('[data-crossmile-label]');
      if (waysongLabel) {
        waysongLabel.textContent = isVc1 ? t('home.spoken.linkCarryWaysong') : t('home.spoken.linkWaysong');
      }
      const chessLabel = bannerChessLink?.querySelector<HTMLElement>('[data-crossmile-label]');
      if (chessLabel) chessLabel.textContent = t('home.spoken.linkChessFighter');
      const ledgerLabel = bannerLedgerLink?.querySelector<HTMLElement>('[data-crossmile-label]');
      if (ledgerLabel) ledgerLabel.textContent = t('home.spoken.linkCardLedger');
    }

    if (lpCard) {
      const badge = lpCard.querySelector<HTMLElement>('[data-ws1-lp-badge]');
      if (badge) badge.textContent = t('home.spoken.lpBadge');
      const spins = lpCard.querySelector<HTMLElement>('[data-ws1-lp-spins]');
      if (spins) spins.textContent = `💿 ${num(activeLp.spins)}`;
      const title = lpCard.querySelector<HTMLElement>('[data-ws1-lp-title]');
      if (title) title.textContent = `${activeLp.record_id} · ${activeLp.transit_label}`;
      const meta = lpCard.querySelector<HTMLElement>('[data-ws1-lp-meta]');
      if (meta) {
        meta.textContent = `${activeLp.ws_code.slice(0, 12)}… · "${activeLp.album_title}" · ${activeLp.miles.toFixed(2)} mi · ${activeLp.score} pts`;
      }
      const waysongLink = lpCard.querySelector<HTMLAnchorElement>('[data-ws1-waysong-link]');
      if (waysongLink) waysongLink.href = buildWaysongLpDeepLink(activeLp.ws_code);
      const waysongText = lpCard.querySelector<HTMLElement>('[data-ws1-waysong-label]');
      if (waysongText) waysongText.textContent = t('home.spoken.spinWaysong');
      const ledgerLink = lpCard.querySelector<HTMLAnchorElement>('[data-ws1-ledger-link]');
      if (ledgerLink) ledgerLink.href = buildCardLedgerDeepLink(activeLp.ws_code);
      const ledgerText = lpCard.querySelector<HTMLElement>('[data-ws1-ledger-label]');
      if (ledgerText) ledgerText.textContent = t('home.spoken.linkCardLedger');
    }

    chronicleCards.forEach((card, idx) => {
      const c = chronicles[idx];
      if (!c) {
        card.classList.add('hidden');
        return;
      }
      card.classList.remove('hidden');

      const badge = card.querySelector<HTMLElement>('[data-chronicle-badge]');
      if (badge) {
        badge.textContent =
          c.world === 'waysong'
            ? t('home.spoken.chronicleWaysong')
            : c.world === 'chessfighter'
              ? t('home.spoken.chronicleChess')
              : t('home.spoken.chronicleSonnet');
      }
      const votes = card.querySelector<HTMLElement>('[data-chronicle-votes]');
      if (votes) votes.textContent = `▲ ${num(c.upvotes)}`;
      const title = card.querySelector<HTMLElement>('[data-chronicle-title]');
      if (title) {
        const worldName =
          c.world === 'waysong' ? 'Waysong' : c.world === 'chessfighter' ? 'Chess Fighter' : 'Sonnet Man';
        title.textContent = `${c.verse_id} · ${worldName} [${c.keyword}]`;
      }
      const storyEl = card.querySelector<HTMLElement>('[data-chronicle-story]');
      if (storyEl) storyEl.textContent = c.story;
      const link = card.querySelector<HTMLAnchorElement>('[data-chronicle-link]');
      if (link) link.href = buildChronicleDeepLink(c.world, c.keyword, c.seed);
      const linkLabel = card.querySelector<HTMLElement>('[data-chronicle-label]');
      if (linkLabel) linkLabel.textContent = t('home.spoken.weaveTale');
    });
  };

  const renderCardsAndLocale = () => {
    const model = getModel();
    const cards = root.querySelectorAll<HTMLElement>('[data-spoken-card]');
    cards.forEach((card, idx) => {
      const w = worlds[idx];
      if (!w) {
        card.classList.add('hidden');
        return;
      }
      card.classList.remove('hidden');

      const badge = card.querySelector<HTMLElement>('[data-spoken-badge]');
      if (badge) {
        const isReel = w.code.startsWith('CFDR1-');
        const isSimple = w.paint_stage === 'simple';
        badge.className = isSimple
          ? 'text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-obsidian-600 text-obsidian-300'
          : 'text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-gold-500/40 bg-gold-500/10 text-gold-300';
        badge.textContent = isReel
          ? '🎬 CFDR1 REEL'
          : isSimple
            ? `${num(1)} · ${t('home.spoken.stageSimple')}`
            : `${num(2)} · ${t('home.spoken.stagePainted')}`;
      }

      const votes = card.querySelector<HTMLElement>('[data-spoken-votes]');
      if (votes) {
        votes.textContent = `▲ ${num(w.upvotes)}`;
      }

      const title = card.querySelector<HTMLElement>('[data-spoken-title]');
      if (title) {
        title.textContent = w.title;
      }

      const meta = card.querySelector<HTMLElement>('[data-spoken-meta]');
      if (meta) {
        meta.textContent = `${w.code} · "${w.spoken_prompt}"`;
      }

      const link = card.querySelector<HTMLAnchorElement>('[data-spoken-world-link]');
      if (link) {
        link.href = buildArenaDeepLink(w.code, w.spoken_prompt, model);
      }
      const enterText = card.querySelector<HTMLElement>('[data-spoken-enter-label]');
      if (enterText) {
        enterText.textContent = t('home.spoken.enterArena');
      }
    });

    if (statusEl) {
      statusEl.textContent = isLive ? t('home.spoken.vaultLive') : t('home.spoken.vaultCurated');
    }
    if (copyBtn && copyBtn.dataset.copied !== '1') {
      copyBtn.textContent = t('home.spoken.copy');
    }
    if (micBtn && micBtn.dataset.listening !== '1') {
      micBtn.textContent = t('home.spoken.speakBtn');
    }
    renderCrossMileBannerAndShelf();
    syncUrls();
  };

  const tryHydrateLiveVault = () => {
    if (hydratedOnce || !ageCleared()) return;
    hydratedOnce = true;

    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 4500);
    void Promise.all([
      fetch(WORLDS_ENDPOINT, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(REELS_ENDPOINT, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(WAYSONG_RECORDS_ENDPOINT, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(CHRONICLER_ENDPOINT, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([json, reelsJson, lpJson, chronJson]: [unknown, unknown, unknown, unknown]) => {
        const list = (json as { worlds?: unknown })?.worlds;
        const parsed: SonnetCfw1World[] = [];
        if (Array.isArray(list)) {
          for (const item of list) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const code = typeof rec.code === 'string' ? rec.code.trim() : '';
            const title = typeof rec.title === 'string' ? rec.title.trim() : '';
            const prompt = typeof rec.spoken_prompt === 'string' ? rec.spoken_prompt.trim() : '';
            if (!code.startsWith('CFW1-') || !title || !prompt) continue;
            parsed.push({
              world_id: typeof rec.world_id === 'string' ? rec.world_id : `WLD-${parsed.length + 1}`,
              code,
              title,
              spoken_prompt: prompt,
              author: typeof rec.author === 'string' ? rec.author : 'MORF_ARCHITECT',
              paint_stage: rec.paint_stage === 'simple' ? 'simple' : 'painted',
              upvotes: typeof rec.upvotes === 'number' ? Math.max(0, Math.round(rec.upvotes)) : 0,
            });
            if (parsed.length >= 3) break;
          }
        }
        let topReel: SonnetCfw1World | null = null;
        const rawReels = (reelsJson as { reels?: unknown })?.reels;
        if (Array.isArray(rawReels)) {
          for (const r of rawReels) {
            if (!r || typeof r !== 'object') continue;
            const rec = r as Record<string, unknown>;
            const code = typeof rec.code === 'string' ? rec.code.trim() : '';
            const title = typeof rec.title === 'string' ? rec.title.trim() : '';
            if (!code.startsWith('CFDR1-') || !title) continue;
            topReel = {
              world_id: typeof rec.reel_id === 'string' ? rec.reel_id : 'REL-LIVE',
              code,
              title,
              spoken_prompt: `${typeof rec.shots === 'string' ? rec.shots : '3-cam'} · ${typeof rec.climax === 'string' ? rec.climax : 'mikiri_blade_pin'} director reel`,
              author: typeof rec.author === 'string' ? rec.author : 'DIRECTOR',
              paint_stage: 'painted',
              upvotes: typeof rec.upvotes === 'number' ? Math.max(0, Math.round(rec.upvotes)) : 12,
            };
            break;
          }
        }

        let liveLp: SonnetWaysongLp | null = null;
        const rawRecords = (lpJson as { records?: unknown })?.records;
        if (Array.isArray(rawRecords)) {
          for (const item of rawRecords) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const wsCode = typeof rec.ws_code === 'string' ? rec.ws_code.trim() : '';
            const decoded = decodeSovereignDigiCard(wsCode);
            if (!decoded || decoded.format !== 'WS1') continue;
            liveLp = {
              record_id: typeof rec.record_id === 'string' && rec.record_id.trim() ? rec.record_id.trim() : 'WLP-LIVE',
              ws_code: wsCode,
              album_title:
                typeof rec.album_title === 'string' && rec.album_title.trim()
                  ? rec.album_title.trim()
                  : CURATED_WAYSONG_LP.album_title,
              handle: typeof rec.handle === 'string' && rec.handle.trim() ? rec.handle.trim() : 'WAYFARER',
              transit_label: decoded.waysongTransit ?? 'Footpath',
              miles: decoded.waysongMiles ?? 1,
              score: decoded.waysongScore ?? 0,
              spins: typeof rec.spins === 'number' ? Math.max(0, Math.round(rec.spins)) : 1,
            };
            break;
          }
        }

        const liveChronicles: SonnetChronicleVerse[] = [];
        const rawVerses = (chronJson as { verses?: unknown })?.verses;
        if (Array.isArray(rawVerses)) {
          for (const item of rawVerses) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const keyword = typeof rec.keyword === 'string' ? rec.keyword.trim() : '';
            const storyText =
              typeof rec.story === 'string' && rec.story.trim()
                ? rec.story.trim()
                : typeof rec.tale === 'string' && rec.tale.trim()
                  ? rec.tale.trim()
                  : '';
            if (!keyword || !storyText) continue;
            const rawSeed = rec.proposedSeed ?? rec.seed;
            const seed = typeof rawSeed === 'number' && Number.isFinite(rawSeed) && rawSeed > 0 ? Math.trunc(rawSeed) : undefined;
            liveChronicles.push({
              verse_id: typeof rec.verse_id === 'string' && rec.verse_id.trim() ? rec.verse_id.trim() : `VRS-${liveChronicles.length + 1}`,
              world: normalizeChronicleWorld(rec.world),
              handle: typeof rec.handle === 'string' && rec.handle.trim() ? rec.handle.trim() : 'CHRONICLER',
              keyword,
              story: storyText,
              seed,
              upvotes: typeof rec.upvotes === 'number' ? Math.max(0, Math.round(rec.upvotes)) : 1,
            });
            if (liveChronicles.length >= 2) break;
          }
        }

        if (parsed.length > 0 || topReel || liveLp || liveChronicles.length > 0) {
          if (parsed.length > 0 || topReel) {
            const baseThree = parsed.length > 0 ? parsed.slice(0, 3) : CURATED_SONNET_WORLDS.slice(0, 3);
            worlds = [...baseThree, topReel ?? CURATED_SONNET_WORLDS[3]];
          }
          if (liveLp) activeLp = liveLp;
          if (liveChronicles.length > 0) {
            chronicles =
              liveChronicles.length >= 2
                ? liveChronicles.slice(0, 2)
                : [liveChronicles[0], CURATED_CHRONICLE_VERSES[1]];
          }
          isLive = true;
          renderCardsAndLocale();
        }
      })
      .catch(() => {
        isLive = false;
        renderCardsAndLocale();
      })
      .finally(() => window.clearTimeout(timer));
  };

  modelSelect?.addEventListener('change', () => {
    tryHydrateLiveVault();
    syncUrls();
  });
  wishInput?.addEventListener('focus', tryHydrateLiveVault, { once: true });
  wishInput?.addEventListener('input', syncUrls);
  wishInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && launchLink) {
      e.preventDefault();
      launchLink.click();
    }
  });
  window.addEventListener('hashchange', renderCrossMileBannerAndShelf);

  copyBtn?.addEventListener('click', () => {
    const text = curlEl?.textContent ?? '';
    if (!text || !navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(text).then(() => {
      copyBtn.dataset.copied = '1';
      copyBtn.textContent = t('home.spoken.copied');
      window.setTimeout(() => {
        delete copyBtn.dataset.copied;
        copyBtn.textContent = t('home.spoken.copy');
      }, 1500);
    }).catch(() => {});
  });

  const g = globalThis as Record<string, unknown>;
  const SpeechCtor = g.SpeechRecognition ?? g.webkitSpeechRecognition;
  if (micBtn && typeof SpeechCtor === 'function') {
    micBtn.classList.remove('hidden');
    micBtn.addEventListener('click', () => {
      try {
        const rec = new (SpeechCtor as new () => {
          lang: string;
          interimResults: boolean;
          start(): void;
          onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
          onend: (() => void) | null;
          onerror: (() => void) | null;
        })();
        rec.lang = document.documentElement.lang || 'en-US';
        rec.interimResults = false;
        micBtn.dataset.listening = '1';
        micBtn.textContent = '…';
        rec.onresult = (ev) => {
          const transcript = ev.results?.[0]?.[0]?.transcript?.trim() ?? '';
          if (transcript && wishInput) {
            wishInput.value = transcript;
            syncUrls();
          }
        };
        const reset = () => {
          delete micBtn.dataset.listening;
          micBtn.textContent = t('home.spoken.speakBtn');
        };
        rec.onend = reset;
        rec.onerror = reset;
        rec.start();
      } catch {
        delete micBtn.dataset.listening;
        micBtn.textContent = t('home.spoken.speakBtn');
      }
    });
  }

  renderCardsAndLocale();
  if (ageCleared()) {
    tryHydrateLiveVault();
  }

  return { refreshLocale: renderCardsAndLocale };
}
