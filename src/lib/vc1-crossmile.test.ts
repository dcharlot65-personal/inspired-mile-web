import { describe, expect, it, vi } from 'vitest';
import {
  CANONICAL_VCP01_TOKEN,
  VOXELCAMP_BIOMES,
  VOXELCAMP_MATERIAL_NAMES,
  decodeDigiCardSummary,
  decodeVoxelCampVc1Token,
  getActiveDigiCardToken,
  getChessFighterMonumentUrl,
  getEffectiveVc1RenderOps,
  getInspiredMileCardLedgerUrl,
  getVc1MaterialSpec,
  getVoxelCampUrl,
  getWaysongUrl,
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
});
