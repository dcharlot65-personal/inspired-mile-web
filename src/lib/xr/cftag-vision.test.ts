import { describe, expect, it } from 'vitest';
import { starterDeck } from '../verse/duel';
import { DuelSession } from '../verse/session';
import type { Action } from './theatre';
import { Imp1PlinthController } from './imp1-plinth';
import {
  CF_PIECES,
  type CfRotationDeg,
  CfTagOpticalScanner,
  computeCfTagChecksum,
  decodeCfTag,
  decodeCfTagFromImageData,
  encodeCfTag,
  mapCfTagToImp1Square,
  renderSyntheticCfTagCardPixels,
  rotateCfTagGrid,
} from './cftag-vision';

const ROTATIONS: readonly CfRotationDeg[] = [0, 90, 180, 270];

describe('Canonical 6×6 CF-TAG codec, 768-case round-trip & Bradley-Roth pixel detector', () => {
  it('round-trips all 768 combinations (2 teams × 6 pieceKinds × 16 cardSlots × 4 rotations) bit-for-bit', () => {
    let count = 0;
    for (const team of [0, 1] as const) {
      for (let pieceKind = 0; pieceKind < CF_PIECES.length; pieceKind++) {
        for (let cardSlot = 0; cardSlot < 16; cardSlot++) {
          const base = encodeCfTag(team, pieceKind, cardSlot);
          expect(base).toHaveLength(6);
          // Outer ring has 20 dark cells = 1; finder corners (0,3,12,15) = (1,0,0,0)
          expect(base[1][1]).toBe(1);
          expect(base[1][4]).toBe(0);
          expect(base[4][1]).toBe(0);
          expect(base[4][4]).toBe(0);

          for (const rot of ROTATIONS) {
            const rotated = rotateCfTagGrid(base, rot);
            const decoded = decodeCfTag(rotated);
            expect(decoded).not.toBeNull();
            expect(decoded!.team).toBe(team);
            expect(decoded!.pieceKind).toBe(pieceKind);
            expect(decoded!.cardSlot).toBe(cardSlot);
            expect(decoded!.rotationDeg).toBe(rot);
            expect(decoded!.checksum).toBe(computeCfTagChecksum(team, pieceKind, cardSlot));
            expect(decoded!.checksumOk).toBe(true);
            count++;
          }
        }
      }
    }
    expect(count).toBe(768);
  });

  it('rejects corrupted outer borders, ambiguous finder corners, and bad checksums', () => {
    const valid = encodeCfTag(0, 2, 4);
    const brokenBorder = valid.map((r) => [...r]);
    brokenBorder[0][3] = 0;
    expect(decodeCfTag(brokenBorder)).toBeNull();

    const extraCorner = valid.map((r) => [...r]);
    extraCorner[4][4] = 1;
    expect(decodeCfTag(extraCorner)).toBeNull();

    const badChecksum = valid.map((r) => [...r]);
    badChecksum[3][3] ^= 1; // flips k=10 checksum MSB
    expect(decodeCfTag(badChecksum)).toBeNull();
  });

  it('decodes synthetic paper card RGBA pixel frames across 0°, 90°, 180°, and 270° stances', () => {
    const samples: Array<{ team: 0 | 1; pieceKind: number; cardSlot: number; rot: CfRotationDeg }> = [
      { team: 0, pieceKind: 0, cardSlot: 0, rot: 0 },
      { team: 0, pieceKind: 1, cardSlot: 1, rot: 90 },
      { team: 1, pieceKind: 5, cardSlot: 3, rot: 180 },
      { team: 1, pieceKind: 4, cardSlot: 4, rot: 270 },
      { team: 0, pieceKind: 3, cardSlot: 5, rot: 270 },
    ];

    for (const s of samples) {
      const img = renderSyntheticCfTagCardPixels(320, 220, {
        team: s.team,
        pieceKind: s.pieceKind,
        cardSlot: s.cardSlot,
        rotationDeg: s.rot,
      });
      const hit = decodeCfTagFromImageData(img);
      expect(hit).not.toBeNull();
      expect(hit!.team).toBe(s.team);
      expect(hit!.pieceKind).toBe(s.pieceKind);
      expect(hit!.cardSlot).toBe(s.cardSlot);
      expect(hit!.rotationDeg).toBe(s.rot);
      expect(hit!.bbox.width).toBeGreaterThan(50);
      expect(hit!.bbox.height).toBeGreaterThan(50);
    }
  });

  it('maps cardSlot 0..5 and fallback slots >= 6 onto exact IMP1 Plinth squares', () => {
    expect(mapCfTagToImp1Square(0, 4)).toBe('a1');
    expect(mapCfTagToImp1Square(1, 4)).toBe('b1');
    expect(mapCfTagToImp1Square(2, 4)).toBe('c1');
    expect(mapCfTagToImp1Square(3, 0)).toBe('d1');
    expect(mapCfTagToImp1Square(4, 0)).toBe('c2');
    expect(mapCfTagToImp1Square(5, 0)).toBe('b2');

    // Fallback by pieceKind when cardSlot >= 6
    expect(mapCfTagToImp1Square(6, 0)).toBe('a1');
    expect(mapCfTagToImp1Square(7, 1)).toBe('b1');
    expect(mapCfTagToImp1Square(8, 2)).toBe('c1');
    expect(mapCfTagToImp1Square(9, 5)).toBe('d1');
    expect(mapCfTagToImp1Square(10, 4)).toBe('c2');
    expect(mapCfTagToImp1Square(11, 3)).toBe('b2');
  });

  it('enforces 2-frame stability debounce in CfTagOpticalScanner and drives DuelSession via Imp1PlinthController', async () => {
    const session = new DuelSession({
      seed: 11,
      lang: 'en',
      deck: starterDeck([]),
      difficulty: 'player',
      useModel: false,
    });
    await session.beginRound();

    const actions: Action[] = [];
    const plinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: async (a) => {
        actions.push(a);
        if (a.type === 'character') session.chooseCharacter(a.id);
        else if (a.type === 'item') session.toggleItem(a.id);
        else if (a.type === 'submit') await session.submit();
        else if (a.type === 'next') await session.next();
      },
    });

    const scanner = new CfTagOpticalScanner({ plinth, stabilityFrames: 2 });

    const frame0Deg = renderSyntheticCfTagCardPixels(320, 220, {
      team: 0,
      pieceKind: 0,
      cardSlot: 0,
      rotationDeg: 0,
    });

    // Single frame alone does NOT commit (debounce requires >= 2 consecutive matching frames)
    const r1 = await scanner.scanImageData(frame0Deg);
    expect(r1.hit?.cardSlot).toBe(0);
    expect(r1.committed).toBeNull();
    expect(session.move.charId).toBe('');

    // Second consecutive matching frame commits `place` on `a1` -> selects Character 0!
    const r2 = await scanner.scanImageData(frame0Deg);
    expect(r2.committed?.event).toBe('place');
    expect(r2.committed?.sq).toBe('a1');
    expect(session.move.charId).toBe(session.duel.player.characters[0]);

    // Third identical frame does not re-emit duplicate `place`
    const r3 = await scanner.scanImageData(frame0Deg);
    expect(r3.committed).toBeNull();

    // Rotate card in front of camera to 90°: 1st frame debounced, 2nd frame emits `rotate` 90 -> stages Relic!
    const frame90Deg = renderSyntheticCfTagCardPixels(320, 220, {
      team: 0,
      pieceKind: 0,
      cardSlot: 0,
      rotationDeg: 90,
    });
    expect((await scanner.scanImageData(frame90Deg)).committed).toBeNull();
    const rot90 = await scanner.scanImageData(frame90Deg);
    expect(rot90.committed?.event).toBe('rotate');
    expect(session.move.relicId).toBe(session.duel.player.relics[0]);

    // Fill verse, rotate card to 180° for 2 frames -> submits round -> verdict!
    session.setVerse('Who dares to stand upon my stage?\nI put the question to thy rage');
    const frame180Deg = renderSyntheticCfTagCardPixels(320, 220, {
      team: 0,
      pieceKind: 0,
      cardSlot: 0,
      rotationDeg: 180,
    });
    await scanner.scanImageData(frame180Deg);
    const rot180 = await scanner.scanImageData(frame180Deg);
    expect(rot180.committed?.event).toBe('rotate');
    expect(session.phase).toBe('verdict');

    // Scanning cardSlot=4 seats Waysong resonance on c2
    const frameWs = renderSyntheticCfTagCardPixels(320, 220, {
      team: 0,
      pieceKind: 4,
      cardSlot: 4,
      rotationDeg: 0,
    });
    await scanner.scanImageData(frameWs);
    await scanner.scanImageData(frameWs);
    expect(plinth.snapshot().resonance.kind).toBe('ws1');
  });
});
