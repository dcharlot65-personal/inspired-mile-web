import { describe, expect, it } from 'vitest';
import {
  CANONICAL_AT1_DUEL_ATTESTATION_TOKEN,
  CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN,
  CANONICAL_CFS1_OFFER_TOKEN,
  CANONICAL_DM1_SHOWCASE_TOKEN,
  CANONICAL_MP1_WETLAB_TOKEN,
  CANONICAL_PV1_PASSPORT_TOKEN,
  CANONICAL_PV2_CONVOY_COMPACT_TOKEN,
  CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN,
  CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN,
  CANONICAL_TR1_FINAL_FOUR_TOKEN,
  decodeWaysongLpToken,
  parseStoryCardContext,
} from '../story-mode';
import { starterDeck } from '../verse/duel';
import { DuelSession } from '../verse/session';
import type { Action } from './theatre';
import {
  IMP1_BLE_RX_WRITE_UUID,
  IMP1_BLE_SERVICE_UUID,
  IMP1_BLE_TX_NOTIFY_UUID,
  IMP1_MAX_BLE_CHUNK_BYTES,
  IMP1_SQUARES,
  Imp1LineAssembler,
  Imp1PlinthController,
  SK6812_COLORS,
  chunkUtf8Line,
  computeImp1HallDial,
  detectLite3dTier,
  detectPhygitalCapabilities,
  parseImp1Event,
  synthesizeHallAdcPair,
} from './imp1-plinth';

const SAMPLE_WS1 = 'WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEE';

async function makeSession(seed = 11): Promise<DuelSession> {
  const s = new DuelSession({
    seed,
    lang: 'en',
    deck: starterDeck([]),
    difficulty: 'player',
    useModel: false,
  });
  await s.beginRound();
  return s;
}

describe('IMP1 wire protocol framing & BLE 180B chunk reassembly', () => {
  it('reassembles chunked <= 180B UTF-8 BLE GATT notifications across boundaries and strips CR', () => {
    const assembler = new Imp1LineAssembler();
    const frame1 = JSON.stringify({
      imp: 1,
      ev: 'hello',
      fw: '0.6.0',
      board: 'esp32s3_imp1_plinth',
      grid: '4x4',
    });
    const frame2 = JSON.stringify({
      imp: 1,
      ev: 'place',
      sq: 'a1',
      uid: '04A1B2C3D4E580',
      im: 'IM1-SOVEREIGN-ROMEO-001-' + 'X'.repeat(160),
      rot: 0,
    });
    const combined = new TextEncoder().encode(`${frame1}\r\n${frame2}\r\n`);
    expect(combined.byteLength).toBeGreaterThan(IMP1_MAX_BLE_CHUNK_BYTES);

    const received: string[] = [];
    for (let offset = 0; offset < combined.length; offset += 67) {
      received.push(...assembler.pushBytes(combined.subarray(offset, offset + 67)));
    }
    expect(received).toEqual([frame1, frame2]);
  });

  it('bounds the line buffer to 2048 bytes and recovers cleanly on the next newline', () => {
    const assembler = new Imp1LineAssembler(2048);
    const oversized = `{"imp":1,"ev":"place","pad":"${'A'.repeat(2400)}"}\n{"imp":1,"ev":"lift","sq":"b2"}\n`;
    const lines = assembler.pushText(oversized);
    expect(lines).toEqual(['{"imp":1,"ev":"lift","sq":"b2"}']);
  });

  it('chunks outbound JSON-Lines into <= 180-byte UTF-8 packets ending in LF', () => {
    const longCmd = JSON.stringify({
      imp: 1,
      cmd: 'leds',
      leds: IMP1_SQUARES.map((sq) => ({ sq, rgb: [232, 180, 32], mode: 'solid' })),
    });
    const chunks = chunkUtf8Line(longCmd);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) {
      expect(c.byteLength).toBeLessThanOrEqual(IMP1_MAX_BLE_CHUNK_BYTES);
    }
    const joined = new TextDecoder().decode(
      chunks.reduce((acc, c) => {
        const next = new Uint8Array(acc.length + c.length);
        next.set(acc, 0);
        next.set(c, acc.length);
        return next;
      }, new Uint8Array(0)),
    );
    expect(joined).toBe(`${longCmd}\n`);
  });

  it('parses hello, place, rotate, lift, and write_ndef ack events accurately', () => {
    expect(parseImp1Event('{"imp":1,"ev":"hello","fw":"0.6.0","grid":"4x4"}')).toEqual({
      imp: 1,
      ev: 'hello',
      fw: '0.6.0',
      board: undefined,
      grid: '4x4',
    });
    expect(parseImp1Event('{"imp":1,"ev":"place","sq":"B1","uid":"04CAFE","im":"IM1-ABCD1234","rot":90}')).toEqual({
      imp: 1,
      ev: 'place',
      sq: 'b1',
      uid: '04CAFE',
      im: 'IM1-ABCD1234',
      cardId: undefined,
      rot: 90,
    });
    expect(parseImp1Event('{"imp":1,"ev":"rotate","sq":"a1","rot":270}')).toEqual({
      imp: 1,
      ev: 'rotate',
      sq: 'a1',
      rot: 270,
      uid: undefined,
    });
    expect(parseImp1Event('{"imp":1,"ev":"lift","sq":"d1"}')).toEqual({
      imp: 1,
      ev: 'lift',
      sq: 'd1',
      uid: undefined,
    });
    expect(parseImp1Event('{"imp":1,"ev":"ack","cmd":"write_ndef","sq":"a1","ok":true}')).toEqual({
      imp: 1,
      ev: 'ack',
      cmd: 'write_ndef',
      sq: 'a1',
      ok: true,
      err: undefined,
    });
    expect(parseImp1Event('not json')).toBeNull();
    expect(parseImp1Event('{"imp":1,"ev":"place","sq":"z9"}')).toBeNull();
  });
});

describe('IMP1 Duel Controller: square mapping, Hall stances, SK6812 LEDs & write_ndef', () => {
  it('maps a1..c1 characters, d1/a2 relic, b2 potion, WS1 LP resonance, and 0/90/270/180 stances', async () => {
    const session = await makeSession(11);
    const actions: Action[] = [];

    const act = async (a: Action) => {
      actions.push(a);
      if (a.type === 'character') session.chooseCharacter(a.id);
      else if (a.type === 'item') session.toggleItem(a.id);
      else if (a.type === 'submit') await session.submit();
      else if (a.type === 'next') await session.next();
    };

    const plinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: act,
    });
    plinth.activateVirtualSync();

    // Initial player-turn LED state: a1..c1 ready gold solid, d1/a2 cyan breathe, b2 violet breathe
    let snap = plinth.snapshot();
    expect(snap.squares.a1.led).toEqual({ sq: 'a1', rgb: SK6812_COLORS.gold, mode: 'solid' });
    expect(snap.squares.d1.led).toEqual({ sq: 'd1', rgb: SK6812_COLORS.cyan, mode: 'breathe' });
    expect(snap.squares.b2.led).toEqual({ sq: 'b2', rgb: SK6812_COLORS.violet, mode: 'breathe' });

    // Place on b1 -> selects character[1]
    await plinth.tapSquare('b1');
    expect(session.move.charId).toBe(session.duel.player.characters[1]);
    snap = plinth.snapshot();
    expect(snap.squares.b1.led).toEqual({ sq: 'b1', rgb: SK6812_COLORS.emerald, mode: 'pulse' });
    expect(snap.squares.a1.led).toEqual({ sq: 'a1', rgb: SK6812_COLORS.gold, mode: 'solid' });

    // Place on d1 -> stages relic[0]; lift on d1 -> removes relic[0]
    const relicId = session.duel.player.relics[0];
    await plinth.tapSquare('d1');
    expect(session.move.relicId).toBe(relicId);
    expect(plinth.snapshot().squares.d1.led).toEqual({ sq: 'd1', rgb: SK6812_COLORS.emerald, mode: 'pulse' });
    await plinth.liftSquare('d1');
    expect(session.move.relicId).toBeUndefined();

    // Place on b2 -> stages potion[0]; lift on b2 -> removes potion[0]
    const potionId = session.duel.player.potions[0];
    await plinth.tapSquare('b2');
    expect(session.move.potionId).toBe(potionId);
    expect(plinth.snapshot().squares.b2.led).toEqual({ sq: 'b2', rgb: SK6812_COLORS.violet, mode: 'pulse' });
    await plinth.liftSquare('b2');
    expect(session.move.potionId).toBeUndefined();

    // Place WS1 LP token on c2 -> decodes Waysong LP locally with Meiji brass-gold resonance
    await plinth.tapSquare('c2', { im: SAMPLE_WS1 });
    snap = plinth.snapshot();
    expect(snap.resonance.kind).toBe('ws1');
    expect(snap.resonance.ws1?.transitLabel).toBe('Meiji Survey Steam-Coupe');
    expect(snap.resonance.ws1?.score).toBe(3420);
    expect(snap.squares.c2.led).toEqual({ sq: 'c2', rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' });

    // Rotate 90 on occupied b1 -> toggles relic[0]
    await plinth.rotateSquare('b1', 90);
    expect(session.move.relicId).toBe(relicId);

    // Rotate 270 on occupied b1 -> toggles potion[0]
    await plinth.rotateSquare('b1', 270);
    expect(session.move.potionId).toBe(potionId);
    expect(plinth.snapshot().squares.b1.led).toEqual({ sq: 'b1', rgb: SK6812_COLORS.violet, mode: 'pulse' });

    // Rotate 0 on occupied b1 -> Guard stance (gold solid)
    await plinth.rotateSquare('b1', 0);
    expect(plinth.snapshot().squares.b1.led).toEqual({ sq: 'b1', rgb: SK6812_COLORS.gold, mode: 'solid' });

    // Rotate 180 while verse is empty (blocked) -> triggers mic
    await plinth.rotateSquare('b1', 180);
    expect(actions.at(-1)).toEqual({ type: 'mic' });

    // Fill a valid verse, then rotate 180 -> triggers submit -> phase becomes verdict
    session.setVerse('Who dares to stand upon my stage?\nI put the question to thy rage');
    expect(session.blocked()).toBeNull();
    await plinth.rotateSquare('b1', 180);
    expect(session.phase).toBe('verdict');
    await plinth.syncFromSession(session);

    // Verdict LED ring reflects round winner (emerald pulse vs crimson strobe)
    snap = plinth.snapshot();
    const wonRound = session.results[0].winner === 'player';
    expect(snap.squares.a1.led).toEqual({
      sq: 'a1',
      rgb: wonRound ? SK6812_COLORS.emerald : SK6812_COLORS.crimson,
      mode: wonRound ? 'pulse' : 'strobe',
    });

    // Rotate 180 during verdict -> triggers next round; spent b1 character is dim [45,38,32]
    await plinth.rotateSquare('b1', 180);
    expect(session.phase).toBe('player-turn');
    expect(session.roundIndex).toBe(1);
    await plinth.syncFromSession(session);
    expect(plinth.snapshot().squares.b1.led).toEqual({ sq: 'b1', rgb: SK6812_COLORS.spentDim, mode: 'solid' });
  });

  it('connects over synthetic BLE GATT, sends hello, reassembles chunked TX frames, writes chunked RX LEDs, and stamps NDEF', async () => {
    const session = await makeSession(11);
    const rxWrites: Uint8Array[] = [];
    const txListeners = new Set<(ev: any) => void>();

    const txChar = {
      value: null as DataView | null,
      startNotifications: async () => {},
      addEventListener: (_type: string, fn: (ev: any) => void) => txListeners.add(fn),
      removeEventListener: (_type: string, fn: (ev: any) => void) => txListeners.delete(fn),
    };
    const rxChar = {
      writeValueWithoutResponse: async (data: BufferSource) => {
        const view =
          data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        expect(view.byteLength).toBeLessThanOrEqual(IMP1_MAX_BLE_CHUNK_BYTES);
        rxWrites.push(view.slice());
      },
    };

    let requestedOptions: unknown = null;
    const mockBluetooth = {
      requestDevice: async (opts: unknown) => {
        requestedOptions = opts;
        return {
          name: 'IMP1-Plinth-01',
          gatt: {
            connect: async () => ({
              getPrimaryService: async (uuid: string) => {
                expect(uuid).toBe(IMP1_BLE_SERVICE_UUID);
                return {
                  getCharacteristic: async (cUuid: string) => {
                    if (cUuid === IMP1_BLE_TX_NOTIFY_UUID) return txChar;
                    if (cUuid === IMP1_BLE_RX_WRITE_UUID) return rxChar;
                    throw new Error(`Unexpected characteristic ${cUuid}`);
                  },
                };
              },
            }),
          },
        };
      },
    };

    const plinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: async (a) => {
        if (a.type === 'character') session.chooseCharacter(a.id);
      },
    });

    const connected = await plinth.connectBle(mockBluetooth);
    expect(connected).toBe(true);
    expect(requestedOptions).toEqual({ filters: [{ services: [IMP1_BLE_SERVICE_UUID] }] });

    const decodeRxLines = () => {
      const total = rxWrites.reduce((n, b) => n + b.length, 0);
      const merged = new Uint8Array(total);
      let off = 0;
      for (const b of rxWrites) {
        merged.set(b, off);
        off += b.length;
      }
      return new TextDecoder()
        .decode(merged)
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l));
    };

    const initialSent = decodeRxLines();
    expect(initialSent[0]).toEqual({ imp: 1, cmd: 'hello' });
    expect(initialSent[1].cmd).toBe('leds');

    // Emit chunked TX notification (split mid-JSON) for hello + place on a1
    const notifyStream = new TextEncoder().encode(
      '{"imp":1,"ev":"hello","fw":"0.6.0","grid":"4x4"}\n{"imp":1,"ev":"place","sq":"a1","uid":"04AA11","rot":0}\n',
    );
    for (let i = 0; i < notifyStream.length; i += 29) {
      const slice = notifyStream.slice(i, i + 29);
      const dv = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);
      txChar.value = dv;
      for (const fn of txListeners) fn({ target: { value: dv } });
    }
    await new Promise((r) => setTimeout(r, 10));
    expect(session.move.charId).toBe(session.duel.player.characters[0]);

    // Stamp NDEF onto a1 and emit ack over TX notify
    const ackPromise = plinth.stampSeatedCard('a1', 'IM1-ROMEO-BLE-777');
    await new Promise((r) => setTimeout(r, 5));
    const afterStamp = decodeRxLines();
    expect(afterStamp.at(-1)).toEqual({
      imp: 1,
      cmd: 'write_ndef',
      sq: 'a1',
      im: 'IM1-ROMEO-BLE-777',
    });

    const ackBytes = new TextEncoder().encode('{"imp":1,"ev":"ack","cmd":"write_ndef","sq":"a1","ok":true}\n');
    const ackDv = new DataView(ackBytes.buffer, ackBytes.byteOffset, ackBytes.byteLength);
    for (const fn of txListeners) fn({ target: { value: ackDv } });

    const ack = await ackPromise;
    expect(ack).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'a1', ok: true, err: undefined });
  });

  it('connects over WebSerial USB-CDC (115200 8N1, 0x303a), decodes IM2/WS1 offline, and drives 3D tile interactions', async () => {
    const wsDecoded = decodeWaysongLpToken(SAMPLE_WS1);
    expect(wsDecoded?.transitLabel).toBe('Meiji Survey Steam-Coupe');
    expect(parseStoryCardContext(`?card=${SAMPLE_WS1}`)?.format).toBe('WS1');

    const session = await makeSession(11);
    const serialWrites: string[] = [];
    let pushSerialChunk: ((chunk: Uint8Array) => void) | null = null;

    const readable = new ReadableStream<Uint8Array>({
      start(controller) {
        pushSerialChunk = (chunk) => controller.enqueue(chunk);
      },
    });
    const writable = new WritableStream<Uint8Array>({
      write(chunk) {
        serialWrites.push(new TextDecoder().decode(chunk));
      },
    });

    let requestedUsbFilter: unknown = null;
    let openedSerialConfig: unknown = null;
    const mockSerial = {
      requestPort: async (opts: unknown) => {
        requestedUsbFilter = opts;
        return {
          open: async (cfg: unknown) => {
            openedSerialConfig = cfg;
          },
          readable,
          writable,
          close: async () => {},
        };
      },
    };

    const plinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: async (a) => {
        if (a.type === 'character') session.chooseCharacter(a.id);
        else if (a.type === 'item') session.toggleItem(a.id);
      },
    });

    expect(await plinth.connectUsb(mockSerial)).toBe(true);
    expect(requestedUsbFilter).toEqual({ filters: [{ usbVendorId: 0x303a }] });
    expect(openedSerialConfig).toEqual({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: 'none' });
    expect(JSON.parse(serialWrites[0].trim())).toEqual({ imp: 1, cmd: 'hello' });

    // Build an IM2 token explicitly naming the 3rd character in hand (`characters[2]`)
    const thirdChar = session.duel.player.characters[2];
    const im2Payload = btoa(JSON.stringify({ uid: 'CARD-03', card_id: thirdChar, elo: 1420, w: 4 }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const im2Token = `IM2-${im2Payload}.sig_ed25519_placeholder`;

    pushSerialChunk!(
      new TextEncoder().encode(`{"imp":1,"ev":"place","sq":"a1","im":"${im2Token}","rot":0}\n`),
    );
    await new Promise((r) => setTimeout(r, 15));
    expect(session.move.charId).toBe(thirdChar);
    expect(plinth.snapshot().resonance.kind).toBe('im');

    // Test 3D stage plinth direct square interaction on a2 (stages relic, second tap lifts it)
    const relicId = session.duel.player.relics[0];
    await plinth.interact3DSquare('a2');
    expect(session.move.relicId).toBe(relicId);
    await plinth.interact3DSquare('a2');
    expect(session.move.relicId).toBeUndefined();

    // Check opponent-writing & judging LED ring states
    session.phase = 'opponent-writing';
    await plinth.syncFromSession(session);
    expect(plinth.snapshot().squares.d4.led).toEqual({ sq: 'd4', rgb: SK6812_COLORS.purple, mode: 'breathe' });

    session.phase = 'judging';
    await plinth.syncFromSession(session);
    expect(plinth.snapshot().squares.d4.led).toEqual({ sq: 'd4', rgb: SK6812_COLORS.gold, mode: 'pulse' });

    await plinth.disconnect();
    expect(plinth.active).toBe(false);
  });

  it('activates Kruzhok Cobalt-Cyan vc1 resonance and SK6812 breathe LEDs when a VC1- token is seated on the IMP1 plinth', async () => {
    const vcToken = 'VC1-AVYLMCAABgsLVkMABhBrwBJrYBRsgBZsYBhsgBpsYBxsYB5sYCBsYBBtYBJtYIQ';
    const session = await makeSession(11);
    const plinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: async () => {},
    });
    plinth.activateVirtualSync();
    await plinth.injectLine(JSON.stringify({ imp: 1, ev: 'place', sq: 'd2', im: vcToken, rot: 0 }));

    const snap = plinth.snapshot();
    expect(snap.resonance.kind).toBe('vc1');
    expect(snap.resonance.vc1?.catalogId).toBe('VC-06');
    expect(snap.resonance.vc1?.sovereignRank).toBe('Meister Polymath');
    expect(snap.squares.d2.led).toEqual({
      sq: 'd2',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    await plinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'c3', mp: CANONICAL_MP1_WETLAB_TOKEN, rot: 0 }),
    );
    const mpSnap = plinth.snapshot();
    expect(mpSnap.resonance.kind).toBe('vc1');
    expect(mpSnap.resonance.mp1?.catalogId).toBe('MP-MIRL');
    expect(mpSnap.resonance.mp1?.categoryName).toBe('WetLab');
    expect(mpSnap.squares.c3.led).toEqual({
      sq: 'c3',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    const dmPlinth = new Imp1PlinthController({
      getSession: () => session,
      onAction: async () => {},
    });
    dmPlinth.setUrlCrossMileToken(CANONICAL_DM1_SHOWCASE_TOKEN);
    dmPlinth.activateVirtualSync();
    const dmSnap = dmPlinth.snapshot();
    expect(dmSnap.firmware).toBe('0.7.6-virtual');
    expect(dmSnap.resonance.kind).toBe('vc1');
    expect(dmSnap.resonance.dm1?.catalogId).toBe('DM-5MIL');
    expect(dmSnap.squares.c3.led).toEqual({ sq: 'c3', rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' });
    expect(dmSnap.squares.b4.led).toEqual({ sq: 'b4', rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' });
    expect(dmSnap.squares.d4.led).toEqual({ sq: 'd4', rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' });
    expect(dmSnap.squares.c2.led).toEqual({ sq: 'c2', rgb: SK6812_COLORS.off, mode: 'off' });

    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'd3', pv: CANONICAL_PV1_PASSPORT_TOKEN, rot: 0 }),
    );
    const pvSnap = dmPlinth.snapshot();
    expect(pvSnap.resonance.kind).toBe('vc1');
    expect(pvSnap.resonance.pv1?.catalogId).toBe('PV-VOYG');
    expect(pvSnap.resonance.pv1?.slotCount).toBe(6);
    expect(pvSnap.squares.d3.led).toEqual({
      sq: 'd3',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    // Seat PV2 Multi-Player Guild Convoy Charter -> lights convoy member squares (c2 SORA WS1 brass, a3 MIRA VC1 cyan) + supports PV2 write_ndef & opt_pose / opt_pose_ack calibration sync
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'd2', pv2: CANONICAL_PV2_CONVOY_COMPACT_TOKEN, rot: 0 }),
    );
    const pv2Snap = dmPlinth.snapshot();
    expect(pv2Snap.resonance.kind).toBe('vc1');
    expect(pv2Snap.resonance.pv2?.catalogId).toBe('PV2-VG01');
    expect(pv2Snap.resonance.pv2?.memberCount).toBe(3);
    expect(pv2Snap.squares.d2.led).toEqual({
      sq: 'd2',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });
    expect(pv2Snap.squares.c2.led).toEqual({
      sq: 'c2',
      rgb: SK6812_COLORS.meijiBrass,
      mode: 'breathe',
    });
    expect(pv2Snap.squares.a3.led).toEqual({
      sq: 'a3',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    const ndefAck = await dmPlinth.stampSeatedCard('c4', CANONICAL_PV2_CONVOY_COMPACT_TOKEN);
    expect(ndefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'c4', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.c4.im).toBe(CANONICAL_PV2_CONVOY_COMPACT_TOKEN);

    expect(dmPlinth.snapshot().opticalPose).toEqual({
      calibrated: false,
      yawDeg: 0,
      tagsCount: 0,
      acked: false,
    });
    const poseAck = await dmPlinth.calibrateOpticalPose(27.5, 3);
    expect(poseAck).toEqual({
      imp: 1,
      ev: 'opt_pose_ack',
      yawDeg: 27.5,
      tagsCount: 3,
      ok: true,
      err: undefined,
    });
    expect(dmPlinth.snapshot().opticalPose).toEqual({
      calibrated: true,
      yawDeg: 27.5,
      tagsCount: 3,
      acked: true,
    });
    const optPoseTx = dmPlinth
      .snapshot()
      .telemetry.find((t) => t.dir === 'tx' && t.line.includes('"cmd":"opt_pose"'));
    expect(optPoseTx).toBeDefined();
    expect(JSON.parse(optPoseTx!.line)).toEqual({
      imp: 1,
      cmd: 'opt_pose',
      yaw_deg: 27.5,
      tags: 3,
    });

    // Seat TR1 Tournament Bracket -> lights entrant seed squares (c2 SORA WS1 brass, a3 MIRA VC1 cyan, d4 CHEM WB1 cyan) + beams CF-CHIRP acoustic token (chirp_tx / chirp_ack, fw 0.7.3)
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'd3', tr1: CANONICAL_TR1_FINAL_FOUR_TOKEN, rot: 0 }),
    );
    const tr1Snap = dmPlinth.snapshot();
    expect(tr1Snap.resonance.kind).toBe('vc1');
    expect(tr1Snap.resonance.tr1?.catalogId).toBe('TR1-CF44');
    expect(tr1Snap.resonance.tr1?.entrantCount).toBe(4);
    expect(tr1Snap.resonance.tr1?.championCallsign).toBe('KATO');
    expect(tr1Snap.squares.d3.led).toEqual({
      sq: 'd3',
      rgb: SK6812_COLORS.gold,
      mode: 'pulse',
    });
    expect(tr1Snap.squares.c2.led).toEqual({
      sq: 'c2',
      rgb: SK6812_COLORS.meijiBrass,
      mode: 'breathe',
    });
    expect(tr1Snap.squares.a3.led).toEqual({
      sq: 'a3',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });
    expect(tr1Snap.squares.d4.led).toEqual({
      sq: 'd4',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    const tr1NdefAck = await dmPlinth.stampSeatedCard('b4', CANONICAL_TR1_FINAL_FOUR_TOKEN);
    expect(tr1NdefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'b4', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.b4.im).toBe(CANONICAL_TR1_FINAL_FOUR_TOKEN);

    const chirpAck = await dmPlinth.beamAcousticChirp(CANONICAL_TR1_FINAL_FOUR_TOKEN, 'audible-harp');
    expect(chirpAck).toEqual({
      imp: 1,
      ev: 'chirp_ack',
      ok: true,
      fw: '0.7.6',
      profile: 'audible-harp',
      token: CANONICAL_TR1_FINAL_FOUR_TOKEN,
      frames: Math.ceil(CANONICAL_TR1_FINAL_FOUR_TOKEN.length / 16),
      err: undefined,
    });
    expect(dmPlinth.snapshot().acousticChirp).toEqual({
      beamed: true,
      profile: 'audible-harp',
      token: CANONICAL_TR1_FINAL_FOUR_TOKEN,
      frames: Math.ceil(CANONICAL_TR1_FINAL_FOUR_TOKEN.length / 16),
      acked: true,
    });
    const chirpTx = dmPlinth
      .snapshot()
      .telemetry.find((t) => t.dir === 'tx' && t.line.includes('"cmd":"chirp_tx"'));
    expect(chirpTx).toBeDefined();
    expect(JSON.parse(chirpTx!.line)).toEqual({
      imp: 1,
      cmd: 'chirp_tx',
      profile: 'audible-harp',
      token: CANONICAL_TR1_FINAL_FOUR_TOKEN,
    });

    // Seat RP1 Replay Cartridge & CFS1 Air-Gap Signal -> lights actor square c2 (SORA WS1 brass), stamps RP1 & CFS1 NDEF, and runs syncPeerPlinth (p2p_sync / p2p_ack, fw 0.7.4)
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'a4', rp1: CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN, rot: 0 }),
    );
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'b3', cfs1: CANONICAL_CFS1_OFFER_TOKEN, rot: 0 }),
    );
    const rp1Snap = dmPlinth.snapshot();
    expect(rp1Snap.resonance.kind).toBe('vc1');
    expect(rp1Snap.resonance.rp1?.catalogId).toBe('RP1-CF44');
    expect(rp1Snap.resonance.rp1?.totalFrames).toBe(720);
    expect(rp1Snap.resonance.cfs1?.callsign).toBe('KATO');
    expect(rp1Snap.squares.a4.led).toEqual({
      sq: 'a4',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'pulse',
    });
    expect(rp1Snap.squares.b3.led).toEqual({
      sq: 'b3',
      rgb: SK6812_COLORS.emerald,
      mode: 'breathe',
    });
    expect(rp1Snap.squares.c2.led).toEqual({
      sq: 'c2',
      rgb: SK6812_COLORS.meijiBrass,
      mode: 'breathe',
    });

    const rp1NdefAck = await dmPlinth.stampSeatedCard('c3', CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);
    expect(rp1NdefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'c3', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.c3.im).toBe(CANONICAL_RP1_DUEL_CARTRIDGE_TOKEN);

    const cfs1NdefAck = await dmPlinth.stampSeatedCard('b3', CANONICAL_CFS1_OFFER_TOKEN);
    expect(cfs1NdefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'b3', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.b3.im).toBe(CANONICAL_CFS1_OFFER_TOKEN);

    const p2pAck = await dmPlinth.syncPeerPlinth('KATO', 720, 420);
    expect(p2pAck).toEqual({
      imp: 1,
      ev: 'p2p_ack',
      ok: true,
      fw: '0.7.6',
      peer: 'KATO',
      frame: 720,
      rttUs: 420,
      err: undefined,
    });
    expect(dmPlinth.snapshot().peerSync).toEqual({
      synced: true,
      peer: 'KATO',
      frame: 720,
      rttUs: 420,
      acked: true,
    });
    const p2pTx = dmPlinth
      .snapshot()
      .telemetry.find((t) => t.dir === 'tx' && t.line.includes('"cmd":"p2p_sync"'));
    expect(p2pTx).toBeDefined();
    expect(JSON.parse(p2pTx!.line)).toEqual({
      imp: 1,
      cmd: 'p2p_sync',
      peer: 'KATO',
      frame: 720,
      rtt_us: 420,
    });

    // Seat AT1 Sovereign Merkle Attestation (ATST-02, sq=a3) -> lights attested square a3 (gold pulse), stamps AT1 NDEF, and runs 120 Hz Gamepad / WebMIDI hid_pad -> hid_ack sync (fw 0.7.5-virtual)
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'd4', at1: CANONICAL_AT1_PENTATHLON_ATTESTATION_TOKEN, rot: 0 }),
    );
    const at1Snap = dmPlinth.snapshot();
    expect(at1Snap.resonance.kind).toBe('vc1');
    expect(at1Snap.resonance.at1?.catalogId).toBe('ATST-02');
    expect(at1Snap.resonance.at1?.sq).toBe('a3');
    expect(at1Snap.squares.d4.led).toEqual({
      sq: 'd4',
      rgb: SK6812_COLORS.gold,
      mode: 'pulse',
    });
    expect(at1Snap.squares.a3.led).toEqual({
      sq: 'a3',
      rgb: SK6812_COLORS.gold,
      mode: 'pulse',
    });

    const at1NdefAck = await dmPlinth.stampSeatedCard('d4', CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    expect(at1NdefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'd4', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.d4.im).toBe(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);

    const hidAck = await dmPlinth.syncHidTurntablePad();
    expect(hidAck).toEqual({
      imp: 1,
      ev: 'hid_ack',
      ok: true,
      p1: 40,
      p2: 128,
      jog: 90,
      rot: 90,
      tick_hz: 120,
      fw: '0.7.6-virtual',
      err: undefined,
    });
    expect(dmPlinth.snapshot().hidPad).toEqual({
      synced: true,
      p1: 40,
      p2: 128,
      jog: 90,
      bpm: 120,
      rot: 90,
      tickHz: 120,
      acked: true,
    });
    const hidTx = dmPlinth
      .snapshot()
      .telemetry.find((t) => t.dir === 'tx' && t.line.includes('"cmd":"hid_pad"'));
    expect(hidTx).toBeDefined();
    expect(JSON.parse(hidTx!.line)).toEqual({
      imp: 1,
      cmd: 'hid_pad',
      p1: 40,
      p2: 128,
      jog: 90,
      bpm: 120,
    });

    const padAck = await dmPlinth.ingestGamepadCue({
      axes: [-0.5, 0],
      buttons: [{ pressed: false }, { pressed: false }, { pressed: true }, { pressed: false }],
    });
    expect(padAck).toMatchObject({
      ev: 'hid_ack',
      ok: true,
      p1: 64,
      p2: 128,
      jog: 270,
      rot: 270,
      tick_hz: 120,
      fw: '0.7.6-virtual',
    });

    const midiAck = await dmPlinth.ingestMidiCue([0x90, 61, 100]);
    expect(midiAck).toMatchObject({
      ev: 'hid_ack',
      ok: true,
      p1: 61,
      p2: 200,
      jog: 90,
      rot: 90,
      tick_hz: 120,
      fw: '0.7.6-virtual',
    });
    expect(await dmPlinth.ingestMidiCue([0x80, 61, 0])).toBeNull();

    // Seat SB1 Season Bundle (SBND-01: IM1@b1, WS1@c2, MP1@d4) -> lights all bundled relic bays, stamps SB1 NDEF, and runs IMP1 v0.7.6 0.1° Dual-Hall hall_dial -> dial_ack
    await dmPlinth.liftSquare('d4');
    await dmPlinth.injectLine(
      JSON.stringify({ imp: 1, ev: 'place', sq: 'c4', sb1: CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN, rot: 0 }),
    );
    const sb1Snap = dmPlinth.snapshot();
    expect(sb1Snap.resonance.kind).toBe('vc1');
    expect(sb1Snap.resonance.sb1?.catalogId).toBe('SBND-01');
    expect(sb1Snap.squares.c4.led).toEqual({
      sq: 'c4',
      rgb: SK6812_COLORS.gold,
      mode: 'pulse',
    });
    expect(sb1Snap.squares.c2.led).toEqual({
      sq: 'c2',
      rgb: SK6812_COLORS.meijiBrass,
      mode: 'breathe',
    });
    expect(sb1Snap.squares.d4.led).toEqual({
      sq: 'd4',
      rgb: SK6812_COLORS.kruzhokCyan,
      mode: 'breathe',
    });

    const sb1NdefAck = await dmPlinth.stampSeatedCard('c4', CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN);
    expect(sb1NdefAck).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'c4', ok: true, err: undefined });
    expect(dmPlinth.snapshot().squares.c4.im).toBe(CANONICAL_SB1_CAPSULE_BUNDLE_TOKEN);

    expect(synthesizeHallAdcPair(137.5, 1130)).toEqual({
      targetDeg: 137.5,
      radius: 1130,
      sinAdc: 2812,
      cosAdc: 1215,
    });
    expect(computeImp1HallDial(2812, 1215)).toMatchObject({
      sinAdc: 2812,
      cosAdc: 1215,
      mag: 1130,
      magnetPresent: true,
      deciDeg: 1375,
      deg: 137.5,
      rot: 180,
    });

    const dialAck = await dmPlinth.dialHallAngle(1375, 'b1', 48);
    expect(dialAck).toEqual({
      imp: 1,
      ev: 'dial_ack',
      ok: true,
      sq: 'b1',
      deci_deg: 1375,
      deg: 137.5,
      rot: 180,
      mag: 1130,
      vel_dps: 48,
      fw: '0.7.6-virtual',
      err: undefined,
    });
    expect(dmPlinth.snapshot().hallDial).toEqual({
      dialed: true,
      sq: 'b1',
      deciDeg: 1375,
      deg: 137.5,
      rot: 180,
      sinAdc: 2812,
      cosAdc: 1215,
      mag: 1130,
      velDps: 48,
      acked: true,
    });
    const dialTx = dmPlinth
      .snapshot()
      .telemetry.find((t) => t.dir === 'tx' && t.line.includes('"cmd":"hall_dial"'));
    expect(dialTx).toBeDefined();
    expect(JSON.parse(dialTx!.line)).toEqual({
      imp: 1,
      cmd: 'hall_dial',
      sq: 'b1',
      deci_deg: 1375,
      sin_adc: 2812,
      cos_adc: 1215,
      vel_dps: 48,
    });
  });

  it('detects iOS/iPadOS/visionOS WebKit & Firefox peripheral restrictions vs Android/Desktop Chromium and clamps Save-Data / <=4GB Lite 3D tier', () => {
    const iosSafari = detectPhygitalCapabilities({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      bluetooth: undefined,
      serial: undefined,
      hid: undefined,
      xr: undefined,
      mediaDevices: { getUserMedia: () => Promise.resolve() },
      audioContextAvailable: true,
      rtcAvailable: true,
      deviceMemory: undefined,
      saveData: false,
    });
    expect(iosSafari.browserProfile).toBe('ios-webkit');
    expect(iosSafari.isWebKitRestricted).toBe(true);
    expect(iosSafari.blockedTransports).toEqual(['BLE', 'USB', 'WebHID']);
    expect(iosSafari.supportedTransports).toEqual(
      expect.arrayContaining([
        'SUN NFC URL Tap',
        'Scan CF-TAG Camera',
        'CF-CHIRP Audio',
        'P2P Sync',
        '4×4 Virtual Plinth',
      ]),
    );
    expect(iosSafari.lite3d.lite).toBe(false);

    // iPadOS 13+ desktop UA (Macintosh + maxTouchPoints > 1)
    const ipadSafari = detectPhygitalCapabilities({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
      maxTouchPoints: 5,
      bluetooth: undefined,
      serial: undefined,
      hid: undefined,
    });
    expect(ipadSafari.browserProfile).toBe('ios-webkit');
    expect(ipadSafari.isWebKitRestricted).toBe(true);

    // Apple Vision Pro visionOS WebKit
    const visionPro = detectPhygitalCapabilities({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/2.0 Safari/605.1.15 visionOS/2.0',
      bluetooth: undefined,
      serial: undefined,
      hid: undefined,
      xr: {},
    });
    expect(visionPro.browserProfile).toBe('visionos-webkit');
    expect(visionPro.webXr).toBe(true);
    expect(visionPro.blockedTransports).toEqual(['BLE', 'USB', 'WebHID']);

    // Firefox desktop
    const firefox = detectPhygitalCapabilities({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:135.0) Gecko/20100101 Firefox/135.0',
      bluetooth: undefined,
      serial: undefined,
      hid: undefined,
    });
    expect(firefox.browserProfile).toBe('firefox');
    expect(firefox.isWebKitRestricted).toBe(false);
    expect(firefox.blockedTransports).toEqual(['BLE', 'USB', 'WebHID']);

    // Android Chromium with low RAM (deviceMemory = 3 GB) & Save-Data
    const androidLite = detectPhygitalCapabilities({
      userAgent:
        'Mozilla/5.0 (Linux; Android 15; Pixel 8a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36',
      bluetooth: {},
      serial: {},
      hid: {},
      deviceMemory: 3,
      saveData: false,
    });
    expect(androidLite.browserProfile).toBe('android-chromium');
    expect(androidLite.blockedTransports).toEqual([]);
    expect(androidLite.supportedTransports).toEqual(
      expect.arrayContaining(['BLE', 'USB', 'WebHID']),
    );
    expect(androidLite.lite3d).toMatchObject({
      lite: true,
      reason: 'low-memory',
      deviceMemoryGb: 3,
      maxPixelRatio: 1,
      maxParticles: 24,
      shadowMapSize: 512,
    });

    expect(detectLite3dTier({ saveData: true, deviceMemory: 8 })).toMatchObject({
      lite: true,
      reason: 'save-data',
      maxPixelRatio: 1,
    });
    expect(detectLite3dTier({ search: '?lite=1', deviceMemory: 16 })).toMatchObject({
      lite: true,
      reason: 'url-lite',
      maxPixelRatio: 1,
    });
    expect(detectLite3dTier({ saveData: false, deviceMemory: 8, search: '' })).toMatchObject({
      lite: false,
      reason: 'none',
      maxPixelRatio: 2,
      maxParticles: 128,
      shadowMapSize: 1024,
    });

    // UTF-8 urlDisplayName propagates into AT1 / TR1 / RP1 resonance
    const aliasPlinth = new Imp1PlinthController({
      getSession: () => undefined,
      onAction: () => {},
    });
    aliasPlinth.setUrlCrossMileToken(CANONICAL_AT1_DUEL_ATTESTATION_TOKEN);
    aliasPlinth.setUrlDisplayName('加藤');
    expect(aliasPlinth.snapshot().resonance.displayName).toBe('加藤');
    expect(aliasPlinth.snapshot().resonance.at1?.displayName).toBe('加藤');
  });
});
