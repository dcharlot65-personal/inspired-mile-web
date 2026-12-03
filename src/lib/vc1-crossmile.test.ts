import { describe, expect, it, vi } from 'vitest';
import { CURATED_WAYSONG_LP } from './spoken-portal';
import {
  AT1_ASTROLABE_THEMES,
  AT1_LAUREATE_RANKS,
  CANONICAL_AT1_DUEL_ATTESTATION_TOKEN,
  CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN,
  CANONICAL_CFS1_OFFER_TOKEN,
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
  CANONICAL_WB1_HALF_ADDER,
  CANONICAL_WB1_PHENOL,
  MP1_CATEGORIES,
  PV1_SLOT_SPECS,
  PV2_FORMATIONS,
  RP1_MILE_DOMAINS,
  RP1_SHELL_THEMES,
  SB1_ARCHIVE_TIERS,
  SB1_CHEST_THEMES,
  SB1_PROTO_CODES,
  SP1_SPECIMEN_CATALOG,
  TR1_FORMATS,
  TR1_TROPHY_THEMES,
  VOXELCAMP_BIOMES,
  VOXELCAMP_MATERIAL_NAMES,
  computeSha256Bytes,
  decodeAt1AttestationToken,
  decodeCfs1SignalToken,
  decodeDigiCardSummary,
  decodeDm1DioramaToken,
  decodeMp1ManuscriptToken,
  decodePv1PassportToken,
  decodePv2ConvoyToken,
  decodeRp1ReplayToken,
  decodeSb1BundleToken,
  decodeSbf1FountainFrames,
  decodeSp1Token,
  decodeTr1BracketToken,
  decodeVoxelCampVc1Token,
  decodeVoxelCampWb1Token,
  encodeSbf1FountainFrames,
  formatCallsignWithAlias,
  formatRp1CallsignsWithAlias,
  getActiveDigiCardToken,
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
  getMp1CategorySpec,
  getSp1SpecimenSpec,
  getVc1MaterialSpec,
  getVoxelCampUrl,
  getWaysongUrl,
  getWb1ElementSpec,
  normalizeCrossMileAlias,
  parseStoryCardContext,
} from './story-mode';

function computeCrc8(bytes: Uint8Array, endExclusive: number): number {
  let crc = 0x5a;
  for (let i = 0; i < endExclusive; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x80) !== 0 ? (((crc << 1) ^ 0x07) & 0xff) : ((crc << 1) & 0xff);
    }
  }
  return crc;
}

function mintSyntheticVc1(opts: {
  biomeIdx?: number;
  expeditionIdx?: number;
  masteryMask: number;
  joulesTenUj?: number;
  latencyTicks?: number;
  voxelCount?: number;
  designSeed?: number;
  ops?: Array<[number, number, number]>;
}): string {
  const ops = opts.ops ?? [];
  const buf = new Uint8Array(13 + ops.length * 3 + 1);
  buf[0] = 0x01;
  buf[1] = (((opts.biomeIdx ?? 0) & 0x03) << 6) | (((opts.expeditionIdx ?? 0) & 0x0f) << 2);
  buf[2] = ops.length & 0x3f;
  buf[3] = (opts.masteryMask >> 8) & 0xff;
  buf[4] = opts.masteryMask & 0xff;
  const joules = opts.joulesTenUj ?? 28;
  buf[5] = (joules >> 8) & 0xff;
  buf[6] = joules & 0xff;
  buf[7] = (opts.latencyTicks ?? 6) & 0xff;
  buf[8] = (opts.voxelCount ?? 11) & 0xff;
  new DataView(buf.buffer).setUint32(9, (opts.designSeed ?? 0x56430001) >>> 0, false);
  for (let i = 0; i < ops.length; i++) {
    buf[13 + i * 3] = ops[i][0];
    buf[13 + i * 3 + 1] = ops[i][1];
    buf[13 + i * 3 + 2] = ops[i][2];
  }
  buf[buf.length - 1] = computeCrc8(buf, buf.length - 1);
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `VC1-${b64}`;
}

describe('VC1- VoxelCamp Mastery & Blueprint offline codec & Cross-Mile routing', () => {
  it('decodes the canonical SDK test vector CANONICAL_VCP01_TOKEN bit-for-bit with zero network calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const vc = decodeVoxelCampVc1Token(CANONICAL_VCP01_TOKEN);
      expect(vc).not.toBeNull();
      expect(vc?.token).toBe(CANONICAL_VCP01_TOKEN);
      expect(vc?.biomeIdx).toBe(1);
      expect(vc?.biomeLabel).toBe('Signal Foundry');
      expect(vc?.expeditionIdx).toBe(5);
      expect(vc?.catalogId).toBe('VC-06');
      expect(vc?.opCount).toBe(11);
      expect(vc?.masteryMask).toBe(0x3020);
      expect(vc?.masteredCount).toBe(1);
      expect(vc?.vivaPassed).toBe(true);
      expect(vc?.shadowboxPassed).toBe(true);
      expect(vc?.sovereignRank).toBe('Meister Polymath');
      expect(vc?.joulesUj).toBe(60);
      expect(vc?.latencyTicks).toBe(11);
      expect(vc?.voxelCount).toBe(11);
      expect(vc?.designSeed).toBe(0x56430006);
      expect(vc?.ops).toHaveLength(11);
      expect(vc?.ops[0]).toEqual({
        x: 8,
        y: 3,
        z: 11,
        kind: 12,
        materialName: 'BandpassFilter',
        orientation: 0,
      });
      expect(getEffectiveVc1RenderOps(vc)).toHaveLength(11);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('synthesizes a deterministic 7-block Kruzhok spire for 0-op tokens and exposes all 16 material specs', () => {
    const zeroOpA = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 1, expeditionIdx: 3, masteryMask: 0x100f, designSeed: 0x12345678 }),
    );
    const zeroOpB = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 1, expeditionIdx: 3, masteryMask: 0x100f, designSeed: 0x12345678 }),
    );
    expect(zeroOpA?.ops).toEqual([]);
    const spireA = getEffectiveVc1RenderOps(zeroOpA);
    const spireB = getEffectiveVc1RenderOps(zeroOpB);
    expect(spireA).toHaveLength(7);
    expect(spireA).toEqual(spireB);
    for (const block of spireA) {
      expect(block.kind).toBeGreaterThan(0);
      expect(block.x).toBeGreaterThanOrEqual(0);
      expect(block.x).toBeLessThan(24);
      expect(block.y).toBeGreaterThanOrEqual(0);
      expect(block.y).toBeLessThan(16);
      expect(block.z).toBeGreaterThanOrEqual(0);
      expect(block.z).toBeLessThan(24);
    }

    expect(VOXELCAMP_MATERIAL_NAMES).toHaveLength(16);
    for (let k = 0; k < 16; k++) {
      const spec = getVc1MaterialSpec(k);
      expect(spec.kind).toBe(k);
      expect(spec.name).toBe(VOXELCAMP_MATERIAL_NAMES[k]);
      expect(spec.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(spec.diffuseRgb).toHaveLength(3);
      expect(spec.emissiveRgb).toHaveLength(3);
    }
  });

  it('computes all 4 Sovereign Rank tiers, all 4 biomes, and clamps expeditionIdx to VC-01..VC-12', () => {
    const sovereign = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 3, expeditionIdx: 15, masteryMask: 0x13ff, joulesTenUj: 145 }),
    );
    expect(sovereign?.biomeLabel).toBe(VOXELCAMP_BIOMES[3]);
    expect(sovereign?.catalogId).toBe('VC-12');
    expect(sovereign?.masteredCount).toBe(10);
    expect(sovereign?.vivaPassed).toBe(true);
    expect(sovereign?.sovereignRank).toBe('Sovereign Architect');
    expect(sovereign?.joulesUj).toBe(1450);

    const meisterByCount = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 2, expeditionIdx: 0, masteryMask: 0x003f }),
    );
    expect(meisterByCount?.biomeLabel).toBe('Optics & Flow Atelier');
    expect(meisterByCount?.catalogId).toBe('VC-01');
    expect(meisterByCount?.masteredCount).toBe(6);
    expect(meisterByCount?.vivaPassed).toBe(false);
    expect(meisterByCount?.sovereignRank).toBe('Meister Polymath');

    const kruzhok = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 0, expeditionIdx: 2, masteryMask: 0x0007 }),
    );
    expect(kruzhok?.biomeLabel).toBe('Archive Conservatory');
    expect(kruzhok?.catalogId).toBe('VC-03');
    expect(kruzhok?.masteredCount).toBe(3);
    expect(kruzhok?.sovereignRank).toBe('Kruzhok Inventor');

    const apprentice = decodeVoxelCampVc1Token(
      mintSyntheticVc1({ biomeIdx: 1, expeditionIdx: 1, masteryMask: 0x0003 }),
    );
    expect(apprentice?.masteredCount).toBe(2);
    expect(apprentice?.vivaPassed).toBe(false);
    expect(apprentice?.sovereignRank).toBe('Wayfarer Apprentice');
  });

  it('rejects CRC-8 tampering, non-v1 headers, wrong frame lengths, and non-canonical base64url', () => {
    // Flip final character (CRC-8 mismatch)
    const flipped = `${CANONICAL_VCP01_TOKEN.slice(0, -1)}R`;
    expect(decodeVoxelCampVc1Token(flipped)).toBeNull();
    expect(decodeDigiCardSummary(flipped)).toBeNull();

    // Truncated payload
    expect(decodeVoxelCampVc1Token('VC1-AVYLMCAABgs')).toBeNull();
    // Trailing '=' padding rejected by canonical RFC 4648 §5 check
    expect(decodeVoxelCampVc1Token(`${CANONICAL_VCP01_TOKEN}=`)).toBeNull();
  });

  it('recognizes ?vc=, #vc=, ?card=, and #card= in parseStoryCardContext(search, hash) and getActiveDigiCardToken', () => {
    for (const [search, hash] of [
      [`?vc=${CANONICAL_VCP01_TOKEN}`, ''],
      ['', `#vc=${CANONICAL_VCP01_TOKEN}`],
      [`?card=${CANONICAL_VCP01_TOKEN}`, ''],
      ['', `#card=${CANONICAL_VCP01_TOKEN}`],
    ] as const) {
      const parsed = parseStoryCardContext(search, hash);
      expect(parsed).not.toBeNull();
      expect(parsed?.format).toBe('VC1');
      expect(parsed?.origin).toBe('voxelcamp');
      expect(parsed?.hasVoxelCampFeats).toBe(true);
      expect(parsed?.vcCatalogId).toBe('VC-06');
      expect(parsed?.vcSovereignRank).toBe('Meister Polymath');
      expect(parsed?.vcMasteredCount).toBe(1);
      expect(parsed?.vcVivaPassed).toBe(true);

      const store: Record<string, string> = {};
      const mockStorage = {
        length: 0,
        key: () => null,
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      };
      const active = getActiveDigiCardToken(mockStorage, { search, hash });
      expect(active).toBe(CANONICAL_VCP01_TOKEN);
      expect(store['cf-digicard']).toBe(CANONICAL_VCP01_TOKEN);
    }

    // Cross-mile deep-link helpers carry #vc=VC1-... across VoxelCamp, Chess Fighter 42.3 Monuments, Waysong, and Card Ledger
    const enc = encodeURIComponent(CANONICAL_VCP01_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_VCP01_TOKEN)).toBe(`https://voxelcamp.inspiredmile.com/#vc=${enc}`);
    expect(getChessFighterMonumentUrl(CANONICAL_VCP01_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/#vc=${enc}`,
    );
    expect(getChessFighterMonumentUrl('IM1-CITADELLE-0042')).toBe(
      'https://chessfighter.inspiredmile.com/#mode=world&card=IM1-CITADELLE-0042',
    );
    expect(getChessFighterMonumentUrl(null)).toBe('https://chessfighter.inspiredmile.com/#mode=world');
    expect(getWaysongUrl(CANONICAL_VCP01_TOKEN)).toBe(`https://waysong.inspiredmile.com/#vc=${enc}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_VCP01_TOKEN)).toBe(`https://inspiredmile.com/card#vc=${enc}`);
    expect(getVoxelCampUrl(null)).toBe('https://voxelcamp.inspiredmile.com/');
  });

  it('decodes CANONICAL_WB1_PHENOL and CANONICAL_WB1_HALF_ADDER, rejects y>=6 & CRC-8 tamper, and builds WB1 Cross-Mile URLs', () => {
    const phenol = decodeVoxelCampWb1Token(CANONICAL_WB1_PHENOL);
    expect(phenol).not.toBeNull();
    expect(phenol?.cellCount).toBe(9);
    expect(phenol?.cells).toHaveLength(9);
    expect(phenol?.bondCount).toBeGreaterThanOrEqual(6);
    expect(phenol?.bonds.every((b) => b.kind === 'covalent')).toBe(true);

    const halfAdder = decodeVoxelCampWb1Token(CANONICAL_WB1_HALF_ADDER);
    expect(halfAdder).not.toBeNull();
    expect(halfAdder?.cellCount).toBe(20);
    expect(halfAdder?.bondCount).toBeGreaterThan(0);
    expect(halfAdder?.bonds.every((b) => b.kind === 'circuit_trace')).toBe(true);

    // Neural axon bond check (two SynapseSoma kind=8 cells at d2 = 5 <= 6)
    const mintWb1 = (packedCells: number[], forceVersion = 0x01): string => {
      const buf = new Uint8Array(2 + packedCells.length * 2 + 1);
      buf[0] = forceVersion;
      buf[1] = packedCells.length;
      packedCells.forEach((p, i) => {
        buf[2 + i * 2] = (p >> 8) & 0xff;
        buf[2 + i * 2 + 1] = p & 0xff;
      });
      buf[buf.length - 1] = computeCrc8(buf, buf.length - 1);
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return `WB1-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    };

    const packCell = (x: number, y: number, z: number, kind: number, rem = 0) =>
      (x & 0x7) | ((y & 0x7) << 3) | ((z & 0x7) << 6) | ((kind & 0xf) << 9) | (rem << 13);

    const neuralWb1 = decodeVoxelCampWb1Token(
      mintWb1([packCell(1, 1, 1, 8), packCell(3, 2, 1, 8)]),
    );
    expect(neuralWb1?.bondCount).toBe(1);
    expect(neuralWb1?.bonds[0].kind).toBe('neural_axon');

    // Reject y >= 6, kind === 0, kind === 9, and non-zero upper bits
    expect(decodeVoxelCampWb1Token(mintWb1([packCell(0, 6, 0, 5)]))).toBeNull();
    expect(decodeVoxelCampWb1Token(mintWb1([packCell(0, 2, 0, 0)]))).toBeNull();
    expect(decodeVoxelCampWb1Token(mintWb1([packCell(0, 2, 0, 9)]))).toBeNull();
    expect(decodeVoxelCampWb1Token(mintWb1([packCell(0, 2, 0, 5, 1)]))).toBeNull();
    // Reject CRC-8 tamper
    expect(decodeVoxelCampWb1Token(`${CANONICAL_WB1_PHENOL.slice(0, -1)}A`)).toBeNull();

    // Element spec shapes & signature hexes
    expect(getWb1ElementSpec(6)).toMatchObject({ name: 'OxygenAtom', hex: '#f03d52', shape: 'sphere' });
    expect(getWb1ElementSpec(7)).toMatchObject({ name: 'NitrogenAtom', hex: '#428afa', shape: 'sphere' });
    expect(getWb1ElementSpec(5)).toMatchObject({ name: 'CarbonAtom', hex: '#3d4557', shape: 'sphere' });
    expect(getWb1ElementSpec(8)).toMatchObject({ name: 'SynapseSoma', hex: '#c25cfa', shape: 'sphere' });
    expect(getWb1ElementSpec(4)).toMatchObject({ name: 'PhotonBeacon', hex: '#ffd64d', shape: 'box' });
    expect(getWb1ElementSpec(3)).toMatchObject({ name: 'LogicGate', hex: '#2ec7f5', shape: 'box' });
    expect(getWb1ElementSpec(2)).toMatchObject({ name: 'CopperBus', hex: '#eb8f3d', shape: 'box' });
    expect(getWb1ElementSpec(1)).toMatchObject({ name: 'MarbleVoxel', hex: '#dbd4c4', shape: 'box' });

    // Query/hash & Cross-Mile URL builders for WB1-
    for (const [s, h] of [
      [`?wb1=${CANONICAL_WB1_PHENOL}`, ''],
      ['', `#wb1=${CANONICAL_WB1_PHENOL}`],
      [`?card=${CANONICAL_WB1_PHENOL}`, ''],
      ['', `#card=${CANONICAL_WB1_PHENOL}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('WB1');
      expect(ctx?.origin).toBe('voxelcamp');
      expect(ctx?.wb1BondCount).toBeGreaterThanOrEqual(6);
    }

    const encWb = encodeURIComponent(CANONICAL_WB1_PHENOL);
    expect(getVoxelCampUrl(CANONICAL_WB1_PHENOL)).toBe(`https://voxelcamp.inspiredmile.com/?wb1=${encWb}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_WB1_PHENOL)).toBe(`https://inspiredmile.com/card#wb1=${encWb}`);
    expect(getWaysongUrl(CANONICAL_WB1_PHENOL)).toBe(`https://waysong.inspiredmile.com/#wb1=${encWb}`);
    expect(getChessFighterMonumentUrl(CANONICAL_WB1_PHENOL)).toBe(`https://chessfighter.inspiredmile.com/#wb1=${encWb}`);

    // Vision Pro / iOS Quick Look .USDZ, .GLB, and .STL 3D fabrication URL helpers across VC1, WB1 & WS1
    const encVc = encodeURIComponent(CANONICAL_VCP01_TOKEN);
    const wsToken = CURATED_WAYSONG_LP.ws_code;
    const encWs = encodeURIComponent(wsToken);
    expect(getBlueprintUsdzUrl(CANONICAL_VCP01_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encVc}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_VCP01_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encVc}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_VCP01_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encVc}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_VCP01_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encVc}`,
    );
    expect(getBlueprintUsdzUrl(CANONICAL_WB1_PHENOL)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encWb}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_WB1_PHENOL)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encWb}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_WB1_PHENOL)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encWb}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_WB1_PHENOL)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encWb}`,
    );
    expect(getBlueprintUsdzUrl(wsToken)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encWs}`,
    );
    expect(getBlueprintGlbUrl(wsToken)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encWs}`,
    );
    expect(getBlueprintStlUrl(wsToken)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encWs}`,
    );
    expect(getBlueprint3mfUrl(wsToken)).toBe(
      `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encWs}`,
    );
    expect(getBlueprintUsdzUrl('IM1-CITADELLE-0042')).toBeNull();
    expect(getBlueprintGlbUrl('IM1-CITADELLE-0042')).toBeNull();
    expect(getBlueprintStlUrl('IM1-CITADELLE-0042')).toBeNull();
    expect(getBlueprint3mfUrl('IM1-CITADELLE-0042')).toBeNull();
    expect(getBlueprintUsdzUrl(`${CANONICAL_WB1_PHENOL.slice(0, -1)}A`)).toBeNull();
    expect(getBlueprintGlbUrl(`${CANONICAL_VCP01_TOKEN.slice(0, -1)}A`)).toBeNull();
    expect(getBlueprintStlUrl(`${wsToken.slice(0, -1)}A`)).toBeNull();
    expect(getBlueprint3mfUrl(`${wsToken.slice(0, -1)}A`)).toBeNull();
    expect(getBlueprint3mfUrl('')).toBeNull();
    expect(getBlueprintUsdzUrl(null)).toBeNull();
    expect(getBlueprintGlbUrl(null)).toBeNull();
    expect(getBlueprintStlUrl(null)).toBeNull();
    expect(getBlueprint3mfUrl(null)).toBeNull();
  });

  it('decodes CANONICAL_SP1_CRYO_TOKEN (IEEE CRC-32), verifies all 13 SpecimenIds, rejects tamper, and builds SP1 keepsake URLs', () => {
    expect(SP1_SPECIMEN_CATALOG).toHaveLength(13);
    expect(getSp1SpecimenSpec(0)).toMatchObject({ code: 'SPEC-WET', hex: '#1FEBF9' });
    expect(getSp1SpecimenSpec(3)).toMatchObject({ code: 'SPEC-NEU', label: 'Theta-Gamma Organoid Slice', hex: '#C25CFF' });
    expect(getSp1SpecimenSpec(12)).toMatchObject({ code: 'FIELD-GEO', hex: '#FF9E38' });

    const sp = decodeSp1Token(CANONICAL_SP1_CRYO_TOKEN);
    expect(sp).not.toBeNull();
    expect(sp?.version).toBe(1);
    expect(sp?.synthesizedMask).toBe(3);
    expect(sp?.synthesizedIds).toEqual(['SYN-01', 'SYN-02']);
    expect(sp?.hasMounted).toBe(true);
    expect(sp?.mounted).toEqual({
      specimenId: 3,
      code: 'SPEC-NEU',
      label: 'Theta-Gamma Organoid Slice',
      hex: '#C25CFF',
      purityPct: 100,
    });
    expect(sp?.slotCount).toBe(3);
    expect(sp?.slots.map((s) => [s.code, s.purityPct, s.quantity])).toEqual([
      ['SPEC-WET', 100, 2],
      ['SPEC-OPT', 99, 1],
      ['FIELD-BOT', 100, 1],
    ]);
    expect(sp?.crc32).toBe(0xa636b5ce);

    // Reject CRC-32 tamper, trailing padding, and invalid inputs
    const tampered = `${CANONICAL_SP1_CRYO_TOKEN.slice(0, -1)}A`;
    expect(decodeSp1Token(tampered)).toBeNull();
    expect(decodeSp1Token(`${CANONICAL_SP1_CRYO_TOKEN}=`)).toBeNull();
    expect(decodeSp1Token('SP1-AAAA')).toBeNull();
    expect(decodeSp1Token('')).toBeNull();

    for (const [s, h] of [
      [`?sp=${CANONICAL_SP1_CRYO_TOKEN}`, ''],
      ['', `#sp=${CANONICAL_SP1_CRYO_TOKEN}`],
      [`?card=${CANONICAL_SP1_CRYO_TOKEN}`, ''],
      ['', `#card=${CANONICAL_SP1_CRYO_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('SP1');
      expect(ctx?.origin).toBe('voxelcamp');
      expect(ctx?.vcCatalogId).toBe('SPEC-NEU');
      expect(ctx?.sp1MountedLabel).toBe('Theta-Gamma Organoid Slice');
    }

    const encSp = encodeURIComponent(CANONICAL_SP1_CRYO_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://voxelcamp.inspiredmile.com/?sp=${encSp}`);
    expect(getChessFighterMonumentUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/#sp=${encSp}`);
    expect(getWaysongUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://waysong.inspiredmile.com/#sp=${encSp}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://inspiredmile.com/card#sp=${encSp}`);
    expect(getBlueprintUsdzUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encSp}`);
    expect(getBlueprintGlbUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encSp}`);
    expect(getBlueprintStlUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encSp}`);
    expect(getBlueprint3mfUrl(CANONICAL_SP1_CRYO_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encSp}`);
    expect(getBlueprint3mfUrl(tampered)).toBeNull();
  });

  it('decodes 28-byte CANONICAL_MP1_WETLAB_TOKEN & CANONICAL_MP1_NEURAL_TOKEN (IEEE CRC-32), rejects tamper/out-of-range fields, and builds MP1 keepsake URLs', () => {
    expect(MP1_CATEGORIES).toHaveLength(9);
    expect(getMp1CategorySpec(0)).toMatchObject({ name: 'WetLab', hex: '#1FEBF9' });
    expect(getMp1CategorySpec(2)).toMatchObject({ name: 'NeuralLab', hex: '#C25CFF' });
    expect(getMp1CategorySpec(8)).toMatchObject({ name: 'MakerLab', hex: '#EBAD57' });

    const wet = decodeMp1ManuscriptToken(CANONICAL_MP1_WETLAB_TOKEN);
    expect(wet).not.toBeNull();
    expect(wet).toMatchObject({
      version: 1,
      categoryIdx: 0,
      categoryName: 'WetLab',
      categoryHex: '#1FEBF9',
      seasonIdx: 3,
      seasonName: 'Winter',
      peerReproduced: true,
      vivaVerified: true,
      synthesizedMask: 0x0b,
      synthesizedCount: 3,
      synthesizedIds: ['SYN-01', 'SYN-02', 'SYN-04'],
      primarySpecimenId: 9,
      primarySpecimenCode: 'FIELD-HYD',
      actuatorU8: [92, 97, 173],
      rSquaredBp: 9984,
      rSquared: 0.9984,
      slopeMilli: 1245,
      interceptCenti: 312,
      rmseMilli: 18,
      nTrials: 12,
      peerCohorts: 4,
      vc1Seed: 0x56430006,
      authorTag: 'MIRL',
      catalogId: 'MP-MIRL',
      crc32: 0x3fb24ae3,
    });

    const neu = decodeMp1ManuscriptToken(CANONICAL_MP1_NEURAL_TOKEN);
    expect(neu).not.toBeNull();
    expect(neu).toMatchObject({
      version: 1,
      categoryIdx: 2,
      categoryName: 'NeuralLab',
      categoryHex: '#C25CFF',
      seasonIdx: 1,
      seasonName: 'Summer',
      peerReproduced: true,
      vivaVerified: true,
      synthesizedMask: 0x07,
      synthesizedCount: 3,
      synthesizedIds: ['SYN-01', 'SYN-02', 'SYN-03'],
      primarySpecimenId: 3,
      primarySpecimenCode: 'SPEC-NEU',
      actuatorU8: [189, 92, 158],
      rSquaredBp: 9962,
      rSquared: 0.9962,
      slopeMilli: 880,
      interceptCenti: -45,
      rmseMilli: 24,
      nTrials: 16,
      peerCohorts: 6,
      vc1Seed: 0x56430008,
      authorTag: 'KRUZ',
      catalogId: 'MP-KRUZ',
      crc32: 0xfc55be4f,
    });

    // Reject CRC-32 tamper, trailing '=', wrong length, categoryIdx > 8, rSquaredBp > 10000, and non-[A-Z0-9_] authorTag
    const tampered = `${CANONICAL_MP1_WETLAB_TOKEN.slice(0, -1)}A`;
    expect(decodeMp1ManuscriptToken(tampered)).toBeNull();
    expect(decodeMp1ManuscriptToken(`${CANONICAL_MP1_WETLAB_TOKEN}=`)).toBeNull();
    expect(decodeMp1ManuscriptToken('MP1-AAAA')).toBeNull();

    const mintRawMp1 = (mutate: (buf: Uint8Array) => void): string => {
      const b64 = CANONICAL_MP1_WETLAB_TOKEN.slice(4).replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
      const buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      mutate(buf);
      let crc = 0xffffffff;
      for (let i = 0; i < 24; i++) {
        crc ^= buf[i];
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      new DataView(buf.buffer).setUint32(24, crc, true);
      let out = '';
      for (let i = 0; i < buf.length; i++) out += String.fromCharCode(buf[i]);
      return `MP1-${btoa(out).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    };

    expect(decodeMp1ManuscriptToken(mintRawMp1((b) => { b[0] = 2; }))).toBeNull();
    expect(decodeMp1ManuscriptToken(mintRawMp1((b) => { b[1] = (9 << 4) | 0x03; }))).toBeNull();
    expect(decodeMp1ManuscriptToken(mintRawMp1((b) => { new DataView(b.buffer).setUint16(6, 10001, true); }))).toBeNull();
    expect(decodeMp1ManuscriptToken(mintRawMp1((b) => { b[20] = 0x61; }))).toBeNull();

    for (const [s, h] of [
      [`?mp=${CANONICAL_MP1_WETLAB_TOKEN}`, ''],
      ['', `#mp=${CANONICAL_MP1_WETLAB_TOKEN}`],
      [`?card=${CANONICAL_MP1_WETLAB_TOKEN}`, ''],
      ['', `#card=${CANONICAL_MP1_WETLAB_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('MP1');
      expect(ctx?.origin).toBe('voxelcamp');
      expect(ctx?.vcCatalogId).toBe('MP-MIRL');
      expect(ctx?.vcSovereignRank).toBe('Sovereign Architect');
    }

    const encMp = encodeURIComponent(CANONICAL_MP1_WETLAB_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://voxelcamp.inspiredmile.com/?mp=${encMp}`);
    expect(getChessFighterMonumentUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/#mp=${encMp}`);
    expect(getWaysongUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://waysong.inspiredmile.com/#mp=${encMp}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://inspiredmile.com/card#mp=${encMp}`);
    expect(getBlueprintUsdzUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encMp}`);
    expect(getBlueprintGlbUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encMp}`);
    expect(getBlueprintStlUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encMp}`);
    expect(getBlueprint3mfUrl(CANONICAL_MP1_WETLAB_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encMp}`);
    expect(getBlueprint3mfUrl(tampered)).toBeNull();
  });

  it('decodes CANONICAL_DM1_SHOWCASE_TOKEN & CANONICAL_DM1_KRUZHOK_TOKEN (IEEE CRC-32), enforces strict ascending sqIdx & child validation, and routes DM1 to /ws/dioramas/* keepsake URLs', () => {
    const show = decodeDm1DioramaToken(CANONICAL_DM1_SHOWCASE_TOKEN);
    expect(show).not.toBeNull();
    expect(show).toMatchObject({
      version: 1,
      flags: 0x00,
      boardTheme: 0,
      boardThemeName: 'ObsidianBrass',
      lightingMode: 0,
      lightingModeName: 'GallerySpot',
      occupiedCount: 5,
      titleTag: '5MIL',
      cleanTitle: '5MIL',
      catalogId: 'DM-5MIL',
      squaresLabel: 'a1·b2·c3·b4·d4',
      crc32: 0xc7c50949,
    });
    expect(show?.entries.map((e) => [e.sq, e.rotationDeg, e.childProtocol])).toEqual([
      ['a1', 0, 'VC1'],
      ['b2', 90, 'WB1'],
      ['c3', 0, 'WS1'],
      ['b4', 270, 'MP1'],
      ['d4', 180, 'SP1'],
    ]);

    const kruz = decodeDm1DioramaToken(CANONICAL_DM1_KRUZHOK_TOKEN);
    expect(kruz).not.toBeNull();
    expect(kruz).toMatchObject({
      version: 1,
      flags: 0x0b,
      boardTheme: 2,
      boardThemeName: 'KruzhokBasalt',
      lightingMode: 3,
      lightingModeName: 'KruzhokCyan',
      occupiedCount: 4,
      titleTag: 'KRUZ',
      cleanTitle: 'KRUZ',
      catalogId: 'DM-KRUZ',
      squaresLabel: 'a1·d1·a4·d4',
      crc32: 0x70939e77,
    });
    expect(kruz?.entries.map((e) => [e.sq, e.rotationDeg, e.childProtocol])).toEqual([
      ['a1', 0, 'VC1'],
      ['d1', 90, 'WB1'],
      ['a4', 180, 'SP1'],
      ['d4', 270, 'MP1'],
    ]);

    // Helper to build custom CRC-32-signed DM1 payloads for boundary & negative testing
    const buildDm1 = (
      header: [number, number, number, number],
      title: string,
      entries: Array<[number, string]>,
      extraBytes: number[] = [],
    ): string => {
      const body: number[] = [...header];
      for (let i = 0; i < 4; i++) body.push(title.charCodeAt(i));
      for (const [eb0, tok] of entries) {
        body.push(eb0, tok.length);
        for (let i = 0; i < tok.length; i++) body.push(tok.charCodeAt(i));
      }
      body.push(...extraBytes);
      let crc = 0xffffffff;
      for (const b of body) {
        crc ^= b;
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const buf = new Uint8Array(body.length + 4);
      buf.set(body, 0);
      new DataView(buf.buffer).setUint32(body.length, crc, true);
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return `DM1-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    };

    // Accept IM1- and CF:<0|1>:<0..5> child tokens with trailing '_' title padding
    const cfDm1 = decodeDm1DioramaToken(
      buildDm1([1, 0, 2, 0], 'DUEL_', [
        [0x00, 'IM1-ROMEO-01'],
        [0x1f, 'CF:0:3'],
      ]),
    );
    expect(cfDm1?.catalogId).toBe('DM-DUEL');
    expect(cfDm1?.entries.map((e) => [e.sq, e.childProtocol, e.rotationDeg])).toEqual([
      ['a1', 'IM1', 0],
      ['d4', 'CF', 90],
    ]);

    // Reject duplicate sqIdx, descending sqIdx, invalid child token, non-zero reserved, bad version, trailing garbage, and CRC tamper
    expect(
      decodeDm1DioramaToken(
        buildDm1([1, 0, 2, 0], 'DUP_', [
          [0x02, 'CF:0:1'],
          [0x12, 'CF:1:2'],
        ]),
      ),
    ).toBeNull();
    expect(
      decodeDm1DioramaToken(
        buildDm1([1, 0, 2, 0], 'DESC', [
          [0x05, 'CF:0:1'],
          [0x02, 'CF:1:2'],
        ]),
      ),
    ).toBeNull();
    expect(
      decodeDm1DioramaToken(buildDm1([1, 0, 1, 0], 'BADC', [[0x00, 'CF:0:9']])),
    ).toBeNull();
    expect(
      decodeDm1DioramaToken(buildDm1([1, 0, 1, 1], 'RESV', [[0x00, 'CF:0:1']])),
    ).toBeNull();
    expect(
      decodeDm1DioramaToken(buildDm1([2, 0, 1, 0], 'VER2', [[0x00, 'CF:0:1']])),
    ).toBeNull();
    expect(
      decodeDm1DioramaToken(buildDm1([1, 0, 1, 0], 'TRAI', [[0x00, 'CF:0:1']], [0x00])),
    ).toBeNull();
    const tamperedDm = `${CANONICAL_DM1_SHOWCASE_TOKEN.slice(0, -1)}A`;
    expect(decodeDm1DioramaToken(tamperedDm)).toBeNull();
    expect(decodeDm1DioramaToken(`${CANONICAL_DM1_SHOWCASE_TOKEN}=`)).toBeNull();

    for (const [s, h] of [
      [`?dm=${CANONICAL_DM1_SHOWCASE_TOKEN}`, ''],
      ['', `#dm=${CANONICAL_DM1_SHOWCASE_TOKEN}`],
      [`?card=${CANONICAL_DM1_SHOWCASE_TOKEN}`, ''],
      ['', `#card=${CANONICAL_DM1_SHOWCASE_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('DM1');
      expect(ctx?.origin).toBe('voxelcamp');
      expect(ctx?.vcCatalogId).toBe('DM-5MIL');
      expect(ctx?.vcSovereignRank).toBe('Sovereign Architect');
    }

    const encDm = encodeURIComponent(CANONICAL_DM1_SHOWCASE_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(`https://voxelcamp.inspiredmile.com/?dm=${encDm}`);
    expect(getChessFighterMonumentUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/#dm=${encDm}`);
    expect(getWaysongUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(`https://waysong.inspiredmile.com/#dm=${encDm}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(`https://inspiredmile.com/card#dm=${encDm}`);
    expect(getBlueprintUsdzUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/dioramas/usdz?token=${encDm}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/dioramas/glb?token=${encDm}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/dioramas/stl?token=${encDm}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_DM1_SHOWCASE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/dioramas/3mf?token=${encDm}`,
    );
    expect(getBlueprint3mfUrl(tamperedDm)).toBeNull();
  });

  it('decodes CANONICAL_PV1_PASSPORT_TOKEN & CANONICAL_PV1_GRAND_FOLIO_TOKEN (IEEE CRC-32), enforces slotMask bit-order & child validation, and routes PV1 to /ws/passports/* keepsake URLs', () => {
    expect(PV1_SLOT_SPECS).toHaveLength(7);

    const pass = decodePv1PassportToken(CANONICAL_PV1_PASSPORT_TOKEN);
    expect(pass).not.toBeNull();
    expect(pass).toMatchObject({
      version: 1,
      slotMask: 0x3f,
      slotCount: 6,
      stageFlags: 0x50,
      journeyStage: 5,
      passportTheme: 0,
      passportThemeName: 'SovereignObsidian',
      milesMask: 0x1f,
      milesCount: 5,
      totalUj: 1_420_000,
      totalJoules: 1.42,
      issuedEpochMin: 29_938_560,
      holderTag: 'VOYG',
      cleanHolder: 'VOYG',
      catalogId: 'PV-VOYG',
      slotsLabel: 'IM+WS1+VC1+WB1+SP1+MP1',
      crc32: 0xbe6b954d,
    });
    expect(pass?.slots.map((s) => s.code)).toEqual(['IM', 'WS1', 'VC1', 'WB1', 'SP1', 'MP1']);

    const folio = decodePv1PassportToken(CANONICAL_PV1_GRAND_FOLIO_TOKEN);
    expect(folio).not.toBeNull();
    expect(folio).toMatchObject({
      version: 1,
      slotMask: 0x7f,
      slotCount: 7,
      stageFlags: 0x52,
      journeyStage: 5,
      passportTheme: 2,
      passportThemeName: 'KruzhokCobalt',
      milesMask: 0x1f,
      milesCount: 5,
      totalUj: 1_850_000,
      totalJoules: 1.85,
      issuedEpochMin: 29_938_560,
      holderTag: 'KRUZ',
      cleanHolder: 'KRUZ',
      catalogId: 'PV-KRUZ',
      slotsLabel: 'IM+WS1+VC1+WB1+SP1+MP1+DM1',
      crc32: 0x924565d3,
    });
    expect(folio?.slots.map((s) => s.code)).toEqual([
      'IM',
      'WS1',
      'VC1',
      'WB1',
      'SP1',
      'MP1',
      'DM1',
    ]);

    const buildPv1 = (
      slotMask: number,
      stageFlags: number,
      milesMask: number,
      holder: string,
      entries: Array<[number, string]>,
      extra: number[] = [],
      ver = 1,
    ): string => {
      const header = new Uint8Array(16);
      header[0] = ver;
      header[1] = slotMask;
      header[2] = stageFlags;
      header[3] = milesMask;
      const hDv = new DataView(header.buffer);
      hDv.setUint32(4, 500_000, true);
      hDv.setUint32(8, 29_938_560, true);
      for (let i = 0; i < 4; i++) header[12 + i] = holder.charCodeAt(i);
      const body: number[] = Array.from(header);
      for (const [sid, tok] of entries) {
        body.push(sid, tok.length & 0xff, (tok.length >> 8) & 0xff);
        for (let i = 0; i < tok.length; i++) body.push(tok.charCodeAt(i));
      }
      body.push(...extra);
      let crc = 0xffffffff;
      for (const b of body) {
        crc ^= b;
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const buf = new Uint8Array(body.length + 4);
      buf.set(body, 0);
      new DataView(buf.buffer).setUint32(body.length, crc, true);
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return `PV1-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    };

    // Reject slotMask=0, slotMask>0x7f, wrong slotId order, mismatched child protocol, milesMask>0x1f, trailing bytes, and CRC tamper
    expect(decodePv1PassportToken(buildPv1(0x00, 0x10, 0x01, 'ZERO', []))).toBeNull();
    expect(decodePv1PassportToken(buildPv1(0x80, 0x10, 0x01, 'HIGH', [[0, 'IM1-ROMEO-01']]))).toBeNull();
    expect(
      decodePv1PassportToken(
        buildPv1(0x05, 0x10, 0x01, 'ORDR', [
          [2, CANONICAL_VCP01_TOKEN],
          [0, 'IM1-ROMEO-01'],
        ]),
      ),
    ).toBeNull();
    expect(
      decodePv1PassportToken(buildPv1(0x04, 0x10, 0x01, 'BADP', [[2, 'IM1-WRONG-PROTO']])),
    ).toBeNull();
    expect(
      decodePv1PassportToken(buildPv1(0x01, 0x10, 0x20, 'MILE', [[0, 'IM1-ROMEO-01']])),
    ).toBeNull();
    expect(
      decodePv1PassportToken(buildPv1(0x01, 0x10, 0x01, 'TRAI', [[0, 'IM1-ROMEO-01']], [0x00])),
    ).toBeNull();
    const tamperedPv = `${CANONICAL_PV1_PASSPORT_TOKEN.slice(0, -1)}A`;
    expect(decodePv1PassportToken(tamperedPv)).toBeNull();
    expect(decodePv1PassportToken(`${CANONICAL_PV1_PASSPORT_TOKEN}=`)).toBeNull();

    for (const [s, h] of [
      [`?pv=${CANONICAL_PV1_PASSPORT_TOKEN}`, ''],
      ['', `#pv=${CANONICAL_PV1_PASSPORT_TOKEN}`],
      [`?card=${CANONICAL_PV1_PASSPORT_TOKEN}`, ''],
      ['', `#card=${CANONICAL_PV1_PASSPORT_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('PV1');
      expect(ctx?.origin).toBe('voxelcamp');
      expect(ctx?.vcCatalogId).toBe('PV-VOYG');
      expect(ctx?.vcSovereignRank).toBe('Sovereign Architect');
    }

    const encPv = encodeURIComponent(CANONICAL_PV1_PASSPORT_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(`https://voxelcamp.inspiredmile.com/?pv=${encPv}`);
    expect(getChessFighterMonumentUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(`https://chessfighter.inspiredmile.com/#pv=${encPv}`);
    expect(getWaysongUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(`https://waysong.inspiredmile.com/#pv=${encPv}`);
    expect(getInspiredMileCardLedgerUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(`https://inspiredmile.com/card#pv=${encPv}`);
    expect(getBlueprintUsdzUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/passports/usdz?token=${encPv}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/passports/glb?token=${encPv}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/passports/stl?token=${encPv}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/passports/3mf?token=${encPv}`,
    );
    expect(getConvoyCharterSvgUrl(CANONICAL_PV1_PASSPORT_TOKEN)).toBeNull();
    expect(getBlueprint3mfUrl(tamperedPv)).toBeNull();
  });

  it('decodes CANONICAL_PV2_CONVOY_COMPACT_TOKEN & CANONICAL_PV2_GUILD_CHARTER_TOKEN (FIPS 180-4 SHA-256 + IEEE CRC-32 + optional cosigs) and routes PV2 to /ws/convoys/* keepsakes', () => {
    expect(PV2_FORMATIONS).toEqual([
      'Vanguard Wedge',
      'Kruzhok Diamond',
      'Citadelle Phalanx',
      'Northern Lantern Line',
    ]);

    // Verify synchronous FIPS 180-4 SHA-256 against NIST empty & "abc" vectors
    const emptySha = Array.from(computeSha256Bytes(new Uint8Array(0)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    expect(emptySha).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    const abcSha = Array.from(computeSha256Bytes(new TextEncoder().encode('abc')))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    expect(abcSha).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

    const compact = decodePv2ConvoyToken(CANONICAL_PV2_CONVOY_COMPACT_TOKEN);
    expect(compact).not.toBeNull();
    expect(compact?.version).toBe(1);
    expect(compact?.guildTag).toBe('VG01');
    expect(compact?.catalogId).toBe('PV2-VG01');
    expect(compact?.formationId).toBe(0);
    expect(compact?.formationName).toBe('Vanguard Wedge');
    expect(compact?.memberCount).toBe(3);
    expect(compact?.hasDm1).toBe(false);
    expect(compact?.dm1).toBeNull();
    expect(compact?.milesUnionMask).toBe(0x1f);
    expect(compact?.milesCount).toBe(5);
    expect(compact?.totalConvoyUj).toBe(2_150_000);
    expect(compact?.charterHash).toBe('DBB434F7D7F344EA');
    expect(compact?.crc32).toBe(0x722e0fdf);
    expect(compact?.squaresLabel).toBe('b1·c2·a3');
    expect(compact?.callsignsLabel).toBe('KATO+SORA+MIRA');
    expect(compact?.members.map((m) => [m.callsign, m.sq, m.rotationDeg, m.memberProtocol])).toEqual([
      ['KATO', 'b1', 0, 'IM1'],
      ['SORA', 'c2', 90, 'WS1'],
      ['MIRA', 'a3', 270, 'VC1'],
    ]);

    const charter = decodePv2ConvoyToken(CANONICAL_PV2_GUILD_CHARTER_TOKEN);
    expect(charter).not.toBeNull();
    expect(charter?.guildTag).toBe('KRZK');
    expect(charter?.catalogId).toBe('PV2-KRZK');
    expect(charter?.formationId).toBe(1);
    expect(charter?.formationName).toBe('Kruzhok Diamond');
    expect(charter?.memberCount).toBe(4);
    expect(charter?.hasDm1).toBe(true);
    expect(charter?.dm1?.catalogId).toBe('DM-5MIL');
    expect(charter?.totalConvoyUj).toBe(4_480_000);
    expect(charter?.charterHash).toBe('9FA5FBABBBBD882A');
    expect(charter?.crc32).toBe(0x146cb18a);
    expect(charter?.squaresLabel).toBe('a1·b2·c4·d4');
    expect(charter?.callsignsLabel).toBe('VOYG+CHEM+CRYO+MIRL');
    expect(charter?.members.map((m) => [m.callsign, m.sq, m.rotationDeg, m.memberProtocol])).toEqual([
      ['VOYG', 'a1', 0, 'PV1'],
      ['CHEM', 'b2', 90, 'WB1'],
      ['CRYO', 'c4', 270, 'SP1'],
      ['MIRL', 'd4', 180, 'MP1'],
    ]);

    // Verify optional .<ed25519_cosigs_b64url> suffix (sig_count in 1..=member_count + sig_count * 97 bytes)
    const toB64Url = (bytes: Uint8Array): string => {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const cosig2 = new Uint8Array(1 + 2 * 97);
    cosig2[0] = 2;
    cosig2[1] = 0;
    cosig2[1 + 97] = 2;
    const withCosigs = `${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}.${toB64Url(cosig2)}`;
    const decodedCosig = decodePv2ConvoyToken(withCosigs);
    expect(decodedCosig?.hasCosigs).toBe(true);
    expect(decodedCosig?.cosigCount).toBe(2);
    expect(decodedCosig?.charterHash).toBe('DBB434F7D7F344EA');

    // Reject invalid cosig count (> member_count), duplicate member idx, or truncated cosig buffer
    const badCosigTooMany = new Uint8Array(1 + 4 * 97);
    badCosigTooMany[0] = 4;
    expect(decodePv2ConvoyToken(`${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}.${toB64Url(badCosigTooMany)}`)).toBeNull();
    const badCosigDup = new Uint8Array(1 + 2 * 97);
    badCosigDup[0] = 2;
    badCosigDup[1] = 1;
    badCosigDup[1 + 97] = 1;
    expect(decodePv2ConvoyToken(`${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}.${toB64Url(badCosigDup)}`)).toBeNull();
    expect(decodePv2ConvoyToken(`${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}.${toB64Url(new Uint8Array(50))}`)).toBeNull();

    // Reject CRC-32 tamper & witness seal tamper (even when CRC-32 is recomputed!)
    const flip = CANONICAL_PV2_CONVOY_COMPACT_TOKEN.endsWith('A') ? 'B' : 'A';
    const tamperedPv2 = `${CANONICAL_PV2_CONVOY_COMPACT_TOKEN.slice(0, -1)}${flip}`;
    expect(decodePv2ConvoyToken(tamperedPv2)).toBeNull();

    const rawCompactBin = atob(
      CANONICAL_PV2_CONVOY_COMPACT_TOKEN.slice(4)
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil((CANONICAL_PV2_CONVOY_COMPACT_TOKEN.length - 4) / 4) * 4, '='),
    );
    const mutatedBytes = Uint8Array.from(rawCompactBin, (c) => c.charCodeAt(0));
    mutatedBytes[20 + 7 + 66] ^= 0xff; // Flip first byte of member[0] witness_seal
    const charterSha = computeSha256Bytes(
      new TextEncoder().encode('IM-PV2-CHARTER-v1|'),
      mutatedBytes.subarray(0, mutatedBytes.length - 12),
    );
    mutatedBytes.set(charterSha.subarray(0, 8), mutatedBytes.length - 12);
    let crc = 0xffffffff;
    for (let i = 0; i < mutatedBytes.length - 4; i++) {
      crc ^= mutatedBytes[i];
      for (let k = 0; k < 8; k++) {
        crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
      }
    }
    new DataView(mutatedBytes.buffer).setUint32(mutatedBytes.length - 4, (crc ^ 0xffffffff) >>> 0, true);
    expect(decodePv2ConvoyToken(`PV2-${toB64Url(mutatedBytes)}`)).toBeNull();

    for (const [s, h] of [
      [`?pv2=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`, ''],
      ['', `#pv2=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`],
      [`?card=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`, ''],
      ['', `#card=${CANONICAL_PV2_CONVOY_COMPACT_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('PV2');
      expect(ctx?.vcCatalogId).toBe('PV2-VG01');
      expect(ctx?.pv2Summary?.charterHash).toBe('DBB434F7D7F344EA');
    }

    const encPv2 = encodeURIComponent(CANONICAL_PV2_CONVOY_COMPACT_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://voxelcamp.inspiredmile.com/?pv2=${encPv2}`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/#pv2=${encPv2}`,
    );
    expect(getWaysongUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://waysong.inspiredmile.com/#pv2=${encPv2}`,
    );
    expect(getInspiredMileCardLedgerUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://inspiredmile.com/card#pv2=${encPv2}`,
    );
    expect(getBlueprintUsdzUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/convoys/usdz?token=${encPv2}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/convoys/glb?token=${encPv2}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/convoys/stl?token=${encPv2}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/convoys/3mf?token=${encPv2}`,
    );
    expect(getConvoyCharterSvgUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/convoys/charter.svg?token=${encPv2}`,
    );
    expect(getConvoyCharterSvgUrl(tamperedPv2)).toBeNull();
    expect(getBracketWallchartSvgUrl(CANONICAL_PV2_CONVOY_COMPACT_TOKEN)).toBeNull();
  });

  it('decodes CANONICAL_TR1_FINAL_FOUR_TOKEN & CANONICAL_TR1_GRAND_REGATTA_TOKEN (24B LE header, 4/8 entrants, 3/7 deterministic bouts, SHA-256 + CRC-32 + optional 96B arbiter sig) and routes TR1 to /ws/brackets/* keepsakes', () => {
    expect(TR1_FORMATS).toEqual([
      'Single-Elimination Duel',
      'Waysong Northern Regatta',
      'Kruzhok Makers Olympiad',
      'Five-Mile Pentathlon',
    ]);
    expect(TR1_TROPHY_THEMES).toEqual([
      'Aureate Sovereign Chalice',
      'Kruzhok Sapphire Obelisk',
      'Arden Laurel Amphora',
      'Ezo Jade Lantern Cup',
    ]);

    expect(CANONICAL_TR1_FINAL_FOUR_TOKEN.length).toBe(410);
    expect(CANONICAL_TR1_FINAL_FOUR_TOKEN.length).toBeLessThanOrEqual(416);
    const ff = decodeTr1BracketToken(CANONICAL_TR1_FINAL_FOUR_TOKEN);
    expect(ff).not.toBeNull();
    expect(ff?.version).toBe(1);
    expect(ff?.tourneyTag).toBe('CF44');
    expect(ff?.catalogId).toBe('TR1-CF44');
    expect(ff?.entrantCount).toBe(4);
    expect(ff?.matchCount).toBe(3);
    expect(ff?.formatId).toBe(0);
    expect(ff?.formatName).toBe('Single-Elimination Duel');
    expect(ff?.trophyTheme).toBe(0);
    expect(ff?.trophyThemeName).toBe('Aureate Sovereign Chalice');
    expect(ff?.championSeedIdx).toBe(0);
    expect(ff?.championCallsign).toBe('KATO');
    expect(ff?.totalBoutUj).toBe(1_520_000);
    expect(ff?.championEloAfter).toBe(1642);
    expect(ff?.eloDeltaTotal).toBe(42);
    expect(ff?.bracketHash).toBe('40278DCC85158622');
    expect(ff?.crc32).toBe(0xa5c6c035);
    expect(ff?.squaresLabel).toBe('b1·c2·a3·d4');
    expect(ff?.entrants.map((e) => [e.callsign, e.sq, e.rotationDeg, e.entrantProtocol, e.isChampion])).toEqual([
      ['KATO', 'b1', 0, 'IM1', true],
      ['SORA', 'c2', 90, 'WS1', false],
      ['MIRA', 'a3', 270, 'VC1', false],
      ['CHEM', 'd4', 180, 'WB1', false],
    ]);
    expect(ff?.matches.map((m) => [m.slotA, m.slotB, m.scoreA, m.scoreB, m.winnerSlot, m.boutUj])).toEqual([
      [0, 3, 3, 1, 0, 420_000],
      [1, 2, 2, 3, 2, 460_000],
      [0, 2, 3, 2, 0, 640_000],
    ]);

    expect(CANONICAL_TR1_GRAND_REGATTA_TOKEN.length).toBe(1602);
    const rg = decodeTr1BracketToken(CANONICAL_TR1_GRAND_REGATTA_TOKEN);
    expect(rg).not.toBeNull();
    expect(rg?.tourneyTag).toBe('RG08');
    expect(rg?.catalogId).toBe('TR1-RG08');
    expect(rg?.entrantCount).toBe(8);
    expect(rg?.matchCount).toBe(7);
    expect(rg?.formatId).toBe(3);
    expect(rg?.formatName).toBe('Five-Mile Pentathlon');
    expect(rg?.trophyTheme).toBe(1);
    expect(rg?.trophyThemeName).toBe('Kruzhok Sapphire Obelisk');
    expect(rg?.championSeedIdx).toBe(0);
    expect(rg?.championCallsign).toBe('VG01');
    expect(rg?.totalBoutUj).toBe(3_500_000);
    expect(rg?.championEloAfter).toBe(1756);
    expect(rg?.eloDeltaTotal).toBe(56);
    expect(rg?.bracketHash).toBe('7F93E7B5C94B7EE9');
    expect(rg?.crc32).toBe(0x7e4a8901);
    expect(rg?.entrants.map((e) => [e.callsign, e.sq, e.entrantProtocol])).toEqual([
      ['VG01', 'a1', 'PV2'],
      ['VOYG', 'd1', 'PV1'],
      ['MIRL', 'd4', 'MP1'],
      ['CRYO', 'c4', 'SP1'],
      ['KATO', 'b1', 'IM1'],
      ['SORA', 'c2', 'WS1'],
      ['MIRA', 'a3', 'VC1'],
      ['CHEM', 'b2', 'WB1'],
    ]);

    // Optional .<arbiter_sig_b64url> suffix (exact 96 raw bytes)
    const toB64Url = (bytes: Uint8Array): string => {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const sig96 = new Uint8Array(96);
    sig96[0] = 0x5a;
    sig96[95] = 0xa5;
    const withSig = `${CANONICAL_TR1_FINAL_FOUR_TOKEN}.${toB64Url(sig96)}`;
    const decodedSig = decodeTr1BracketToken(withSig);
    expect(decodedSig?.hasArbiterSig).toBe(true);
    expect(decodedSig?.bracketHash).toBe('40278DCC85158622');
    expect(decodeTr1BracketToken(`${CANONICAL_TR1_FINAL_FOUR_TOKEN}.${toB64Url(new Uint8Array(95))}`)).toBeNull();
    expect(decodeTr1BracketToken(`${CANONICAL_TR1_FINAL_FOUR_TOKEN}.${toB64Url(new Uint8Array(97))}`)).toBeNull();

    // Helper to re-seal mutated TR1 bytes (recomputing SHA-256 bracket_digest + IEEE CRC-32) to verify structural invariants!
    const rawFfBin = atob(
      CANONICAL_TR1_FINAL_FOUR_TOKEN.slice(4)
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil((CANONICAL_TR1_FINAL_FOUR_TOKEN.length - 4) / 4) * 4, '='),
    );
    const resealTr1 = (mutator: (b: Uint8Array) => void): string => {
      const b = Uint8Array.from(rawFfBin, (c) => c.charCodeAt(0));
      mutator(b);
      const sha = computeSha256Bytes(
        new TextEncoder().encode('IM-TR1-BRACKET-v1|'),
        b.subarray(0, b.length - 12),
      );
      b.set(sha.subarray(0, 8), b.length - 12);
      let crc = 0xffffffff;
      for (let i = 0; i < b.length - 4; i++) {
        crc ^= b[i];
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      new DataView(b.buffer).setUint32(b.length - 4, (crc ^ 0xffffffff) >>> 0, true);
      return `TR1-${toB64Url(b)}`;
    };

    // Match[0] starts at byte 256 in TRNY-01 (304 - 12 - 36 = 256)
    // 1. Wrong pairing slot (0,2 instead of 0,3) -> rejected
    expect(decodeTr1BracketToken(resealTr1((b) => { b[256 + 1] = 2; }))).toBeNull();
    // 2. Tied score (3-3) -> rejected
    expect(decodeTr1BracketToken(resealTr1((b) => { b[256 + 2] = 0x33; }))).toBeNull();
    // 3. sum(bout_uj) != total_bout_uj -> rejected
    expect(decodeTr1BracketToken(resealTr1((b) => { b[4] ^= 0x01; }))).toBeNull();
    // 4. champion_seed_idx != winner(last) -> rejected
    expect(decodeTr1BracketToken(resealTr1((b) => { b[2] = 2; }))).toBeNull();
    // 5. Digest tamper (with recomputed CRC-32) -> rejected
    const badDigestBytes = Uint8Array.from(rawFfBin, (c) => c.charCodeAt(0));
    badDigestBytes[badDigestBytes.length - 12] ^= 0xff;
    let badCrc = 0xffffffff;
    for (let i = 0; i < badDigestBytes.length - 4; i++) {
      badCrc ^= badDigestBytes[i];
      for (let k = 0; k < 8; k++) {
        badCrc = (badCrc & 1) !== 0 ? (0xedb88320 ^ (badCrc >>> 1)) >>> 0 : (badCrc >>> 1) >>> 0;
      }
    }
    new DataView(badDigestBytes.buffer).setUint32(badDigestBytes.length - 4, (badCrc ^ 0xffffffff) >>> 0, true);
    expect(decodeTr1BracketToken(`TR1-${toB64Url(badDigestBytes)}`)).toBeNull();

    const flip = CANONICAL_TR1_FINAL_FOUR_TOKEN.endsWith('A') ? 'B' : 'A';
    const tamperedTr1 = `${CANONICAL_TR1_FINAL_FOUR_TOKEN.slice(0, -1)}${flip}`;
    expect(decodeTr1BracketToken(tamperedTr1)).toBeNull();

    for (const [s, h] of [
      [`?tr1=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`, ''],
      ['', `#tr1=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`],
      [`?card=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`, ''],
      ['', `#card=${CANONICAL_TR1_FINAL_FOUR_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('TR1');
      expect(ctx?.vcCatalogId).toBe('TR1-CF44');
      expect(ctx?.elo).toBe(1642);
      expect(ctx?.tr1Summary?.bracketHash).toBe('40278DCC85158622');
    }

    const encTr1 = encodeURIComponent(CANONICAL_TR1_FINAL_FOUR_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://voxelcamp.inspiredmile.com/?tr1=${encTr1}`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/#tr1=${encTr1}`,
    );
    expect(getWaysongUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://waysong.inspiredmile.com/#tr1=${encTr1}`,
    );
    expect(getInspiredMileCardLedgerUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://inspiredmile.com/card#tr1=${encTr1}`,
    );
    expect(getBlueprintUsdzUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/brackets/usdz?token=${encTr1}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/brackets/glb?token=${encTr1}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/brackets/stl?token=${encTr1}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/brackets/3mf?token=${encTr1}`,
    );
    expect(getBracketWallchartSvgUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg?token=${encTr1}`,
    );
    expect(getConvoyCharterSvgUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBeNull();
    expect(getBracketWallchartSvgUrl(tamperedTr1)).toBeNull();
    expect(getReplayStoryboardSvgUrl(CANONICAL_TR1_FINAL_FOUR_TOKEN)).toBeNull();
  });

  it('decodes CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN, CANONICAL_RP1_PENTATHLON_REEL_TOKEN & CANONICAL_CFS1_OFFER_TOKEN, enforces RLE/SHA-256/CRC-32 invariants, and routes RP1 to /ws/replays/* keepsakes', () => {
    expect(RP1_MILE_DOMAINS).toEqual([
      'Chess Fighter 120Hz Duel',
      'Waysong Northern Time-Trial',
      'VoxelCamp Contraption Run',
      'Sonnet Man Iambic Verse Duel',
      'Five-Mile Pentathlon Relay',
    ]);
    expect(RP1_SHELL_THEMES).toEqual([
      'Obsidian & Gold Brass Cartridge',
      'Kruzhok Translucent Cyan Shell',
      'Arden Crimson Velvet Zoetrope',
      'Ezo Forest Verdigris Reel',
    ]);

    expect(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.length).toBe(280);
    expect(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.length).toBeLessThanOrEqual(416);
    const duel = decodeRp1ReplayToken(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);
    expect(duel).not.toBeNull();
    expect(duel).toMatchObject({
      version: 1,
      actorCount: 2,
      mileDomain: 0,
      mileDomainName: 'Chess Fighter 120Hz Duel',
      shellTheme: 0,
      shellThemeName: 'Obsidian & Gold Brass Cartridge',
      tickRateHz: 120,
      winnerActor: 0,
      milesMask: 0x1f,
      milesCount: 5,
      simSeed: 0x1003f1aa,
      totalUj: 640_000,
      stateFingerprint: '0x3faa61ca0221a259',
      replayTag: 'CF44',
      catalogId: 'RP1-CF44',
      totalFrames: 720,
      rleCount: 12,
      peakComboOrSpeed: 14,
      finalScorePacked: 0x0302,
      scoreA: 3,
      scoreB: 2,
      replayHash: '193DF695B600B6BE',
      crc32: 0xa3b38f22,
      squaresLabel: 'b1·c2',
      callsignsLabel: 'KATO vs SORA',
    });
    expect(duel?.actors.map((a) => [a.callsign, a.sq, a.rotationDeg, a.actorProtocol, a.isWinner])).toEqual([
      ['KATO', 'b1', 0, 'IM1', true],
      ['SORA', 'c2', 90, 'WS1', false],
    ]);
    expect(duel?.rleStream.reduce((acc, s) => acc + s.holdFrames, 0)).toBe(720);

    expect(CANONICAL_RP1_PENTATHLON_REEL_TOKEN.length).toBe(275);
    expect(CANONICAL_RP1_PENTATHLON_REEL_TOKEN.length).toBeLessThanOrEqual(416);
    const reel = decodeRp1ReplayToken(CANONICAL_RP1_PENTATHLON_REEL_TOKEN);
    expect(reel).not.toBeNull();
    expect(reel).toMatchObject({
      version: 1,
      actorCount: 2,
      mileDomain: 4,
      mileDomainName: 'Five-Mile Pentathlon Relay',
      shellTheme: 1,
      shellThemeName: 'Kruzhok Translucent Cyan Shell',
      tickRateHz: 120,
      winnerActor: 2,
      milesMask: 0x1f,
      totalUj: 1_280_000,
      stateFingerprint: '0x7bc49012e855d301',
      replayTag: 'RG08',
      catalogId: 'RP1-RG08',
      totalFrames: 1440,
      rleCount: 8,
      peakComboOrSpeed: 188,
      finalScorePacked: 0x0505,
      replayHash: '8F5A4FC22C293358',
      crc32: 0xd7980596,
      squaresLabel: 'a3·d4',
      callsignsLabel: 'MIRA vs MIRL',
    });
    expect(reel?.actors.map((a) => [a.callsign, a.sq, a.rotationDeg, a.actorProtocol, a.isWinner])).toEqual([
      ['MIRA', 'a3', 270, 'VC1', false],
      ['MIRL', 'd4', 180, 'MP1', false],
    ]);

    const toB64Url = (bytes: Uint8Array): string => {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const sig96 = new Uint8Array(96);
    sig96[0] = 0x77;
    const withRefereeSig = `${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}.${toB64Url(sig96)}`;
    expect(decodeRp1ReplayToken(withRefereeSig)?.hasRefereeSig).toBe(true);
    expect(decodeRp1ReplayToken(`${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}.${toB64Url(new Uint8Array(95))}`)).toBeNull();
    expect(decodeRp1ReplayToken(`${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}.${toB64Url(new Uint8Array(97))}`)).toBeNull();

    const rawDuelBin = atob(
      CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.slice(4)
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil((CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.length - 4) / 4) * 4, '='),
    );
    const resealRp1 = (mutator: (b: Uint8Array) => void): string => {
      const b = Uint8Array.from(rawDuelBin, (c) => c.charCodeAt(0));
      mutator(b);
      const sha = computeSha256Bytes(
        new TextEncoder().encode('IM-RP1-CARTRIDGE-v1|'),
        b.subarray(0, b.length - 12),
      );
      b.set(sha.subarray(0, 8), b.length - 12);
      let crc = 0xffffffff;
      for (let i = 0; i < b.length - 4; i++) {
        crc ^= b[i];
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      new DataView(b.buffer).setUint32(b.length - 4, (crc ^ 0xffffffff) >>> 0, true);
      return `RP1-${toB64Url(b)}`;
    };
    // RLE stream starts at 207 - 12 - 48 = 147
    expect(decodeRp1ReplayToken(resealRp1((b) => { b[147] += 1; }))).toBeNull(); // sum(holdFrames) != totalFrames
    expect(decodeRp1ReplayToken(resealRp1((b) => { b[147 + 1] = 8; }))).toBeNull(); // event_code > 7
    expect(decodeRp1ReplayToken(resealRp1((b) => { b[2] = 45; }))).toBeNull(); // invalid tick_rate_hz

    const flipRp1 = CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.endsWith('A') ? 'B' : 'A';
    const tamperedRp1 = `${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN.slice(0, -1)}${flipRp1}`;
    expect(decodeRp1ReplayToken(tamperedRp1)).toBeNull();

    // CFS1 Air-Gap WebRTC Signal Token
    const cfs1 = decodeCfs1SignalToken(CANONICAL_CFS1_OFFER_TOKEN);
    expect(cfs1).not.toBeNull();
    expect(cfs1).toMatchObject({
      version: 1,
      dtlsSetup: 'actpass',
      gameMode: 0,
      isAnswer: false,
      ufrag: 'kato77im',
      pwd: 'sovereignAirGapKey2026P2P!',
      sessionId: 0x43465331,
      roomSeed: 0x1003f1aa,
      callsign: 'KATO',
      sctpPort: 5000,
      dtlsSha256Hex: 'AA11BB22CC33DD44EE55FF6677889900123456789ABCDEF01122334455667788',
      candCount: 1,
      crc32: 0xb71a43fe,
    });
    expect(cfs1?.candidates).toEqual([
      { ip: '192.168.4.21', port: 54321, candType: 'host', component: 1 },
    ]);
    expect(decodeCfs1SignalToken(`${CANONICAL_CFS1_OFFER_TOKEN.slice(0, -1)}A`)).toBeNull();

    for (const [s, h] of [
      [`?rp1=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`, ''],
      ['', `#rp1=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`],
      [`?card=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`, ''],
      ['', `#card=${CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('RP1');
      expect(ctx?.vcCatalogId).toBe('RP1-CF44');
      expect(ctx?.rp1Summary?.replayHash).toBe('193DF695B600B6BE');
    }

    const encRp1 = encodeURIComponent(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://voxelcamp.inspiredmile.com/?rp1=${encRp1}`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/#rp1=${encRp1}`,
    );
    expect(getWaysongUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://waysong.inspiredmile.com/#rp1=${encRp1}`,
    );
    expect(getInspiredMileCardLedgerUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://inspiredmile.com/card#rp1=${encRp1}`,
    );
    expect(getBlueprintUsdzUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/replays/usdz?token=${encRp1}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/replays/glb?token=${encRp1}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/replays/stl?token=${encRp1}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/replays/3mf?token=${encRp1}`,
    );
    expect(getReplayStoryboardSvgUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg?token=${encRp1}`,
    );
    expect(getReplayStoryboardSvgUrl(tamperedRp1)).toBeNull();
    expect(getAttestationDiplomaSvgUrl(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)).toBeNull();
  });

  it('decodes CANONICAL_AT1_DUEL_ATTESTATION_TOKEN (ATST-01) & CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN (ATST-02), verifies SHA-256-128 Merkle inclusion & CRC-32, and routes AT1 to /ws/attestations/* keepsakes', () => {
    expect(AT1_ASTROLABE_THEMES).toHaveLength(4);
    expect(AT1_LAUREATE_RANKS).toHaveLength(5);

    const at01 = decodeAt1AttestationToken(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    expect(at01).not.toBeNull();
    expect(at01).toMatchObject({
      version: 1,
      astrolabeTheme: 0,
      laureateRank: 0,
      proofDepth: 3,
      sqIdx: 1,
      sq: 'b1',
      rotQuarter: 0,
      rotationDeg: 0,
      milesMask: 0x1f,
      milesCount: 5,
      seasonTag: 'S1CF',
      cleanSeason: 'S1CF',
      callsign: 'KATO',
      cleanCallsign: 'KATO',
      eloBefore: 1600,
      eloAfter: 1642,
      eloDelta: 42,
      eloDeltaLabel: '+42',
      matchesWon: 14,
      matchesPlayed: 16,
      totalUj: 2_480_000,
      totalJoules: 2.48,
      stateFingerprint: '0x3faa61ca0221a259',
      leafIndex: 2,
      anchorProtocol: 'IM1',
      tr1BracketDigestHex: '40278DCC85158622',
      rp1ReplayHashHex: '193DF695B600B6BE',
      leafHashHex: 'AD076B7ACE484EEE97C451599E81188A',
      merkleRootHex: 'E7B3C811CB0650D891BCDB01E62BEEDB',
      crc32: 0x9a4d1ff9,
      crc32Hex: '9A4D1FF9',
      catalogId: 'ATST-01',
      hasChancellorSeal: false,
    });
    expect(at01?.siblingHexes).toHaveLength(3);

    const at02 = decodeAt1AttestationToken(CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN);
    expect(at02).not.toBeNull();
    expect(at02).toMatchObject({
      version: 1,
      astrolabeTheme: 1,
      laureateRank: 1,
      proofDepth: 3,
      sqIdx: 8,
      sq: 'a3',
      rotQuarter: 3,
      rotationDeg: 270,
      milesMask: 0x1f,
      milesCount: 5,
      seasonTag: 'S1RG',
      cleanSeason: 'S1RG',
      callsign: 'MIRA',
      cleanCallsign: 'MIRA',
      eloBefore: 1680,
      eloAfter: 1736,
      eloDelta: 56,
      eloDeltaLabel: '+56',
      matchesWon: 19,
      matchesPlayed: 20,
      totalUj: 5_120_000,
      totalJoules: 5.12,
      stateFingerprint: '0x7bc49012e855d301',
      leafIndex: 5,
      anchorProtocol: 'MP1',
      tr1BracketDigestHex: '7F93E7B5C94B7EE9',
      rp1ReplayHashHex: '8F5A4FC22C293358',
      leafHashHex: '63437A358BA653BC2211B36D64C8E1D0',
      merkleRootHex: '091D01AED501F3FF4F347F4309A1E4D2',
      crc32: 0xcca6ecf4,
      crc32Hex: 'CCA6ECF4',
      catalogId: 'ATST-02',
      hasChancellorSeal: false,
    });

    const toB64Url = (bytes: Uint8Array): string => {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const seal96 = new Uint8Array(96);
    seal96[0] = 0xab;
    const sealedAt01 = decodeAt1AttestationToken(
      `${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}.${toB64Url(seal96)}`,
    );
    expect(sealedAt01?.hasChancellorSeal).toBe(true);
    expect(sealedAt01?.chancellorPubHex?.startsWith('AB')).toBe(true);
    expect(
      decodeAt1AttestationToken(`${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}.${toB64Url(new Uint8Array(95))}`),
    ).toBeNull();
    expect(
      decodeAt1AttestationToken(`${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}.${toB64Url(new Uint8Array(97))}`),
    ).toBeNull();

    // Re-CRC helper to verify Merkle inclusion / header validation catches semantic tampering even with valid CRC-32
    const rawAt01Bin = atob(
      CANONICAL_AT1_DUEL_ATTESTATION_TOKEN.slice(4)
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil((CANONICAL_AT1_DUEL_ATTESTATION_TOKEN.length - 4) / 4) * 4, '='),
    );
    const reCrcAt1 = (mutator: (b: Uint8Array) => void): string => {
      const b = Uint8Array.from(rawAt01Bin, (c) => c.charCodeAt(0));
      mutator(b);
      let crc = 0xffffffff;
      for (let i = 0; i < b.length - 4; i++) {
        crc ^= b[i];
        for (let k = 0; k < 8; k++) {
          crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : (crc >>> 1) >>> 0;
        }
      }
      new DataView(b.buffer).setUint32(b.length - 4, (crc ^ 0xffffffff) >>> 0, true);
      return `AT1-${toB64Url(b)}`;
    };

    expect(decodeAt1AttestationToken(reCrcAt1((b) => { b[14] += 1; }))).toBeNull(); // ELO tamper breaks Merkle root
    expect(decodeAt1AttestationToken(reCrcAt1((b) => { b[b.length - 25] ^= 0x01; }))).toBeNull(); // Sibling tamper breaks Merkle root
    expect(decodeAt1AttestationToken(reCrcAt1((b) => { b[3] = 0x00; }))).toBeNull(); // milesMask = 0 rejected
    expect(decodeAt1AttestationToken(reCrcAt1((b) => { b[36] = 8; }))).toBeNull(); // leafIndex >= (1 << proofDepth) rejected

    const flipAt1 = CANONICAL_AT1_DUEL_ATTESTATION_TOKEN.endsWith('A') ? 'B' : 'A';
    const tamperedAt1 = `${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN.slice(0, -1)}${flipAt1}`;
    expect(decodeAt1AttestationToken(tamperedAt1)).toBeNull();

    for (const [s, h] of [
      [`?at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`, ''],
      ['', `#at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`],
      [`?card=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`, ''],
      ['', `#card=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}`],
    ] as const) {
      const ctx = parseStoryCardContext(s, h);
      expect(ctx?.format).toBe('AT1');
      expect(ctx?.vcCatalogId).toBe('ATST-01');
      expect(ctx?.elo).toBe(1642);
      expect(ctx?.at1Summary?.merkleRootHex).toBe('E7B3C811CB0650D891BCDB01E62BEEDB');
    }

    const encAt1 = encodeURIComponent(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    expect(getVoxelCampUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://voxelcamp.inspiredmile.com/?at1=${encAt1}`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/#at1=${encAt1}`,
    );
    expect(getWaysongUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://waysong.inspiredmile.com/#at1=${encAt1}`,
    );
    expect(getInspiredMileCardLedgerUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://inspiredmile.com/card#at1=${encAt1}`,
    );
    expect(getBlueprintUsdzUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/usdz?token=${encAt1}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/glb?token=${encAt1}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/stl?token=${encAt1}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/3mf?token=${encAt1}`,
    );
    expect(getAttestationDiplomaSvgUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}`,
    );
    expect(getAttestationDiplomaSvgUrl(tamperedAt1)).toBeNull();
  });

  it('normalizes UTF-8 ?alias= to NFC, attaches displayName + diploma.svg &alias=, and forwards ?lang= across sister-site URLs', () => {
    // NFD decomposed "e + combining acute" and "が" (か + dakuten) normalize to NFC
    expect(normalizeCrossMileAlias('Cafe\u0301  \u304B\u3099')).toBe('Café が');
    expect(normalizeCrossMileAlias('加藤')).toBe('加藤');
    expect(normalizeCrossMileAlias('ليلى')).toBe('ليلى');
    expect(normalizeCrossMileAlias('   ')).toBeNull();

    expect(formatCallsignWithAlias('KATO', '加藤')).toBe('KATO (加藤)');
    const rp1 = decodeRp1ReplayToken(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN)!;
    expect(formatRp1CallsignsWithAlias(rp1, '加藤')).toBe('KATO (加藤) vs SORA');

    const aliasedStory = parseStoryCardContext(
      `?at1=${CANONICAL_AT1_DUEL_ATTESTATION_TOKEN}&alias=%E5%8A%A0%E8%97%A4`,
      '',
    );
    expect(aliasedStory?.displayName).toBe('加藤');
    expect(aliasedStory?.at1Summary?.displayName).toBe('加藤');

    const encAt1 = encodeURIComponent(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    expect(getAttestationDiplomaSvgUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, '加藤')).toBe(
      `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}&alias=%E5%8A%A0%E8%97%A4`,
    );

    expect(getVoxelCampUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'ja')).toBe(
      `https://voxelcamp.inspiredmile.com/?at1=${encAt1}&lang=ja`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'ja')).toBe(
      `https://chessfighter.inspiredmile.com/?lang=ja#at1=${encAt1}`,
    );
    expect(getChessFighterStoryUrl(2, CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'ar')).toBe(
      `https://chessfighter.inspiredmile.com/?lang=ar#mode=story&chapter=8&card=${encAt1}`,
    );
    expect(getWaysongUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'ko')).toBe(
      `https://waysong.inspiredmile.com/?lang=ko#at1=${encAt1}`,
    );
    expect(getInspiredMileCardLedgerUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'hi')).toBe(
      `https://inspiredmile.com/card?lang=hi#at1=${encAt1}`,
    );
    expect(getWaysongUrl(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN, 'en')).toBe(
      `https://waysong.inspiredmile.com/#at1=${encAt1}`,
    );
  });

  it('decodes CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN (SBND-01) & CANONICAL_SB1_GRAND_ARCHIVE_TOKEN (SBND-02), recovers erased SBF1 fountain droplets, and builds /ws/bundles/* keepsakes', () => {
    expect(SB1_CHEST_THEMES).toHaveLength(4);
    expect(SB1_ARCHIVE_TIERS).toHaveLength(4);
    expect(SB1_PROTO_CODES).toEqual([
      'IM1',
      'IM2',
      'WS1',
      'VC1',
      'WB1',
      'SP1',
      'MP1',
      'DM1',
      'PV1',
      'PV2',
      'TR1',
      'RP1',
      'CFS1',
      'AT1',
    ]);

    const sb1 = decodeSb1BundleToken(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN);
    expect(sb1).not.toBeNull();
    expect(sb1?.catalogId).toBe('SBND-01');
    expect(sb1?.bundleTag).toBe('SB01');
    expect(sb1?.cleanCallsign).toBe('KATO');
    expect(sb1?.entryCount).toBe(3);
    expect(sb1?.primarySq).toBe('b1');
    expect(sb1?.fountainBlockBytes).toBe(64);
    expect(sb1?.kBlocks).toBe(4);
    expect(sb1?.bundleDigestHex).toBe('E9526618BE260F37472836392935655C');
    expect(sb1?.crc32Hex).toBe('92E7EC34');
    expect(sb1?.squaresLabel).toBe('b1·c2·d4');
    expect(sb1?.protocolsLabel).toBe('IM1+WS1+MP1');

    const sb2 = decodeSb1BundleToken(CANONICAL_SB1_GRAND_ARCHIVE_TOKEN);
    expect(sb2).not.toBeNull();
    expect(sb2?.catalogId).toBe('SBND-02');
    expect(sb2?.bundleTag).toBe('SB02');
    expect(sb2?.cleanCallsign).toBe('MIRA');
    expect(sb2?.entryCount).toBe(6);
    expect(sb2?.primarySq).toBe('a3');
    expect(sb2?.fountainBlockBytes).toBe(96);
    expect(sb2?.kBlocks).toBe(13);
    expect(sb2?.bundleDigestHex).toBe('2B0FBE16D66BB54E3F6D745370858A60');
    expect(sb2?.crc32Hex).toBe('DAB64DC1');
    expect(sb2?.squaresLabel).toBe('b1·c2·a3·a2·b2·b3');
    expect(sb2?.protocolsLabel).toBe('IM1+WS1+VC1+TR1+RP1+AT1');

    // Curator Ed25519 96B seal suffix accepted; wrong seal length or CRC/manifest tamper rejected
    const toB64Url = (bytes: Uint8Array) => {
      let s = '';
      for (const b of bytes) s += String.fromCharCode(b);
      return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const sealed = decodeSb1BundleToken(
      `${CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN}.${toB64Url(new Uint8Array(96).fill(0x5a))}`,
    );
    expect(sealed?.hasCuratorSeal).toBe(true);
    expect(sealed?.curatorPubHex).toHaveLength(64);
    expect(
      decodeSb1BundleToken(`${CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN}.${toB64Url(new Uint8Array(95))}`),
    ).toBeNull();
    const flip = CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN.endsWith('A') ? 'B' : 'A';
    expect(decodeSb1BundleToken(`${CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN.slice(0, -1)}${flip}`)).toBeNull();

    // SBF1 Luby/XOR GF(2) fountain stream survives 35% burst/systematic frame erasure
    const stream = encodeSbf1FountainFrames(CANONICAL_SB1_GRAND_ARCHIVE_TOKEN, {
      blockSize: 96,
      repairFrames: 10,
    });
    expect(stream).not.toBeNull();
    const surviving = stream!.frames.filter((_, idx) => ![0, 1, 4, 7, 11, 14, 19].includes(idx));
    const recovered = decodeSbf1FountainFrames(surviving);
    expect(recovered?.valid).toBe(true);
    expect(recovered?.complete).toBe(true);
    expect(recovered?.token).toBe(CANONICAL_SB1_GRAND_ARCHIVE_TOKEN);
    expect(recovered?.bundle?.bundleDigestHex).toBe('2B0FBE16D66BB54E3F6D745370858A60');
    expect(decodeSbf1FountainFrames(stream!.frames.slice(0, 3))).toBeNull();

    const encSb1 = encodeURIComponent(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN);
    expect(getBlueprintUsdzUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/usdz?token=${encSb1}`,
    );
    expect(getBlueprintGlbUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/glb?token=${encSb1}`,
    );
    expect(getBlueprintStlUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/stl?token=${encSb1}`,
    );
    expect(getBlueprint3mfUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN)).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/3mf?token=${encSb1}`,
    );
    expect(getBundleFolioSvgUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN, '葵')).toBe(
      `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}&alias=%E8%91%B5`,
    );
    expect(getVoxelCampUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN, 'ja')).toBe(
      `https://voxelcamp.inspiredmile.com/?sb1=${encSb1}&lang=ja`,
    );
    expect(getChessFighterMonumentUrl(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN, 'ja')).toBe(
      `https://chessfighter.inspiredmile.com/?lang=ja#sb1=${encSb1}`,
    );
  });
});
