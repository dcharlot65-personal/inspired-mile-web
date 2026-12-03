import { test, expect, type Page } from '@playwright/test';
import { E2E } from './e2e-env';

/**
 * 5-Device & Headset Ergonomics + Spatial XR `/vr` Cross-Mile Resonance Suite.
 *
 * Audits `/`, `/story?card=WS1-...`, and `/vr` (`#tale=lute&seed=42`, `?card=WS1-...`,
 * and interactive stage-motif pills) across Desktop, Laptop, Tablet, Phone, and
 * WebXR Headset (Quest 3 & Vision Pro) viewports, plus COPPA pre-age-gate zero
 * foreign-request safety, 16-locale RTL proper-name isolation, and `/llms.txt` +
 * `/.well-known/mcp.json` discovery manifests.
 */

test.use({ serviceWorkers: 'block' });

const SAMPLE_WS1 = 'WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEE';
const SAMPLE_VC1 = 'VC1-AVYLMCAABgsLVkMABhBrwBJrYBRsgBZsYBhsgBpsYBxsYB5sYCBsYBBtYBJtYIQ';
const SAMPLE_WB1 = 'WB1-AQkOUgqTCpQK0grVCxMLFA1VCOML';
const SAMPLE_SP1 = 'SP1-AQMBA2QDAGQCAWMBCmQBzrU2pg';
const SAMPLE_MP1 = 'MP1-AQ-5XGGtACfdBDgBEgAMBAYAQ1ZNSVJM40qyPw';
const SAMPLE_DM1 =
  'DM1-AQAFADVNSUwAQ1ZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEVIFdCMS1BUWtPVWdxVENwUUswZ3JWQ3hNTEZBMVZDT01MCh9XUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFPSpNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHcvHlNQMS1BUU1CQTJRREFHUUNBV01CQ21RQnpyVTJwZ0kJxcc';
const SAMPLE_PV1 =
  'PV1-AT9QH-CqFQCA08gBVk9ZRwBCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQEfAFdTMS1BUmtnQUdRTlhBQXdEQ29vSGs1Qk9tUTRLRUUCQwBWQzEtQVZZTE1DQUFCZ3NMVmtNQUJoQnJ3QkpyWUJSc2dCWnNZQmhzZ0Jwc1lCeHNZQjVzWUNCc1lCQnRZQkp0WUlRAyAAV0IxLUFRa09VZ3FUQ3BRSzBnclZDeE1MRkExVkNPTUwEHgBTUDEtQVFNQkEyUURBR1FDQVdNQkNtUUJ6clUycGcFKgBNUDEtQVEtNVhHR3RBQ2ZkQkRnQkVnQU1CQVlBUTFaTlNWSk00MHF5UHdNlWu-';
const SAMPLE_PV2 =
  'PV2-AQMAH3DOIABk0cgBVkcwMRYSJiABS0FUT0IASU0xLUppRFBCSkRodUFFQUFBRUFCd0FBQUFJR0JRQURBQUlBQ1FBQkFOQTVBQUNzQUFBQW1rc2NmVE9BN3hKLTlRHJkI5PBbfv1WU09SQR8AV1MxLUFSa2dBR1FOWEFBd0RDb29IazVCT21RNEtFRW_SURGT3_o4-E1JUkFDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVFnYkDbhEpJNNu0NPfX80Tq3w8ucg';
const SAMPLE_TR1 =
  'TR1-AQQAH4AxFwAY0sgBQ0Y0NDQ0RkNqBioAAUtBVE9ABkIASU0xLUppRFBCSkRodUFFQUFBRUFCd0FBQUFJR0JRQURBQUlBQ1FBQkFOQTVBQUNzQUFBQW1rc2NmVE9BN3hKLTlRFlNPUkEsBh8AV1MxLUFSa2dBR1FOWEFBd0RDb29IazVCT21RNEtFRThNSVJBHQZDAFZDMS1BVllMTUNBQUJnc0xWa01BQmhCcndCSnJZQlJzZ0Jac1lCaHNnQnBzWUJ4c1lCNXNZQ0JzWUJCdFlCSnRZSVEvQ0hFTQQGIABXQjEtQVFrT1VncVRDcFFLMGdyVkN4TUxGQTFWQ09NTAADMRLUoQEQoGgGAAECI5ajwgIQ4AQHAAACMhiq8QMQAMQJAEAnjcyFFYYiNcDGpQ';
const SAMPLE_RP1 =
  'RP1-AQJ4H6rxAxAAxAkAWaIhAsphqj9DRjQ0kNLIAdACDAAOAAIDAUtBVE9CAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05URZTT1JBHwBXUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFPAAIBC0BGIA3BIAgKAIoADIDSghBA4BEMgUwEEsABAg8BIQgUAZ4AEYCKIBGB2oAGT32lbYAtr4ij7Oj';
const SAMPLE_AT1 =
  'AT1-AWABH1MxQ0ZLQVRPQAZqBg4AEACA1yUAWaIhAsphqj8I08gBAgBCAEAnjcyFFYYiGT32lbYAtr5JTTEtSmlEUEJKRGh1QUVBQUFFQUJ3QUFBQUlHQlFBREFBSUFDUUFCQU5BNUFBQ3NBQUFBbWtzY2ZUT0E3eEotOVGRnqnOrE-w8CAbMHYEIaCCjPrDUIMmWRsprtycbd2cnVm4z1aD56nXPZ0nGILHT_fns8gRywZQ2JG82wHmK-7b-R9Nmg';
const SAMPLE_SB1 =
  'SB1-ASABH1NCMDFLQVRPqvEDEIDXJQBZoiECymGqP7zTyAFAAAQAAAFCAElNMS1KaURQQkpEaHVBRUFBQUVBQndBQUFBSUdCUUFEQUFJQUNRQUJBTkE1QUFDc0FBQUFta3NjZlRPQTd4Si05UQIWHwBXUzEtQVJrZ0FHUU5YQUF3RENvb0hrNUJPbVE0S0VFBi8qAE1QMS1BUS01WEdHdEFDZmRCRGdCRWdBTUJBWUFRMVpOU1ZKTTQwcXlQd-lSZhi-Jg83Ryg2OSk1ZVw07OeS';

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

async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label}: document scrollWidth (${metrics.scrollWidth}) must fit innerWidth (${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function expectMinTargetHeight(page: Page, selector: string, minPx: number, label: string): Promise<void> {
  const heights = await page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      })
      .map((el) => ({
        text: (el.textContent ?? '').trim().slice(0, 32),
        height: el.getBoundingClientRect().height,
      })),
  );
  expect(heights.length, `${label}: expected visible elements for ${selector}`).toBeGreaterThan(0);
  for (const h of heights) {
    expect(h.height, `${label}: "${h.text}" (${selector}) height >= ${minPx}px`).toBeGreaterThanOrEqual(minPx - 0.5);
  }
}

test.describe('5-Device & Headset Cross-Mile Ergonomics + Spatial VR Resonance', () => {
  for (const device of DEVICES) {
    test(`${device.name}: /, /story?card=WS1, and /vr Cross-Mile resonance fit cleanly with ergonomic targets`, async ({ browser }) => {
      test.setTimeout(360_000);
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
      // Block external calls so tests stay 100% deterministic & fast
      await context.route(/^https:\/\/(plausible\.io|chessfighter\.inspiredmile\.com)\//, (route) => route.abort());
      const page = await context.newPage();

      // 1. Home page with bound WS1 Vinyl LP + opened Spoken Sanctuary agent drawer
      await page.goto(`/?card=${SAMPLE_WS1}`);
      await expect(page.locator('#sonnet-crossmile-banner')).toBeVisible();
      await expect(page.locator('[data-crossmile-banner-summary]')).toContainText('WS1 · Meiji Survey Steam-Coupe');
      await expect(page.locator('[data-crossmile-row]')).toBeVisible();

      // Open Spoken Sanctuary agent drawer and verify code overflow containment + /developers link
      await page.locator('#spoken-sanctuary details summary').click();
      const agentCode = page.locator('.spoken-agent-bar code');
      await expect(agentCode).toBeVisible();
      const codeBox = await agentCode.boundingBox();
      expect(codeBox!.width, `${device.name}: .spoken-agent-bar code fits viewport`).toBeLessThanOrEqual(device.width);
      await expect(page.locator('.spoken-agent-bar a[href="https://inspiredmile.com/developers"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, `${device.name} /?card=WS1`);

      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#sonnet-crossmile-banner a', 44, `${device.name} home banner pills`);
        await expectMinTargetHeight(page, '[data-crossmile-row] a', 40, `${device.name} crossmile shelf links`);
        await expectMinTargetHeight(page, '.spoken-agent-bar button, .spoken-agent-bar a', 44, `${device.name} agent bar actions`);
      }

      // 2. Story Mode with bound WS1 Vinyl LP (#road-resonance-card)
      await page.goto(`/story?card=${SAMPLE_WS1}`);
      await expect(page.locator('#road-resonance-card')).toBeVisible();
      await expect(page.locator('#road-stat-transit')).toHaveText('Meiji Survey Steam-Coupe');
      await expect(page.locator('#road-stat-score')).toHaveText('3420');
      const encWs1 = encodeURIComponent(SAMPLE_WS1);
      await expect(page.locator('#ws-link-usdz')).toBeVisible();
      await expect(page.locator('#ws-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#ws-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encWs1}`,
      );
      expect(
        await page.locator('#ws-link-usdz > :first-child').evaluate((el) => el.tagName),
      ).toBe('IMG');
      await expect(page.locator('#ws-link-glb')).toBeVisible();
      await expect(page.locator('#ws-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encWs1}`,
      );
      await expect(page.locator('#ws-link-stl')).toBeVisible();
      await expect(page.locator('#ws-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encWs1}`,
      );
      await expect(page.locator('#ws-link-3mf')).toBeVisible();
      await expect(page.locator('#ws-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encWs1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?card=WS1`);

      if (device.hasTouch) {
        await expectMinTargetHeight(
          page,
          '#road-waysong-link, #ws-link-usdz, #ws-link-glb, #ws-link-stl, #ws-link-3mf, #road-ledger-link',
          44,
          `${device.name} story road links`,
        );
        await expectMinTargetHeight(page, '.encounter-card', 44, `${device.name} story encounter cards`);
      }

      // 3. Spatial /vr Gallery: #tale=lute&seed=42 and ?ws=WS1-...
      await page.goto('/vr#tale=lute&seed=42');
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText('[lute] · seed 42');
      await expect(page.locator('#vr-link-theatre')).toHaveAttribute('href', '/theatre#tale=lute&seed=42');
      await expect(page.locator('#vr-link-story')).toHaveAttribute('href', '/story#tale=lute&seed=42');
      await expect(page.locator('#vr-link-usdz')).toBeHidden();
      await expect(page.locator('#vr-link-glb')).toBeHidden();
      await expect(page.locator('#vr-link-stl')).toBeHidden();
      await expect(page.locator('#vr-link-3mf')).toBeHidden();
      await expect(page.locator('#vr-link-waysong')).toHaveAttribute('href', 'https://waysong.inspiredmile.com/#tale=lute&seed=42');
      await expect(page.locator('#vr-link-ledger')).toHaveAttribute('href', 'https://inspiredmile.com/card#tale=lute&seed=42');
      await expect(page.locator('[data-vr-motif="lute"]')).toHaveAttribute('aria-pressed', 'true');

      const luteSnapshot = await page.evaluate(() => (window as any).__vrEngine?.getStageLightingSnapshot?.() ?? null);
      if (luteSnapshot) {
        expect(luteSnapshot.motif).toBe('lute');
        expect(luteSnapshot.ringEmissive[1]).toBeGreaterThan(0.75);
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr#tale=lute&seed=42`);

      await page.goto(`/vr?ws=${SAMPLE_WS1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toContainText('WS1 · Meiji Survey Steam-Coupe · 1.00 mi · 3420 pts');
      await expect(page.locator('#vr-link-story')).toHaveAttribute('href', `/story?card=${encWs1}`);
      await expect(page.locator('#vr-link-usdz')).toBeVisible();
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encWs1}`,
      );
      await expect(page.locator('#vr-link-glb')).toBeVisible();
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encWs1}`,
      );
      await expect(page.locator('#vr-link-stl')).toBeVisible();
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encWs1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toBeVisible();
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encWs1}`,
      );
      await expect(page.locator('#vr-link-waysong')).toHaveAttribute('href', `https://waysong.inspiredmile.com/#ws=${encWs1}`);
      await expect(page.locator('#vr-link-ledger')).toHaveAttribute('href', `https://inspiredmile.com/card#ws=${encWs1}`);

      const ws1Snapshot = await page.evaluate(() => (window as any).__vrEngine?.getStageLightingSnapshot?.() ?? null);
      if (ws1Snapshot) {
        expect(ws1Snapshot.motif).toBe('ws1');
        expect(ws1Snapshot.ringEmissive[0]).toBeGreaterThan(0.8);
      }

      // Tap quick stage-motif pill ('tempest') and confirm immediate stage resonance shift
      await page.locator('[data-vr-motif="tempest"]').click();
      await expect(page.locator('[data-vr-motif="tempest"]')).toHaveAttribute('aria-pressed', 'true');
      const tempestSnapshot = await page.evaluate(() => (window as any).__vrEngine?.getStageLightingSnapshot?.() ?? null);
      if (tempestSnapshot) {
        expect(tempestSnapshot.motif).toBe('tempest');
        expect(tempestSnapshot.ringEmissive[2]).toBeGreaterThan(0.85);
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?card=WS1`);

      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr banner pills`);
        await expectMinTargetHeight(page, '[data-vr-motif], #reset-camera-btn', 44, `${device.name} vr controls & motif pills`);
      }

      // 4. Fourth-Mile VoxelCamp VC1 Mastery & Blueprint carry across /?vc=, /story?vc=, and /vr?vc=
      const encVc1 = encodeURIComponent(SAMPLE_VC1);
      await page.goto(`/?vc=${SAMPLE_VC1}`);
      await expect(page.locator('#sonnet-crossmile-banner')).toBeVisible();
      await expect(page.locator('[data-crossmile-banner-summary]')).toHaveText(
        'VC1 · VC-06 · Meister Polymath · 1/12',
      );
      await expect(page.locator('[data-crossmile-link-story]')).toHaveAttribute('href', `/story?vc=${encVc1}`);
      await expect(page.locator('[data-crossmile-link-voxelcamp]')).toBeVisible();
      await expect(page.locator('[data-crossmile-link-voxelcamp]')).toHaveAttribute(
        'href',
        `https://voxelcamp.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#banner-link-chessfighter')).toBeVisible();
      await expect(page.locator('#banner-link-chessfighter')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('[data-crossmile-link-waysong]')).toHaveAttribute(
        'href',
        `https://waysong.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('[data-crossmile-link-ledger]')).toHaveAttribute(
        'href',
        `https://inspiredmile.com/card#vc=${encVc1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /?vc=VC1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#sonnet-crossmile-banner a', 44, `${device.name} home vc1 banner pills`);
      }

      await page.goto(`/story?vc=${SAMPLE_VC1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-rank')).toHaveText('Meister Polymath');
      await expect(page.locator('#vc-stat-expedition')).toContainText('VC-06');
      await expect(page.locator('#vc-stat-mastery')).toHaveText('1/12');
      await expect(page.locator('#vc-stat-viva')).toContainText('Viva');
      await expect(page.locator('#vc-voxelcamp-link')).toHaveAttribute(
        'href',
        `https://voxelcamp.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vc-link-chessfighter')).toBeVisible();
      await expect(page.locator('#vc-link-chessfighter')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vc-link-usdz')).toBeVisible();
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encVc1}`,
      );
      expect(
        await page.locator('#vc-link-usdz > :first-child').evaluate((el) => el.tagName),
      ).toBe('IMG');
      await expect(page.locator('#vc-link-glb')).toBeVisible();
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encVc1}`,
      );
      await expect(page.locator('#vc-link-stl')).toBeVisible();
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encVc1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toBeVisible();
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encVc1}`,
      );
      const vc3mfBox = await page.locator('#vc-link-3mf').boundingBox();
      expect(vc3mfBox?.width ?? 0).toBeGreaterThanOrEqual(43.5);
      expect(vc3mfBox?.height ?? 0).toBeGreaterThanOrEqual(43.5);
      await expect(page.locator('#vc-waysong-link')).toHaveAttribute(
        'href',
        `https://waysong.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vc-ledger-link')).toHaveAttribute(
        'href',
        `https://inspiredmile.com/card#vc=${encVc1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?vc=VC1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(
          page,
          '#vc-voxelcamp-link, #vc-link-chessfighter, #vc-link-usdz, #vc-link-glb, #vc-link-stl, #vc-link-3mf, #vc-waysong-link, #vc-ledger-link',
          44,
          `${device.name} story vc1 links`,
        );
      }

      await page.goto(`/vr?vc=${SAMPLE_VC1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText('VC1 · VC-06 · Meister Polymath · 1/12');
      await expect(page.locator('#vr-link-story')).toHaveAttribute('href', `/story?vc=${encVc1}`);
      await expect(page.locator('#vr-link-theatre')).toHaveAttribute('href', `/theatre?vc=${encVc1}`);
      await expect(page.locator('#vr-link-voxelcamp')).toBeVisible();
      await expect(page.locator('#vr-link-voxelcamp')).toHaveAttribute(
        'href',
        `https://voxelcamp.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vr-link-chessfighter')).toBeVisible();
      await expect(page.locator('#vr-link-chessfighter')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vr-link-usdz')).toBeVisible();
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encVc1}`,
      );
      expect(
        await page.locator('#vr-link-usdz > :first-child').evaluate((el) => el.tagName),
      ).toBe('IMG');
      await expect(page.locator('#vr-link-glb')).toBeVisible();
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encVc1}`,
      );
      await expect(page.locator('#vr-link-stl')).toBeVisible();
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encVc1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toBeVisible();
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encVc1}`,
      );
      const vr3mfBox = await page.locator('#vr-link-3mf').boundingBox();
      expect(vr3mfBox?.width ?? 0).toBeGreaterThanOrEqual(43.5);
      expect(vr3mfBox?.height ?? 0).toBeGreaterThanOrEqual(43.5);
      await expect(page.locator('#vr-link-waysong')).toHaveAttribute(
        'href',
        `https://waysong.inspiredmile.com/#vc=${encVc1}`,
      );
      await expect(page.locator('#vr-link-ledger')).toHaveAttribute(
        'href',
        `https://inspiredmile.com/card#vc=${encVc1}`,
      );
      const vc1Snapshot = await page.evaluate(() => (window as any).__vrEngine?.getStageLightingSnapshot?.() ?? null);
      if (vc1Snapshot) {
        expect(vc1Snapshot.motif).toBe('vc1');
        expect(vc1Snapshot.ringEmissive[2]).toBeGreaterThan(0.9);
      }
      const vc1PropState = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && vc1PropState) {
        expect(vc1PropState).toEqual({
          active: true,
          protocol: 'VC1',
          catalogId: 'VC-06',
          renderedBlocks: 11,
          bondCount: 0,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?vc=VC1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr vc1 banner pills`);
      }

      // 5. WB1- 3D Collaborative Workbench on /vr?wb1=... materializes 9 cells + >= 6 covalent bond struts
      const encWb1 = encodeURIComponent(SAMPLE_WB1);
      await page.goto(`/vr?wb1=${SAMPLE_WB1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toContainText('WB1 · WB-09 · 9 cells · 8 bonds');
      await expect(page.locator('#vr-link-voxelcamp')).toHaveAttribute(
        'href',
        `https://voxelcamp.inspiredmile.com/?wb1=${encWb1}`,
      );
      await expect(page.locator('#vr-link-chessfighter')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/#wb1=${encWb1}`,
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encWb1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encWb1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encWb1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encWb1}`,
      );
      const wb1PropState = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && wb1PropState) {
        expect(wb1PropState.active).toBe(true);
        expect(wb1PropState.protocol).toBe('WB1');
        expect(wb1PropState.renderedBlocks).toBe(9);
        expect(wb1PropState.bondCount).toBeGreaterThanOrEqual(6);
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?wb1=WB1`);

      // 6. SP1- Cryo-Specimen Caddy across /vr?sp=..., /story?sp=..., and /theatre?sp=...&plinth=virtual
      const encSp1 = encodeURIComponent(SAMPLE_SP1);
      await page.goto(`/vr?sp=${SAMPLE_SP1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText('SP1 · SPEC-NEU · 3/6 slots · SYN 2/4');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encSp1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encSp1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encSp1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encSp1}`,
      );
      const sp1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && sp1VrProp) {
        expect(sp1VrProp).toEqual({
          active: true,
          protocol: 'SP1',
          catalogId: 'SPEC-NEU',
          renderedBlocks: 6,
          bondCount: 3,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?sp=SP1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr sp1 banner pills`);
      }

      await page.goto(`/story?sp=${SAMPLE_SP1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText('SPEC-NEU · Theta-Gamma Organoid Slice');
      await expect(page.locator('#vc-stat-mastery')).toHaveText('3/6 slots');
      await expect(page.locator('#vc-stat-viva')).toHaveText('SYN 2/4');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encSp1}`,
      );
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encSp1}`,
      );
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encSp1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encSp1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?sp=SP1`);

      await page.goto(`/theatre?sp=${encSp1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'SP1 · SPEC-NEU · 3/6 slots · SYN 2/4',
      );
      const sp1TheatreState = await page.evaluate(() => {
        const scene = (window as any).__theatre.theatre.scene;
        return {
          info: (window as any).__theatreVc1Prop,
          sp1Alias: (window as any).__theatreSp1Prop,
          hasCryoRing: Boolean(scene.getMeshByName('sp1-cryo-ring')),
          hasMountedAmpoule: Boolean(scene.getMeshByName('sp1-mounted-ampoule')),
          hasMountedCore: Boolean(scene.getMeshByName('sp1-mounted-core')),
          hasHexSocket5: Boolean(scene.getMeshByName('sp1-hex-socket-5')),
          hasSlotVial2: Boolean(scene.getMeshByName('sp1-slot-vial-2')),
          hasSynBeacon3: Boolean(scene.getMeshByName('sp1-syn-beacon-3')),
        };
      });
      expect(sp1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'SP1',
          catalogId: 'SPEC-NEU',
          renderedBlocks: 6,
          bondCount: 3,
        },
        sp1Alias: {
          active: true,
          protocol: 'SP1',
          catalogId: 'SPEC-NEU',
          renderedBlocks: 6,
          bondCount: 3,
        },
        hasCryoRing: true,
        hasMountedAmpoule: true,
        hasMountedCore: true,
        hasHexSocket5: true,
        hasSlotVial2: true,
        hasSynBeacon3: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?sp=SP1&plinth=virtual`);

      // 7. MP1- Peer Manuscript Codex across /vr?mp=..., /story?mp=..., and /theatre?mp=...&plinth=virtual
      const encMp1 = encodeURIComponent(SAMPLE_MP1);
      await page.goto(`/vr?mp=${SAMPLE_MP1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText('MP1 · WetLab · MIRL · R² 0.9984 · N=12');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encMp1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encMp1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encMp1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encMp1}`,
      );
      const mp1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && mp1VrProp) {
        expect(mp1VrProp).toEqual({
          active: true,
          protocol: 'MP1',
          catalogId: 'MP-MIRL',
          renderedBlocks: 10,
          bondCount: 4,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?mp=MP1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr mp1 banner pills`);
      }

      await page.goto(`/story?mp=${SAMPLE_MP1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText('WetLab · MIRL (Winter)');
      await expect(page.locator('#vc-stat-mastery')).toHaveText('R² 0.9984 · N=12');
      await expect(page.locator('#vc-stat-viva')).toHaveText('✓ Peer · ✓ Viva');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/usdz?token=${encMp1}`,
      );
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/glb?token=${encMp1}`,
      );
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/stl?token=${encMp1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/blueprints/3mf?token=${encMp1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?mp=MP1`);

      await page.goto(`/theatre?mp=${encMp1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'MP1 · WetLab · MIRL · R² 0.9984 · N=12',
      );
      const mp1TheatreState = await page.evaluate(() => {
        const scene = (window as any).__theatre.theatre.scene;
        return {
          info: (window as any).__theatreVc1Prop,
          mp1Alias: (window as any).__theatreMp1Prop,
          hasBreadboard: Boolean(scene.getMeshByName('mp1-breadboard')),
          hasCodexSpine: Boolean(scene.getMeshByName('mp1-codex-spine')),
          hasFolioLeft: Boolean(scene.getMeshByName('mp1-codex-folio-left')),
          hasFolioRight: Boolean(scene.getMeshByName('mp1-codex-folio-right')),
          hasActuator2: Boolean(scene.getMeshByName('mp1-actuator-col-2')),
          hasOlsBar3: Boolean(scene.getMeshByName('mp1-ols-bar-3')),
          hasSynBeacon3: Boolean(scene.getMeshByName('mp1-syn-beacon-3')),
        };
      });
      expect(mp1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'MP1',
          catalogId: 'MP-MIRL',
          renderedBlocks: 10,
          bondCount: 4,
        },
        mp1Alias: {
          active: true,
          protocol: 'MP1',
          catalogId: 'MP-MIRL',
          renderedBlocks: 10,
          bondCount: 4,
        },
        hasBreadboard: true,
        hasCodexSpine: true,
        hasFolioLeft: true,
        hasFolioRight: true,
        hasActuator2: true,
        hasOlsBar3: true,
        hasSynBeacon3: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?mp=MP1&plinth=virtual`);

      // 8. DM1- 4×4 Multi-Plinth Tabletop Diorama across /vr?dm=..., /story?dm=..., and /theatre?dm=...&plinth=virtual
      const encDm1 = encodeURIComponent(SAMPLE_DM1);
      await page.goto(`/vr?dm=${SAMPLE_DM1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'DM1 · DM-5MIL · 5/16 bays · a1·b2·c3·b4·d4',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/usdz?token=${encDm1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/glb?token=${encDm1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/stl?token=${encDm1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/3mf?token=${encDm1}`,
      );
      const dm1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && dm1VrProp) {
        expect(dm1VrProp).toEqual({
          active: true,
          protocol: 'DM1',
          catalogId: 'DM-5MIL',
          renderedBlocks: 5,
          bondCount: 5,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?dm=DM1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr dm1 banner pills`);
      }

      await page.goto(`/story?dm=${SAMPLE_DM1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText(
        'DM-5MIL · ObsidianBrass (a1·b2·c3·b4·d4)',
      );
      await expect(page.locator('#vc-stat-mastery')).toHaveText('5/16 bays');
      await expect(page.locator('#vc-stat-viva')).toHaveText('GallerySpot · 4×4');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/usdz?token=${encDm1}`,
      );
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/glb?token=${encDm1}`,
      );
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/stl?token=${encDm1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/dioramas/3mf?token=${encDm1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?dm=DM1`);

      await page.goto(`/theatre?dm=${encDm1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'DM1 · DM-5MIL · 5/16 bays · a1·b2·c3·b4·d4',
      );
      await expect(page.locator('[data-plinth-sq-meta="c3"]')).toHaveText('WS1·0°');
      await expect(page.locator('[data-plinth-sq-meta="b4"]')).toHaveText('MP1·270°');
      await expect(page.locator('[data-plinth-sq-meta="d4"]')).toHaveText('SP1·180°');
      const dm1TheatreState = await page.evaluate(() => {
        const scene = (window as any).__theatre.theatre.scene;
        const snap = (window as any).__theatre.plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          dm1Alias: (window as any).__theatreDm1Prop,
          hasBoardChassis: Boolean(scene.getMeshByName('dm1-board-chassis')),
          hasBayA1: Boolean(scene.getMeshByName('dm1-bay-a1')),
          hasBayD4: Boolean(scene.getMeshByName('dm1-bay-d4')),
          hasTowerA1: Boolean(scene.getMeshByName('dm1-tower-a1')),
          hasWorkbenchB2: Boolean(scene.getMeshByName('dm1-workbench-b2')),
          hasTurntableC3: Boolean(scene.getMeshByName('dm1-turntable-c3')),
          hasCodexB4: Boolean(scene.getMeshByName('dm1-codex-b4')),
          hasVialD4: Boolean(scene.getMeshByName('dm1-vial-d4')),
          plinthTokenC3Enabled: Boolean(scene.getMeshByName('plinth-token-c3')?.isEnabled()),
          plinthTokenB4Enabled: Boolean(scene.getMeshByName('plinth-token-b4')?.isEnabled()),
          plinthTokenD4Enabled: Boolean(scene.getMeshByName('plinth-token-d4')?.isEnabled()),
          c3LedMode: snap.squares.c3.led.mode,
          b4LedMode: snap.squares.b4.led.mode,
          d4LedMode: snap.squares.d4.led.mode,
          c2LedMode: snap.squares.c2.led.mode,
        };
      });
      expect(dm1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'DM1',
          catalogId: 'DM-5MIL',
          renderedBlocks: 5,
          bondCount: 5,
        },
        dm1Alias: {
          active: true,
          protocol: 'DM1',
          catalogId: 'DM-5MIL',
          renderedBlocks: 5,
          bondCount: 5,
        },
        hasBoardChassis: true,
        hasBayA1: true,
        hasBayD4: true,
        hasTowerA1: true,
        hasWorkbenchB2: true,
        hasTurntableC3: true,
        hasCodexB4: true,
        hasVialD4: true,
        plinthTokenC3Enabled: true,
        plinthTokenB4Enabled: true,
        plinthTokenD4Enabled: true,
        c3LedMode: 'breathe',
        b4LedMode: 'breathe',
        d4LedMode: 'breathe',
        c2LedMode: 'off',
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?dm=DM1&plinth=virtual`);

      // 9. PV1- 5-Mile Sovereign Passport Reliquary across /vr?pv=..., /story?pv=..., and /theatre?pv=...&plinth=virtual
      const encPv1 = encodeURIComponent(SAMPLE_PV1);
      await page.goto(`/vr?pv=${SAMPLE_PV1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'PV1 · PV-VOYG · 6/7 slots · 5/5 miles · 1.42 J',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/usdz?token=${encPv1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/glb?token=${encPv1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/stl?token=${encPv1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/3mf?token=${encPv1}`,
      );
      const pv1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && pv1VrProp) {
        expect(pv1VrProp).toEqual({
          active: true,
          protocol: 'PV1',
          catalogId: 'PV-VOYG',
          renderedBlocks: 11,
          bondCount: 6,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?pv=PV1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr pv1 banner pills`);
      }

      await page.goto(`/story?pv=${SAMPLE_PV1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText(
        'PV-VOYG · SovereignObsidian (IM+WS1+VC1+WB1+SP1+MP1)',
      );
      await expect(page.locator('#vc-stat-mastery')).toHaveText('6/7 slots · 5/5 miles');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Stage 5 · 1.42 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/usdz?token=${encPv1}`,
      );
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/glb?token=${encPv1}`,
      );
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/stl?token=${encPv1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/passports/3mf?token=${encPv1}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?pv=PV1`);

      await page.goto(`/theatre?pv=${encPv1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'PV1 · PV-VOYG · 6/7 slots · 5/5 miles · 1.42 J',
      );
      const pv1TheatreState = await page.evaluate(() => {
        const scene = (window as any).__theatre.theatre.scene;
        return {
          info: (window as any).__theatreVc1Prop,
          pv1Alias: (window as any).__theatrePv1Prop,
          hasReliquaryPlinth: Boolean(scene.getMeshByName('pv1-reliquary-plinth')),
          hasPassportSpine: Boolean(scene.getMeshByName('pv1-passport-spine')),
          hasCodexLeft: Boolean(scene.getMeshByName('pv1-passport-codex-left')),
          hasCodexRight: Boolean(scene.getMeshByName('pv1-passport-codex-right')),
          hasAstrolabeRing: Boolean(scene.getMeshByName('pv1-astrolabe-ring')),
          hasMileObelisk4: Boolean(scene.getMeshByName('pv1-mile-obelisk-4')),
          hasSlotEmblemMp1: Boolean(scene.getMeshByName('pv1-slot-emblem-MP1')),
        };
      });
      expect(pv1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'PV1',
          catalogId: 'PV-VOYG',
          renderedBlocks: 11,
          bondCount: 6,
        },
        pv1Alias: {
          active: true,
          protocol: 'PV1',
          catalogId: 'PV-VOYG',
          renderedBlocks: 11,
          bondCount: 6,
        },
        hasReliquaryPlinth: true,
        hasPassportSpine: true,
        hasCodexLeft: true,
        hasCodexRight: true,
        hasAstrolabeRing: true,
        hasMileObelisk4: true,
        hasSlotEmblemMp1: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?pv=PV1&plinth=virtual`);

      // 10. PV2- Multi-Player Guild Convoy Charter across /vr?pv2=..., /story?pv2=..., and /theatre?pv2=...&plinth=virtual + opt_pose calibration
      const encPv2 = encodeURIComponent(SAMPLE_PV2);
      await page.goto(`/vr?pv2=${SAMPLE_PV2}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'PV2 · PV2-VG01 · 3 members · Vanguard Wedge · #DBB434F7',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/usdz?token=${encPv2}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/glb?token=${encPv2}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/stl?token=${encPv2}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/3mf?token=${encPv2}`,
      );
      await expect(page.locator('#vr-link-charter-svg')).toBeVisible();
      await expect(page.locator('#vr-link-charter-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/charter.svg?token=${encPv2}`,
      );
      const pv2VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && pv2VrProp) {
        expect(pv2VrProp).toEqual({
          active: true,
          protocol: 'PV2',
          catalogId: 'PV2-VG01',
          renderedBlocks: 3,
          bondCount: 3,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?pv2=PV2`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr pv2 banner pills`);
      }

      await page.goto(`/story?pv2=${SAMPLE_PV2}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText(
        'PV2-VG01 · Vanguard Wedge (KATO+SORA+MIRA)',
      );
      await expect(page.locator('#vc-stat-mastery')).toHaveText('3 members · b1·c2·a3');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Charter #DBB434F7 · 2.15 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/usdz?token=${encPv2}`,
      );
      await expect(page.locator('#vc-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/glb?token=${encPv2}`,
      );
      await expect(page.locator('#vc-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/stl?token=${encPv2}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/3mf?token=${encPv2}`,
      );
      await expect(page.locator('#vc-link-charter-svg')).toBeVisible();
      await expect(page.locator('#vc-link-charter-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/convoys/charter.svg?token=${encPv2}`,
      );
      await expectNoHorizontalOverflow(page, `${device.name} /story?pv2=PV2`);

      await page.goto(`/theatre?pv2=${encPv2}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'PV2 · PV2-VG01 · 3 members · Vanguard Wedge · #DBB434F7',
      );
      await expect(page.locator('#plinth-conn-badge')).toHaveText('IMP1 · VIRTUAL · 0.7.6-virtual');
      const pv2TheatreState = await page.evaluate(async () => {
        const { theatre, plinth } = (window as any).__theatre;
        const scene = theatre.scene;
        const baseMesh = scene.getMeshByName('plinth-base');
        const beforeYaw = baseMesh.rotation.y;
        const ack = await plinth.calibrateOpticalPose(28, 3);
        const afterYaw = baseMesh.rotation.y;
        const snap = plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          pv2Alias: (window as any).__theatrePv2Prop,
          hasFormationDais: Boolean(scene.getMeshByName('pv2-formation-dais')),
          hasCharterSeal: Boolean(scene.getMeshByName('pv2-charter-seal')),
          hasMast2: Boolean(scene.getMeshByName('pv2-heraldic-mast-2')),
          hasPennant2: Boolean(scene.getMeshByName('pv2-guild-pennant-2')),
          hasFinial2: Boolean(scene.getMeshByName('pv2-crowned-finial-2')),
          plinthTokenC2Enabled: Boolean(scene.getMeshByName('plinth-token-c2')?.isEnabled()),
          plinthTokenA3Enabled: Boolean(scene.getMeshByName('plinth-token-a3')?.isEnabled()),
          c2LedMode: snap.squares.c2.led.mode,
          a3LedMode: snap.squares.a3.led.mode,
          d2LedMode: snap.squares.d2.led.mode,
          optPoseAck: ack,
          yawDeltaDeg: Math.round(((afterYaw - beforeYaw) * 180) / Math.PI),
          hasOptPoseTx: snap.telemetry.some(
            (t: any) => t.dir === 'tx' && t.line.includes('"cmd":"opt_pose"'),
          ),
        };
      });
      expect(pv2TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'PV2',
          catalogId: 'PV2-VG01',
          renderedBlocks: 3,
          bondCount: 3,
        },
        pv2Alias: {
          active: true,
          protocol: 'PV2',
          catalogId: 'PV2-VG01',
          renderedBlocks: 3,
          bondCount: 3,
        },
        hasFormationDais: true,
        hasCharterSeal: true,
        hasMast2: true,
        hasPennant2: true,
        hasFinial2: true,
        plinthTokenC2Enabled: true,
        plinthTokenA3Enabled: true,
        c2LedMode: 'breathe',
        a3LedMode: 'breathe',
        d2LedMode: 'off',
        optPoseAck: {
          imp: 1,
          ev: 'opt_pose_ack',
          yawDeg: 28,
          tagsCount: 3,
          ok: true,
        },
        yawDeltaDeg: 28,
        hasOptPoseTx: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?pv2=PV2&plinth=virtual`);

      // 11. /vr?tr1=TR1-... — 3D Championship Trophy Chalice & Bracket Obelisk + /ws/brackets/{usdz,glb,stl,3mf,wallchart.svg} keepsake links
      const encTr1 = encodeURIComponent(SAMPLE_TR1);
      await page.goto(`/vr?tr1=${SAMPLE_TR1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'TR1 · TR1-CF44 · 4-seed · ★ KATO · #40278DCC',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/usdz?token=${encTr1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/glb?token=${encTr1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/stl?token=${encTr1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/3mf?token=${encTr1}`,
      );
      await expect(page.locator('#vr-link-wallchart-svg')).toBeVisible();
      await expect(page.locator('#vr-link-wallchart-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg?token=${encTr1}`,
      );
      await expect(page.locator('#vr-link-charter-svg')).toBeHidden();
      const tr1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && tr1VrProp) {
        expect(tr1VrProp).toEqual({
          active: true,
          protocol: 'TR1',
          catalogId: 'TR1-CF44',
          renderedBlocks: 4,
          bondCount: 3,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?tr1=TR1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr tr1 banner pills`);
      }

      await page.goto(`/story?tr1=${SAMPLE_TR1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText(
        'TR1-CF44 · Single-Elimination Duel (★ KATO)',
      );
      await expect(page.locator('#vc-stat-mastery')).toHaveText('4 seeds · b1·c2·a3·d4');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Bracket #40278DCC · 1.52 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/usdz?token=${encTr1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/3mf?token=${encTr1}`,
      );
      await expect(page.locator('#vc-link-wallchart-svg')).toBeVisible();
      await expect(page.locator('#vc-link-wallchart-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg?token=${encTr1}`,
      );
      await expect(page.locator('#vc-link-charter-svg')).toBeHidden();
      await expectNoHorizontalOverflow(page, `${device.name} /story?tr1=TR1`);

      await page.goto(`/theatre?tr1=${encTr1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'TR1 · TR1-CF44 · 4-seed · ★ KATO · #40278DCC',
      );
      await expect(page.locator('#plinth-conn-badge')).toHaveText('IMP1 · VIRTUAL · 0.7.6-virtual');
      await expect(page.locator('#cftag-chirp-beam')).toBeVisible();
      await page.click('#cftag-chirp-beam');
      await expect(page.locator('#cftag-readout')).toContainText('CF-CHIRP · audible-harp · 26f · 0.7.6');
      const tr1TheatreState = await page.evaluate(() => {
        const { theatre, plinth } = (window as any).__theatre;
        const scene = theatre.scene;
        const snap = plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          tr1Alias: (window as any).__theatreTr1Prop,
          hasBracketDais: Boolean(scene.getMeshByName('tr1-bracket-dais')),
          hasBracketObelisk: Boolean(scene.getMeshByName('tr1-bracket-obelisk')),
          hasTrophyChalice: Boolean(scene.getMeshByName('tr1-trophy-chalice')),
          hasChampionCrown: Boolean(scene.getMeshByName('tr1-champion-crown')),
          hasPillar3: Boolean(scene.getMeshByName('tr1-entrant-pillar-3')),
          plinthTokenC2Enabled: Boolean(scene.getMeshByName('plinth-token-c2')?.isEnabled()),
          plinthTokenD4Enabled: Boolean(scene.getMeshByName('plinth-token-d4')?.isEnabled()),
          c2LedMode: snap.squares.c2.led.mode,
          a3LedMode: snap.squares.a3.led.mode,
          d4LedMode: snap.squares.d4.led.mode,
          d2LedMode: snap.squares.d2.led.mode,
          acousticChirp: snap.acousticChirp,
          hasChirpTx: snap.telemetry.some(
            (t: any) => t.dir === 'tx' && t.line.includes('"cmd":"chirp_tx"'),
          ),
          hasChirpAckRx: snap.telemetry.some(
            (t: any) => t.dir === 'rx' && t.line.includes('"ev":"chirp_ack"'),
          ),
        };
      });
      expect(tr1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'TR1',
          catalogId: 'TR1-CF44',
          renderedBlocks: 4,
          bondCount: 3,
        },
        tr1Alias: {
          active: true,
          protocol: 'TR1',
          catalogId: 'TR1-CF44',
          renderedBlocks: 4,
          bondCount: 3,
        },
        hasBracketDais: true,
        hasBracketObelisk: true,
        hasTrophyChalice: true,
        hasChampionCrown: true,
        hasPillar3: true,
        plinthTokenC2Enabled: true,
        plinthTokenD4Enabled: true,
        c2LedMode: 'breathe',
        a3LedMode: 'breathe',
        d4LedMode: 'breathe',
        d2LedMode: 'off',
        acousticChirp: {
          beamed: true,
          profile: 'audible-harp',
          token: SAMPLE_TR1,
          frames: 26,
          acked: true,
        },
        hasChirpTx: true,
        hasChirpAckRx: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?tr1=TR1&plinth=virtual`);

      // 12. /vr?rp1=RP1-... — 3D Brass Replay Cartridge & Rotating Mechanical Zoetrope + /ws/replays/{usdz,glb,stl,3mf,storyboard.svg} keepsake links + IMP1 v0.7.4 p2p_sync
      const encRp1 = encodeURIComponent(SAMPLE_RP1);
      await page.goto(`/vr?rp1=${SAMPLE_RP1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'RP1 · RP1-CF44 · 720f@120Hz · KATO vs SORA · #193DF695',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/usdz?token=${encRp1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/glb?token=${encRp1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/stl?token=${encRp1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/3mf?token=${encRp1}`,
      );
      await expect(page.locator('#vr-link-storyboard-svg')).toBeVisible();
      await expect(page.locator('#vr-link-storyboard-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg?token=${encRp1}`,
      );
      await expect(page.locator('#vr-link-wallchart-svg')).toBeHidden();
      await expect(page.locator('#vr-link-charter-svg')).toBeHidden();
      const rp1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && rp1VrProp) {
        expect(rp1VrProp).toEqual({
          active: true,
          protocol: 'RP1',
          catalogId: 'RP1-CF44',
          renderedBlocks: 12,
          bondCount: 2,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?rp1=RP1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr rp1 banner pills`);
      }

      await page.goto(`/story?rp1=${SAMPLE_RP1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText(
        'RP1-CF44 · Chess Fighter 120Hz Duel (KATO vs SORA)',
      );
      await expect(page.locator('#vc-stat-mastery')).toHaveText('720f @ 120Hz · b1·c2');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Replay #193DF695 · 0.64 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/usdz?token=${encRp1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/3mf?token=${encRp1}`,
      );
      await expect(page.locator('#vc-link-storyboard-svg')).toBeVisible();
      await expect(page.locator('#vc-link-storyboard-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg?token=${encRp1}`,
      );
      await expect(page.locator('#vc-link-wallchart-svg')).toBeHidden();
      await expect(page.locator('#vc-link-charter-svg')).toBeHidden();
      await expectNoHorizontalOverflow(page, `${device.name} /story?rp1=RP1`);

      await page.goto(`/theatre?rp1=${encRp1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'RP1 · RP1-CF44 · 720f@120Hz · KATO vs SORA · #193DF695',
      );
      await expect(page.locator('#plinth-conn-badge')).toHaveText('IMP1 · VIRTUAL · 0.7.6-virtual');
      await expect(page.locator('#cftag-p2p-sync')).toBeVisible();
      await page.click('#cftag-p2p-sync');
      await expect(page.locator('#cftag-readout')).toContainText('P2P · KATO · f720 · 850us · 0.7.6');
      const rp1TheatreState = await page.evaluate(() => {
        const { theatre, plinth } = (window as any).__theatre;
        const scene = theatre.scene;
        const snap = plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          rp1Alias: (window as any).__theatreRp1Prop,
          hasCartridgeBase: Boolean(scene.getMeshByName('rp1-cartridge-base')),
          hasBrassCartridge: Boolean(scene.getMeshByName('rp1-brass-cartridge')),
          hasFingerprintSeal: Boolean(scene.getMeshByName('rp1-fingerprint-seal')),
          hasZoetropeDrum: Boolean(scene.getMeshByName('rp1-zoetrope-drum')),
          hasWinnerHalo: Boolean(scene.getMeshByName('rp1-winner-halo')),
          hasFigurine1: Boolean(scene.getMeshByName('rp1-actor-figurine-1')),
          plinthTokenC2Enabled: Boolean(scene.getMeshByName('plinth-token-c2')?.isEnabled()),
          c2LedMode: snap.squares.c2.led.mode,
          d2LedMode: snap.squares.d2.led.mode,
          peerSync: snap.peerSync,
          hasP2pTx: snap.telemetry.some(
            (t: any) => t.dir === 'tx' && t.line.includes('"cmd":"p2p_sync"'),
          ),
          hasP2pAckRx: snap.telemetry.some(
            (t: any) => t.dir === 'rx' && t.line.includes('"ev":"p2p_ack"'),
          ),
        };
      });
      expect(rp1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'RP1',
          catalogId: 'RP1-CF44',
          renderedBlocks: 12,
          bondCount: 2,
        },
        rp1Alias: {
          active: true,
          protocol: 'RP1',
          catalogId: 'RP1-CF44',
          renderedBlocks: 12,
          bondCount: 2,
        },
        hasCartridgeBase: true,
        hasBrassCartridge: true,
        hasFingerprintSeal: true,
        hasZoetropeDrum: true,
        hasWinnerHalo: true,
        hasFigurine1: true,
        plinthTokenC2Enabled: true,
        c2LedMode: 'breathe',
        d2LedMode: 'off',
        peerSync: {
          synced: true,
          peer: 'KATO',
          frame: 720,
          rttUs: 850,
          acked: true,
        },
        hasP2pTx: true,
        hasP2pAckRx: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?rp1=RP1&plinth=virtual`);

      // 13. AT1- Sovereign Merkle Attestation & Armillary Sphere across /vr?at1=..., /story?at1=..., and /theatre?at1=...&plinth=virtual + 120Hz HID Sync
      const encAt1 = encodeURIComponent(SAMPLE_AT1);
      await page.goto(`/vr?at1=${SAMPLE_AT1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'AT1 · ATST-01 · S1CF · ★ KATO · ELO 1642 (+42) · #E7B3C811',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/usdz?token=${encAt1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/glb?token=${encAt1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/stl?token=${encAt1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/3mf?token=${encAt1}`,
      );
      await expect(page.locator('#vr-link-diploma-svg')).toBeVisible();
      await expect(page.locator('#vr-link-diploma-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}`,
      );
      await expect(page.locator('#vr-link-storyboard-svg')).toBeHidden();
      const at1VrProp = await page.evaluate(
        () => (window as any).__vrEngine?.getVc1PropState?.() ?? (window as any).__sonnetVrVc1Prop ?? null,
      );
      if (vc1Snapshot && at1VrProp) {
        expect(at1VrProp).toEqual({
          active: true,
          protocol: 'AT1',
          catalogId: 'ATST-01',
          renderedBlocks: 4,
          bondCount: 3,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?at1=AT1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr at1 banner pills`);
      }

      await page.goto(`/story?at1=${SAMPLE_AT1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText('ATST-01 · S1CF (★ KATO)');
      await expect(page.locator('#vc-stat-mastery')).toHaveText('ELO 1642 (+42) · 14/16');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Merkle #E7B3C811 · 2.48 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/usdz?token=${encAt1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/3mf?token=${encAt1}`,
      );
      await expect(page.locator('#vc-link-diploma-svg')).toBeVisible();
      await expect(page.locator('#vc-link-diploma-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}`,
      );
      await expect(page.locator('#vc-link-storyboard-svg')).toBeHidden();
      await expectNoHorizontalOverflow(page, `${device.name} /story?at1=AT1`);

      await page.goto(`/theatre?at1=${encAt1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'AT1 · ATST-01 · S1CF · ★ KATO · ELO 1642 (+42) · #E7B3C811',
      );
      await expect(page.locator('#plinth-conn-badge')).toHaveText('IMP1 · VIRTUAL · 0.7.6-virtual');
      await expect(page.locator('#cftag-hid-sync')).toBeVisible();
      await page.click('#cftag-hid-sync');
      await expect(page.locator('#cftag-readout')).toHaveText(
        'HID · p1=40 p2=128 · 90° · 120Hz · 0.7.6-virtual',
      );
      const at1TheatreState = await page.evaluate(() => {
        const { theatre, plinth } = (window as any).__theatre;
        const scene = theatre.scene;
        const snap = plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          at1Alias: (window as any).__theatreAt1Prop,
          hasAstrolabeDais: Boolean(scene.getMeshByName('at1-astrolabe-dais')),
          hasMerkleRootCore: Boolean(scene.getMeshByName('at1-merkle-root-core')),
          hasArmillaryRing0: Boolean(scene.getMeshByName('at1-armillary-ring-0')),
          hasArmillaryRing2: Boolean(scene.getMeshByName('at1-armillary-ring-2')),
          hasLaureatePedestal: Boolean(scene.getMeshByName('at1-laureate-pedestal')),
          hasLaureateHalo: Boolean(scene.getMeshByName('at1-laureate-halo')),
          plinthTokenB1Enabled: Boolean(scene.getMeshByName('plinth-token-b1')?.isEnabled()),
          b1LedMode: snap.squares.b1.led.mode,
          hidPad: snap.hidPad,
          hasHidTx: snap.telemetry.some(
            (t: any) => t.dir === 'tx' && t.line.includes('"cmd":"hid_pad"'),
          ),
          hasHidAckRx: snap.telemetry.some(
            (t: any) => t.dir === 'rx' && t.line.includes('"ev":"hid_ack"'),
          ),
        };
      });
      expect(at1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'AT1',
          catalogId: 'ATST-01',
          renderedBlocks: 4,
          bondCount: 3,
        },
        at1Alias: {
          active: true,
          protocol: 'AT1',
          catalogId: 'ATST-01',
          renderedBlocks: 4,
          bondCount: 3,
        },
        hasAstrolabeDais: true,
        hasMerkleRootCore: true,
        hasArmillaryRing0: true,
        hasArmillaryRing2: true,
        hasLaureatePedestal: true,
        hasLaureateHalo: true,
        plinthTokenB1Enabled: true,
        b1LedMode: 'pulse',
        hidPad: {
          synced: true,
          p1: 40,
          p2: 128,
          jog: 90,
          bpm: 120,
          rot: 90,
          tickHz: 120,
          acked: true,
        },
        hasHidTx: true,
        hasHidAckRx: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?at1=AT1&plinth=virtual`);

      // 14. SB1- Gilded Stage Reliquary Vault Chest (`sb1-vault-chest`) across /vr?sb1=..., /story?sb1=..., and /theatre?sb1=...&plinth=virtual + IMP1 v0.7.6 0.1° Hall Dial (`#cftag-hall-dial`)
      const encSb1 = encodeURIComponent(SAMPLE_SB1);
      await page.goto(`/vr?sb1=${SAMPLE_SB1}`);
      await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
      await expect(page.locator('#vr-crossmile-chip')).toHaveText(
        'SB1 · SBND-01 · 3-relic · ★ KATO · #E9526618',
      );
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute('rel', 'ar');
      await expect(page.locator('#vr-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/usdz?token=${encSb1}`,
      );
      await expect(page.locator('#vr-link-glb')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/glb?token=${encSb1}`,
      );
      await expect(page.locator('#vr-link-stl')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/stl?token=${encSb1}`,
      );
      await expect(page.locator('#vr-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/3mf?token=${encSb1}`,
      );
      await expect(page.locator('#vr-link-folio-svg')).toBeVisible();
      await expect(page.locator('#vr-link-folio-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}`,
      );
      await expect(page.locator('#vr-link-diploma-svg')).toBeHidden();
      const sb1VrProp = await page.evaluate(() => {
        const w = window as any;
        const scene = w.__vrEngine?.scene;
        return {
          prop: w.__vrEngine?.getVc1PropState?.() ?? w.__sonnetVrVc1Prop ?? null,
          hasVaultChest: Boolean(scene?.getMeshByName?.('sb1-vault-chest')),
          hasVaultLid: Boolean(scene?.getMeshByName?.('sb1-vault-lid')),
          hasManifestSeal: Boolean(scene?.getMeshByName?.('sb1-manifest-seal')),
        };
      });
      if (vc1Snapshot && sb1VrProp.prop) {
        expect(sb1VrProp).toEqual({
          prop: {
            active: true,
            protocol: 'SB1',
            catalogId: 'SBND-01',
            renderedBlocks: 3,
            bondCount: 3,
          },
          hasVaultChest: true,
          hasVaultLid: true,
          hasManifestSeal: true,
        });
      }
      await expectNoHorizontalOverflow(page, `${device.name} /vr?sb1=SB1`);
      if (device.hasTouch) {
        await expectMinTargetHeight(page, '#vr-crossmile-banner a', 44, `${device.name} vr sb1 banner pills`);
      }

      await page.goto(`/story?sb1=${SAMPLE_SB1}`);
      await expect(page.locator('#voxelcamp-resonance-card')).toBeVisible();
      await expect(page.locator('#vc-stat-expedition')).toContainText('SBND-01');
      await expect(page.locator('#vc-stat-mastery')).toHaveText('3 relics · b1·c2·d4');
      await expect(page.locator('#vc-stat-viva')).toHaveText('Manifest #E9526618 · 2.48 J');
      await expect(page.locator('#vc-link-usdz')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/usdz?token=${encSb1}`,
      );
      await expect(page.locator('#vc-link-3mf')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/3mf?token=${encSb1}`,
      );
      await expect(page.locator('#vc-link-folio-svg')).toBeVisible();
      await expect(page.locator('#vc-link-folio-svg')).toHaveAttribute(
        'href',
        `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}`,
      );
      await expect(page.locator('#vc-link-diploma-svg')).toBeHidden();
      await expectNoHorizontalOverflow(page, `${device.name} /story?sb1=SB1`);

      await page.goto(`/theatre?sb1=${encSb1}&plinth=virtual&seed=11&brain=rules`);
      await page.waitForFunction(() => Boolean((window as any).__theatre?.session));
      await expect(page.locator('#plinth-resonance-pill')).toBeVisible();
      await expect(page.locator('#plinth-resonance-code')).toHaveText(
        'SB1 · SBND-01 · 3-relic · ★ KATO · #E9526618',
      );
      await expect(page.locator('#plinth-conn-badge')).toHaveText('IMP1 · VIRTUAL · 0.7.6-virtual');
      await expect(page.locator('#cftag-hall-dial')).toBeVisible();
      await page.click('#cftag-hall-dial');
      await expect(page.locator('#cftag-readout')).toHaveText(
        'DIAL · b1 · 137.5° · 180° · mag=1130 · 0.7.6-virtual',
      );
      await page.waitForFunction(
        () => Math.abs(((window as any).__theatre?.hallDialStage?.currentAzimuthDeg ?? 0) - 137.5) < 0.2,
      );
      const sb1TheatreState = await page.evaluate(() => {
        const { theatre, plinth, hallDialStage } = (window as any).__theatre;
        const scene = theatre.scene;
        const snap = plinth.snapshot();
        return {
          info: (window as any).__theatreVc1Prop,
          sb1Alias: (window as any).__theatreSb1Prop,
          hasVaultChest: Boolean(scene.getMeshByName('sb1-vault-chest')),
          hasVaultLid: Boolean(scene.getMeshByName('sb1-vault-lid')),
          hasManifestSeal: Boolean(scene.getMeshByName('sb1-manifest-seal')),
          plinthTokenB1Enabled: Boolean(scene.getMeshByName('plinth-token-b1')?.isEnabled()),
          plinthTokenC2Enabled: Boolean(scene.getMeshByName('plinth-token-c2')?.isEnabled()),
          plinthTokenD4Enabled: Boolean(scene.getMeshByName('plinth-token-d4')?.isEnabled()),
          b1LedMode: snap.squares.b1.led.mode,
          c2LedMode: snap.squares.c2.led.mode,
          d4LedMode: snap.squares.d4.led.mode,
          hallDial: snap.hallDial,
          dialStageDeg: hallDialStage.currentAzimuthDeg,
          hasHallDialTx: snap.telemetry.some(
            (t: any) => t.dir === 'tx' && t.line.includes('"cmd":"hall_dial"'),
          ),
          hasDialAckRx: snap.telemetry.some(
            (t: any) => t.dir === 'rx' && t.line.includes('"ev":"dial_ack"'),
          ),
        };
      });
      expect(sb1TheatreState).toEqual({
        info: {
          active: true,
          protocol: 'SB1',
          catalogId: 'SBND-01',
          renderedBlocks: 3,
          bondCount: 3,
        },
        sb1Alias: {
          active: true,
          protocol: 'SB1',
          catalogId: 'SBND-01',
          renderedBlocks: 3,
          bondCount: 3,
        },
        hasVaultChest: true,
        hasVaultLid: true,
        hasManifestSeal: true,
        plinthTokenB1Enabled: true,
        plinthTokenC2Enabled: true,
        plinthTokenD4Enabled: true,
        b1LedMode: 'pulse',
        c2LedMode: 'breathe',
        d4LedMode: 'breathe',
        hallDial: {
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
        },
        dialStageDeg: 137.5,
        hasHallDialTx: true,
        hasDialAckRx: true,
      });
      await expectNoHorizontalOverflow(page, `${device.name} /theatre?sb1=SB1&plinth=virtual`);

      await context.close();
    });
  }

  test('/vr hides #vr-crossmile-banner by default, decodes tokens with zero pre-age-gate foreign requests, and isolates RTL chips', async ({ browser }) => {
    test.setTimeout(90_000);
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
        await route.abort();
      },
    );
    const page = await context.newPage();

    // Plain /vr before age gate: banner hidden, zero foreign requests
    await page.goto('/vr');
    await expect(page.locator('#vr-crossmile-banner')).toBeHidden();
    expect(foreign).toEqual([]);

    // /vr?card=WS1-... before age gate: offline CRC-8 decode works with zero foreign requests
    await page.goto(`/vr?card=${SAMPLE_WS1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toContainText('WS1 · Meiji Survey Steam-Coupe');
    expect(foreign, 'zero foreign requests before age gate on /vr?card=WS1-...').toEqual([]);

    // /?vc=VC1-..., /story?vc=VC1-..., and /vr?vc=VC1-... before age gate: zero foreign requests!
    await page.goto(`/?vc=${SAMPLE_VC1}`);
    await expect(page.locator('#sonnet-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('[data-crossmile-banner-summary]')).toHaveText('VC1 · VC-06 · Meister Polymath · 1/12');
    expect(foreign, 'zero foreign requests before age gate on /?vc=VC1-...').toEqual([]);

    await page.goto(`/story?vc=${SAMPLE_VC1}`);
    await expect(page.locator('#voxelcamp-resonance-card')).toHaveClass(/^(?!.*\bhidden\b)/);
    expect(foreign, 'zero foreign requests before age gate on /story?vc=VC1-...').toEqual([]);

    await page.goto(`/vr?vc=${SAMPLE_VC1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText('VC1 · VC-06 · Meister Polymath · 1/12');
    expect(foreign, 'zero foreign requests before age gate on /vr?vc=VC1-...').toEqual([]);

    await page.goto(`/vr?wb1=${SAMPLE_WB1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toContainText('WB1 · WB-09 · 9 cells · 8 bonds');
    expect(foreign, 'zero foreign requests before age gate on /vr?wb1=WB1-...').toEqual([]);

    await page.goto(`/vr?sp=${SAMPLE_SP1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText('SP1 · SPEC-NEU · 3/6 slots · SYN 2/4');
    expect(foreign, 'zero foreign requests before age gate on /vr?sp=SP1-...').toEqual([]);

    await page.goto(`/vr?mp=${SAMPLE_MP1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText('MP1 · WetLab · MIRL · R² 0.9984 · N=12');
    expect(foreign, 'zero foreign requests before age gate on /vr?mp=MP1-...').toEqual([]);

    await page.goto(`/vr?dm=${SAMPLE_DM1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'DM1 · DM-5MIL · 5/16 bays · a1·b2·c3·b4·d4',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?dm=DM1-...').toEqual([]);

    await page.goto(`/vr?pv=${SAMPLE_PV1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'PV1 · PV-VOYG · 6/7 slots · 5/5 miles · 1.42 J',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?pv=PV1-...').toEqual([]);

    await page.goto(`/vr?pv2=${SAMPLE_PV2}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'PV2 · PV2-VG01 · 3 members · Vanguard Wedge · #DBB434F7',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?pv2=PV2-...').toEqual([]);

    await page.goto(`/vr?tr1=${SAMPLE_TR1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'TR1 · TR1-CF44 · 4-seed · ★ KATO · #40278DCC',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?tr1=TR1-...').toEqual([]);

    await page.goto(`/vr?rp1=${SAMPLE_RP1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'RP1 · RP1-CF44 · 720f@120Hz · KATO vs SORA · #193DF695',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?rp1=RP1-...').toEqual([]);

    await page.goto(`/vr?at1=${SAMPLE_AT1}`);
    await expect(page.locator('#vr-crossmile-banner')).toHaveClass(/^(?!.*\bhidden\b)/);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'AT1 · ATST-01 · S1CF · ★ KATO · ELO 1642 (+42) · #E7B3C811',
    );
    expect(foreign, 'zero foreign requests before age gate on /vr?at1=AT1-...').toEqual([]);

    // Switch to Arabic (RTL) and verify localized banner + LTR proper-name isolation
    await page.evaluate(() => {
      localStorage.setItem('inspired-mile-age-verified', 'adult');
      localStorage.setItem('inspired-mile-locale', 'ar');
    });
    await page.goto('/vr#tale=crown&seed=108');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#vr-crossmile-banner')).toBeVisible();
    await expect(page.locator('#vr-crossmile-kicker')).toContainText('ألف ليلة وليلة');
    await expect(page.locator('#vr-crossmile-chip')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#vr-crossmile-chip')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#vr-crossmile-chip')).toHaveText('[crown] · seed 108');
    await expectNoHorizontalOverflow(page, 'Arabic RTL /vr#tale=crown&seed=108');

    await context.close();
  });

  test('discovery manifests /llms.txt and /.well-known/mcp.json serve all 4 Inspired Mile properties, MCP, and SDK', async ({ request }) => {
    const llmsRes = await request.get('/llms.txt');
    expect(llmsRes.status()).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain('https://inspiredmile.com/');
    expect(llmsText).toContain('https://sonnetman.inspiredmile.com/');
    expect(llmsText).toContain('https://chessfighter.inspiredmile.com/');
    expect(llmsText).toContain('https://waysong.inspiredmile.com/');
    expect(llmsText).toContain('https://voxelcamp.inspiredmile.com/');
    expect(llmsText).toContain('VC1-');
    expect(llmsText).toContain('WB1-');
    expect(llmsText).toContain('SP1-');
    expect(llmsText).toContain('MP1-');
    expect(llmsText).toContain('DM1-');
    expect(llmsText).toContain('PV1-');
    expect(llmsText).toContain('PV2-');
    expect(llmsText).toContain('TR1-');
    expect(llmsText).toContain('RP1-');
    expect(llmsText).toContain('AT1-');
    expect(llmsText).toContain('SB1-');
    expect(llmsText).toContain('SBF1-');
    expect(llmsText).toContain('CFS1-');
    expect(llmsText).toContain('vc1-stage-prop');
    expect(llmsText).toContain('sb1-vault-chest');
    expect(llmsText).toContain('cf-relay v4.4.0');
    expect(llmsText).toContain('OpenAPI `4.4.0`');
    expect(llmsText).toContain('IMP1 fw v0.7.6');
    expect(llmsText).toContain('hall_dial');
    expect(llmsText).toContain('opt_pose');
    expect(llmsText).toContain('chirp_tx');
    expect(llmsText).toContain('p2p_sync');
    expect(llmsText).toContain('hid_pad');
    expect(llmsText).toContain('detectPhygitalCapabilities');
    expect(llmsText).toContain('verify_sp1_specimen');
    expect(llmsText).toContain('verify_mp1_manuscript');
    expect(llmsText).toContain('export_4x4_diorama');
    expect(llmsText).toContain('verify_pv1_passport');
    expect(llmsText).toContain('verify_pv2_convoy');
    expect(llmsText).toContain('verify_tr1_bracket');
    expect(llmsText).toContain('verify_rp1_replay');
    expect(llmsText).toContain('verify_at1_attestation');
    expect(llmsText).toContain('verify_sb1_bundle');
    expect(llmsText).toContain('export_3d_blueprint_3mf');
    expect(llmsText).toContain('/ws/dioramas/');
    expect(llmsText).toContain('/ws/passports/');
    expect(llmsText).toContain('/ws/convoys/');
    expect(llmsText).toContain('/ws/brackets/');
    expect(llmsText).toContain('/ws/replays/');
    expect(llmsText).toContain('/ws/attestations/');
    expect(llmsText).toContain('/ws/bundles/');
    expect(llmsText).toContain('@inspiredmile/sdk v2.8.0');
    expect(llmsText).toContain('verifySp1Token');
    expect(llmsText).toContain('verifyMp1Token');
    expect(llmsText).toContain('verifyDm1Token');
    expect(llmsText).toContain('exportDioramaTo3mf');
    expect(llmsText).toContain('verifyPv1Token');
    expect(llmsText).toContain('exportPassportTo3mf');
    expect(llmsText).toContain('verifyPv2Token');
    expect(llmsText).toContain('exportConvoyTo3mf');
    expect(llmsText).toContain('exportConvoyCharterSvg');
    expect(llmsText).toContain('verifyTr1Token');
    expect(llmsText).toContain('exportBracketTo3mf');
    expect(llmsText).toContain('exportBracketWallchartSvg');
    expect(llmsText).toContain('verifyRp1Token');
    expect(llmsText).toContain('exportReplayTo3mf');
    expect(llmsText).toContain('exportReplayStoryboardSvg');
    expect(llmsText).toContain('decodeCfs1SignalToken');
    expect(llmsText).toContain('verifyAt1Token');
    expect(llmsText).toContain('exportAttestationTo3mf');
    expect(llmsText).toContain('exportAttestationDiplomaSvg');
    expect(llmsText).toContain('verifySb1Token');
    expect(llmsText).toContain('decodeSbf1FountainFrames');
    expect(llmsText).toContain('exportBundleTo3mf');
    expect(llmsText).toContain('exportBundleFolioSvg');
    expect(llmsText).toContain('exportBlueprintTo3mf');
    expect(llmsText).toContain('exportBlueprintToStl');
    expect(llmsText).toContain('exportBlueprintToUsdz');
    expect(llmsText).toContain('exportBlueprintToGlb');
    expect(llmsText).toContain('Chess Fighter 44.2');
    expect(llmsText).toContain('Waysong 12.4');
    expect(llmsText).toContain('VoxelCamp 9.0');
    expect(llmsText).toContain('120 × 120 mm');
    expect(llmsText).toContain('https://chessfighter.inspiredmile.com/ws/mcp');
    expect(llmsText).toContain('https://inspiredmile.com/developers');
    expect(llmsText).toContain('@inspiredmile/sdk');

    const mcpRes = await request.get('/.well-known/mcp.json');
    expect(mcpRes.status()).toBe(200);
    const mcpJson = await mcpRes.json();
    expect(mcpJson.mcp?.url).toBe('https://chessfighter.inspiredmile.com/ws/mcp');
    expect(mcpJson.mcp?.relay_version).toBe('cf-relay v4.4.0');
    expect(mcpJson.mcp?.openapi_version).toBe('4.4.0');
    expect(mcpJson.mcp?.tool_count).toBe(25);
    expect(mcpJson.mcp?.locales_supported).toHaveLength(16);
    expect(mcpJson.mcp?.featured_tools).toEqual(
      expect.arrayContaining([
        'export_3d_blueprint_3mf',
        'verify_sp1_specimen',
        'verify_mp1_manuscript',
        'export_4x4_diorama',
        'verify_pv1_passport',
        'verify_pv2_convoy',
        'verify_tr1_bracket',
        'verify_rp1_replay',
        'verify_at1_attestation',
        'verify_sb1_bundle',
      ]),
    );
    expect(mcpJson.apis?.voxelcamp_blueprints).toBe('https://chessfighter.inspiredmile.com/ws/blueprints');
    expect(mcpJson.apis?.voxelcamp_blueprints_usdz).toBe('https://chessfighter.inspiredmile.com/ws/blueprints/usdz');
    expect(mcpJson.apis?.voxelcamp_blueprints_glb).toBe('https://chessfighter.inspiredmile.com/ws/blueprints/glb');
    expect(mcpJson.apis?.voxelcamp_blueprints_stl).toBe('https://chessfighter.inspiredmile.com/ws/blueprints/stl');
    expect(mcpJson.apis?.voxelcamp_blueprints_3mf).toBe('https://chessfighter.inspiredmile.com/ws/blueprints/3mf');
    expect(mcpJson.apis?.dioramas_usdz).toBe('https://chessfighter.inspiredmile.com/ws/dioramas/usdz');
    expect(mcpJson.apis?.dioramas_glb).toBe('https://chessfighter.inspiredmile.com/ws/dioramas/glb');
    expect(mcpJson.apis?.dioramas_stl).toBe('https://chessfighter.inspiredmile.com/ws/dioramas/stl');
    expect(mcpJson.apis?.dioramas_3mf).toBe('https://chessfighter.inspiredmile.com/ws/dioramas/3mf');
    expect(mcpJson.apis?.passports_usdz).toBe('https://chessfighter.inspiredmile.com/ws/passports/usdz');
    expect(mcpJson.apis?.passports_glb).toBe('https://chessfighter.inspiredmile.com/ws/passports/glb');
    expect(mcpJson.apis?.passports_stl).toBe('https://chessfighter.inspiredmile.com/ws/passports/stl');
    expect(mcpJson.apis?.passports_3mf).toBe('https://chessfighter.inspiredmile.com/ws/passports/3mf');
    expect(mcpJson.apis?.convoys_usdz).toBe('https://chessfighter.inspiredmile.com/ws/convoys/usdz');
    expect(mcpJson.apis?.convoys_glb).toBe('https://chessfighter.inspiredmile.com/ws/convoys/glb');
    expect(mcpJson.apis?.convoys_stl).toBe('https://chessfighter.inspiredmile.com/ws/convoys/stl');
    expect(mcpJson.apis?.convoys_3mf).toBe('https://chessfighter.inspiredmile.com/ws/convoys/3mf');
    expect(mcpJson.apis?.convoys_charter_svg).toBe('https://chessfighter.inspiredmile.com/ws/convoys/charter.svg');
    expect(mcpJson.apis?.brackets_usdz).toBe('https://chessfighter.inspiredmile.com/ws/brackets/usdz');
    expect(mcpJson.apis?.brackets_glb).toBe('https://chessfighter.inspiredmile.com/ws/brackets/glb');
    expect(mcpJson.apis?.brackets_stl).toBe('https://chessfighter.inspiredmile.com/ws/brackets/stl');
    expect(mcpJson.apis?.brackets_3mf).toBe('https://chessfighter.inspiredmile.com/ws/brackets/3mf');
    expect(mcpJson.apis?.brackets_wallchart_svg).toBe('https://chessfighter.inspiredmile.com/ws/brackets/wallchart.svg');
    expect(mcpJson.apis?.replays_usdz).toBe('https://chessfighter.inspiredmile.com/ws/replays/usdz');
    expect(mcpJson.apis?.replays_glb).toBe('https://chessfighter.inspiredmile.com/ws/replays/glb');
    expect(mcpJson.apis?.replays_stl).toBe('https://chessfighter.inspiredmile.com/ws/replays/stl');
    expect(mcpJson.apis?.replays_3mf).toBe('https://chessfighter.inspiredmile.com/ws/replays/3mf');
    expect(mcpJson.apis?.replays_storyboard_svg).toBe('https://chessfighter.inspiredmile.com/ws/replays/storyboard.svg');
    expect(mcpJson.apis?.attestations_usdz).toBe('https://chessfighter.inspiredmile.com/ws/attestations/usdz');
    expect(mcpJson.apis?.attestations_glb).toBe('https://chessfighter.inspiredmile.com/ws/attestations/glb');
    expect(mcpJson.apis?.attestations_stl).toBe('https://chessfighter.inspiredmile.com/ws/attestations/stl');
    expect(mcpJson.apis?.attestations_3mf).toBe('https://chessfighter.inspiredmile.com/ws/attestations/3mf');
    expect(mcpJson.apis?.attestations_diploma_svg).toBe('https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg');
    expect(mcpJson.apis?.bundles_usdz).toBe('https://chessfighter.inspiredmile.com/ws/bundles/usdz');
    expect(mcpJson.apis?.bundles_glb).toBe('https://chessfighter.inspiredmile.com/ws/bundles/glb');
    expect(mcpJson.apis?.bundles_stl).toBe('https://chessfighter.inspiredmile.com/ws/bundles/stl');
    expect(mcpJson.apis?.bundles_3mf).toBe('https://chessfighter.inspiredmile.com/ws/bundles/3mf');
    expect(mcpJson.apis?.bundles_folio_svg).toBe('https://chessfighter.inspiredmile.com/ws/bundles/folio.svg');
    expect(mcpJson.sdk?.npm).toBe('@inspiredmile/sdk');
    expect(mcpJson.sdk?.version).toBe('2.8.0');
    expect(mcpJson.sdk?.exports).toEqual([
      'exportBlueprintToUsdz',
      'exportBlueprintToGlb',
      'exportBlueprintToStl',
      'exportBlueprintTo3mf',
      'verifySp1Token',
      'verifyMp1Token',
      'verifyDm1Token',
      'exportDioramaTo3mf',
      'verifyPv1Token',
      'exportPassportTo3mf',
      'verifyPv2Token',
      'exportConvoyTo3mf',
      'exportConvoyCharterSvg',
      'verifyTr1Token',
      'exportBracketTo3mf',
      'exportBracketWallchartSvg',
      'verifyRp1Token',
      'exportReplayTo3mf',
      'exportReplayStoryboardSvg',
      'decodeCfs1SignalToken',
      'verifyAt1Token',
      'exportAttestationTo3mf',
      'exportAttestationDiplomaSvg',
      'verifySb1Token',
      'decodeSbf1FountainFrames',
      'exportBundleTo3mf',
      'exportBundleFolioSvg',
      'detectPhygitalCapabilities',
    ]);
    expect(mcpJson.versions).toEqual({
      cf_relay: '4.4.0',
      openapi: '4.4.0',
      sdk: '2.8.0',
      imp1_firmware: '0.7.6',
      chessfighter: '44.2',
      waysong: '12.4',
      voxelcamp: '9.0',
    });
    expect(mcpJson.deep_links?.chessfighter_vc1_monument).toBe('https://chessfighter.inspiredmile.com/#vc={VC1_TOKEN}');
    expect(mcpJson.deep_links?.card_ledger_vc1_sleeve).toBe('https://inspiredmile.com/card#vc={VC1_TOKEN}');
    expect(mcpJson.ecosystem?.third_mile_waysong).toBe('https://waysong.inspiredmile.com/');
    expect(mcpJson.ecosystem?.fourth_mile_voxelcamp).toBe('https://voxelcamp.inspiredmile.com/');
    expect(mcpJson.stage_motifs).toEqual(
      expect.arrayContaining(['lantern', 'crown', 'rose', 'dagger', 'tempest', 'lute', 'mask', 'banner', 'ws1', 'vc1']),
    );
  });

  test('?lang=, UTF-8 ?alias=, capability matrix pills, and ?lite=1 3D tier work end-to-end across /vr, /story, and /theatre', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: { cookies: [], origins: [] },
      serviceWorkers: 'block',
    });
    const foreign: string[] = [];
    const ownOrigins = [E2E.webOrigin, E2E.webNoEmailOrigin];
    await context.route(
      (url) => !ownOrigins.some((o) => url.href === o || url.href.startsWith(`${o}/`)),
      async (route) => {
        if (!/^(data|blob|about):/.test(route.request().url())) {
          foreign.push(route.request().url());
        }
        await route.abort();
      },
    );
    const page = await context.newPage();

    const encAt1 = encodeURIComponent(SAMPLE_AT1);
    // Pre-age-gate check: zero foreign requests even with ?lang=ja, UTF-8 ?alias=加藤, and ?lite=1
    await page.goto(`/vr?at1=${encAt1}&alias=%E5%8A%A0%E8%97%A4&lang=ja&lite=1`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    expect(foreign, 'zero pre-age-gate foreign requests on /vr?at1=...&alias=加藤&lang=ja&lite=1').toEqual([]);

    await page.evaluate(() => {
      localStorage.setItem('inspired-mile-age-verified', 'adult');
    });
    await page.goto(`/vr?at1=${encAt1}&alias=%E5%8A%A0%E8%97%A4&lang=ja&lite=1`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#vr-capability-pill')).toBeVisible();
    await expect(page.locator('#vr-cap-lite-badge')).toBeVisible();
    await expect(page.locator('#vr-crossmile-chip')).toContainText('★ KATO (加藤)');
    await expect(page.locator('#vr-link-diploma-svg')).toHaveAttribute(
      'href',
      `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}&alias=%E5%8A%A0%E8%97%A4`,
    );
    await expect(page.locator('#vr-link-waysong')).toHaveAttribute(
      'href',
      `https://waysong.inspiredmile.com/?lang=ja#at1=${encAt1}`,
    );
    await expect(page.locator('#vr-link-chessfighter')).toHaveAttribute(
      'href',
      `https://chessfighter.inspiredmile.com/?lang=ja#at1=${encAt1}`,
    );

    const vrSnap = await page.evaluate(() => {
      const w = window as any;
      const aliasPlate = w.__vrEngine?.scene?.getMeshByName?.('vc1-alias-plate');
      return {
        storedLocale: localStorage.getItem('inspired-mile-locale'),
        prop: w.__sonnetVrAt1Prop,
        quality: w.__vrQualityProfile,
        cap: w.__vrCapabilities,
        aliasLabel: aliasPlate?.metadata?.aliasLabel ?? null,
      };
    });
    expect(vrSnap.storedLocale).toBe('ja');
    expect(vrSnap.prop?.displayName).toBe('加藤');
    expect(vrSnap.aliasLabel).toBe('★ KATO · 加藤');
    expect(vrSnap.quality).toMatchObject({
      lite: true,
      reason: 'url-lite',
      maxPixelRatio: 1,
      maxParticles: 24,
      shadowMapSize: 512,
    });
    expect(vrSnap.cap?.supportedTransports).toEqual(
      expect.arrayContaining(['SUN NFC URL Tap', 'CF-CHIRP Audio', '4×4 Virtual Plinth']),
    );
    await expectNoHorizontalOverflow(page, 'Japanese /vr?at1=...&alias=加藤&lang=ja&lite=1');

    // Navigate to /story with ?alias=加藤 (persisted ja locale carries without repeating ?lang=)
    await page.goto(`/story?at1=${encAt1}&alias=%E5%8A%A0%E8%97%A4`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('#vc-stat-expedition')).toContainText('★ KATO (加藤)');
    await expect(page.locator('#vc-link-diploma-svg')).toHaveAttribute(
      'href',
      `https://chessfighter.inspiredmile.com/ws/attestations/diploma.svg?token=${encAt1}&alias=%E5%8A%A0%E8%97%A4`,
    );
    await expect(page.locator('#vc-waysong-link')).toHaveAttribute(
      'href',
      `https://waysong.inspiredmile.com/?lang=ja#at1=${encAt1}`,
    );

    // Switch to Arabic RTL via ?lang=ar + ?alias=ليلى on /theatre?plinth=virtual
    await page.goto(`/theatre?at1=${encAt1}&alias=%D9%84%D9%8A%D9%84%D9%89&lang=ar&plinth=virtual`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#theatre-capability-pill')).toBeVisible();
    await expect(page.locator('#plinth-resonance-code')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#plinth-resonance-code')).toContainText('★ KATO (ليلى)');

    const theatreSnap = await page.evaluate(() => {
      const w = window as any;
      const aliasPlate = w.__theatre?.theatre?.scene?.getMeshByName?.('vc1-alias-plate');
      return {
        prop: w.__theatreAt1Prop,
        cap: w.__theatreCapabilities,
        aliasLabel: aliasPlate?.metadata?.aliasLabel ?? null,
      };
    });
    expect(theatreSnap.prop?.displayName).toBe('ليلى');
    expect(theatreSnap.aliasLabel).toBe('★ KATO · ليلى');
    expect(theatreSnap.cap?.supportedTransports).toEqual(
      expect.arrayContaining(['SUN NFC URL Tap', '4×4 Virtual Plinth']),
    );
    await expectNoHorizontalOverflow(page, 'Arabic RTL /theatre?at1=...&alias=ليلى&lang=ar&plinth=virtual');

    // Verify UTF-8 ?alias=葵 + ?lang=ja on SB1 Vault Chest (/vr & /story folio.svg)
    const encSb1 = encodeURIComponent(SAMPLE_SB1);
    await page.goto(`/vr?sb1=${encSb1}&alias=%E8%91%B5&lang=ja`);
    await expect(page.locator('#vr-crossmile-chip')).toHaveText(
      'SB1 · SBND-01 · 3-relic · ★ KATO (葵) · #E9526618',
    );
    await expect(page.locator('#vr-link-folio-svg')).toHaveAttribute(
      'href',
      `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}&alias=%E8%91%B5`,
    );
    const sb1VrAlias = await page.evaluate(
      () => (window as any).__vrEngine?.scene?.getMeshByName?.('vc1-alias-plate')?.metadata?.aliasLabel ?? null,
    );
    expect(sb1VrAlias).toBe('★ KATO · 葵');

    await page.goto(`/story?sb1=${encSb1}&alias=%E8%91%B5`);
    await expect(page.locator('#vc-link-folio-svg')).toHaveAttribute(
      'href',
      `https://chessfighter.inspiredmile.com/ws/bundles/folio.svg?token=${encSb1}&alias=%E8%91%B5`,
    );
    expect(
      foreign.filter((u) => !u.startsWith('https://plausible.io/')),
      'zero external font or unexpected foreign requests across ja and ar',
    ).toEqual([]);

    await context.close();
  });
});
