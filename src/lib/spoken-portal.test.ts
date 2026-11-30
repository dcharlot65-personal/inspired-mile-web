import { describe, expect, it } from 'vitest';
import {
  CURATED_CHRONICLE_VERSES,
  CURATED_SONNET_WORLDS,
  CURATED_WAYSONG_LP,
  buildAgentMorfCurl,
  buildArenaDeepLink,
  buildCardLedgerDeepLink,
  buildChronicleDeepLink,
  buildWaysongLpDeepLink,
  buildWishDeepLink,
  parseInboundCrossMileCarry,
} from './spoken-portal';
import { decodeSovereignDigiCard } from './story-mode';

describe('Cross-Mile CFW1 Spoken Sanctuary, WS1 LP & 1001 Nights portal helpers', () => {
  it('ships four curated CFW1 + CFDR1 fallback entries with Simple and Painted stages', () => {
    expect(CURATED_SONNET_WORLDS).toHaveLength(4);
    expect(
      CURATED_SONNET_WORLDS.every(
        (w) => w.code.startsWith('CFW1-') || w.code.startsWith('CFDR1-'),
      ),
    ).toBe(true);
    expect(CURATED_SONNET_WORLDS.some((w) => w.code.startsWith('CFW1-'))).toBe(true);
    expect(CURATED_SONNET_WORLDS.some((w) => w.code.startsWith('CFDR1-'))).toBe(true);
    expect(CURATED_SONNET_WORLDS.some((w) => w.paint_stage === 'simple')).toBe(true);
    expect(CURATED_SONNET_WORLDS.some((w) => w.paint_stage === 'painted')).toBe(true);
  });

  it('ships a CRC-8-verified WLP-01 Meiji Survey Steam-Coupe LP and two curated 1001 Nights chronicle verses', () => {
    const decoded = decodeSovereignDigiCard(CURATED_WAYSONG_LP.ws_code);
    expect(decoded?.format).toBe('WS1');
    expect(decoded?.waysongTransit).toBe('Meiji Survey Steam-Coupe');
    expect(CURATED_WAYSONG_LP.record_id).toBe('WLP-01');
    expect(CURATED_CHRONICLE_VERSES).toHaveLength(2);
    expect(
      buildChronicleDeepLink(
        CURATED_CHRONICLE_VERSES[0].world,
        CURATED_CHRONICLE_VERSES[0].keyword,
        CURATED_CHRONICLE_VERSES[0].seed,
      ),
    ).toBe('/story#tale=lute');
    expect(
      buildChronicleDeepLink(
        CURATED_CHRONICLE_VERSES[1].world,
        CURATED_CHRONICLE_VERSES[1].keyword,
        CURATED_CHRONICLE_VERSES[1].seed,
      ),
    ).toBe('https://waysong.inspiredmile.com/#tale=omnibus&seed=778899');
  });

  it('builds WebGPU spoken arena deep links with cfw1, cfdr1 reel, model, and URL-encoded wish', () => {
    expect(buildArenaDeepLink('CFW1-AgICAAH1', 'jade lanterns low gravity', 'inkling-2-mini')).toBe(
      'https://chessfighter.inspiredmile.com/#mode=spoken&cfw1=CFW1-AgICAAH1&model=inkling-2-mini&wish=jade%20lanterns%20low%20gravity',
    );
    expect(buildArenaDeepLink('CFDR1-RFIBKgkREAQsIHM', 'kurosawa rain', 'inkling-2-mini')).toBe(
      'https://chessfighter.inspiredmile.com/#mode=spoken&reel=CFDR1-RFIBKgkREAQsIHM&model=inkling-2-mini',
    );
    expect(buildWishDeepLink('rainy dusk towers', 'gemma-4-e2b-web')).toBe(
      'https://chessfighter.inspiredmile.com/#mode=spoken&model=gemma-4-e2b-web&wish=rainy%20dusk%20towers',
    );
  });

  it('builds 1001 Nights Chronicle deep links across sonnetman, waysong, and chessfighter plus WS1 LP links', () => {
    expect(buildChronicleDeepLink('sonnetman', 'lute')).toBe('/story#tale=lute');
    expect(buildChronicleDeepLink('sonnetman', 'lute', 445566)).toBe('/story#tale=lute&seed=445566');
    expect(buildChronicleDeepLink('waysong', 'omnibus', 778899)).toBe(
      'https://waysong.inspiredmile.com/#tale=omnibus&seed=778899',
    );
    expect(buildChronicleDeepLink('chessfighter', 'banner', 3711605959)).toBe(
      'https://chessfighter.inspiredmile.com/#tale=banner&seed=3711605959',
    );

    const ws1 = CURATED_WAYSONG_LP.ws_code;
    expect(buildWaysongLpDeepLink(ws1)).toBe(
      `https://waysong.inspiredmile.com/#ws=${encodeURIComponent(ws1)}`,
    );
    expect(buildCardLedgerDeepLink(ws1)).toBe(
      `https://inspiredmile.com/card#ws=${encodeURIComponent(ws1)}`,
    );
    expect(buildWaysongLpDeepLink('IM1-CF-Kato-01')).toBe(
      'https://waysong.inspiredmile.com/#card=IM1-CF-Kato-01',
    );
    expect(buildCardLedgerDeepLink('IM1-CF-Kato-01')).toBe(
      'https://inspiredmile.com/card#card=IM1-CF-Kato-01',
    );
  });

  it('parses inbound ?card=WS1-..., #ws=WS1-..., ?card=IM..., and #tale=<kw>&seed=<N> carry URLs', () => {
    const ws1 = CURATED_WAYSONG_LP.ws_code;
    const inboundWs = parseInboundCrossMileCarry({ search: `?card=${encodeURIComponent(ws1)}` });
    expect(inboundWs?.kind).toBe('ws1');
    expect(inboundWs?.chipText).toContain('Meiji Survey Steam-Coupe');
    expect(inboundWs?.storyHref).toBe(`/story?card=${encodeURIComponent(ws1)}`);
    expect(inboundWs?.waysongHref).toBe(`https://waysong.inspiredmile.com/#ws=${encodeURIComponent(ws1)}`);
    expect(inboundWs?.chessHref).toBe(
      `https://chessfighter.inspiredmile.com/#mode=story&chapter=7&card=${encodeURIComponent(ws1)}`,
    );
    expect(inboundWs?.ledgerHref).toBe(`https://inspiredmile.com/card#ws=${encodeURIComponent(ws1)}`);

    const inboundTale = parseInboundCrossMileCarry({ hash: '#tale=omnibus&seed=778899' });
    expect(inboundTale?.kind).toBe('tale');
    expect(inboundTale?.chipText).toBe('[omnibus] · seed 778899');
    expect(inboundTale?.storyHref).toBe('/story#tale=omnibus&seed=778899');
    expect(inboundTale?.waysongHref).toBe('https://waysong.inspiredmile.com/#tale=omnibus&seed=778899');
    expect(inboundTale?.chessHref).toBe('https://chessfighter.inspiredmile.com/#tale=omnibus&seed=778899');
    expect(inboundTale?.ledgerHref).toBe('https://inspiredmile.com/card#tale=omnibus&seed=778899');

    expect(parseInboundCrossMileCarry({ search: '', hash: '' })).toBeNull();
    expect(parseInboundCrossMileCarry({ search: '?card=WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEI' })).toBeNull();
    expect(parseInboundCrossMileCarry({ search: '?card=WS1-ARkgAGQNXAAwDCooHk5BOmQ4KEF' })).toBeNull();
  });

  it('formats the 1-line 0x28 BYO-Agent curl snippet with inkling-2-mini default', () => {
    const cmd = buildAgentMorfCurl('low gravity sanctum', 'tier0-rust');
    expect(cmd).toContain('curl -X POST https://chessfighter.inspiredmile.com/ws/agent/morf');
    expect(cmd).toContain('"model":"inkling-2-mini"');
    expect(cmd).toContain('"wish":"low gravity sanctum"');
  });
});
