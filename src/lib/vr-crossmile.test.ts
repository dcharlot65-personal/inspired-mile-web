import { describe, expect, it, vi } from 'vitest';
import { CURATED_WAYSONG_LP } from './spoken-portal';
import {
  CANONICAL_AT1_DUEL_ATTESTATION_TOKEN,
  CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN,
  CANONICAL_DM1_KRUZHOK_TOKEN,
  CANONICAL_DM1_SHOWCASE_TOKEN,
  CANONICAL_MP1_NEURAL_TOKEN,
  CANONICAL_MP1_WETLAB_TOKEN,
  CANONICAL_PV1_GRAND_FOLIO_TOKEN,
  CANONICAL_PV1_PASSPORT_TOKEN,
  CANONICAL_PV2_CONVOY_COMPACT_TOKEN,
  CANONICAL_PV2_GUILD_CHARTER_TOKEN,
  CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN,
  CANONICAL_RP1_PENTATHLON_REEL_TOKEN,
  CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN,
  CANONICAL_SB1_GRAND_ARCHIVE_TOKEN,
  CANONICAL_SP1_CRYO_TOKEN,
  CANONICAL_TR1_FINAL_FOUR_TOKEN,
  CANONICAL_TR1_GRAND_REGATTA_TOKEN,
  CANONICAL_VCP01_TOKEN,
  CANONICAL_WB1_PHENOL,
} from './story-mode';
import {
  QUICK_STAGE_MOTIFS,
  STAGE_MOTIF_PALETTES,
  getCrossMileStagePalette,
  parseVrCrossMileContext,
  resolveCrossMileStageMotif,
} from './vr-crossmile';

const SAMPLE_WS1 = CURATED_WAYSONG_LP.ws_code;
const SAMPLE_IM1 = 'IM1-CITADELLE-0042';
const SAMPLE_IM2_STAGE5 =
  'IM2-eyJ1aWQiOiJBTlBFUkUtNSIsImVsbyI6MTYyMCwidyI6MTIsImNhcHR1cmVzIjo5LCJwcm9tb3Rpb25zIjoyLCJzdGFnZSI6NSwicmFyaXR5IjoiU292ZXJlaWduIn0.sig_ed25519';

describe('vr-crossmile stage motif mapping & offline deep-link parser', () => {
  it('maps all 10 canonical Cross-Mile stage motifs (including ws1 & vc1) to distinct palettes', () => {
    const motifs = [
      'lantern',
      'crown',
      'rose',
      'dagger',
      'tempest',
      'lute',
      'mask',
      'banner',
      'ws1',
      'vc1',
    ] as const;
    const hexes = new Set<string>();
    for (const m of motifs) {
      expect(resolveCrossMileStageMotif(m)).toBe(m);
      const pal = getCrossMileStagePalette(m);
      expect(pal.motif).toBe(m);
      expect(pal.ringEmissive).not.toEqual(STAGE_MOTIF_PALETTES.default.ringEmissive);
      hexes.add(pal.accentHex);
    }
    expect(hexes.size).toBe(motifs.length);
    expect(QUICK_STAGE_MOTIFS).toEqual(['lantern', 'lute', 'tempest', 'crown']);
  });

  it('maps Waysong transits and Chess Fighter keywords cleanly to stage lighting', () => {
    expect(resolveCrossMileStageMotif('omnibus')).toBe('lute');
    expect(resolveCrossMileStageMotif('Meiji-Steam-Coupe')).toBe('ws1');
    expect(resolveCrossMileStageMotif('waysong')).toBe('ws1');
    expect(resolveCrossMileStageMotif('parasol')).toBe('tempest');
    expect(resolveCrossMileStageMotif('ox-cart')).toBe('lantern');
    expect(resolveCrossMileStageMotif('citadelle')).toBe('banner');
    expect(resolveCrossMileStageMotif('chevalye')).toBe('dagger');
    expect(resolveCrossMileStageMotif('anpere')).toBe('crown');
    expect(resolveCrossMileStageMotif('kurosawa')).toBe('mask');
    expect(resolveCrossMileStageMotif('verona')).toBe('rose');
    expect(resolveCrossMileStageMotif('')).toBe('default');
    expect(resolveCrossMileStageMotif(null)).toBe('default');
  });

  it('falls back deterministically for arbitrary #tale keywords without throwing', () => {
    const m1 = resolveCrossMileStageMotif('starlight');
    const m2 = resolveCrossMileStageMotif('starlight');
    expect(m1).toBe(m2);
    expect(m1).not.toBe('default');
  });

  it('returns null on plain /vr with empty search and hash', () => {
    expect(parseVrCrossMileContext({ search: '', hash: '' })).toBeNull();
    expect(parseVrCrossMileContext(null)).toBeNull();
  });

  it('parses ?card=WS1-..., #card=WS1-..., ?ws=WS1-..., and #ws=WS1-... offline with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };

      for (const loc of [
        { search: `?card=${SAMPLE_WS1}`, hash: '' },
        { search: '', hash: `#card=${SAMPLE_WS1}` },
        { search: `?ws=${SAMPLE_WS1}`, hash: '' },
        { search: '', hash: `#ws=${SAMPLE_WS1}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('ws1');
        expect(ctx?.stageMotif).toBe('ws1');
        expect(ctx?.summary?.waysongTransit).toBe('Meiji Survey Steam-Coupe');
        expect(ctx?.summary?.waysongScore).toBe(3420);
        expect(ctx?.chipText).toContain('WS1 · Meiji Survey Steam-Coupe');
        expect(ctx?.storyHref).toBe(`/story?card=${encodeURIComponent(SAMPLE_WS1)}`);
        expect(ctx?.theatreHref).toBe(`/theatre?card=${encodeURIComponent(SAMPLE_WS1)}`);
        expect(ctx?.usdzHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encodeURIComponent(SAMPLE_WS1)}`,
        );
        expect(ctx?.glbHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encodeURIComponent(SAMPLE_WS1)}`,
        );
        expect(ctx?.stlHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encodeURIComponent(SAMPLE_WS1)}`,
        );
        expect(ctx?.threeMfHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encodeURIComponent(SAMPLE_WS1)}`,
        );
        expect(ctx?.waysongHref).toBe(`https://waysong.inspiredmile.com/#ws=${encodeURIComponent(SAMPLE_WS1)}`);
        expect(ctx?.ledgerHref).toBe(`https://inspiredmile.com/card#ws=${encodeURIComponent(SAMPLE_WS1)}`);
      }
      expect(store['cf-digicard']).toBe(SAMPLE_WS1);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses IM1 and IM2 Sovereign DigiCards and maps high-stage cards to sovereign gold crown', () => {
    const im1 = parseVrCrossMileContext({ search: `?card=${SAMPLE_IM1}`, hash: '' });
    expect(im1?.kind).toBe('im');
    expect(im1?.stageMotif).toBe('dagger');
    expect(im1?.chipText).toContain('IM1 · #CITADELLE-00');
    expect(im1?.waysongHref).toBe(`https://waysong.inspiredmile.com/#card=${encodeURIComponent(SAMPLE_IM1)}`);
    expect(im1?.ledgerHref).toBe(`https://inspiredmile.com/card#card=${encodeURIComponent(SAMPLE_IM1)}`);

    const im2 = parseVrCrossMileContext({ search: '', hash: `#card=${SAMPLE_IM2_STAGE5}` });
    expect(im2?.kind).toBe('im');
    expect(im2?.stageMotif).toBe('crown');
    expect(im2?.chipText).toContain('IM2 · #ANPERE-5 · 1620 ELO · Sovereign');
  });

  it('parses #tale=<motif>&seed=<N> and ?tale=<motif>&seed=<N> into spatial links', () => {
    const fromHash = parseVrCrossMileContext({ search: '', hash: '#tale=lute&seed=42' });
    expect(fromHash?.kind).toBe('tale');
    expect(fromHash?.stageMotif).toBe('lute');
    expect(fromHash?.keyword).toBe('lute');
    expect(fromHash?.seed).toBe(42);
    expect(fromHash?.chipText).toBe('[lute] · seed 42');
    expect(fromHash?.theatreHref).toBe('/theatre#tale=lute&seed=42');
    expect(fromHash?.storyHref).toBe('/story#tale=lute&seed=42');
    expect(fromHash?.waysongHref).toBe('https://waysong.inspiredmile.com/#tale=lute&seed=42');
    expect(fromHash?.ledgerHref).toBe('https://inspiredmile.com/card#tale=lute&seed=42');

    const fromSearch = parseVrCrossMileContext({ search: '?tale=omnibus&seed=778899', hash: '' });
    expect(fromSearch?.kind).toBe('tale');
    expect(fromSearch?.stageMotif).toBe('lute');
    expect(fromSearch?.chipText).toBe('[omnibus] · seed 778899');
  });

  it('parses ?vc=VC1-..., #vc=VC1-..., ?card=VC1-..., and #card=VC1-... into Kruzhok Cobalt-Cyan vc1 stage lighting with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_VCP01_TOKEN);

      for (const loc of [
        { search: `?vc=${CANONICAL_VCP01_TOKEN}`, hash: '' },
        { search: '', hash: `#vc=${CANONICAL_VCP01_TOKEN}` },
        { search: `?card=${CANONICAL_VCP01_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_VCP01_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.vc1Summary?.catalogId).toBe('VC-06');
        expect(ctx?.vc1Ops).toHaveLength(11);
        expect(ctx?.vc1Ops?.[0]).toMatchObject({ x: 8, y: 3, z: 11, kind: 12 });
        expect(ctx?.chipText).toBe('VC1 · VC-06 · Meister Polymath · 1/12');
        expect(ctx?.storyHref).toBe(`/story?vc=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?vc=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/#vc=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#vc=${enc}`);
        expect(ctx?.waysongHref).toBe(`https://waysong.inspiredmile.com/#vc=${enc}`);
        expect(ctx?.ledgerHref).toBe(`https://inspiredmile.com/card#vc=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_VCP01_TOKEN);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?wb1=WB1-..., #wb1=WB1-..., ?card=WB1-..., and #card=WB1-... into 3D WB1 workbench context with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_WB1_PHENOL);

      for (const loc of [
        { search: `?wb1=${CANONICAL_WB1_PHENOL}`, hash: '' },
        { search: '', hash: `#wb1=${CANONICAL_WB1_PHENOL}` },
        { search: `?card=${CANONICAL_WB1_PHENOL}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_WB1_PHENOL}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.wb1Summary?.cells).toHaveLength(9);
        expect((ctx?.wb1Summary?.bonds.length ?? 0) >= 6).toBe(true);
        expect(ctx?.storyHref).toBe(`/story?wb1=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?wb1=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?wb1=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#wb1=${enc}`);
        expect(ctx?.waysongHref).toBe(`https://waysong.inspiredmile.com/#wb1=${enc}`);
        expect(ctx?.ledgerHref).toBe(`https://inspiredmile.com/card#wb1=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_WB1_PHENOL);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?sp=SP1-..., #sp=SP1-..., ?card=SP1-..., and #card=SP1-... into SP1 Cryo-Specimen context & keepsake URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_SP1_CRYO_TOKEN);

      for (const loc of [
        { search: `?sp=${CANONICAL_SP1_CRYO_TOKEN}`, hash: '' },
        { search: '', hash: `#sp=${CANONICAL_SP1_CRYO_TOKEN}` },
        { search: `?card=${CANONICAL_SP1_CRYO_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_SP1_CRYO_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.sp1Summary?.catalogId).toBe('SPEC-NEU');
        expect(ctx?.sp1Summary?.slotCount).toBe(3);
        expect(ctx?.chipText).toBe('SP1 · SPEC-NEU · 3/6 slots · SYN 2/4');
        expect(ctx?.storyHref).toBe(`/story?sp=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?sp=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?sp=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#sp=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_SP1_CRYO_TOKEN);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?mp=MP1-..., #mp=MP1-..., ?card=MP1-..., and #card=MP1-... into MP1 Peer Manuscript context & keepsake URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_MP1_NEURAL_TOKEN);

      for (const loc of [
        { search: `?mp=${CANONICAL_MP1_NEURAL_TOKEN}`, hash: '' },
        { search: '', hash: `#mp=${CANONICAL_MP1_NEURAL_TOKEN}` },
        { search: `?card=${CANONICAL_MP1_NEURAL_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_MP1_NEURAL_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.mp1Summary?.catalogId).toBe('MP-KRUZ');
        expect(ctx?.mp1Summary?.categoryName).toBe('NeuralLab');
        expect(ctx?.chipText).toBe('MP1 · NeuralLab · KRUZ · R² 0.9962 · N=16');
        expect(ctx?.storyHref).toBe(`/story?mp=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?mp=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?mp=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#mp=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_MP1_NEURAL_TOKEN);
      expect(parseVrCrossMileContext({ search: `?mp=${CANONICAL_MP1_WETLAB_TOKEN.slice(0, -1)}A`, hash: '' })).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?dm=DM1-..., #dm=DM1-..., ?card=DM1-..., and #card=DM1-... into 4×4 DM1 Diorama context & /ws/dioramas/* keepsake URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_DM1_SHOWCASE_TOKEN);

      for (const loc of [
        { search: `?dm=${CANONICAL_DM1_SHOWCASE_TOKEN}`, hash: '' },
        { search: '', hash: `#dm=${CANONICAL_DM1_SHOWCASE_TOKEN}` },
        { search: `?card=${CANONICAL_DM1_SHOWCASE_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_DM1_SHOWCASE_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.dm1Summary?.catalogId).toBe('DM-5MIL');
        expect(ctx?.dm1Summary?.occupiedCount).toBe(5);
        expect(ctx?.chipText).toBe('DM1 · DM-5MIL · 5/16 bays · a1·b2·c3·b4·d4');
        expect(ctx?.storyHref).toBe(`/story?dm=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?dm=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?dm=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/dioramas/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/dioramas/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/dioramas/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/dioramas/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#dm=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_DM1_SHOWCASE_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?dm=${CANONICAL_DM1_KRUZHOK_TOKEN}`, hash: '' })
          ?.dm1Summary?.catalogId,
      ).toBe('DM-KRUZ');
      expect(
        parseVrCrossMileContext({
          search: `?dm=${CANONICAL_DM1_KRUZHOK_TOKEN.slice(0, -1)}B`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?pv=PV1-..., #pv=PV1-..., ?card=PV1-..., and #card=PV1-... into 5-Mile PV1 Passport Reliquary context & /ws/passports/* keepsake URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_PV1_PASSPORT_TOKEN);

      for (const loc of [
        { search: `?pv=${CANONICAL_PV1_PASSPORT_TOKEN}`, hash: '' },
        { search: '', hash: `#pv=${CANONICAL_PV1_PASSPORT_TOKEN}` },
        { search: `?card=${CANONICAL_PV1_PASSPORT_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_PV1_PASSPORT_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.pv1Summary?.catalogId).toBe('PV-VOYG');
        expect(ctx?.pv1Summary?.slotCount).toBe(6);
        expect(ctx?.chipText).toBe('PV1 · PV-VOYG · 6/7 slots · 5/5 miles · 1.42 J');
        expect(ctx?.storyHref).toBe(`/story?pv=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?pv=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?pv=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/passports/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/passports/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/passports/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/passports/3mf?token=${enc}`);
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#pv=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_PV1_PASSPORT_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?pv=${CANONICAL_PV1_GRAND_FOLIO_TOKEN}`, hash: '' })
          ?.pv1Summary?.slotCount,
      ).toBe(7);
      const flip = CANONICAL_PV1_GRAND_FOLIO_TOKEN.endsWith('A') ? 'B' : 'A';
      expect(
        parseVrCrossMileContext({
          search: `?pv=${CANONICAL_PV1_GRAND_FOLIO_TOKEN.slice(0, -1)}${flip}`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?pv2=PV2-..., #pv2=PV2-..., ?card=PV2-..., and #card=PV2-... into Multi-Banner Guild Convoy context & /ws/convoys/{usdz,glb,stl,3mf,charter.svg} URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_PV2_CONVOY_COMPACT_TOKEN);

      for (const loc of [
        { search: `?pv2=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`, hash: '' },
        { search: '', hash: `#pv2=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}` },
        { search: `?card=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.pv2Summary?.catalogId).toBe('PV2-VG01');
        expect(ctx?.pv2Summary?.memberCount).toBe(3);
        expect(ctx?.chipText).toBe('PV2 · PV2-VG01 · 3 members · Vanguard Wedge · #DBB434F7');
        expect(ctx?.storyHref).toBe(`/story?pv2=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?pv2=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?pv2=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/convoys/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/convoys/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/convoys/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/convoys/3mf?token=${enc}`);
        expect(ctx?.charterSvgHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/convoys/charter.svg?token=${enc}`,
        );
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#pv2=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_PV2_CONVOY_COMPACT_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?pv2=${CANONICAL_PV2_GUILD_CHARTER_TOKEN}`, hash: '' })
          ?.pv2Summary?.memberCount,
      ).toBe(4);
      const flip = CANONICAL_PV2_GUILD_CHARTER_TOKEN.endsWith('A') ? 'B' : 'A';
      expect(
        parseVrCrossMileContext({
          search: `?pv2=${CANONICAL_PV2_GUILD_CHARTER_TOKEN.slice(0, -1)}${flip}`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?tr1=TR1-..., #tr1=TR1-..., ?card=TR1-..., and #card=TR1-... into Championship Tournament Bracket context & /ws/brackets/{usdz,glb,stl,3mf,wallchart.svg} URLs with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const store: Record<string, string> = {};
      const mockStorage = { setItem: (k: string, v: string) => { store[k] = v; } };
      const enc = encodeURIComponent(CANONICAL_TR1_FINAL_FOUR_TOKEN);

      for (const loc of [
        { search: `?tr1=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`, hash: '' },
        { search: '', hash: `#tr1=${CANONICAL_TR1_FINAL_FOUR_TOKEN}` },
        { search: `?card=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_TR1_FINAL_FOUR_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.tr1Summary?.catalogId).toBe('TR1-CF44');
        expect(ctx?.tr1Summary?.entrantCount).toBe(4);
        expect(ctx?.tr1Summary?.championCallsign).toBe('KATO');
        expect(ctx?.chipText).toBe('TR1 · TR1-CF44 · 4-seed · ★ KATO · #40278DCC');
        expect(ctx?.storyHref).toBe(`/story?tr1=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?tr1=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?tr1=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/brackets/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/brackets/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/brackets/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/brackets/3mf?token=${enc}`);
        expect(ctx?.wallchartSvgHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg?token=${enc}`,
        );
        expect(ctx?.charterSvgHref).toBeNull();
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#tr1=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_TR1_FINAL_FOUR_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?tr1=${CANONICAL_TR1_GRAND_REGATTA_TOKEN}`, hash: '' })
          ?.tr1Summary?.entrantCount,
      ).toBe(8);
      const flip = CANONICAL_TR1_GRAND_REGATTA_TOKEN.endsWith('A') ? 'B' : 'A';
      expect(
        parseVrCrossMileContext({
          search: `?tr1=${CANONICAL_TR1_GRAND_REGATTA_TOKEN.slice(0, -1)}${flip}`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?rp1=RP1-..., #rp1=RP1-..., and ?card=RP1-... Replay Cartridge tokens offline with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const store: Record<string, string> = {};
    const mockStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
    };
    try {
      const enc = encodeURIComponent(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);
      for (const loc of [
        { search: `?rp1=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`, hash: '' },
        { search: '', hash: `#rp1=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}` },
        { search: `?rp=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`, hash: '' },
        { search: `?card=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.rp1Summary?.catalogId).toBe('RP1-CF44');
        expect(ctx?.rp1Summary?.totalFrames).toBe(720);
        expect(ctx?.rp1Summary?.tickRateHz).toBe(120);
        expect(ctx?.chipText).toBe('RP1 · RP1-CF44 · 720f@120Hz · KATO vs SORA · #193DF695');
        expect(ctx?.storyHref).toBe(`/story?rp1=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?rp1=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?rp1=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/replays/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/replays/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/replays/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/replays/3mf?token=${enc}`);
        expect(ctx?.storyboardSvgHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg?token=${enc}`,
        );
        expect(ctx?.wallchartSvgHref).toBeNull();
        expect(ctx?.charterSvgHref).toBeNull();
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#rp1=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?rp1=${CANONICAL_RP1_PENTATHLON_REEL_TOKEN}`, hash: '' })
          ?.rp1Summary?.totalFrames,
      ).toBe(1440);
      const flip = CANONICAL_RP1_PENTATHLON_REEL_TOKEN.endsWith('A') ? 'B' : 'A';
      expect(
        parseVrCrossMileContext({
          search: `?rp1=${CANONICAL_RP1_PENTATHLON_REEL_TOKEN.slice(0, -1)}${flip}`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('parses ?at1=AT1-..., #at1=AT1-..., and ?card=AT1-... Sovereign Merkle Attestation tokens offline with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const store: Record<string, string> = {};
    const mockStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
    };
    try {
      const enc = encodeURIComponent(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
      for (const loc of [
        { search: `?at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`, hash: '' },
        { search: '', hash: `#at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}` },
        { search: `?at=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`, hash: '' },
        { search: `?card=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`, hash: '' },
        { search: '', hash: `#card=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}` },
      ]) {
        const ctx = parseVrCrossMileContext(loc, mockStorage);
        expect(ctx).not.toBeNull();
        expect(ctx?.kind).toBe('vc1');
        expect(ctx?.stageMotif).toBe('vc1');
        expect(ctx?.at1Summary?.catalogId).toBe('ATST-01');
        expect(ctx?.at1Summary?.eloAfter).toBe(1642);
        expect(ctx?.at1Summary?.merkleRootHex).toBe('E7B3C811CB0650D891BCDB01E62BEEDB');
        expect(ctx?.chipText).toBe('AT1 · ATST-01 · S1CF · ★ KATO · ELO 1642 (+42) · #E7B3C811');
        expect(ctx?.storyHref).toBe(`/story?at1=${enc}`);
        expect(ctx?.theatreHref).toBe(`/theatre?at1=${enc}`);
        expect(ctx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?at1=${enc}`);
        expect(ctx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/attestations/usdz?token=${enc}`);
        expect(ctx?.glbHref).toBe(`https://chessfighter.inspiredmile.com/ws/attestations/glb?token=${enc}`);
        expect(ctx?.stlHref).toBe(`https://chessfighter.inspiredmile.com/ws/attestations/stl?token=${enc}`);
        expect(ctx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/attestations/3mf?token=${enc}`);
        expect(ctx?.diplomaSvgHref).toBe(
          `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${enc}`,
        );
        expect(ctx?.storyboardSvgHref).toBeNull();
        expect(ctx?.wallchartSvgHref).toBeNull();
        expect(ctx?.charterSvgHref).toBeNull();
        expect(ctx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/#at1=${enc}`);
      }
      expect(store['cf-digicard']).toBe(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
      expect(
        parseVrCrossMileContext({ search: `?at1=${CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN}`, hash: '' })
          ?.chipText,
      ).toBe('AT1 · ATST-02 · S1RG · ★ MIRA · ELO 1736 (+56) · #091D01AE');
      const flip = CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN.endsWith('A') ? 'B' : 'A';
      expect(
        parseVrCrossMileContext({
          search: `?at1=${CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN.slice(0, -1)}${flip}`,
          hash: '',
        }),
      ).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects tampered WS1 tokens whose CRC-8 checksum fails', () => {
    const tampered = `${SAMPLE_WS1.slice(0, -1)}A`;
    expect(parseVrCrossMileContext({ search: `?card=${tampered}`, hash: '' })).toBeNull();
  });

  it('propagates NFC-normalized UTF-8 ?alias= and ?lang= across /vr AT1, TR1, and RP1 stage contexts and sister-site links', () => {
    const encAt1 = encodeURIComponent(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    const atCtx = parseVrCrossMileContext({
      search: `?at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}&alias=%E5%8A%A0%E8%97%A4&lang=ja`,
      hash: '',
    });
    expect(atCtx?.displayName).toBe('加藤');
    expect(atCtx?.at1Summary?.displayName).toBe('加藤');
    expect(atCtx?.chipText).toBe('AT1 · ATST-01 · S1CF · ★ KATO (加藤) · ELO 1642 (+42) · #E7B3C811');
    expect(atCtx?.diplomaSvgHref).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}&alias=%E5%8A%A0%E8%97%A4`,
    );
    expect(atCtx?.theatreHref).toBe(`/theatre?at1=${encAt1}&alias=%E5%8A%A0%E8%97%A4&lang=ja`);
    expect(atCtx?.storyHref).toBe(`/story?at1=${encAt1}&alias=%E5%8A%A0%E8%97%A4&lang=ja`);
    expect(atCtx?.voxelcampHref).toBe(`https://voxelcamp.inspiredmile.com/?at1=${encAt1}&lang=ja`);
    expect(atCtx?.chessHref).toBe(`https://chessfighter.inspiredmile.com/?lang=ja#at1=${encAt1}`);
    expect(atCtx?.waysongHref).toBe(`https://waysong.inspiredmile.com/?lang=ja#at1=${encAt1}`);
    expect(atCtx?.ledgerHref).toBe(`https://inspiredmile.com/card?lang=ja#at1=${encAt1}`);

    const trCtx = parseVrCrossMileContext({
      search: `?tr1=${CANONICAL_TR1_FINAL_FOUR_TOKEN}&alias=%D9%84%D9%8A%D9%84%D9%89&lang=ar`,
      hash: '',
    });
    expect(trCtx?.displayName).toBe('ليلى');
    expect(trCtx?.tr1Summary?.displayName).toBe('ليلى');
    expect(trCtx?.chipText).toBe('TR1 · TR1-CF44 · 4-seed · ★ KATO (ليلى) · #40278DCC');
    expect(trCtx?.waysongHref).toContain('?lang=ar#tr1=');

    const rpCtx = parseVrCrossMileContext({
      search: `?rp1=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}&alias=%EA%B9%80%EC%84%9C%EC%97%B0&lang=ko`,
      hash: '',
    });
    expect(rpCtx?.displayName).toBe('김서연');
    expect(rpCtx?.rp1Summary?.displayName).toBe('김서연');
    expect(rpCtx?.chipText).toBe('RP1 · RP1-CF44 · 720f@120Hz · KATO (김서연) vs SORA · #193DF695');

    const encSb1 = encodeURIComponent(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN);
    const sbCtx = parseVrCrossMileContext({
      search: `?sb1=${CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN}&alias=%E8%91%B5&lang=ja`,
      hash: '',
    });
    expect(sbCtx?.kind).toBe('vc1');
    expect(sbCtx?.stageMotif).toBe('vc1');
    expect(sbCtx?.sb1Summary?.catalogId).toBe('SBND-01');
    expect(sbCtx?.sb1Summary?.displayName).toBe('葵');
    expect(sbCtx?.chipText).toBe('SB1 · SBND-01 · 3-relic · ★ KATO (葵) · #E9526618');
    expect(sbCtx?.usdzHref).toBe(`https://chessfighter.inspiredmile.com/ws/bundles/usdz?token=${encSb1}`);
    expect(sbCtx?.threeMfHref).toBe(`https://chessfighter.inspiredmile.com/ws/bundles/3mf?token=${encSb1}`);
    expect(sbCtx?.folioSvgHref).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}&alias=%E8%91%B5`,
    );
    expect(sbCtx?.diplomaSvgHref).toBeNull();
    expect(
      parseVrCrossMileContext({ search: `#sb1=${CANONICAL_SB1_GRAND_ARCHIVE_TOKEN}`, hash: `#sb1=${CANONICAL_SB1_GRAND_ARCHIVE_TOKEN}` })
        ?.chipText,
    ).toBe('SB1 · SBND-02 · 6-relic · ★ MIRA · #2B0FBE16');
  });
});
