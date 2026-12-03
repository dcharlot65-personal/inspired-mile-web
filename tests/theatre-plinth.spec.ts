import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { E2E } from './e2e-env';

/**
 * `/theatre` IMP1 BLE Smart Plinth, Emulated Meta Quest 3 (`iwer`) Passthrough AR,
 * Virtual 4×4 Tabletop Plinth, 16-Locale / RTL Fallback, and 5-Device Ergonomics Suite.
 */

test.use({ serviceWorkers: 'block' });

const IWER = fileURLToPath(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url));
const IMP1_SERVICE = '494d5031-0001-4000-8000-564f59414745';
const IMP1_TX = '494d5031-0002-4000-8000-564f59414745';
const IMP1_RX = '494d5031-0003-4000-8000-564f59414745';

interface DeviceProfile {
  name: string;
  width: number;
  height: number;
  hasTouch: boolean;
}

const DEVICES: readonly DeviceProfile[] = [
  { name: 'Desktop (1920x1080)', width: 1920, height: 1080, hasTouch: false },
  { name: 'Laptop (1366x768)', width: 1366, height: 768, hasTouch: false },
  { name: 'Tablet (820x1180)', width: 820, height: 1180, hasTouch: true },
  { name: 'Phone (390x844)', width: 390, height: 844, hasTouch: true },
  { name: 'Phone Compact (375x667)', width: 375, height: 667, hasTouch: true },
  { name: 'Headset Quest 3 (1280x720)', width: 1280, height: 720, hasTouch: true },
  { name: 'Headset Vision Pro (1600x1200)', width: 1600, height: 1200, hasTouch: true },
];

/** Install a synthetic Web Bluetooth IMP1 GATT peripheral on `navigator.bluetooth`. */
async function installMockBlePlinth(page: Page) {
  await page.addInitScript(
    ({ serviceUuid, txUuid, rxUuid }) => {
      const txListeners = new Set<(ev: any) => void>();
      const rxChunks: number[][] = [];
      let rawRxBuffer = '';
      const rxFrames: any[] = [];
      let requestedFilters: any = null;

      const txChar = {
        uuid: txUuid,
        value: null as DataView | null,
        async startNotifications() {
          return txChar;
        },
        async stopNotifications() {
          return txChar;
        },
        addEventListener(type: string, fn: (ev: any) => void) {
          if (type === 'characteristicvaluechanged') txListeners.add(fn);
        },
        removeEventListener(type: string, fn: (ev: any) => void) {
          if (type === 'characteristicvaluechanged') txListeners.delete(fn);
        },
      };

      function pushRxBytes(data: BufferSource) {
        const bytes =
          data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        rxChunks.push(Array.from(bytes));
        rawRxBuffer += new TextDecoder().decode(bytes);
        let nl = rawRxBuffer.indexOf('\n');
        while (nl >= 0) {
          const line = rawRxBuffer.slice(0, nl).replace(/\r/g, '').trim();
          rawRxBuffer = rawRxBuffer.slice(nl + 1);
          if (line) {
            try {
              rxFrames.push(JSON.parse(line));
            } catch {
              rxFrames.push({ raw: line });
            }
          }
          nl = rawRxBuffer.indexOf('\n');
        }
      }

      const rxChar = {
        uuid: rxUuid,
        async writeValueWithoutResponse(data: BufferSource) {
          pushRxBytes(data);
        },
        async writeValue(data: BufferSource) {
          pushRxBytes(data);
        },
      };

      const gattDevice = {
        id: 'mock-imp1-ble-01',
        name: 'IMP1 Smart Plinth',
        gatt: {
          connected: false,
          async connect() {
            gattDevice.gatt.connected = true;
            return {
              async getPrimaryService(uuid: string) {
                if (uuid !== serviceUuid) throw new Error(`Unknown service: ${uuid}`);
                return {
                  async getCharacteristic(cUuid: string) {
                    if (cUuid === txUuid) return txChar;
                    if (cUuid === rxUuid) return rxChar;
                    throw new Error(`Unknown characteristic: ${cUuid}`);
                  },
                };
              },
            };
          },
          disconnect() {
            gattDevice.gatt.connected = false;
          },
        },
        addEventListener() {},
        removeEventListener() {},
      };

      Object.defineProperty(Navigator.prototype, 'bluetooth', {
        configurable: true,
        value: {
          async requestDevice(opts: any) {
            requestedFilters = opts;
            return gattDevice;
          },
        },
      });

      (window as any).__mockBlePlinth = {
        getRequestedFilters: () => requestedFilters,
        getRxFrames: () => [...rxFrames],
        getMaxRxChunkSize: () => rxChunks.reduce((m, c) => Math.max(m, c.length), 0),
        /** Emit UTF-8 text from Plinth -> Host split into `chunkSize`-byte BLE notifications. */
        emitTx(payload: string, chunkSize = 47) {
          const withLf = payload.endsWith('\n') ? payload : `${payload}\n`;
          const bytes = new TextEncoder().encode(withLf);
          for (let i = 0; i < bytes.length; i += chunkSize) {
            const slice = bytes.slice(i, i + chunkSize);
            const dv = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);
            txChar.value = dv;
            for (const fn of txListeners) fn({ target: { value: dv } });
          }
        },
      };
    },
    { serviceUuid: IMP1_SERVICE, txUuid: IMP1_TX, rxUuid: IMP1_RX },
  );
}

test.describe('Theatre IMP1 Smart Plinth: BLE GATT, Quest 3 WebXR & 5-Device Suite', () => {
  test('pairs synthetic BLE GATT Plinth, drives place/rotate/submit/verdict SK6812 sync, and stamps NDEF', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await installMockBlePlinth(page);

    await page.goto('/theatre?seed=11&brain=rules');
    await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');

    // Before pairing, the 3D Smart Plinth Miniature is disabled on stage
    expect(
      await page.evaluate(() => (window as any).__theatre.theatre.scene.getMeshByName('plinth-sq-a1').isEnabled()),
    ).toBe(false);

    // Pair BLE Plinth via the top control button
    await page.click('#pair-ble-plinth');
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.plinth.transport)).toBe('ble');

    const filters = await page.evaluate(() => (window as any).__mockBlePlinth.getRequestedFilters());
    expect(filters).toEqual({ filters: [{ services: [IMP1_SERVICE] }] });

    // Host must immediately send {"imp":1,"cmd":"hello"} and <= 180B chunked SK6812 LED sync
    const initialFrames = await page.evaluate(() => (window as any).__mockBlePlinth.getRxFrames());
    expect(initialFrames[0]).toEqual({ imp: 1, cmd: 'hello' });
    expect(initialFrames[1].cmd).toBe('leds');
    expect(initialFrames[1].phase).toBe('player-turn');
    expect(await page.evaluate(() => (window as any).__mockBlePlinth.getMaxRxChunkSize())).toBeLessThanOrEqual(180);

    // 3D plinth-sq-a1 is now enabled on stage
    expect(
      await page.evaluate(() => (window as any).__theatre.theatre.scene.getMeshByName('plinth-sq-a1').isEnabled()),
    ).toBe(true);

    // Emit chunked hello + place on a1 from synthetic Plinth -> Character 0 chosen
    await page.evaluate(() => {
      (window as any).__mockBlePlinth.emitTx(
        '{"imp":1,"ev":"hello","fw":"0.6.0","grid":"4x4"}\r\n{"imp":1,"ev":"place","sq":"a1","uid":"04AA11BB22","rot":0}\r\n',
        31,
      );
    });
    const firstChar = await page.evaluate(() => (window as any).__theatre.session.duel.player.characters[0]);
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.charId)).toBe(firstChar);

    // Emit Hall-stance rotate 90 on a1 -> Relic 0 toggled on
    const firstRelic = await page.evaluate(() => (window as any).__theatre.session.duel.player.relics[0]);
    await page.evaluate(() => {
      (window as any).__mockBlePlinth.emitTx('{"imp":1,"ev":"rotate","sq":"a1","rot":90}\n', 23);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.relicId)).toBe(firstRelic);

    // Fill verse and emit Hall-stance rotate 180 -> submits round & writes verdict SK6812 LED command to RX
    await page.fill('#typed-verse', 'Who dares to stand upon my stage?\nI put the question to thy rage');
    expect(await page.evaluate(() => (window as any).__theatre.session.blocked())).toBeNull();
    await page.evaluate(() => {
      (window as any).__mockBlePlinth.emitTx('{"imp":1,"ev":"rotate","sq":"a1","rot":180}\n');
    });
    await page.waitForFunction(() => (window as any).__theatre.session.phase === 'verdict');

    await expect
      .poll(async () => {
        const frames = await page.evaluate(() => (window as any).__mockBlePlinth.getRxFrames());
        return frames.some((f: any) => f.cmd === 'leds' && f.phase === 'verdict');
      })
      .toBe(true);

    const verdictLedFrame = await page.evaluate(() => {
      const frames = (window as any).__mockBlePlinth.getRxFrames();
      return frames.findLast((f: any) => f.cmd === 'leds' && f.phase === 'verdict');
    });
    const won = await page.evaluate(() => (window as any).__theatre.session.results[0].winner === 'player');
    expect(verdictLedFrame.leds).toHaveLength(16);
    expect(verdictLedFrame.leds[0]).toEqual({
      sq: 'a1',
      rgb: won ? [52, 211, 153] : [248, 113, 113],
      mode: won ? 'pulse' : 'strobe',
    });

    // Test stampSeatedCard write_ndef + Plinth ack
    const stampPromise = page.evaluate(() => {
      const p = (window as any).__theatre.plinth.stampSeatedCard('a1', 'IM1-ROMEO-VERONA-900');
      setTimeout(() => {
        (window as any).__mockBlePlinth.emitTx('{"imp":1,"ev":"ack","cmd":"write_ndef","sq":"a1","ok":true}\n');
      }, 25);
      return p;
    });
    const ack = await stampPromise;
    expect(ack).toEqual({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: 'a1', ok: true, err: undefined });

    const allRx = await page.evaluate(() => (window as any).__mockBlePlinth.getRxFrames());
    expect(allRx).toContainEqual({
      imp: 1,
      cmd: 'write_ndef',
      sq: 'a1',
      im: 'IM1-ROMEO-VERONA-900',
    });
    await expect(page.locator('#theatre-status')).toContainText('a1');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('Emulated Meta Quest 3 (iwer) + Paired IMP1 BLE Plinth in immersive-ar passthrough with zero foreign requests', async ({ page }) => {
    await page.addInitScript({ path: IWER });
    await page.addInitScript(() => {
      const { XRDevice, metaQuest3 } = (window as any).IWER;
      delete (Navigator.prototype as any).xr;
      const device = new XRDevice(metaQuest3);
      device.installRuntime();
      (window as any).__xrDevice = device;
    });
    await installMockBlePlinth(page);

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    const foreign: string[] = [];
    const ownOrigins = [E2E.webOrigin, E2E.webNoEmailOrigin];
    page.on('request', (r) => {
      const u = r.url();
      if (/^(data|blob|about):/.test(u)) return;
      if (!ownOrigins.some((o) => u === o || u.startsWith(`${o}/`))) {
        foreign.push(u);
      }
    });

    await page.goto('/theatre?seed=11&brain=rules');
    await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');

    // Clear initial page-load analytics so we measure BLE pairing + XR session + card seating strictly
    foreign.length = 0;

    // Pair IMP1 BLE Plinth and open tabletop drawer first, then enter Quest 3 passthrough AR
    await page.click('#pair-ble-plinth');
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.plinth.transport)).toBe('ble');
    await page.click('#toggle-virtual-plinth');
    await expect(page.locator('#plinth-drawer')).toBeVisible();

    await page.click('#enter-xr');
    await expect
      .poll(() => page.evaluate(() => (window as any).__theatre.theatre.mode), { timeout: 20_000 })
      .toBe('immersive-ar');

    // In Quest 3 passthrough AR: curtain, #typed, and #plinth-drawer are hidden,
    // while the 3D Stage Plinth (`plinth-sq-a1`) remains enabled & SK6812-emissive!
    await expect(page.locator('#typed')).toBeHidden();
    await expect(page.locator('#plinth-drawer')).toBeHidden();

    const xrSceneState = await page.evaluate(() => {
      const scene = (window as any).__theatre.theatre.scene;
      const curtain = scene.getMeshByName('curtain');
      const base = scene.getMeshByName('plinth-base');
      const sqA1 = scene.getMeshByName('plinth-sq-a1');
      const em = sqA1.material.emissiveColor;
      return {
        curtainEnabled: curtain.isEnabled(),
        baseEnabled: base.isEnabled(),
        sqA1Enabled: sqA1.isEnabled(),
        sqA1Pickable: sqA1.isPickable,
        emissiveSum: em.r + em.g + em.b,
      };
    });
    expect(xrSceneState.curtainEnabled).toBe(false);
    expect(xrSceneState.baseEnabled).toBe(true);
    expect(xrSceneState.sqA1Enabled).toBe(true);
    expect(xrSceneState.sqA1Pickable).toBe(true);
    expect(xrSceneState.emissiveSum).toBeGreaterThan(0.5);

    // Drive character selection via BLE `place` event on `a1` while inside Quest 3 XR
    const firstChar = await page.evaluate(() => (window as any).__theatre.session.duel.player.characters[0]);
    await page.evaluate(() => {
      (window as any).__mockBlePlinth.emitTx('{"imp":1,"ev":"place","sq":"a1","uid":"04QUEST3A1","rot":0}\n');
    });
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.charId)).toBe(firstChar);

    // Seated token marker on `a1` is now visible in XR and tile glows SK6812 Emerald
    const seatedXrState = await page.evaluate(() => {
      const scene = (window as any).__theatre.theatre.scene;
      const tokenA1 = scene.getMeshByName('plinth-token-a1');
      const sqA1 = scene.getMeshByName('plinth-sq-a1');
      return {
        tokenEnabled: tokenA1.isEnabled(),
        greenEmissive: sqA1.material.emissiveColor.g,
      };
    });
    expect(seatedXrState.tokenEnabled).toBe(true);
    expect(seatedXrState.greenEmissive).toBeGreaterThan(0.6);

    await page.evaluate(() => (window as any).__theatre.theatre.exitXR());
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.theatre.mode)).toBe('flat');

    expect(errors, errors.join('\n')).toEqual([]);
    expect(foreign, 'zero foreign network requests during BLE + Quest 3 XR play').toEqual([]);
  });

  test('Safari / visionOS fallback without WebBluetooth localizes cleanly in Arabic RTL and tints WS1 brass-gold curtain', async ({ page }) => {
    await page.addInitScript(() => {
      delete (Navigator.prototype as any).bluetooth;
      localStorage.setItem('inspired-mile-locale', 'ar');
    });

    await page.goto('/theatre?seed=11&brain=rules');
    await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Clicking Pair BLE Plinth without WebBluetooth shows localized Arabic fallback & opens 4×4 Tabletop Plinth
    await page.click('#pair-ble-plinth');
    await expect(page.locator('#plinth-drawer')).toBeVisible();
    await expect(page.locator('#plinth-status')).toContainText('Web Bluetooth');
    await expect(page.locator('#plinth-status')).toContainText('4×4');

    // Proper/technical tokens carry LTR directional isolation
    await expect(page.locator('#plinth-telemetry')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#plinth-telemetry')).toHaveAttribute('translate', 'no');
    await expect(page.locator('[data-plinth-sq="a1"] span').first()).toHaveAttribute('dir', 'ltr');

    // Seating a Waysong WS1 LP tints the Theatre curtain with Meiji brass-gold locally
    await page.click('#plinth-seat-ws1');
    await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
    const curtainColor = await page.evaluate(() => {
      const mat = (window as any).__theatre.theatre.scene.getMeshByName('curtain').material;
      return { r: mat.diffuseColor.r, g: mat.diffuseColor.g, b: mat.diffuseColor.b };
    });
    expect(curtainColor.r).toBeGreaterThan(0.32);
    expect(curtainColor.g).toBeGreaterThan(0.2);
  });

  test('scans live 6×6 CF-TAG paper cards from offscreen <canvas>.captureStream(30) getUserMedia feed with 0 foreign requests', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const foreign: string[] = [];
    const ownOrigins = [E2E.webOrigin, E2E.webNoEmailOrigin];
    page.on('request', (r) => {
      const u = r.url();
      if (/^(data|blob|about):/.test(u)) return;
      if (!ownOrigins.some((o) => u === o || u.startsWith(`${o}/`))) foreign.push(u);
    });

    await page.goto('/theatre?seed=11&brain=rules');
    await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');
    foreign.length = 0;

    // Install offscreen <canvas>.captureStream(30) getUserMedia source driven by renderSyntheticCfTagCardFrame
    await page.evaluate(async () => {
      const { renderSyntheticCfTagCardFrame } = await import('/src/lib/xr/cftag-vision.ts');
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = 640;
      srcCanvas.height = 480;
      const srcCtx = srcCanvas.getContext('2d')!;
      let cardOpts = { team: 0 as 0 | 1, pieceKind: 0, cardSlot: 0, rotationDeg: 0 as 0 | 90 | 180 | 270 };
      renderSyntheticCfTagCardFrame(srcCtx, cardOpts);
      const drawInterval = setInterval(() => {
        renderSyntheticCfTagCardFrame(srcCtx, cardOpts);
      }, 33);

      let activeStream: MediaStream | null = null;
      const md = navigator.mediaDevices ?? ({} as MediaDevices);
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          ...md,
          async getUserMedia() {
            activeStream = srcCanvas.captureStream(30);
            return activeStream;
          },
        },
      });

      (window as any).__mockCfTagStream = {
        setCard(next: { team: 0 | 1; pieceKind: number; cardSlot: number; rotationDeg: 0 | 90 | 180 | 270 }) {
          cardOpts = next;
          renderSyntheticCfTagCardFrame(srcCtx, cardOpts);
        },
        getTrackStates() {
          return activeStream ? activeStream.getTracks().map((t) => t.readyState) : [];
        },
        dispose() {
          clearInterval(drawInterval);
        },
      };
    });

    // 1. Click #scan-cftag-cam -> opens drawer, reads 0° cardSlot=0 over live <video>, chooses Character 0 (`a1`)
    await page.click('#scan-cftag-cam');
    await expect(page.locator('#plinth-drawer')).toBeVisible();
    await expect(page.locator('#scan-cftag-cam')).toHaveAttribute('aria-pressed', 'true');

    const firstChar = await page.evaluate(() => (window as any).__theatre.session.duel.player.characters[0]);
    await expect
      .poll(() => page.evaluate(() => (window as any).__theatre.session.move.charId), { timeout: 10_000 })
      .toBe(firstChar);
    await expect(page.locator('#cftag-readout')).toContainText('CF-TAG · a1 · 0° · #0');

    // 2. Rotate held paper card on live stream to 90° -> stages Relic 0
    const firstRelic = await page.evaluate(() => (window as any).__theatre.session.duel.player.relics[0]);
    await page.evaluate(() => {
      (window as any).__mockCfTagStream.setCard({ team: 0, pieceKind: 0, cardSlot: 0, rotationDeg: 90 });
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).__theatre.session.move.relicId), { timeout: 10_000 })
      .toBe(firstRelic);
    await expect(page.locator('#cftag-readout')).toContainText('90°');

    // 3. Fill verse and rotate held paper card on live stream to 180° -> submits round & reaches verdict!
    await page.fill('#typed-verse', 'Who dares to stand upon my stage?\nI put the question to thy rage');
    expect(await page.evaluate(() => (window as any).__theatre.session.blocked())).toBeNull();
    await page.evaluate(() => {
      (window as any).__mockCfTagStream.setCard({ team: 0, pieceKind: 0, cardSlot: 0, rotationDeg: 180 });
    });
    await page.waitForFunction(() => (window as any).__theatre.session.phase === 'verdict', undefined, {
      timeout: 15_000,
    });

    // 4. Stop camera -> stops all MediaStreamTracks cleanly
    await page.click('#scan-cftag-cam');
    await expect(page.locator('#scan-cftag-cam')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => (window as any).__mockCfTagStream.getTrackStates())).toEqual(['ended']);
    await page.evaluate(() => (window as any).__mockCfTagStream.dispose());

    expect(foreign, 'zero foreign network requests during live CF-TAG optical scan').toEqual([]);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('?cftag=demo opens Paper-Deck Scanner preview and synthetic paper-card buttons drive DuelSession optically', async ({ page }) => {
    await page.goto('/theatre?cftag=demo&seed=11&brain=rules');
    await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');
    await expect(page.locator('#plinth-drawer')).toBeVisible();
    await expect(page.locator('#cftag-scanner-box')).toBeVisible();
    await expect(page.locator('#cftag-readout')).toContainText('CF-TAG · a1 · 0° · #0');

    const firstChar = await page.evaluate(() => (window as any).__theatre.session.duel.player.characters[0]);
    const firstRelic = await page.evaluate(() => (window as any).__theatre.session.duel.player.relics[0]);
    const firstPotion = await page.evaluate(() => (window as any).__theatre.session.duel.player.potions[0]);

    await page.click('#cftag-synth-slot-0');
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.charId)).toBe(firstChar);

    await page.click('#cftag-synth-slot-3');
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.relicId)).toBe(firstRelic);

    // Select a1 again and turn synthetic paper card to 270° -> toggles Potion 0
    await page.click('#cftag-synth-slot-0');
    await page.click('[data-cftag-synth-rot="270"]');
    await expect.poll(() => page.evaluate(() => (window as any).__theatre.session.move.potionId)).toBe(firstPotion);
  });

  for (const device of DEVICES) {
    test(`${device.name}: /theatre?plinth=virtual&seed=11&brain=rules fits cleanly with >= 44px targets & zero errors`, async ({ browser }) => {
      test.setTimeout(90_000);
      const context = await browser.newContext({
        viewport: { width: device.width, height: device.height },
        hasTouch: device.hasTouch,
        storageState: {
          cookies: [],
          origins: [
            {
              origin: E2E.webOrigin,
              localStorage: [
                { name: 'inspired-mile-age-verified', value: 'adult' },
                { name: 'im-install-dismissed', value: '1' },
              ],
            },
          ],
        },
        serviceWorkers: 'block',
      });
      await context.route(/^https:\/\/plausible\.io\//, (route) =>
        route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }),
      );
      const page = await context.newPage();

      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.goto('/theatre?plinth=virtual&seed=11&brain=rules');
      await page.waitForFunction(() => (window as any).__theatre?.session?.phase === 'player-turn');
      await expect(page.locator('#plinth-drawer')).toBeVisible();

      // Zero horizontal overflow
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        metrics.scrollWidth,
        `${device.name}: scrollWidth (${metrics.scrollWidth}) <= innerWidth (${metrics.innerWidth})`,
      ).toBeLessThanOrEqual(metrics.innerWidth + 1);

      // Verify 3D Smart Plinth Miniature is enabled and inside the canvas frustum alongside stage panels
      const stageCheck = await page.evaluate(() => {
        const { theatre } = (window as any).__theatre;
        const scene = theatre.scene;
        scene.updateTransformMatrix(true);
        const m = scene.getTransformMatrix().m;
        const sqA1 = scene.getMeshByName('plinth-sq-a1');
        const sqD4 = scene.getMeshByName('plinth-sq-d4');
        const outOfBounds: string[] = [];
        for (const mesh of [sqA1, sqD4]) {
          mesh.computeWorldMatrix(true);
          for (const v of mesh.getBoundingInfo().boundingBox.vectorsWorld) {
            const q = v.x * m[3] + v.y * m[7] + v.z * m[11] + m[15];
            const x = (v.x * m[0] + v.y * m[4] + v.z * m[8] + m[12]) / q;
            const y = (v.x * m[1] + v.y * m[5] + v.z * m[9] + m[13]) / q;
            if (Math.abs(x) > 1 || Math.abs(y) > 1) {
              outOfBounds.push(`${mesh.name}: (${x.toFixed(2)}, ${y.toFixed(2)})`);
              break;
            }
          }
        }
        return { enabled: sqA1.isEnabled() && sqD4.isEnabled(), outOfBounds };
      });
      expect(stageCheck.enabled).toBe(true);
      expect(stageCheck.outOfBounds).toEqual([]);

      // Coarse tap/pinch targets >= 44px on touch & headset profiles
      if (device.hasTouch) {
        const checkTargets = async (selector: string) => {
          const boxes = await page.locator(selector).evaluateAll((els) =>
            els
              .filter((el) => {
                const s = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
              })
              .map((el) => {
                const r = el.getBoundingClientRect();
                return { id: el.id || el.textContent?.trim().slice(0, 20), w: r.width, h: r.height };
              }),
          );
          expect(boxes.length, `${device.name}: visible ${selector}`).toBeGreaterThan(0);
          for (const b of boxes) {
            expect(b.h, `${device.name}: ${b.id} height >= 44px`).toBeGreaterThanOrEqual(43.5);
          }
        };

        await checkTargets('#pair-ble-plinth, #scan-cftag-cam, #toggle-virtual-plinth, #restart');
        await checkTargets('#plinth-grid [data-plinth-sq]');
        await checkTargets('#plinth-seat-card, #plinth-seat-ws1, #plinth-lift-card, #plinth-stamp-ndef, [data-plinth-rot]');
        await checkTargets('#cftag-synth-slot-0, #cftag-synth-slot-3, #cftag-opt-pose, #cftag-chirp-beam, #cftag-p2p-sync, #cftag-hid-sync, #cftag-synth-rot button');
      }

      expect(errors, `${device.name} errors:\n${errors.join('\n')}`).toEqual([]);
      await context.close();
    });
  }

  test('VC1- VoxelCamp Blueprint on /theatre?vc=... and on Virtual IMP1 Plinth materializes 11-block 3D vc1-stage-prop with zero foreign requests', async ({ browser }) => {
    const sampleVc1 = 'VC1-AVYLMCAABgsLVkMABhBrwBJrYBRsgBZsYBhsgBpsYBxsYB5sYCBsYBBtYBJtYIQ';
    const foreign: string[] = [];
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      hasTouch: true,
      storageState: { cookies: [], origins: [] },
      serviceWorkers: 'block',
    });
    const ownOrigins = [E2E.webOrigin, E2E.webNoEmailOrigin];
    await context.route(
      (url) => !ownOrigins.some((o) => url.href === o || url.href.startsWith(`${o}/`)),
      async (route) => {
        if (!/^(data|blob|about):/.test(route.request().url())) {
          foreign.push(route.request().url());
        }
        await route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
      },
    );
    const page = await context.newPage();

    // 1. Direct URL arrival (/theatre?vc=VC1-...) materializes 11-block 3D Kruzhok Stage Prop immediately
    await page.goto(`/theatre?vc=${encodeURIComponent(sampleVc1)}&seed=11`);
    await page.waitForFunction(() => Boolean((window as any).__theatre?.session));

    const urlProp = await page.evaluate(() => ({
      info: (window as any).__theatreVc1Prop,
      hasNode: Boolean((window as any).__theatre.theatre.scene.getTransformNodeByName('vc1-stage-prop')),
      hasVoxel0: Boolean((window as any).__theatre.theatre.scene.getMeshByName('vc1-voxel-0')),
      hasVoxel10: Boolean((window as any).__theatre.theatre.scene.getMeshByName('vc1-voxel-10')),
    }));
    expect(urlProp.info).toEqual({
      active: true,
      protocol: 'VC1',
      catalogId: 'VC-06',
      renderedBlocks: 11,
      bondCount: 0,
    });
    expect(urlProp.hasNode).toBe(true);
    expect(urlProp.hasVoxel0).toBe(true);
    expect(urlProp.hasVoxel10).toBe(true);

    // 2. Virtual IMP1 Plinth arrival (/theatre?plinth=virtual) starts with 0 blocks, places VC1 -> 11 blocks, lifts -> 0 blocks
    await page.goto('/theatre?plinth=virtual&seed=11');
    await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
    expect(await page.evaluate(() => (window as any).__theatreVc1Prop)).toEqual({
      active: false,
      protocol: null,
      catalogId: null,
      renderedBlocks: 0,
      bondCount: 0,
    });

    await page.evaluate(async (tok) => {
      await (window as any).__theatre.plinth.injectLine(
        JSON.stringify({ imp: 1, ev: 'place', sq: 'd2', im: tok, rot: 0 }),
      );
    }, sampleVc1);

    await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
    await expect(page.locator('#plinth-resonance-code')).toContainText('VC1 · VC-06 · Meister Polymath · 1/12');
    expect(await page.evaluate(() => (window as any).__theatreVc1Prop)).toEqual({
      active: true,
      protocol: 'VC1',
      catalogId: 'VC-06',
      renderedBlocks: 11,
      bondCount: 0,
    });
    const d2Led = await page.evaluate(() => (window as any).__theatre.plinth.snapshot().squares.d2.led);
    expect(d2Led).toEqual({ sq: 'd2', rgb: [14, 165, 233], mode: 'breathe' });

    // Lifting the card disposes all voxel meshes cleanly
    await page.evaluate(async () => {
      await (window as any).__theatre.plinth.injectLine(JSON.stringify({ imp: 1, ev: 'lift', sq: 'd2' }));
    });
    const afterLift = await page.evaluate(() => ({
      info: (window as any).__theatreVc1Prop,
      hasNode: Boolean((window as any).__theatre.theatre.scene.getTransformNodeByName('vc1-stage-prop')),
      hasVoxel0: Boolean((window as any).__theatre.theatre.scene.getMeshByName('vc1-voxel-0')),
    }));
    expect(afterLift).toEqual({
      info: { active: false, protocol: null, catalogId: null, renderedBlocks: 0, bondCount: 0 },
      hasNode: false,
      hasVoxel0: false,
    });

    // 3. Direct URL arrival (/theatre?wb1=WB1-AQkOUgqTCpQK0grVCxMLFA1VCOML) renders 9 molecular cells & >= 6 covalent bond struts
    const sampleWb1 = 'WB1-AQkOUgqTCpQK0grVCxMLFA1VCOML';
    await page.goto(`/theatre?wb1=${encodeURIComponent(sampleWb1)}&seed=11`);
    await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
    const wb1State = await page.evaluate(() => ({
      info: (window as any).__theatreVc1Prop,
      hasVoxel8: Boolean((window as any).__theatre.theatre.scene.getMeshByName('vc1-voxel-8')),
      hasBond0: Boolean((window as any).__theatre.theatre.scene.getMeshByName('vc1-bond-0')),
    }));
    expect(wb1State.info.active).toBe(true);
    expect(wb1State.info.protocol).toBe('WB1');
    expect(wb1State.info.renderedBlocks).toBe(9);
    expect(wb1State.info.bondCount).toBeGreaterThanOrEqual(6);
    expect(wb1State.hasVoxel8).toBe(true);
    expect(wb1State.hasBond0).toBe(true);
    expect(foreign).toEqual([]);
    await context.close();
  });
});
