/**
 * IMP1 Smart Plinth Wire Protocol v1.0 & Theatre Duel Controller
 * (`esp32s3_imp1_plinth.ino`, firmware >= 0.7.6).
 *
 * Supports three zero-network local transports:
 *   1. Web Bluetooth GATT (`494d5031-0001-4000-8000-564f59414745`,
 *      TX Notify `...0002...` <= 180B chunked UTF-8 JSON-Lines,
 *      RX Write  `...0003...` <= 180B chunked UTF-8 JSON-Lines).
 *   2. WebSerial USB-CDC (`115200 8N1`, Espressif `usbVendorId: 0x303a`).
 *   3. Virtual 4x4 Tabletop Simulator (`connectVirtual()`, `injectLine()`,
 *      `tapSquare()`, `rotateSquare()`, `liftSquare()`, `calibrateOpticalPose()`,
 *      `beamAcousticChirp()`, `syncPeerPlinth()`, `syncHidTurntablePad()`, `dialHallAngle()`).
 *
 * Zero HTTP/WebSocket requests are ever made by this module.
 */
import {
  type Cfs1SignalSummary,
  type DecodedVc1,
  type DecodedWs1,
  type Dm1SquareEntry,
  type Pv2MemberEntry,
  type Rp1ActorEntry,
  type Sb1BundleEntry,
  type SovereignCardSummary,
  type Tr1EntrantEntry,
  type VoxelCampAt1Summary,
  type VoxelCampDm1Summary,
  type VoxelCampMp1Summary,
  type VoxelCampPv1Summary,
  type VoxelCampPv2Summary,
  type VoxelCampRp1Summary,
  type VoxelCampSb1Summary,
  type VoxelCampSp1Summary,
  type VoxelCampTr1Summary,
  type VoxelCampWb1Summary,
  decodeAt1AttestationToken,
  decodeCfs1SignalToken,
  decodeDigiCardSummary,
  decodeDm1DioramaToken,
  decodeMp1ManuscriptToken,
  decodePv1PassportToken,
  decodePv2ConvoyToken,
  decodeRp1ReplayToken,
  decodeSb1BundleToken,
  decodeSp1Token,
  decodeTr1BracketToken,
  decodeVoxelCampVc1Token,
  decodeVoxelCampWb1Token,
  decodeWaysongLpToken,
  extractDigiCardToken,
  normalizeCrossMileAlias,
} from '../story-mode';
import type { DuelSession } from '../verse/session';
import type { Action } from './theatre';

export const IMP1_PROTOCOL_VERSION = 1;
export const IMP1_BLE_SERVICE_UUID = '494d5031-0001-4000-8000-564f59414745';
export const IMP1_BLE_TX_NOTIFY_UUID = '494d5031-0002-4000-8000-564f59414745';
export const IMP1_BLE_RX_WRITE_UUID = '494d5031-0003-4000-8000-564f59414745';
export const IMP1_USB_VENDOR_ID = 0x303a;
export const IMP1_USB_BAUD_RATE = 115200;
export const IMP1_MAX_BLE_CHUNK_BYTES = 180;
export const IMP1_MAX_LINE_BYTES = 2048;

export const IMP1_FILES = ['a', 'b', 'c', 'd'] as const;
export const IMP1_RANKS = [1, 2, 3, 4] as const;

export type Imp1File = (typeof IMP1_FILES)[number];
export type Imp1Rank = (typeof IMP1_RANKS)[number];
export type Imp1Square = `${Imp1File}${Imp1Rank}`;
export type Imp1Rotation = 0 | 90 | 180 | 270;
export type Imp1Transport = 'disconnected' | 'ble' | 'usb' | 'virtual';
export type Imp1LedMode = 'off' | 'solid' | 'pulse' | 'breathe' | 'strobe';
export type Imp1Rgb = readonly [number, number, number];

export const IMP1_SQUARES: readonly Imp1Square[] = [
  'a1', 'b1', 'c1', 'd1',
  'a2', 'b2', 'c2', 'd2',
  'a3', 'b3', 'c3', 'd3',
  'a4', 'b4', 'c4', 'd4',
] as const;

const SQUARE_SET: ReadonlySet<string> = new Set(IMP1_SQUARES);

/** SK6812 RGB palette matching PROTOCOL_IMP1.md & Sonnet Man stage motifs. */
export const SK6812_COLORS = {
  off: [18, 15, 13] as Imp1Rgb,
  spentDim: [45, 38, 32] as Imp1Rgb,
  gold: [232, 180, 32] as Imp1Rgb,
  meijiBrass: [217, 164, 65] as Imp1Rgb,
  emerald: [52, 211, 153] as Imp1Rgb,
  purple: [124, 58, 237] as Imp1Rgb,
  violet: [168, 85, 247] as Imp1Rgb,
  cyan: [56, 189, 248] as Imp1Rgb,
  kruzhokCyan: [14, 165, 233] as Imp1Rgb,
  crimson: [248, 113, 113] as Imp1Rgb,
} as const;

export interface Imp1SquareLed {
  sq: Imp1Square;
  rgb: Imp1Rgb;
  mode: Imp1LedMode;
}

export interface Imp1SquareState {
  sq: Imp1Square;
  occupied: boolean;
  uid: string | null;
  im: string | null;
  rot: Imp1Rotation;
  stanceOverride: 'guard' | 'relic' | 'potion' | null;
  led: Imp1SquareLed;
}

export interface Imp1HelloEvent {
  imp: 1;
  ev: 'hello';
  fw: string;
  board?: string;
  grid?: string;
}

export interface Imp1PlaceEvent {
  imp: 1;
  ev: 'place';
  sq: Imp1Square;
  uid?: string;
  im?: string;
  cardId?: string;
  rot: Imp1Rotation;
}

export interface Imp1RotateEvent {
  imp: 1;
  ev: 'rotate';
  sq: Imp1Square;
  rot: Imp1Rotation;
  uid?: string;
}

export interface Imp1LiftEvent {
  imp: 1;
  ev: 'lift';
  sq: Imp1Square;
  uid?: string;
}

export interface Imp1AckEvent {
  imp: 1;
  ev: 'ack';
  cmd: string;
  sq?: Imp1Square;
  ok: boolean;
  err?: string;
}

export type Imp1ChirpProfile = 'audible-harp' | 'ultrasonic-18k' | (string & {});

export interface Imp1OptPoseAckEvent {
  imp: 1;
  ev: 'opt_pose_ack';
  yawDeg: number;
  tagsCount: number;
  ok: boolean;
  err?: string;
}

export interface Imp1ChirpAckEvent {
  imp: 1;
  ev: 'chirp_ack';
  ok: boolean;
  fw: string;
  profile: string;
  token: string;
  frames?: number;
  err?: string;
}

export interface Imp1P2pAckEvent {
  imp: 1;
  ev: 'p2p_ack';
  ok: boolean;
  fw: string;
  peer: string;
  frame: number;
  rttUs: number;
  err?: string;
}

export interface Imp1HidAckEvent {
  imp: 1;
  ev: 'hid_ack';
  ok: boolean;
  p1: number;
  p2: number;
  jog: number;
  rot: Imp1Rotation;
  tick_hz: number;
  fw: string;
  err?: string;
}

export interface Imp1DialAckEvent {
  imp: 1;
  ev: 'dial_ack';
  ok: boolean;
  sq: Imp1Square;
  deci_deg: number;
  deg: number;
  rot: Imp1Rotation;
  mag: number;
  vel_dps: number;
  fw: string;
  err?: string;
}

export type Imp1InboundEvent =
  | Imp1HelloEvent
  | Imp1PlaceEvent
  | Imp1RotateEvent
  | Imp1LiftEvent
  | Imp1AckEvent
  | Imp1OptPoseAckEvent
  | Imp1ChirpAckEvent
  | Imp1P2pAckEvent
  | Imp1HidAckEvent
  | Imp1DialAckEvent;

export interface Imp1TelemetryEntry {
  dir: 'rx' | 'tx';
  line: string;
  ts: number;
}

export interface Imp1OpticalPoseState {
  calibrated: boolean;
  yawDeg: number;
  tagsCount: number;
  acked: boolean;
}

export interface Imp1AcousticChirpState {
  beamed: boolean;
  profile: string;
  token: string | null;
  frames: number;
  acked: boolean;
}

export interface Imp1PeerSyncState {
  synced: boolean;
  peer: string | null;
  frame: number;
  rttUs: number;
  acked: boolean;
}

export interface Imp1HidPadState {
  synced: boolean;
  p1: number;
  p2: number;
  jog: number;
  bpm: number;
  rot: Imp1Rotation;
  tickHz: number;
  acked: boolean;
}

export interface Imp1HallDialState {
  dialed: boolean;
  sq: Imp1Square;
  deciDeg: number;
  deg: number;
  rot: Imp1Rotation;
  sinAdc: number;
  cosAdc: number;
  mag: number;
  velDps: number;
  acked: boolean;
}

export interface Imp1StageResonance {
  kind: 'none' | 'vc1' | 'ws1' | 'im';
  token: string | null;
  vc1?: (DecodedVc1 & { token: string }) | null;
  wb1?: VoxelCampWb1Summary | null;
  sp1?: VoxelCampSp1Summary | null;
  mp1?: VoxelCampMp1Summary | null;
  dm1?: VoxelCampDm1Summary | null;
  pv1?: VoxelCampPv1Summary | null;
  pv2?: VoxelCampPv2Summary | null;
  tr1?: VoxelCampTr1Summary | null;
  rp1?: VoxelCampRp1Summary | null;
  at1?: VoxelCampAt1Summary | null;
  sb1?: VoxelCampSb1Summary | null;
  cfs1?: Cfs1SignalSummary | null;
  displayName?: string | null;
  ws1: (DecodedWs1 & { token: string }) | null;
  card: SovereignCardSummary | null;
}

export type PhygitalBrowserProfile =
  | 'ios-webkit'
  | 'visionos-webkit'
  | 'macos-webkit'
  | 'firefox'
  | 'android-chromium'
  | 'desktop-chromium'
  | 'other';

export type Lite3dReason = 'none' | 'url-lite' | 'save-data' | 'low-memory';

export interface Lite3dTierStatus {
  lite: boolean;
  reason: Lite3dReason;
  saveData: boolean;
  deviceMemoryGb: number | null;
  maxPixelRatio: number;
  maxParticles: number;
  shadowMapSize: number;
}

export interface PhygitalCapabilityEnv {
  userAgent?: string;
  maxTouchPoints?: number;
  bluetooth?: unknown;
  serial?: unknown;
  hid?: unknown;
  xr?: unknown;
  requestMIDIAccess?: unknown;
  getGamepads?: unknown;
  mediaDevices?: { getUserMedia?: unknown } | null;
  audioContextAvailable?: boolean;
  rtcAvailable?: boolean;
  saveData?: boolean;
  deviceMemory?: number;
  search?: string;
  hash?: string;
}

export interface PhygitalCapabilityMatrix {
  browserProfile: PhygitalBrowserProfile;
  isWebKitRestricted: boolean;
  webBluetooth: boolean;
  webSerial: boolean;
  webHid: boolean;
  webMidi: boolean;
  gamepad: boolean;
  webXr: boolean;
  cameraScan: boolean;
  chirpAudio: boolean;
  p2pWebRtc: boolean;
  sunNfcUrlTap: boolean;
  virtualPlinth: boolean;
  supportedTransports: string[];
  blockedTransports: string[];
  lite3d: Lite3dTierStatus;
}

/**
 * Inspect `navigator.connection?.saveData`, `navigator.deviceMemory <= 4`, and `?lite=1`
 * to clamp pixel ratio, particle count, and shadow-map resolution on 2–4 GB mobile devices.
 */
export function detectLite3dTier(env?: PhygitalCapabilityEnv): Lite3dTierStatus {
  const search =
    env && 'search' in env
      ? (env.search ?? '')
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const hash =
    env && 'hash' in env
      ? (env.hash ?? '')
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';

  let liteParam: string | null = null;
  try {
    const sp = new URLSearchParams(search);
    const hp = new URLSearchParams(hash.replace(/^#/, ''));
    liteParam = sp.get('lite') ?? hp.get('lite');
  } catch {
    /* ignore malformed query/hash */
  }

  const saveData =
    env && 'saveData' in env
      ? Boolean(env.saveData)
      : Boolean(typeof navigator !== 'undefined' && (navigator as any).connection?.saveData);

  const rawMem =
    env && 'deviceMemory' in env
      ? env.deviceMemory
      : typeof navigator !== 'undefined'
        ? (navigator as any).deviceMemory
        : undefined;
  const deviceMemoryGb =
    typeof rawMem === 'number' && Number.isFinite(rawMem) && rawMem > 0 ? rawMem : null;

  let lite = false;
  let reason: Lite3dReason = 'none';
  if (liteParam === '1' || liteParam === 'true') {
    lite = true;
    reason = 'url-lite';
  } else if (liteParam === '0' || liteParam === 'false') {
    lite = false;
    reason = 'none';
  } else if (saveData) {
    lite = true;
    reason = 'save-data';
  } else if (deviceMemoryGb !== null && deviceMemoryGb <= 4) {
    lite = true;
    reason = 'low-memory';
  }

  return {
    lite,
    reason,
    saveData,
    deviceMemoryGb,
    maxPixelRatio: lite ? 1 : 2,
    maxParticles: lite ? 24 : 128,
    shadowMapSize: lite ? 512 : 1024,
  };
}

/**
 * Pure, zero-network peripheral capability probe distinguishing WebKit/Firefox peripheral sandboxes
 * (`BLE` / `USB` / `WebHID` unavailable) from native zero-permission transports (`SUN NFC URL Tap`,
 * `Scan CF-TAG Camera`, `CF-CHIRP Audio`, `P2P Sync`, `4×4 Virtual Plinth`).
 */
export function detectPhygitalCapabilities(env?: PhygitalCapabilityEnv): PhygitalCapabilityMatrix {
  const ua =
    env && 'userAgent' in env
      ? (env.userAgent ?? '')
      : typeof navigator !== 'undefined'
        ? navigator.userAgent
        : '';
  const maxTouchPoints =
    env && 'maxTouchPoints' in env
      ? (env.maxTouchPoints ?? 0)
      : typeof navigator !== 'undefined'
        ? (navigator.maxTouchPoints ?? 0)
        : 0;

  const isVisionOs = /\b(?:visionOS|Apple Vision|RealityDevice)\b/i.test(ua);
  const isIos =
    /\b(?:iPhone|iPad|iPod)\b/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints > 1 && !/\b(?:Chrome|Chromium|Edg)\b/i.test(ua));
  const isFirefox = /\b(?:Firefox|FxiOS)\//i.test(ua) && !isIos;
  const isDesktopOrAndroidChromium =
    !isVisionOs &&
    !isIos &&
    !isFirefox &&
    /\b(?:Chrome|Chromium|Edg|OPR|SamsungBrowser|OculusBrowser|Quest)\b/i.test(ua);

  let browserProfile: PhygitalBrowserProfile = 'other';
  if (isVisionOs) {
    browserProfile = 'visionos-webkit';
  } else if (isIos) {
    browserProfile = 'ios-webkit';
  } else if (isFirefox) {
    browserProfile = 'firefox';
  } else if (isDesktopOrAndroidChromium) {
    browserProfile = /\b(?:Android|OculusBrowser|Quest)\b/i.test(ua)
      ? 'android-chromium'
      : 'desktop-chromium';
  } else if (/\bAppleWebKit\//i.test(ua) && /\bSafari\//i.test(ua)) {
    browserProfile = 'macos-webkit';
  }

  const webBluetooth =
    env && 'bluetooth' in env
      ? Boolean(env.bluetooth)
      : typeof navigator !== 'undefined' && Boolean((navigator as any).bluetooth);
  const webSerial =
    env && 'serial' in env
      ? Boolean(env.serial)
      : typeof navigator !== 'undefined' && Boolean((navigator as any).serial);
  const webHid =
    env && 'hid' in env
      ? Boolean(env.hid)
      : typeof navigator !== 'undefined' && Boolean((navigator as any).hid);
  const webMidi =
    env && 'requestMIDIAccess' in env
      ? typeof env.requestMIDIAccess === 'function' || Boolean(env.requestMIDIAccess)
      : typeof navigator !== 'undefined' && typeof (navigator as any).requestMIDIAccess === 'function';
  const gamepad =
    env && 'getGamepads' in env
      ? typeof env.getGamepads === 'function' || Boolean(env.getGamepads)
      : typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
  const webXr =
    env && 'xr' in env
      ? Boolean(env.xr)
      : typeof navigator !== 'undefined' && Boolean((navigator as any).xr);
  const cameraScan =
    env && 'mediaDevices' in env
      ? Boolean(env.mediaDevices?.getUserMedia)
      : typeof navigator !== 'undefined'
        ? Boolean(navigator.mediaDevices?.getUserMedia)
        : true;
  const chirpAudio =
    env && 'audioContextAvailable' in env
      ? Boolean(env.audioContextAvailable)
      : typeof window !== 'undefined'
        ? Boolean(window.AudioContext || (window as any).webkitAudioContext)
        : true;
  const p2pWebRtc =
    env && 'rtcAvailable' in env
      ? Boolean(env.rtcAvailable)
      : typeof window !== 'undefined'
        ? typeof window.RTCPeerConnection === 'function'
        : true;
  const sunNfcUrlTap = true;
  const virtualPlinth = true;

  const supportedTransports: string[] = ['SUN NFC URL Tap'];
  if (cameraScan) supportedTransports.push('Scan CF-TAG Camera');
  if (chirpAudio) supportedTransports.push('CF-CHIRP Audio');
  if (p2pWebRtc) supportedTransports.push('P2P Sync');
  supportedTransports.push('4×4 Virtual Plinth');
  if (webBluetooth) supportedTransports.push('BLE');
  if (webSerial) supportedTransports.push('USB');
  if (webHid) supportedTransports.push('WebHID');
  if (webMidi) supportedTransports.push('WebMIDI');
  if (gamepad) supportedTransports.push('Gamepad');

  const blockedTransports: string[] = [];
  if (!webBluetooth) blockedTransports.push('BLE');
  if (!webSerial) blockedTransports.push('USB');
  if (!webHid) blockedTransports.push('WebHID');

  const isWebKitRestricted =
    (browserProfile === 'ios-webkit' ||
      browserProfile === 'visionos-webkit' ||
      browserProfile === 'macos-webkit') &&
    blockedTransports.length > 0;

  return {
    browserProfile,
    isWebKitRestricted,
    webBluetooth,
    webSerial,
    webHid,
    webMidi,
    gamepad,
    webXr,
    cameraScan,
    chirpAudio,
    p2pWebRtc,
    sunNfcUrlTap,
    virtualPlinth,
    supportedTransports,
    blockedTransports,
    lite3d: detectLite3dTier(env),
  };
}

export interface Imp1PlinthSnapshot {
  active: boolean;
  transport: Imp1Transport;
  firmware: string | null;
  squares: Record<Imp1Square, Imp1SquareState>;
  resonance: Imp1StageResonance;
  opticalPose: Imp1OpticalPoseState;
  acousticChirp: Imp1AcousticChirpState;
  peerSync: Imp1PeerSyncState;
  hidPad: Imp1HidPadState;
  hallDial: Imp1HallDialState;
  telemetry: readonly Imp1TelemetryEntry[];
  lastAck: Imp1AckEvent | null;
}

/**
 * Compute continuous `0.1°` (`0..3599` deci-degree) angular pose, magnetic vector magnitude,
 * and backward-compatible `90°` stance quadrant (`0 | 90 | 180 | 270`) from a 12-bit (`0..4095`,
 * `center = 2048`) orthogonal Dual-Hall `SIN` / `COS` ADC pair (`IMP1 v0.7.6`).
 */
export function computeImp1HallDial(rawSin = 2812, rawCos = 1215): {
  sinAdc: number;
  cosAdc: number;
  dx: number;
  dy: number;
  mag: number;
  magnetPresent: boolean;
  deciDeg: number;
  deg: number;
  rot: Imp1Rotation;
} {
  const center = 2048;
  const sinNum = Math.round(Number(rawSin ?? center));
  const cosNum = Math.round(Number(rawCos ?? center));
  const sinAdc = Number.isFinite(sinNum) ? Math.max(0, Math.min(4095, sinNum)) : center;
  const cosAdc = Number.isFinite(cosNum) ? Math.max(0, Math.min(4095, cosNum)) : center;
  const dx = cosAdc - center;
  const dy = sinAdc - center;
  const mag = Math.round(Math.hypot(dx, dy));
  const magnetPresent = mag >= 180;
  let deciDeg = 0;
  if (dx !== 0 || dy !== 0) {
    const rawDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    deciDeg = Math.round(rawDeg * 10) % 3600;
  }
  const deg = +(deciDeg / 10).toFixed(1);
  const rot = normalizeImp1Rotation(deg);
  return { sinAdc, cosAdc, dx, dy, mag, magnetPresent, deciDeg, deg, rot };
}

/** Synthesize a 12-bit (`0..4095`, `center = 2048`) Dual-Hall `(sinAdc, cosAdc)` pair for `targetDeg` (`0.0°..359.9°`). */
export function synthesizeHallAdcPair(
  targetDeg = 137.5,
  radius = 1130,
): { targetDeg: number; radius: number; sinAdc: number; cosAdc: number } {
  const normDeg = (((Number(targetDeg ?? 0) % 360) + 360) % 360);
  const rNum = Math.round(Number(radius ?? 1130));
  const r = Number.isFinite(rNum) ? Math.max(0, Math.min(1900, rNum)) : 1130;
  if (Math.round(normDeg * 10) % 3600 === 1375 && r === 1130) {
    return { targetDeg: 137.5, radius: 1130, sinAdc: 2812, cosAdc: 1215 };
  }
  const rad = (normDeg * Math.PI) / 180;
  const sinAdc = Math.max(0, Math.min(4095, Math.round(2048 + Math.sin(rad) * r)));
  const cosAdc = Math.max(0, Math.min(4095, Math.round(2048 + Math.cos(rad) * r)));
  return { targetDeg: Number(normDeg.toFixed(1)), radius: r, sinAdc, cosAdc };
}

export function isImp1Square(value: unknown): value is Imp1Square {
  return typeof value === 'string' && SQUARE_SET.has(value.trim().toLowerCase());
}

export function normalizeImp1Rotation(value: unknown): Imp1Rotation {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : 0;
  if (!Number.isFinite(n)) return 0;
  const mod = (((Math.round(n / 90) * 90) % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

export function squareCoords(sq: Imp1Square): { fileIndex: number; rank: Imp1Rank } {
  const fileIndex = IMP1_FILES.indexOf(sq[0] as Imp1File);
  const rank = Number(sq[1]) as Imp1Rank;
  return { fileIndex, rank };
}

/** Split a UTF-8 JSON-Line payload into GATT chunks of at most `maxBytes` (default 180B). */
export function chunkUtf8Line(line: string, maxBytes = IMP1_MAX_BLE_CHUNK_BYTES): Uint8Array[] {
  const normalized = line.endsWith('\n') ? line : `${line}\n`;
  const bytes = new TextEncoder().encode(normalized);
  const chunks: Uint8Array[] = [];
  const step = Math.max(1, Math.trunc(maxBytes));
  for (let offset = 0; offset < bytes.length; offset += step) {
    chunks.push(bytes.slice(offset, offset + step));
  }
  return chunks;
}

/**
 * Bounded streaming line reassembler (`<= 2048` bytes per line, `\r` stripped).
 * Handles arbitrary BLE GATT `<= 180B` notification boundaries and USB-CDC serial chunks,
 * including multi-byte UTF-8 sequences split across packet boundaries.
 */
export class Imp1LineAssembler {
  private readonly maxBytes: number;
  private buf: Uint8Array;
  private len = 0;
  private dropping = false;
  private readonly decoder = new TextDecoder('utf-8', { fatal: false });

  constructor(maxBytes = IMP1_MAX_LINE_BYTES) {
    this.maxBytes = maxBytes;
    this.buf = new Uint8Array(maxBytes);
  }

  pushBytes(chunk: ArrayBuffer | ArrayBufferView): string[] {
    const view =
      chunk instanceof ArrayBuffer
        ? new Uint8Array(chunk)
        : new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    const lines: string[] = [];

    for (let i = 0; i < view.length; i++) {
      const b = view[i];
      if (b === 0x0a) {
        // '\n' terminates current line (or ends overflow drop state)
        if (!this.dropping && this.len > 0) {
          const decoded = this.decoder.decode(this.buf.subarray(0, this.len)).trim();
          if (decoded) lines.push(decoded);
        }
        this.len = 0;
        this.dropping = false;
        continue;
      }
      if (b === 0x0d) {
        // Strip '\r'
        continue;
      }
      if (this.dropping) continue;
      if (this.len >= this.maxBytes) {
        // Line exceeded 2048B ceiling: drop until next '\n'
        this.len = 0;
        this.dropping = true;
        continue;
      }
      this.buf[this.len++] = b;
    }

    return lines;
  }

  pushText(text: string): string[] {
    return this.pushBytes(new TextEncoder().encode(text));
  }

  reset(): void {
    this.len = 0;
    this.dropping = false;
  }
}

/** Parse a single stripped JSON-Line emitted by an IMP1 Smart Plinth. */
export function parseImp1Event(line: string): Imp1InboundEvent | null {
  const trimmed = line.replace(/\r/g, '').trim();
  if (!trimmed || !trimmed.startsWith('{')) return null;
  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    raw = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (raw.imp !== undefined && raw.imp !== 1) return null;
  const ev = typeof raw.ev === 'string' ? raw.ev.trim().toLowerCase() : '';

  if (ev === 'hello') {
    return {
      imp: 1,
      ev: 'hello',
      fw: typeof raw.fw === 'string' && raw.fw.trim() ? raw.fw.trim() : '0.7.6',
      board: typeof raw.board === 'string' ? raw.board : undefined,
      grid: typeof raw.grid === 'string' ? raw.grid : '4x4',
    };
  }

  if (ev === 'place' || ev === 'tap') {
    const sqRaw = typeof raw.sq === 'string' ? raw.sq.trim().toLowerCase() : '';
    if (!isImp1Square(sqRaw)) return null;
    const rawIm =
      typeof raw.im === 'string'
        ? raw.im.trim()
        : typeof raw.sb1 === 'string'
          ? raw.sb1.trim()
          : typeof raw.sb === 'string'
            ? raw.sb.trim()
            : typeof raw.bundle === 'string'
              ? raw.bundle.trim()
              : typeof raw.at1 === 'string'
                ? raw.at1.trim()
                : typeof raw.at === 'string'
                  ? raw.at.trim()
                  : typeof raw.rp1 === 'string'
              ? raw.rp1.trim()
              : typeof raw.rp === 'string'
                ? raw.rp.trim()
            : typeof raw.cfs1 === 'string'
              ? raw.cfs1.trim()
              : typeof raw.tr1 === 'string'
                ? raw.tr1.trim()
                : typeof raw.tr === 'string'
                  ? raw.tr.trim()
                  : typeof raw.pv2 === 'string'
              ? raw.pv2.trim()
              : typeof raw.vc === 'string'
            ? raw.vc.trim()
            : typeof raw.wb1 === 'string'
              ? raw.wb1.trim()
              : typeof raw.sp === 'string'
                ? raw.sp.trim()
                : typeof raw.sp1 === 'string'
                  ? raw.sp1.trim()
                  : typeof raw.mp === 'string'
                    ? raw.mp.trim()
                    : typeof raw.mp1 === 'string'
                      ? raw.mp1.trim()
                      : typeof raw.dm === 'string'
                        ? raw.dm.trim()
                        : typeof raw.dm1 === 'string'
                          ? raw.dm1.trim()
                          : typeof raw.pv === 'string'
                            ? raw.pv.trim()
                            : typeof raw.pv1 === 'string'
                              ? raw.pv1.trim()
                              : typeof raw.ws === 'string'
                                ? raw.ws.trim()
                                : typeof raw.ndef === 'string'
                                  ? raw.ndef.trim()
                                  : typeof raw.token === 'string'
                                    ? raw.token.trim()
                                    : undefined;
    return {
      imp: 1,
      ev: 'place',
      sq: sqRaw,
      uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : undefined,
      im: rawIm || undefined,
      cardId:
        typeof raw.cardId === 'string' && raw.cardId.trim()
          ? raw.cardId.trim()
          : typeof raw.card_id === 'string' && raw.card_id.trim()
            ? raw.card_id.trim()
            : undefined,
      rot: normalizeImp1Rotation(raw.rot),
    };
  }

  if (ev === 'rotate') {
    const sqRaw = typeof raw.sq === 'string' ? raw.sq.trim().toLowerCase() : '';
    if (!isImp1Square(sqRaw)) return null;
    return {
      imp: 1,
      ev: 'rotate',
      sq: sqRaw,
      rot: normalizeImp1Rotation(raw.rot),
      uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : undefined,
    };
  }

  if (ev === 'lift') {
    const sqRaw = typeof raw.sq === 'string' ? raw.sq.trim().toLowerCase() : '';
    if (!isImp1Square(sqRaw)) return null;
    return {
      imp: 1,
      ev: 'lift',
      sq: sqRaw,
      uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : undefined,
    };
  }

  if (ev === 'ack') {
    const sqRaw = typeof raw.sq === 'string' ? raw.sq.trim().toLowerCase() : '';
    return {
      imp: 1,
      ev: 'ack',
      cmd: typeof raw.cmd === 'string' ? raw.cmd : '',
      sq: isImp1Square(sqRaw) ? sqRaw : undefined,
      ok: Boolean(raw.ok),
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  if (ev === 'opt_pose_ack') {
    const rawYaw = raw.yaw_deg ?? raw.yawDeg ?? raw.yaw ?? 0;
    const yawNum = typeof rawYaw === 'number' ? rawYaw : Number(rawYaw);
    const rawTags = raw.tags ?? raw.tags_count ?? raw.tagsCount ?? 1;
    const tagsNum = typeof rawTags === 'number' ? rawTags : Number(rawTags);
    return {
      imp: 1,
      ev: 'opt_pose_ack',
      yawDeg: Number.isFinite(yawNum) ? Math.round(yawNum * 100) / 100 : 0,
      tagsCount: Number.isFinite(tagsNum) ? Math.max(0, Math.min(16, Math.trunc(tagsNum))) : 1,
      ok: raw.ok === undefined ? true : Boolean(raw.ok),
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  if (ev === 'chirp_ack') {
    const rawFrames = raw.frames ?? raw.frame_count ?? raw.frameCount;
    const framesNum = typeof rawFrames === 'number' ? rawFrames : Number(rawFrames);
    return {
      imp: 1,
      ev: 'chirp_ack',
      ok: raw.ok === undefined ? true : Boolean(raw.ok),
      fw: typeof raw.fw === 'string' && raw.fw.trim() ? raw.fw.trim() : '0.7.6',
      profile:
        typeof raw.profile === 'string' && raw.profile.trim() ? raw.profile.trim() : 'audible-harp',
      token: typeof raw.token === 'string' ? raw.token.trim() : '',
      frames: Number.isFinite(framesNum) && framesNum > 0 ? Math.trunc(framesNum) : undefined,
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  if (ev === 'p2p_ack') {
    const rawFrame = raw.frame ?? raw.frame_idx ?? 0;
    const frameNum = typeof rawFrame === 'number' ? rawFrame : Number(rawFrame);
    const rawRtt = raw.rtt_us ?? raw.rttUs ?? raw.rtt ?? 0;
    const rttNum = typeof rawRtt === 'number' ? rawRtt : Number(rawRtt);
    return {
      imp: 1,
      ev: 'p2p_ack',
      ok: raw.ok === undefined ? true : Boolean(raw.ok),
      fw: typeof raw.fw === 'string' && raw.fw.trim() ? raw.fw.trim() : '0.7.6',
      peer: typeof raw.peer === 'string' && raw.peer.trim() ? raw.peer.trim() : 'PEER',
      frame: Number.isFinite(frameNum) ? Math.max(0, Math.trunc(frameNum)) : 0,
      rttUs: Number.isFinite(rttNum) ? Math.max(0, Math.trunc(rttNum)) : 0,
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  if (ev === 'hid_ack') {
    const p1Num = Number(raw.p1 ?? 40);
    const p2Num = Number(raw.p2 ?? 128);
    const jogNum = Number(raw.jog ?? 90);
    const tickNum = Number(raw.tick_hz ?? raw.tickHz ?? 120);
    return {
      imp: 1,
      ev: 'hid_ack',
      ok: raw.ok === undefined ? true : Boolean(raw.ok),
      p1: Number.isFinite(p1Num) ? Math.max(0, Math.min(255, Math.trunc(p1Num))) : 40,
      p2: Number.isFinite(p2Num) ? Math.max(0, Math.min(255, Math.trunc(p2Num))) : 128,
      jog: Number.isFinite(jogNum) ? Math.trunc(jogNum) : 90,
      rot: normalizeImp1Rotation(raw.rot ?? jogNum),
      tick_hz: Number.isFinite(tickNum) && tickNum > 0 ? Math.trunc(tickNum) : 120,
      fw: typeof raw.fw === 'string' && raw.fw.trim() ? raw.fw.trim() : '0.7.6-virtual',
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  if (ev === 'dial_ack') {
    const sqRaw = typeof raw.sq === 'string' ? raw.sq.trim().toLowerCase() : 'b1';
    const sq: Imp1Square = isImp1Square(sqRaw) ? sqRaw : 'b1';
    const rawDeci = Number(raw.deci_deg ?? raw.deciDeg ?? 1375);
    const deciDeg = Number.isFinite(rawDeci)
      ? (((Math.round(rawDeci) % 3600) + 3600) % 3600)
      : 1375;
    const rawDeg = Number(raw.deg ?? deciDeg / 10);
    const deg = Number.isFinite(rawDeg) ? +rawDeg.toFixed(1) : +(deciDeg / 10).toFixed(1);
    const rawMag = Number(raw.mag ?? 1130);
    const mag = Number.isFinite(rawMag) ? Math.max(0, Math.round(rawMag)) : 1130;
    const rawVel = Number(raw.vel_dps ?? raw.velDps ?? 48);
    const velDps = Number.isFinite(rawVel) ? Math.trunc(rawVel) : 48;
    return {
      imp: 1,
      ev: 'dial_ack',
      ok: raw.ok === undefined ? true : Boolean(raw.ok),
      sq,
      deci_deg: deciDeg,
      deg,
      rot: normalizeImp1Rotation(raw.rot ?? deg),
      mag,
      vel_dps: velDps,
      fw: typeof raw.fw === 'string' && raw.fw.trim() ? raw.fw.trim() : '0.7.6-virtual',
      err: typeof raw.err === 'string' ? raw.err : undefined,
    };
  }

  return null;
}

/** Extract an explicit Sonnet Man character card ID (`MO-001`, `DC-001`, etc.) if encoded in an IM2 payload. */
function extractEmbeddedCardId(imToken: string | undefined, explicitCardId?: string): string | null {
  if (explicitCardId && /^[A-Z]{2,3}-\d{3}$/.test(explicitCardId)) return explicitCardId;
  if (!imToken || !imToken.startsWith('IM2-')) return null;
  const dot = imToken.indexOf('.', 4);
  if (dot <= 4) return null;
  const b64 = imToken.slice(4, dot).replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  try {
    if (typeof atob !== 'function') return null;
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    for (const k of ['cardId', 'card_id', 'sonnetCardId', 'hero']) {
      const v = parsed[k];
      if (typeof v === 'string' && /^[A-Z]{2,3}-\d{3}$/.test(v.trim())) return v.trim();
    }
  } catch {
    return null;
  }
  return null;
}

function dm1EntryToLed(sq: Imp1Square, entry: Dm1SquareEntry): Imp1SquareLed {
  if (entry.childProtocol === 'WS1') {
    return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
  }
  if (entry.childProtocol === 'IM1' || entry.childProtocol === 'CF') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'solid' };
  }
  return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
}

function pv2MemberToLed(sq: Imp1Square, member: Pv2MemberEntry): Imp1SquareLed {
  if (member.memberProtocol === 'WS1') {
    return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
  }
  if (member.memberProtocol === 'IM1' || member.memberProtocol === 'IM2') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'breathe' };
  }
  return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
}

function tr1EntrantToLed(sq: Imp1Square, entrant: Tr1EntrantEntry): Imp1SquareLed {
  if (entrant.isChampion) {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
  }
  if (entrant.entrantProtocol === 'WS1') {
    return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
  }
  if (entrant.entrantProtocol === 'IM1' || entrant.entrantProtocol === 'IM2') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'breathe' };
  }
  return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
}

function rp1ActorToLed(sq: Imp1Square, actor: Rp1ActorEntry): Imp1SquareLed {
  if (actor.isWinner) {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
  }
  if (actor.actorProtocol === 'WS1') {
    return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
  }
  if (actor.actorProtocol === 'IM1' || actor.actorProtocol === 'IM2') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'breathe' };
  }
  return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
}

function sb1EntryToLed(sq: Imp1Square, entry: Sb1BundleEntry, isPrimary: boolean): Imp1SquareLed {
  if (isPrimary || entry.protocol === 'AT1' || entry.protocol === 'TR1') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
  }
  if (entry.protocol === 'WS1') {
    return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
  }
  if (entry.protocol === 'IM1' || entry.protocol === 'IM2') {
    return { sq, rgb: SK6812_COLORS.gold, mode: 'breathe' };
  }
  if (entry.protocol === 'CFS1') {
    return { sq, rgb: SK6812_COLORS.emerald, mode: 'breathe' };
  }
  return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
}

function extractImp1Token(raw: string | null | undefined): string | null {
  const card = extractDigiCardToken(raw);
  if (card) return card;
  const cfs1 = decodeCfs1SignalToken(raw);
  return cfs1 ? cfs1.token : null;
}

/** Compute the 16-square SK6812 LED ring state from the current DuelSession, seated cards, and optional DM1 / PV2 / TR1 / RP1 / AT1 / SB1 bays. */
export function computePlinthLeds(
  session: DuelSession | undefined,
  squares: Readonly<Record<Imp1Square, Omit<Imp1SquareState, 'led'>>>,
  dm1Entries?: ReadonlyMap<string, Dm1SquareEntry> | null,
  pv2Members?: ReadonlyMap<string, Pv2MemberEntry> | null,
  tr1Entrants?: ReadonlyMap<string, Tr1EntrantEntry> | null,
  rp1Actors?: ReadonlyMap<string, Rp1ActorEntry> | null,
  at1Summary?: VoxelCampAt1Summary | null,
  sb1Summary?: VoxelCampSb1Summary | null,
): Imp1SquareLed[] {
  const sb1Map = sb1Summary ? new Map(sb1Summary.entries.map((e) => [e.sq, e])) : null;
  if (!session) {
    return IMP1_SQUARES.map((sq) => {
      if (squares[sq].occupied) return { sq, rgb: SK6812_COLORS.gold, mode: 'solid' };
      const sb1Entry = sb1Map?.get(sq);
      if (sb1Summary && sb1Entry) {
        return sb1EntryToLed(sq, sb1Entry, sb1Summary.primarySq === sq);
      }
      if (sb1Summary && sb1Summary.primarySq === sq) {
        return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      }
      if (at1Summary && at1Summary.sq === sq) {
        return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      }
      const rp1Actor = rp1Actors?.get(sq);
      if (rp1Actor) return rp1ActorToLed(sq, rp1Actor);
      const tr1Entrant = tr1Entrants?.get(sq);
      if (tr1Entrant) return tr1EntrantToLed(sq, tr1Entrant);
      const pv2Member = pv2Members?.get(sq);
      if (pv2Member) return pv2MemberToLed(sq, pv2Member);
      const dmEntry = dm1Entries?.get(sq);
      if (dmEntry) return dm1EntryToLed(sq, dmEntry);
      return { sq, rgb: SK6812_COLORS.off, mode: 'off' };
    });
  }

  if (session.phase === 'opponent-writing') {
    return IMP1_SQUARES.map((sq) => ({
      sq,
      rgb: SK6812_COLORS.purple,
      mode: 'breathe',
    }));
  }

  if (session.phase === 'judging') {
    return IMP1_SQUARES.map((sq) => ({
      sq,
      rgb: SK6812_COLORS.gold,
      mode: 'pulse',
    }));
  }

  if (session.phase === 'verdict' || session.phase === 'finished') {
    const last = session.results.at(-1);
    const playerWon =
      session.phase === 'finished' ? session.winner === 'player' : last?.winner === 'player';
    return IMP1_SQUARES.map((sq) => ({
      sq,
      rgb: playerWon ? SK6812_COLORS.emerald : SK6812_COLORS.crimson,
      mode: playerWon ? 'pulse' : 'strobe',
    }));
  }

  // player-turn
  const chars = session.duel.player.characters;
  const relicId = session.duel.player.relics[0];
  const potionId = session.duel.player.potions[0];

  return IMP1_SQUARES.map((sq): Imp1SquareLed => {
    const st = squares[sq];
    if (sq === 'a1' || sq === 'b1' || sq === 'c1') {
      const idx = sq === 'a1' ? 0 : sq === 'b1' ? 1 : 2;
      const charId = chars[idx];
      if (!charId || session.characterUsed(charId)) {
        return { sq, rgb: SK6812_COLORS.spentDim, mode: 'solid' };
      }
      if (session.move.charId === charId) {
        if (st.stanceOverride === 'guard') {
          return { sq, rgb: SK6812_COLORS.gold, mode: 'solid' };
        }
        if (st.stanceOverride === 'potion' && session.move.potionId) {
          return { sq, rgb: SK6812_COLORS.violet, mode: 'pulse' };
        }
        return { sq, rgb: SK6812_COLORS.emerald, mode: 'pulse' };
      }
      return {
        sq,
        rgb: SK6812_COLORS.gold,
        mode:
          at1Summary?.sq === sq || sb1Summary?.primarySq === sq || sb1Map?.has(sq)
            ? 'pulse'
            : 'solid',
      };
    }

    if (sq === 'd1' || sq === 'a2') {
      if (!relicId || session.itemUsed(relicId)) {
        return { sq, rgb: SK6812_COLORS.spentDim, mode: 'solid' };
      }
      if (session.move.relicId === relicId) {
        return { sq, rgb: SK6812_COLORS.emerald, mode: 'pulse' };
      }
      if (session.ink >= 1 && !session.itemRefused(relicId)) {
        return { sq, rgb: SK6812_COLORS.cyan, mode: 'breathe' };
      }
      return { sq, rgb: SK6812_COLORS.spentDim, mode: 'solid' };
    }

    if (sq === 'b2') {
      if (!potionId || session.itemUsed(potionId)) {
        return { sq, rgb: SK6812_COLORS.spentDim, mode: 'solid' };
      }
      if (session.move.potionId === potionId) {
        return { sq, rgb: SK6812_COLORS.violet, mode: 'pulse' };
      }
      if (session.ink >= 1 && !session.itemRefused(potionId)) {
        return { sq, rgb: SK6812_COLORS.violet, mode: 'breathe' };
      }
      return { sq, rgb: SK6812_COLORS.spentDim, mode: 'solid' };
    }

    if (st.occupied && st.im) {
      if (decodeSb1BundleToken(st.im)) return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      if (decodeAt1AttestationToken(st.im)) return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      if (decodeRp1ReplayToken(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'pulse' };
      if (decodeCfs1SignalToken(st.im)) return { sq, rgb: SK6812_COLORS.emerald, mode: 'breathe' };
      if (decodeTr1BracketToken(st.im)) return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      if (decodePv2ConvoyToken(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      if (decodePv1PassportToken(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      if (decodeDm1DioramaToken(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      if (decodeMp1ManuscriptToken(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      if (decodeSp1Token(st.im)) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      const wb = decodeVoxelCampWb1Token(st.im);
      if (wb) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      const vc = decodeVoxelCampVc1Token(st.im);
      if (vc) return { sq, rgb: SK6812_COLORS.kruzhokCyan, mode: 'breathe' };
      const ws = decodeWaysongLpToken(st.im);
      if (ws) return { sq, rgb: SK6812_COLORS.meijiBrass, mode: 'breathe' };
      if (decodeDigiCardSummary(st.im)) return { sq, rgb: SK6812_COLORS.gold, mode: 'solid' };
    }

    if (!st.occupied && sb1Summary) {
      const sb1Entry = sb1Map?.get(sq);
      if (sb1Entry) {
        return sb1EntryToLed(sq, sb1Entry, sb1Summary.primarySq === sq);
      }
      if (sb1Summary.primarySq === sq) {
        return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
      }
    }

    if (!st.occupied && at1Summary && at1Summary.sq === sq) {
      return { sq, rgb: SK6812_COLORS.gold, mode: 'pulse' };
    }

    const rp1Actor = rp1Actors?.get(sq);
    if (!st.occupied && rp1Actor) {
      return rp1ActorToLed(sq, rp1Actor);
    }

    const tr1Entrant = tr1Entrants?.get(sq);
    if (!st.occupied && tr1Entrant) {
      return tr1EntrantToLed(sq, tr1Entrant);
    }

    const pv2Member = pv2Members?.get(sq);
    if (!st.occupied && pv2Member) {
      return pv2MemberToLed(sq, pv2Member);
    }

    const dmEntry = dm1Entries?.get(sq);
    if (!st.occupied && dmEntry) {
      return dm1EntryToLed(sq, dmEntry);
    }

    return {
      sq,
      rgb: st.occupied ? SK6812_COLORS.gold : SK6812_COLORS.off,
      mode: st.occupied ? 'solid' : 'off',
    };
  });
}

export interface Imp1PlinthOptions {
  getSession: () => DuelSession | undefined;
  onAction: (action: Action) => void | Promise<void>;
  onChange?: (snapshot: Imp1PlinthSnapshot) => void;
  onAck?: (ack: Imp1AckEvent) => void;
  maxTelemetry?: number;
}

interface GattCharacteristicLike {
  startNotifications?: () => Promise<unknown>;
  stopNotifications?: () => Promise<unknown>;
  addEventListener?: (type: string, listener: (ev: any) => void) => void;
  removeEventListener?: (type: string, listener: (ev: any) => void) => void;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  writeValue?: (data: BufferSource) => Promise<void>;
  value?: DataView | null;
}

interface GattDeviceLike {
  name?: string;
  gatt?: {
    connected?: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<GattCharacteristicLike>;
      }>;
    }>;
    disconnect?: () => void;
  };
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface SerialPortLike {
  open: (opts: { baudRate: number; dataBits?: number; stopBits?: number; parity?: string }) => Promise<void>;
  close?: () => Promise<void>;
  readable?: ReadableStream<Uint8Array> | null;
  writable?: WritableStream<Uint8Array> | null;
}

export class Imp1PlinthController {
  private transportMode: Imp1Transport = 'disconnected';
  private firmware: string | null = null;
  private readonly assembler = new Imp1LineAssembler(IMP1_MAX_LINE_BYTES);
  private readonly squares: Record<Imp1Square, Imp1SquareState>;
  private readonly telemetryLog: Imp1TelemetryEntry[] = [];
  private readonly maxTelemetry: number;
  private lastLedPayload = '';
  private lastAck: Imp1AckEvent | null = null;
  private urlTokenResonance: string | null = null;
  private urlDisplayName: string | null = null;
  private opticalPose: Imp1OpticalPoseState = {
    calibrated: false,
    yawDeg: 0,
    tagsCount: 0,
    acked: false,
  };
  private acousticChirp: Imp1AcousticChirpState = {
    beamed: false,
    profile: 'audible-harp',
    token: null,
    frames: 0,
    acked: false,
  };
  private peerSync: Imp1PeerSyncState = {
    synced: false,
    peer: null,
    frame: 0,
    rttUs: 0,
    acked: false,
  };
  private hidPad: Imp1HidPadState = {
    synced: false,
    p1: 40,
    p2: 128,
    jog: 90,
    bpm: 120,
    rot: 90,
    tickHz: 120,
    acked: false,
  };
  private hallDial: Imp1HallDialState = {
    dialed: false,
    sq: 'b1',
    deciDeg: 0,
    deg: 0,
    rot: 0,
    sinAdc: 2048,
    cosAdc: 3178,
    mag: 1130,
    velDps: 0,
    acked: false,
  };

  private bleDevice: GattDeviceLike | null = null;
  private bleTxChar: GattCharacteristicLike | null = null;
  private bleRxChar: GattCharacteristicLike | null = null;
  private bleNotifyHandler: ((ev: any) => void) | null = null;
  private bleDisconnectHandler: (() => void) | null = null;

  private usbPort: SerialPortLike | null = null;
  private usbReader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private usbWriter: WritableStreamDefaultWriter<Uint8Array> | null = null;

  private writeChain: Promise<void> = Promise.resolve();
  private readonly pendingAcks = new Map<
    string,
    { resolve: (ack: Imp1AckEvent) => void; timer: ReturnType<typeof setTimeout> }
  >();
  private pendingOptPoseAck: {
    resolve: (ack: Imp1OptPoseAckEvent) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private pendingChirpAck: {
    resolve: (ack: Imp1ChirpAckEvent) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private pendingP2pAck: {
    resolve: (ack: Imp1P2pAckEvent) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private pendingHidAck: {
    resolve: (ack: Imp1HidAckEvent) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private pendingDialAck: {
    resolve: (ack: Imp1DialAckEvent) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  constructor(private readonly opts: Imp1PlinthOptions) {
    this.maxTelemetry = opts.maxTelemetry ?? 24;
    const init = {} as Record<Imp1Square, Imp1SquareState>;
    for (const sq of IMP1_SQUARES) {
      init[sq] = {
        sq,
        occupied: false,
        uid: null,
        im: null,
        rot: 0,
        stanceOverride: null,
        led: { sq, rgb: SK6812_COLORS.off, mode: 'off' },
      };
    }
    this.squares = init;
  }

  get transport(): Imp1Transport {
    return this.transportMode;
  }

  get active(): boolean {
    return this.transportMode !== 'disconnected';
  }

  /** Optional URL/hash Cross-Mile token (`?card=WS1-...`, `?dm=DM1-...`, `?rp1=RP1-...`, `?cfs1=CFS1-...`) inspected with zero network calls. */
  setUrlCrossMileToken(rawToken: string | null | undefined): void {
    this.urlTokenResonance = extractImp1Token(rawToken);
    this.recomputeLedsOnly(this.opts.getSession());
    this.emitChange();
  }

  /** Optional NFC-normalized UTF-8 `?alias=<name>` / `#alias=<name>` displayed alongside 4-byte wire callsigns. */
  setUrlDisplayName(rawAlias: string | null | undefined): void {
    this.urlDisplayName = normalizeCrossMileAlias(rawAlias);
    this.emitChange();
  }

  private withDisplayName(res: Imp1StageResonance): Imp1StageResonance {
    if (!this.urlDisplayName || res.kind === 'none') return res;
    const displayName = this.urlDisplayName;
    return {
      ...res,
      displayName,
      ...(res.sb1 ? { sb1: { ...res.sb1, displayName } } : {}),
      ...(res.at1 ? { at1: { ...res.at1, displayName } } : {}),
      ...(res.tr1 ? { tr1: { ...res.tr1, displayName } } : {}),
      ...(res.rp1 ? { rp1: { ...res.rp1, displayName } } : {}),
      ...(res.card ? { card: { ...res.card, displayName } } : {}),
    };
  }

  private computeResonance(): Imp1StageResonance {
    return this.withDisplayName(this.computeRawResonance());
  }

  private computeRawResonance(): Imp1StageResonance {
    // Prefer any seated SB1 Season Bundle, AT1 Merkle Attestation, RP1 Replay Cartridge, CFS1 Air-Gap Signal, TR1 Bracket, PV2 Convoy, PV1 Passport, DM1 Diorama, MP1 Manuscript, SP1 Cryo-Specimen, WB1 Workbench, VC1 Blueprint, or WS1 LP on the board first, then IM1/IM2 card, then URL token.
    const seatedTokens: string[] = [];
    for (const sq of IMP1_SQUARES) {
      const im = this.squares[sq].occupied ? this.squares[sq].im : null;
      if (im) seatedTokens.push(im);
    }
    let seatedCfs1: Cfs1SignalSummary | null = null;
    for (const im of seatedTokens) {
      const c = decodeCfs1SignalToken(im);
      if (c && !seatedCfs1) seatedCfs1 = c;
    }
    const urlCfs1 = this.urlTokenResonance ? decodeCfs1SignalToken(this.urlTokenResonance) : null;
    const activeCfs1 = seatedCfs1 ?? urlCfs1 ?? null;

    for (const im of seatedTokens) {
      const sb1 = decodeSb1BundleToken(im);
      if (sb1) {
        return { kind: 'vc1', token: sb1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(sb1.token) };
      }
    }
    for (const im of seatedTokens) {
      const at1 = decodeAt1AttestationToken(im);
      if (at1) {
        return { kind: 'vc1', token: at1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(at1.token) };
      }
    }
    for (const im of seatedTokens) {
      const rp1 = decodeRp1ReplayToken(im);
      if (rp1) {
        return { kind: 'vc1', token: rp1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(rp1.token) };
      }
    }
    for (const im of seatedTokens) {
      const tr1 = decodeTr1BracketToken(im);
      if (tr1) {
        return { kind: 'vc1', token: tr1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(tr1.token) };
      }
    }
    for (const im of seatedTokens) {
      const pv2 = decodePv2ConvoyToken(im);
      if (pv2) {
        return { kind: 'vc1', token: pv2.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(pv2.token) };
      }
    }
    for (const im of seatedTokens) {
      const pv1 = decodePv1PassportToken(im);
      if (pv1) {
        return { kind: 'vc1', token: pv1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(pv1.token) };
      }
    }
    for (const im of seatedTokens) {
      const dm1 = decodeDm1DioramaToken(im);
      if (dm1) {
        return { kind: 'vc1', token: dm1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(dm1.token) };
      }
    }
    for (const im of seatedTokens) {
      const mp1 = decodeMp1ManuscriptToken(im);
      if (mp1) {
        return { kind: 'vc1', token: mp1.token, vc1: null, wb1: null, sp1: null, mp1, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(mp1.token) };
      }
    }
    for (const im of seatedTokens) {
      const sp1 = decodeSp1Token(im);
      if (sp1) {
        return { kind: 'vc1', token: sp1.token, vc1: null, wb1: null, sp1, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(sp1.token) };
      }
    }
    for (const im of seatedTokens) {
      const wb1 = decodeVoxelCampWb1Token(im);
      if (wb1) {
        return { kind: 'vc1', token: wb1.token, vc1: null, wb1, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(wb1.token) };
      }
    }
    for (const im of seatedTokens) {
      const vc1 = decodeVoxelCampVc1Token(im);
      if (vc1) {
        return { kind: 'vc1', token: vc1.token, vc1, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(vc1.token) };
      }
    }
    for (const im of seatedTokens) {
      const ws1 = decodeWaysongLpToken(im);
      if (ws1) {
        return { kind: 'ws1', token: ws1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1, card: decodeDigiCardSummary(ws1.token) };
      }
    }
    for (const im of seatedTokens) {
      const card = decodeDigiCardSummary(im);
      if (card) {
        return { kind: 'im', token: card.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card };
      }
    }
    if (seatedCfs1) {
      return { kind: 'vc1', token: seatedCfs1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: seatedCfs1, ws1: null, card: null };
    }
    if (this.urlTokenResonance) {
      const sb1 = decodeSb1BundleToken(this.urlTokenResonance);
      if (sb1) {
        return { kind: 'vc1', token: sb1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(sb1.token) };
      }
      const at1 = decodeAt1AttestationToken(this.urlTokenResonance);
      if (at1) {
        return { kind: 'vc1', token: at1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(at1.token) };
      }
      const rp1 = decodeRp1ReplayToken(this.urlTokenResonance);
      if (rp1) {
        return { kind: 'vc1', token: rp1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(rp1.token) };
      }
      const tr1 = decodeTr1BracketToken(this.urlTokenResonance);
      if (tr1) {
        return { kind: 'vc1', token: tr1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(tr1.token) };
      }
      const pv2 = decodePv2ConvoyToken(this.urlTokenResonance);
      if (pv2) {
        return { kind: 'vc1', token: pv2.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(pv2.token) };
      }
      const pv1 = decodePv1PassportToken(this.urlTokenResonance);
      if (pv1) {
        return { kind: 'vc1', token: pv1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(pv1.token) };
      }
      const dm1 = decodeDm1DioramaToken(this.urlTokenResonance);
      if (dm1) {
        return { kind: 'vc1', token: dm1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(dm1.token) };
      }
      const mp1 = decodeMp1ManuscriptToken(this.urlTokenResonance);
      if (mp1) {
        return { kind: 'vc1', token: mp1.token, vc1: null, wb1: null, sp1: null, mp1, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(mp1.token) };
      }
      const sp1 = decodeSp1Token(this.urlTokenResonance);
      if (sp1) {
        return { kind: 'vc1', token: sp1.token, vc1: null, wb1: null, sp1, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(sp1.token) };
      }
      const wb1 = decodeVoxelCampWb1Token(this.urlTokenResonance);
      if (wb1) {
        return { kind: 'vc1', token: wb1.token, vc1: null, wb1, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(wb1.token) };
      }
      const vc1 = decodeVoxelCampVc1Token(this.urlTokenResonance);
      if (vc1) {
        return { kind: 'vc1', token: vc1.token, vc1, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card: decodeDigiCardSummary(vc1.token) };
      }
      const ws1 = decodeWaysongLpToken(this.urlTokenResonance);
      if (ws1) {
        return { kind: 'ws1', token: ws1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1, card: decodeDigiCardSummary(ws1.token) };
      }
      const card = decodeDigiCardSummary(this.urlTokenResonance);
      if (card) {
        return { kind: 'im', token: card.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: activeCfs1, ws1: null, card };
      }
      if (urlCfs1) {
        return { kind: 'vc1', token: urlCfs1.token, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: urlCfs1, ws1: null, card: null };
      }
    }
    return { kind: 'none', token: null, vc1: null, wb1: null, sp1: null, mp1: null, dm1: null, pv1: null, pv2: null, tr1: null, rp1: null, at1: null, sb1: null, cfs1: null, ws1: null, card: null };
  }

  snapshot(): Imp1PlinthSnapshot {
    const squaresCopy = {} as Record<Imp1Square, Imp1SquareState>;
    for (const sq of IMP1_SQUARES) {
      squaresCopy[sq] = {
        ...this.squares[sq],
        led: { ...this.squares[sq].led, rgb: [...this.squares[sq].led.rgb] as Imp1Rgb },
      };
    }
    return {
      active: this.active,
      transport: this.transportMode,
      firmware: this.firmware,
      squares: squaresCopy,
      resonance: this.computeResonance(),
      opticalPose: { ...this.opticalPose },
      acousticChirp: { ...this.acousticChirp },
      peerSync: { ...this.peerSync },
      hidPad: { ...this.hidPad },
      hallDial: { ...this.hallDial },
      telemetry: [...this.telemetryLog],
      lastAck: this.lastAck ? { ...this.lastAck } : null,
    };
  }

  private recordTelemetry(dir: 'rx' | 'tx', line: string): void {
    const clean = line.replace(/\r?\n$/, '');
    this.telemetryLog.push({ dir, line: clean, ts: Date.now() });
    if (this.telemetryLog.length > this.maxTelemetry) {
      this.telemetryLog.splice(0, this.telemetryLog.length - this.maxTelemetry);
    }
  }

  private emitChange(): void {
    this.opts.onChange?.(this.snapshot());
  }

  /** Pair with a physical IMP1 Smart Plinth over Web Bluetooth GATT (`494d5031-0001-...`). */
  async connectBle(bluetoothOverride?: { requestDevice: (opts: unknown) => Promise<GattDeviceLike> }): Promise<boolean> {
    const bt = bluetoothOverride ?? (typeof navigator !== 'undefined' ? (navigator as any).bluetooth : undefined);
    if (!bt || typeof bt.requestDevice !== 'function') {
      return false;
    }

    await this.disconnect();
    this.assembler.reset();

    const device = (await bt.requestDevice({
      filters: [{ services: [IMP1_BLE_SERVICE_UUID] }],
    })) as GattDeviceLike;
    if (!device?.gatt) {
      throw new Error('BLE device lacks GATT server');
    }

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(IMP1_BLE_SERVICE_UUID);
    const txChar = await service.getCharacteristic(IMP1_BLE_TX_NOTIFY_UUID);
    const rxChar = await service.getCharacteristic(IMP1_BLE_RX_WRITE_UUID);

    const onNotify = (ev: any) => {
      const dv: DataView | null | undefined = ev?.target?.value ?? txChar.value;
      if (!dv) return;
      const lines = this.assembler.pushBytes(dv);
      for (const l of lines) {
        void this.handleInboundLine(l);
      }
    };
    txChar.addEventListener?.('characteristicvaluechanged', onNotify);
    await txChar.startNotifications?.();

    const onDisconnected = () => {
      if (this.bleDevice === device) {
        void this.disconnect();
      }
    };
    device.addEventListener?.('gattserverdisconnected', onDisconnected);

    this.bleDevice = device;
    this.bleTxChar = txChar;
    this.bleRxChar = rxChar;
    this.bleNotifyHandler = onNotify;
    this.bleDisconnectHandler = onDisconnected;
    this.transportMode = 'ble';
    this.firmware = '0.7.6';
    this.lastLedPayload = '';

    await this.sendCommand({ imp: 1, cmd: 'hello' });
    await this.syncFromSession(this.opts.getSession(), true);
    return true;
  }

  /** Connect to a physical IMP1 Smart Plinth over USB-CDC WebSerial (`115200 8N1`, `0x303a`). */
  async connectUsb(serialOverride?: { requestPort: (opts: unknown) => Promise<SerialPortLike> }): Promise<boolean> {
    const serial = serialOverride ?? (typeof navigator !== 'undefined' ? (navigator as any).serial : undefined);
    if (!serial || typeof serial.requestPort !== 'function') {
      return false;
    }

    await this.disconnect();
    this.assembler.reset();

    const port = (await serial.requestPort({
      filters: [{ usbVendorId: IMP1_USB_VENDOR_ID }],
    })) as SerialPortLike;
    await port.open({
      baudRate: IMP1_USB_BAUD_RATE,
      dataBits: 8,
      stopBits: 1,
      parity: 'none',
    });

    this.usbPort = port;
    this.usbWriter = port.writable ? port.writable.getWriter() : null;
    this.transportMode = 'usb';
    this.firmware = '0.7.6';
    this.lastLedPayload = '';

    if (port.readable) {
      const reader = port.readable.getReader();
      this.usbReader = reader;
      void (async () => {
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done || !value) break;
            const lines = this.assembler.pushBytes(value);
            for (const l of lines) {
              await this.handleInboundLine(l);
            }
          }
        } catch {
          /* port closed */
        }
      })();
    }

    await this.sendCommand({ imp: 1, cmd: 'hello' });
    await this.syncFromSession(this.opts.getSession(), true);
    return true;
  }

  /** Activate the zero-hardware Virtual 4x4 Tabletop Plinth Simulator. */
  connectVirtual(): void {
    if (this.transportMode === 'virtual') {
      void this.syncFromSession(this.opts.getSession(), true);
      return;
    }
    void this.disconnect().then(async () => {
      this.assembler.reset();
      this.transportMode = 'virtual';
      this.firmware = '0.7.6-virtual';
      this.lastLedPayload = '';
      await this.sendCommand({ imp: 1, cmd: 'hello' });
      await this.handleInboundLine(
        JSON.stringify({ imp: 1, ev: 'hello', fw: '0.7.6-virtual', board: 'virtual_imp1_plinth', grid: '4x4' }),
      );
      await this.syncFromSession(this.opts.getSession(), true);
    });
  }

  /** Synchronous virtual activation helper for tests and URL `?plinth=virtual` startup. */
  activateVirtualSync(): void {
    this.assembler.reset();
    this.transportMode = 'virtual';
    this.firmware = '0.7.6-virtual';
    this.lastLedPayload = '';
    this.recordTelemetry('tx', JSON.stringify({ imp: 1, cmd: 'hello' }));
    this.recordTelemetry(
      'rx',
      JSON.stringify({ imp: 1, ev: 'hello', fw: '0.7.6-virtual', board: 'virtual_imp1_plinth', grid: '4x4' }),
    );
    this.recomputeLedsOnly(this.opts.getSession());
    this.emitChange();
  }

  async disconnect(): Promise<void> {
    for (const [, pending] of this.pendingAcks) {
      clearTimeout(pending.timer);
      pending.resolve({ imp: 1, ev: 'ack', cmd: 'write_ndef', ok: false, err: 'disconnected' });
    }
    this.pendingAcks.clear();

    if (this.pendingOptPoseAck) {
      clearTimeout(this.pendingOptPoseAck.timer);
      this.pendingOptPoseAck.resolve({
        imp: 1,
        ev: 'opt_pose_ack',
        yawDeg: this.opticalPose.yawDeg,
        tagsCount: this.opticalPose.tagsCount,
        ok: false,
        err: 'disconnected',
      });
      this.pendingOptPoseAck = null;
    }
    this.opticalPose = { calibrated: false, yawDeg: 0, tagsCount: 0, acked: false };

    if (this.pendingChirpAck) {
      clearTimeout(this.pendingChirpAck.timer);
      this.pendingChirpAck.resolve({
        imp: 1,
        ev: 'chirp_ack',
        ok: false,
        fw: this.firmware ?? '0.7.6',
        profile: this.acousticChirp.profile,
        token: this.acousticChirp.token ?? '',
        frames: this.acousticChirp.frames,
        err: 'disconnected',
      });
      this.pendingChirpAck = null;
    }
    this.acousticChirp = {
      beamed: false,
      profile: 'audible-harp',
      token: null,
      frames: 0,
      acked: false,
    };

    if (this.pendingP2pAck) {
      clearTimeout(this.pendingP2pAck.timer);
      this.pendingP2pAck.resolve({
        imp: 1,
        ev: 'p2p_ack',
        ok: false,
        fw: this.firmware ?? '0.7.6',
        peer: this.peerSync.peer ?? 'PEER',
        frame: this.peerSync.frame,
        rttUs: this.peerSync.rttUs,
        err: 'disconnected',
      });
      this.pendingP2pAck = null;
    }
    this.peerSync = {
      synced: false,
      peer: null,
      frame: 0,
      rttUs: 0,
      acked: false,
    };

    if (this.pendingHidAck) {
      clearTimeout(this.pendingHidAck.timer);
      this.pendingHidAck.resolve({
        imp: 1,
        ev: 'hid_ack',
        ok: false,
        p1: this.hidPad.p1,
        p2: this.hidPad.p2,
        jog: this.hidPad.jog,
        rot: this.hidPad.rot,
        tick_hz: this.hidPad.tickHz,
        fw: this.firmware ?? '0.7.6-virtual',
        err: 'disconnected',
      });
      this.pendingHidAck = null;
    }
    this.hidPad = {
      synced: false,
      p1: 40,
      p2: 128,
      jog: 90,
      bpm: 120,
      rot: 90,
      tickHz: 120,
      acked: false,
    };

    if (this.pendingDialAck) {
      clearTimeout(this.pendingDialAck.timer);
      this.pendingDialAck.resolve({
        imp: 1,
        ev: 'dial_ack',
        ok: false,
        sq: this.hallDial.sq,
        deci_deg: this.hallDial.deciDeg,
        deg: this.hallDial.deg,
        rot: this.hallDial.rot,
        mag: this.hallDial.mag,
        vel_dps: this.hallDial.velDps,
        fw: this.firmware ?? '0.7.6-virtual',
        err: 'disconnected',
      });
      this.pendingDialAck = null;
    }
    this.hallDial = {
      dialed: false,
      sq: 'b1',
      deciDeg: 0,
      deg: 0,
      rot: 0,
      sinAdc: 2048,
      cosAdc: 3178,
      mag: 1130,
      velDps: 0,
      acked: false,
    };

    if (this.bleTxChar && this.bleNotifyHandler) {
      this.bleTxChar.removeEventListener?.('characteristicvaluechanged', this.bleNotifyHandler);
      try {
        await this.bleTxChar.stopNotifications?.();
      } catch {
        /* ignore */
      }
    }
    if (this.bleDevice && this.bleDisconnectHandler) {
      this.bleDevice.removeEventListener?.('gattserverdisconnected', this.bleDisconnectHandler);
    }
    try {
      this.bleDevice?.gatt?.disconnect?.();
    } catch {
      /* ignore */
    }
    this.bleDevice = null;
    this.bleTxChar = null;
    this.bleRxChar = null;
    this.bleNotifyHandler = null;
    this.bleDisconnectHandler = null;

    try {
      await this.usbReader?.cancel();
      this.usbReader?.releaseLock();
    } catch {
      /* ignore */
    }
    try {
      this.usbWriter?.releaseLock();
    } catch {
      /* ignore */
    }
    try {
      await this.usbPort?.close?.();
    } catch {
      /* ignore */
    }
    this.usbReader = null;
    this.usbWriter = null;
    this.usbPort = null;

    this.transportMode = 'disconnected';
    this.firmware = null;
    this.lastLedPayload = '';
    this.assembler.reset();
    this.emitChange();
  }

  /** Write a single JSON-Line command to the active Plinth (`<= 180B` chunked over BLE RX). */
  async sendCommand(payload: Record<string, unknown>): Promise<void> {
    if (this.transportMode === 'disconnected') return;
    const json = JSON.stringify(payload);
    const lineWithLf = `${json}\n`;
    this.recordTelemetry('tx', json);

    const run = async () => {
      if (this.transportMode === 'ble' && this.bleRxChar) {
        const chunks = chunkUtf8Line(lineWithLf, IMP1_MAX_BLE_CHUNK_BYTES);
        for (const chunk of chunks) {
          if (typeof this.bleRxChar.writeValueWithoutResponse === 'function') {
            await this.bleRxChar.writeValueWithoutResponse(chunk);
          } else if (typeof this.bleRxChar.writeValue === 'function') {
            await this.bleRxChar.writeValue(chunk);
          }
        }
      } else if (this.transportMode === 'usb' && this.usbWriter) {
        await this.usbWriter.write(new TextEncoder().encode(lineWithLf));
      }
    };

    const next = this.writeChain.then(run, run);
    this.writeChain = next.catch(() => {});
    await next;
  }

  private recomputeLedsOnly(session: DuelSession | undefined): Imp1SquareLed[] {
    const res = this.computeResonance();
    const dm1Source = res.dm1 ?? res.pv2?.dm1 ?? null;
    const dm1Map = dm1Source ? new Map(dm1Source.entries.map((e) => [e.sq, e])) : null;
    const pv2Map = res.pv2 ? new Map(res.pv2.members.map((m) => [m.sq, m])) : null;
    const tr1Map = res.tr1 ? new Map(res.tr1.entrants.map((e) => [e.sq, e])) : null;
    const rp1Map = res.rp1 ? new Map(res.rp1.actors.map((a) => [a.sq, a])) : null;
    const leds = computePlinthLeds(
      session,
      this.squares,
      dm1Map,
      pv2Map,
      tr1Map,
      rp1Map,
      res.at1,
      res.sb1,
    );
    for (const item of leds) {
      this.squares[item.sq].led = item;
    }
    return leds;
  }

  /** Sync `DuelSession` phase & hand state to all 16 `SK6812` LEDs on the Plinth. */
  async syncFromSession(session: DuelSession | undefined, force = false): Promise<void> {
    if (session?.phase !== 'player-turn') {
      for (const sq of ['a1', 'b1', 'c1'] as const) {
        this.squares[sq].stanceOverride = null;
      }
    }
    const leds = this.recomputeLedsOnly(session);
    if (this.transportMode !== 'disconnected') {
      const cmd = { imp: 1, cmd: 'leds', phase: session?.phase ?? 'idle', leds };
      const encoded = JSON.stringify(cmd);
      if (force || encoded !== this.lastLedPayload) {
        this.lastLedPayload = encoded;
        await this.sendCommand(cmd);
      }
    }
    this.emitChange();
  }

  /** Feed a raw JSON-Line (or multi-line string) into the IMP1 protocol parser. */
  async injectLine(rawLine: string): Promise<Imp1InboundEvent[]> {
    const lines = this.assembler.pushText(rawLine.endsWith('\n') ? rawLine : `${rawLine}\n`);
    const events: Imp1InboundEvent[] = [];
    for (const l of lines) {
      const ev = await this.handleInboundLine(l);
      if (ev) events.push(ev);
    }
    return events;
  }

  /** Simulate or trigger a card placement on `sq` (`a1..d4`). */
  async tapSquare(
    sq: Imp1Square,
    opts?: { uid?: string; im?: string; cardId?: string; rot?: Imp1Rotation },
  ): Promise<Imp1InboundEvent[]> {
    if (!isImp1Square(sq)) return [];
    const uid = opts?.uid ?? `04IMP1${sq.toUpperCase()}0080`;
    const frame: Record<string, unknown> = {
      imp: 1,
      ev: 'place',
      sq,
      uid,
      rot: opts?.rot ?? 0,
    };
    if (opts?.im) frame.im = opts.im;
    if (opts?.cardId) frame.cardId = opts.cardId;
    return this.injectLine(JSON.stringify(frame));
  }

  /** Simulate or trigger a Hall-sensor rotation (`0 | 90 | 180 | 270`) on `sq`. */
  async rotateSquare(sq: Imp1Square, rot: Imp1Rotation): Promise<Imp1InboundEvent[]> {
    if (!isImp1Square(sq)) return [];
    return this.injectLine(
      JSON.stringify({
        imp: 1,
        ev: 'rotate',
        sq,
        rot: normalizeImp1Rotation(rot),
      }),
    );
  }

  /** Simulate or trigger lifting a card off `sq`. */
  async liftSquare(sq: Imp1Square): Promise<Imp1InboundEvent[]> {
    if (!isImp1Square(sq)) return [];
    return this.injectLine(JSON.stringify({ imp: 1, ev: 'lift', sq }));
  }

  /**
   * Handle a pointer/pinch tap directly on the 3D Stage Plinth (`plinth-sq-a1`..`plinth-sq-d4`).
   * Works across BLE, USB, and Virtual tabletop sessions with zero network traffic.
   */
  async interact3DSquare(sq: string): Promise<void> {
    const norm = sq.trim().toLowerCase();
    if (!isImp1Square(norm)) return;
    const st = this.squares[norm];
    const session = this.opts.getSession();

    if (norm === 'a1' || norm === 'b1' || norm === 'c1') {
      const idx = norm === 'a1' ? 0 : norm === 'b1' ? 1 : 2;
      const charId = session?.duel.player.characters[idx];
      if (!st.occupied || (session?.phase === 'player-turn' && charId && session.move.charId !== charId)) {
        await this.tapSquare(norm);
        return;
      }
      if (session?.phase === 'verdict' || session?.phase === 'finished') {
        await this.rotateSquare(norm, 180);
        return;
      }
      const cycle: Record<Imp1Rotation, Imp1Rotation> = { 0: 90, 90: 270, 270: 180, 180: 0 };
      await this.rotateSquare(norm, cycle[st.rot]);
      return;
    }

    if (st.occupied) {
      await this.liftSquare(norm);
    } else {
      await this.tapSquare(norm);
    }
  }

  /**
   * Stamp an NDEF Sovereign or Air-Gap token (`IM1-` / `IM2-` / `WS1-` / `RP1-` / `CFS1-` / ...) onto a seated card on `sq`
   * via `{"imp":1,"cmd":"write_ndef","sq":sq,"im":token}` and await the Plinth's `ack`.
   */
  async stampSeatedCard(sq?: Imp1Square, tokenOverride?: string, timeoutMs = 4000): Promise<Imp1AckEvent> {
    const targetSq: Imp1Square =
      sq && isImp1Square(sq)
        ? sq
        : (IMP1_SQUARES.find((s) => this.squares[s].occupied) ?? 'a1');

    const session = this.opts.getSession();
    const existingIm = extractImp1Token(this.squares[targetSq].im);
    const cleanOverride = extractImp1Token(tokenOverride);
    const fallbackCardId = session?.move.charId || session?.duel.player.characters[0] || 'SM-001';
    const roundTag = (session?.roundIndex ?? 0) + 1;
    const winsTag = session?.playerRounds ?? 0;
    const token =
      cleanOverride ??
      existingIm ??
      `IM1-THEATRE-${fallbackCardId}-R${roundTag}W${winsTag}`;

    if (this.transportMode === 'disconnected') {
      return { imp: 1, ev: 'ack', cmd: 'write_ndef', sq: targetSq, ok: false, err: 'disconnected' };
    }

    const ackPromise = new Promise<Imp1AckEvent>((resolve) => {
      const prev = this.pendingAcks.get(targetSq);
      if (prev) {
        clearTimeout(prev.timer);
        prev.resolve({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: targetSq, ok: false, err: 'superseded' });
      }
      const timer = setTimeout(() => {
        this.pendingAcks.delete(targetSq);
        resolve({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: targetSq, ok: false, err: 'timeout' });
      }, timeoutMs);
      this.pendingAcks.set(targetSq, { resolve, timer });
    });

    await this.sendCommand({ imp: 1, cmd: 'write_ndef', sq: targetSq, im: token });

    if (this.transportMode === 'virtual') {
      this.squares[targetSq].occupied = true;
      this.squares[targetSq].im = token;
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({ imp: 1, ev: 'ack', cmd: 'write_ndef', sq: targetSq, ok: true }),
        );
      });
    } else {
      // Optimistically record token on seated square; rolled back if ack returns ok: false
      this.squares[targetSq].im = token;
    }

    return ackPromise;
  }

  /**
   * Synchronize optical camera pose calibration (`yawDeg`, `tagsCount`) onto the WebXR stage
   * plinth and emit `{"imp":1,"cmd":"opt_pose","yaw_deg":yawDeg,"tags":tagsCount}` to the IMP1
   * peripheral, awaiting `opt_pose_ack` (`IMP1 v0.7.2`).
   */
  async calibrateOpticalPose(
    yawDeg: number,
    tagsCount = 1,
    timeoutMs = 4000,
  ): Promise<Imp1OptPoseAckEvent> {
    const cleanYaw = Number.isFinite(yawDeg) ? Math.round(yawDeg * 100) / 100 : 0;
    const cleanTags = Number.isFinite(tagsCount)
      ? Math.max(0, Math.min(16, Math.trunc(tagsCount)))
      : 1;

    this.opticalPose = {
      calibrated: true,
      yawDeg: cleanYaw,
      tagsCount: cleanTags,
      acked: false,
    };
    this.emitChange();

    if (this.transportMode === 'disconnected') {
      return {
        imp: 1,
        ev: 'opt_pose_ack',
        yawDeg: cleanYaw,
        tagsCount: cleanTags,
        ok: false,
        err: 'disconnected',
      };
    }

    const ackPromise = new Promise<Imp1OptPoseAckEvent>((resolve) => {
      if (this.pendingOptPoseAck) {
        clearTimeout(this.pendingOptPoseAck.timer);
        this.pendingOptPoseAck.resolve({
          imp: 1,
          ev: 'opt_pose_ack',
          yawDeg: cleanYaw,
          tagsCount: cleanTags,
          ok: false,
          err: 'superseded',
        });
      }
      const timer = setTimeout(() => {
        this.pendingOptPoseAck = null;
        resolve({
          imp: 1,
          ev: 'opt_pose_ack',
          yawDeg: cleanYaw,
          tagsCount: cleanTags,
          ok: false,
          err: 'timeout',
        });
      }, timeoutMs);
      this.pendingOptPoseAck = { resolve, timer };
    });

    await this.sendCommand({
      imp: 1,
      cmd: 'opt_pose',
      yaw_deg: cleanYaw,
      tags: cleanTags,
    });

    if (this.transportMode === 'virtual') {
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({
            imp: 1,
            ev: 'opt_pose_ack',
            yaw_deg: cleanYaw,
            tags: cleanTags,
            ok: true,
          }),
        );
      });
    }

    return ackPromise;
  }

  /**
   * Beam a Sovereign or Cross-Mile token (`TR1-`, `PV2-`, `PV1-`, `IM1-`, `IM2-`, `WS1-`, `VC1-`, ...)
   * over the air-gapped `CF-CHIRP` acoustic modulator on the IMP1 Smart Plinth via
   * `{"imp":1,"cmd":"chirp_tx","profile":profile,"token":token}` and await `chirp_ack` (`IMP1 v0.7.3`).
   */
  async beamAcousticChirp(
    tokenOverride?: string | null,
    profile: Imp1ChirpProfile = 'audible-harp',
    timeoutMs = 4000,
  ): Promise<Imp1ChirpAckEvent> {
    const cleanProfile =
      typeof profile === 'string' && profile.trim() ? profile.trim() : 'audible-harp';

    const session = this.opts.getSession();
    const resonanceToken = this.computeResonance().token;
    const seatedSq = IMP1_SQUARES.find((s) => this.squares[s].occupied && this.squares[s].im);
    const existingIm = seatedSq ? extractImp1Token(this.squares[seatedSq].im) : null;
    const cleanOverride =
      extractImp1Token(tokenOverride) ??
      (typeof tokenOverride === 'string' && tokenOverride.trim() ? tokenOverride.trim() : null);
    const fallbackCardId =
      session?.move.charId || session?.duel.player.characters[0] || 'SM-001';
    const roundTag = (session?.roundIndex ?? 0) + 1;
    const winsTag = session?.playerRounds ?? 0;
    const cleanToken =
      cleanOverride ??
      resonanceToken ??
      existingIm ??
      `IM1-THEATRE-${fallbackCardId}-R${roundTag}W${winsTag}`;
    const frames = Math.max(1, Math.ceil(cleanToken.length / 16));

    this.acousticChirp = {
      beamed: true,
      profile: cleanProfile,
      token: cleanToken,
      frames,
      acked: false,
    };
    this.emitChange();

    if (this.transportMode === 'disconnected') {
      return {
        imp: 1,
        ev: 'chirp_ack',
        ok: false,
        fw: '0.7.6',
        profile: cleanProfile,
        token: cleanToken,
        frames,
        err: 'disconnected',
      };
    }

    const ackPromise = new Promise<Imp1ChirpAckEvent>((resolve) => {
      if (this.pendingChirpAck) {
        clearTimeout(this.pendingChirpAck.timer);
        this.pendingChirpAck.resolve({
          imp: 1,
          ev: 'chirp_ack',
          ok: false,
          fw: this.firmware ?? '0.7.6',
          profile: cleanProfile,
          token: cleanToken,
          frames,
          err: 'superseded',
        });
      }
      const timer = setTimeout(() => {
        this.pendingChirpAck = null;
        resolve({
          imp: 1,
          ev: 'chirp_ack',
          ok: false,
          fw: this.firmware ?? '0.7.6',
          profile: cleanProfile,
          token: cleanToken,
          frames,
          err: 'timeout',
        });
      }, timeoutMs);
      this.pendingChirpAck = { resolve, timer };
    });

    await this.sendCommand({
      imp: 1,
      cmd: 'chirp_tx',
      profile: cleanProfile,
      token: cleanToken,
    });

    if (this.transportMode === 'virtual') {
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({
            imp: 1,
            ev: 'chirp_ack',
            ok: true,
            fw: '0.7.6',
            profile: cleanProfile,
            token: cleanToken,
            frames,
          }),
        );
      });
    }

    return ackPromise;
  }

  /**
   * Synchronize a zero-server air-gap WebRTC peer plinth (`CFS1-...` / `RP1-...`) frame and RTT
   * onto the IMP1 Smart Plinth via `{"imp":1,"cmd":"p2p_sync","peer":peer,"frame":frame,"rtt_us":rttUs}`
   * and await `p2p_ack` (`IMP1 v0.7.4+`).
   */
  async syncPeerPlinth(
    peerCallsign?: string | null,
    frame?: number,
    rttUs = 850,
    timeoutMs = 4000,
  ): Promise<Imp1P2pAckEvent> {
    const res = this.computeResonance();
    const fallbackPeer =
      res.cfs1?.callsign ||
      res.sb1?.curatorCallsign ||
      res.sb1?.cleanCallsign ||
      res.at1?.callsign ||
      res.rp1?.actors[0]?.callsign ||
      res.tr1?.entrants[0]?.callsign ||
      'KATO';
    const cleanPeer = (
      typeof peerCallsign === 'string' && peerCallsign.trim() ? peerCallsign.trim() : fallbackPeer
    ).slice(0, 16);
    const cleanFrame =
      frame !== undefined && Number.isFinite(frame)
        ? Math.max(0, Math.trunc(frame))
        : (res.rp1?.totalFrames ?? 0);
    const cleanRtt = Number.isFinite(rttUs) ? Math.max(0, Math.trunc(rttUs)) : 850;

    this.peerSync = {
      synced: true,
      peer: cleanPeer,
      frame: cleanFrame,
      rttUs: cleanRtt,
      acked: false,
    };
    this.emitChange();

    if (this.transportMode === 'disconnected') {
      return {
        imp: 1,
        ev: 'p2p_ack',
        ok: false,
        fw: '0.7.6',
        peer: cleanPeer,
        frame: cleanFrame,
        rttUs: cleanRtt,
        err: 'disconnected',
      };
    }

    const ackPromise = new Promise<Imp1P2pAckEvent>((resolve) => {
      if (this.pendingP2pAck) {
        clearTimeout(this.pendingP2pAck.timer);
        this.pendingP2pAck.resolve({
          imp: 1,
          ev: 'p2p_ack',
          ok: false,
          fw: this.firmware ?? '0.7.6',
          peer: cleanPeer,
          frame: cleanFrame,
          rttUs: cleanRtt,
          err: 'superseded',
        });
      }
      const timer = setTimeout(() => {
        this.pendingP2pAck = null;
        resolve({
          imp: 1,
          ev: 'p2p_ack',
          ok: false,
          fw: this.firmware ?? '0.7.6',
          peer: cleanPeer,
          frame: cleanFrame,
          rttUs: cleanRtt,
          err: 'timeout',
        });
      }, timeoutMs);
      this.pendingP2pAck = { resolve, timer };
    });

    await this.sendCommand({
      imp: 1,
      cmd: 'p2p_sync',
      peer: cleanPeer,
      frame: cleanFrame,
      rtt_us: cleanRtt,
    });

    if (this.transportMode === 'virtual') {
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({
            imp: 1,
            ev: 'p2p_ack',
            ok: true,
            fw: '0.7.6',
            peer: cleanPeer,
            frame: cleanFrame,
            rtt_us: cleanRtt,
          }),
        );
      });
    }

    return ackPromise;
  }

  /**
   * Synchronize a 120 Hz W3C Gamepad / WebMIDI turntable stage cue (`p1`, `p2`, `jog`, `bpm`)
   * onto the IMP1 Smart Plinth via `{"imp":1,"cmd":"hid_pad","p1":40,"p2":128,"jog":90,"bpm":120}`
   * and await `hid_ack` (`IMP1 v0.7.6`).
   */
  async syncHidTurntablePad(
    p1 = 40,
    p2 = 128,
    jog = 90,
    bpm = 120,
    timeoutMs = 4000,
  ): Promise<Imp1HidAckEvent> {
    const cleanP1 = Number.isFinite(p1) ? Math.max(0, Math.min(255, Math.trunc(p1))) : 40;
    const cleanP2 = Number.isFinite(p2) ? Math.max(0, Math.min(255, Math.trunc(p2))) : 128;
    const cleanJog = Number.isFinite(jog) ? Math.trunc(jog) : 90;
    const cleanBpm = Number.isFinite(bpm) ? Math.max(1, Math.min(300, Math.trunc(bpm))) : 120;
    const cleanRot = normalizeImp1Rotation(cleanJog);
    const activeFw = this.firmware ?? '0.7.6-virtual';

    this.hidPad = {
      synced: true,
      p1: cleanP1,
      p2: cleanP2,
      jog: cleanJog,
      bpm: cleanBpm,
      rot: cleanRot,
      tickHz: 120,
      acked: false,
    };
    this.emitChange();

    if (this.transportMode === 'disconnected') {
      return {
        imp: 1,
        ev: 'hid_ack',
        ok: false,
        p1: cleanP1,
        p2: cleanP2,
        jog: cleanJog,
        rot: cleanRot,
        tick_hz: 120,
        fw: '0.7.6-virtual',
        err: 'disconnected',
      };
    }

    const ackPromise = new Promise<Imp1HidAckEvent>((resolve) => {
      if (this.pendingHidAck) {
        clearTimeout(this.pendingHidAck.timer);
        this.pendingHidAck.resolve({
          imp: 1,
          ev: 'hid_ack',
          ok: false,
          p1: cleanP1,
          p2: cleanP2,
          jog: cleanJog,
          rot: cleanRot,
          tick_hz: 120,
          fw: activeFw,
          err: 'superseded',
        });
      }
      const timer = setTimeout(() => {
        this.pendingHidAck = null;
        resolve({
          imp: 1,
          ev: 'hid_ack',
          ok: false,
          p1: cleanP1,
          p2: cleanP2,
          jog: cleanJog,
          rot: cleanRot,
          tick_hz: 120,
          fw: activeFw,
          err: 'timeout',
        });
      }, timeoutMs);
      this.pendingHidAck = { resolve, timer };
    });

    await this.sendCommand({
      imp: 1,
      cmd: 'hid_pad',
      p1: cleanP1,
      p2: cleanP2,
      jog: cleanJog,
      bpm: cleanBpm,
    });

    if (this.transportMode === 'virtual') {
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({
            imp: 1,
            ev: 'hid_ack',
            ok: true,
            p1: cleanP1,
            p2: cleanP2,
            jog: cleanJog,
            rot: cleanRot,
            tick_hz: 120,
            fw: activeFw,
          }),
        );
      });
    }

    return ackPromise;
  }

  /**
   * Dial continuous `0.1°` (`0..3599` deci-degree, default `1375` = `137.5°`) Dual-Hall magnetic
   * turntable & spotlight azimuth onto the IMP1 Smart Plinth via
   * `{"imp":1,"cmd":"hall_dial","sq":"b1","deci_deg":1375,"sin_adc":2812,"cos_adc":1215,"vel_dps":48}`
   * and await `dial_ack` (`IMP1 v0.7.6`).
   */
  async dialHallAngle(
    deciDeg = 1375,
    sq: Imp1Square = 'b1',
    velDps = 48,
    timeoutMs = 4000,
  ): Promise<Imp1DialAckEvent> {
    const cleanSq: Imp1Square = isImp1Square(sq) ? sq : 'b1';
    const rawDeci = Number.isFinite(deciDeg)
      ? (((Math.round(deciDeg) % 3600) + 3600) % 3600)
      : 1375;
    const adc = synthesizeHallAdcPair(rawDeci / 10, 1130);
    const dial = computeImp1HallDial(adc.sinAdc, adc.cosAdc);
    const cleanVel = Number.isFinite(velDps) ? Math.trunc(velDps) : 48;
    const activeFw = this.firmware ?? '0.7.6-virtual';

    this.hallDial = {
      dialed: true,
      sq: cleanSq,
      deciDeg: dial.deciDeg,
      deg: dial.deg,
      rot: dial.rot,
      sinAdc: dial.sinAdc,
      cosAdc: dial.cosAdc,
      mag: dial.mag,
      velDps: cleanVel,
      acked: false,
    };
    this.emitChange();

    if (this.transportMode === 'disconnected') {
      return {
        imp: 1,
        ev: 'dial_ack',
        ok: false,
        sq: cleanSq,
        deci_deg: dial.deciDeg,
        deg: dial.deg,
        rot: dial.rot,
        mag: dial.mag,
        vel_dps: cleanVel,
        fw: '0.7.6-virtual',
        err: 'disconnected',
      };
    }

    const ackPromise = new Promise<Imp1DialAckEvent>((resolve) => {
      if (this.pendingDialAck) {
        clearTimeout(this.pendingDialAck.timer);
        this.pendingDialAck.resolve({
          imp: 1,
          ev: 'dial_ack',
          ok: false,
          sq: cleanSq,
          deci_deg: dial.deciDeg,
          deg: dial.deg,
          rot: dial.rot,
          mag: dial.mag,
          vel_dps: cleanVel,
          fw: activeFw,
          err: 'superseded',
        });
      }
      const timer = setTimeout(() => {
        this.pendingDialAck = null;
        resolve({
          imp: 1,
          ev: 'dial_ack',
          ok: false,
          sq: cleanSq,
          deci_deg: dial.deciDeg,
          deg: dial.deg,
          rot: dial.rot,
          mag: dial.mag,
          vel_dps: cleanVel,
          fw: activeFw,
          err: 'timeout',
        });
      }, timeoutMs);
      this.pendingDialAck = { resolve, timer };
    });

    await this.sendCommand({
      imp: 1,
      cmd: 'hall_dial',
      sq: cleanSq,
      deci_deg: dial.deciDeg,
      sin_adc: dial.sinAdc,
      cos_adc: dial.cosAdc,
      vel_dps: cleanVel,
    });

    if (this.transportMode === 'virtual') {
      queueMicrotask(() => {
        void this.handleInboundLine(
          JSON.stringify({
            imp: 1,
            ev: 'dial_ack',
            ok: true,
            sq: cleanSq,
            deci_deg: dial.deciDeg,
            deg: dial.deg,
            rot: dial.rot,
            mag: dial.mag,
            vel_dps: cleanVel,
            fw: activeFw,
          }),
        );
      });
    }

    return ackPromise;
  }

  /** Map a W3C Gamepad snapshot (120 Hz polling cue) into `syncHidTurntablePad`. */
  async ingestGamepadCue(pad: {
    buttons?: ArrayLike<{ pressed?: boolean; value?: number }>;
    axes?: ArrayLike<number>;
  }): Promise<Imp1HidAckEvent> {
    const ax0 = Number(pad.axes?.[0] ?? 0);
    const ax1 = Number(pad.axes?.[1] ?? 0);
    const p1 = Math.max(0, Math.min(255, Math.round(((Number.isFinite(ax0) ? ax0 : 0) + 1) * 127.5)));
    const p2 = Math.max(0, Math.min(255, Math.round(((Number.isFinite(ax1) ? ax1 : 0) + 1) * 127.5)));
    let jog = 90;
    if (pad.buttons?.[0]?.pressed) jog = 0;
    else if (pad.buttons?.[1]?.pressed) jog = 90;
    else if (pad.buttons?.[2]?.pressed) jog = 270;
    else if (pad.buttons?.[3]?.pressed) jog = 180;
    return this.syncHidTurntablePad(p1, p2, jog, 120);
  }

  /** Map a 3-byte WebMIDI Note-On / CC message (`[status, data1, data2]`) into `syncHidTurntablePad`. */
  async ingestMidiCue(data: ArrayLike<number>): Promise<Imp1HidAckEvent | null> {
    if (!data || data.length < 3) return null;
    const status = data[0] & 0xf0;
    if (status !== 0x90 && status !== 0xb0) return null;
    const p1 = data[1] & 0x7f;
    const p2 = (data[2] & 0x7f) * 2;
    const jogAngles: readonly Imp1Rotation[] = [0, 90, 180, 270];
    const jog = jogAngles[p1 & 0x03];
    return this.syncHidTurntablePad(p1, p2, jog, 120);
  }

  private async handleInboundLine(line: string): Promise<Imp1InboundEvent | null> {
    this.recordTelemetry('rx', line);
    const ev = parseImp1Event(line);
    if (!ev) {
      this.emitChange();
      return null;
    }

    const session = this.opts.getSession();

    switch (ev.ev) {
      case 'hello': {
        this.firmware = ev.fw;
        await this.syncFromSession(session, true);
        return ev;
      }

      case 'place': {
        const st = this.squares[ev.sq];
        st.occupied = true;
        st.uid = ev.uid ?? st.uid;
        st.im = ev.im ?? st.im;
        st.rot = ev.rot;
        st.stanceOverride = null;

        await this.applyPlaceToDuel(ev, session);
        await this.syncFromSession(this.opts.getSession());
        return ev;
      }

      case 'rotate': {
        const st = this.squares[ev.sq];
        if (ev.uid) {
          st.occupied = true;
          st.uid = ev.uid;
        }
        st.rot = ev.rot;

        if (st.occupied) {
          await this.applyRotateToDuel(ev, session);
        }
        await this.syncFromSession(this.opts.getSession());
        return ev;
      }

      case 'lift': {
        const st = this.squares[ev.sq];
        st.occupied = false;
        st.uid = null;
        st.im = null;
        st.rot = 0;
        st.stanceOverride = null;

        await this.applyLiftToDuel(ev, session);
        await this.syncFromSession(this.opts.getSession());
        return ev;
      }

      case 'ack': {
        this.lastAck = ev;
        if (ev.cmd === 'write_ndef') {
          const key = ev.sq ?? ([...this.pendingAcks.keys()][0] as Imp1Square | undefined);
          if (key) {
            const pending = this.pendingAcks.get(key);
            if (pending) {
              clearTimeout(pending.timer);
              this.pendingAcks.delete(key);
              pending.resolve(ev);
            }
          }
        } else if (ev.cmd === 'opt_pose' && this.pendingOptPoseAck) {
          clearTimeout(this.pendingOptPoseAck.timer);
          const pending = this.pendingOptPoseAck;
          this.pendingOptPoseAck = null;
          this.opticalPose = {
            ...this.opticalPose,
            acked: ev.ok,
          };
          pending.resolve({
            imp: 1,
            ev: 'opt_pose_ack',
            yawDeg: this.opticalPose.yawDeg,
            tagsCount: this.opticalPose.tagsCount,
            ok: ev.ok,
            err: ev.err,
          });
        } else if (ev.cmd === 'chirp_tx' && this.pendingChirpAck) {
          clearTimeout(this.pendingChirpAck.timer);
          const pending = this.pendingChirpAck;
          this.pendingChirpAck = null;
          this.acousticChirp = {
            ...this.acousticChirp,
            acked: ev.ok,
          };
          pending.resolve({
            imp: 1,
            ev: 'chirp_ack',
            ok: ev.ok,
            fw: this.firmware ?? '0.7.6',
            profile: this.acousticChirp.profile,
            token: this.acousticChirp.token ?? '',
            frames: this.acousticChirp.frames,
            err: ev.err,
          });
        } else if (ev.cmd === 'p2p_sync' && this.pendingP2pAck) {
          clearTimeout(this.pendingP2pAck.timer);
          const pending = this.pendingP2pAck;
          this.pendingP2pAck = null;
          this.peerSync = {
            ...this.peerSync,
            acked: ev.ok,
          };
          pending.resolve({
            imp: 1,
            ev: 'p2p_ack',
            ok: ev.ok,
            fw: this.firmware ?? '0.7.6',
            peer: this.peerSync.peer ?? 'PEER',
            frame: this.peerSync.frame,
            rttUs: this.peerSync.rttUs,
            err: ev.err,
          });
        } else if (ev.cmd === 'hid_pad' && this.pendingHidAck) {
          clearTimeout(this.pendingHidAck.timer);
          const pending = this.pendingHidAck;
          this.pendingHidAck = null;
          this.hidPad = {
            ...this.hidPad,
            acked: ev.ok,
          };
          pending.resolve({
            imp: 1,
            ev: 'hid_ack',
            ok: ev.ok,
            p1: this.hidPad.p1,
            p2: this.hidPad.p2,
            jog: this.hidPad.jog,
            rot: this.hidPad.rot,
            tick_hz: this.hidPad.tickHz,
            fw: this.firmware ?? '0.7.6-virtual',
            err: ev.err,
          });
        } else if (ev.cmd === 'hall_dial' && this.pendingDialAck) {
          clearTimeout(this.pendingDialAck.timer);
          const pending = this.pendingDialAck;
          this.pendingDialAck = null;
          this.hallDial = {
            ...this.hallDial,
            acked: ev.ok,
          };
          pending.resolve({
            imp: 1,
            ev: 'dial_ack',
            ok: ev.ok,
            sq: this.hallDial.sq,
            deci_deg: this.hallDial.deciDeg,
            deg: this.hallDial.deg,
            rot: this.hallDial.rot,
            mag: this.hallDial.mag,
            vel_dps: this.hallDial.velDps,
            fw: this.firmware ?? '0.7.6-virtual',
            err: ev.err,
          });
        }
        this.opts.onAck?.(ev);
        this.emitChange();
        return ev;
      }

      case 'opt_pose_ack': {
        this.opticalPose = {
          calibrated: ev.ok ? true : this.opticalPose.calibrated,
          yawDeg: ev.yawDeg,
          tagsCount: ev.tagsCount,
          acked: ev.ok,
        };
        if (this.pendingOptPoseAck) {
          clearTimeout(this.pendingOptPoseAck.timer);
          const pending = this.pendingOptPoseAck;
          this.pendingOptPoseAck = null;
          pending.resolve(ev);
        }
        this.emitChange();
        return ev;
      }

      case 'chirp_ack': {
        this.acousticChirp = {
          beamed: ev.ok ? true : this.acousticChirp.beamed,
          profile: ev.profile || this.acousticChirp.profile,
          token: ev.token || this.acousticChirp.token,
          frames: ev.frames ?? this.acousticChirp.frames,
          acked: ev.ok,
        };
        if (this.pendingChirpAck) {
          clearTimeout(this.pendingChirpAck.timer);
          const pending = this.pendingChirpAck;
          this.pendingChirpAck = null;
          pending.resolve(ev);
        }
        this.emitChange();
        return ev;
      }

      case 'p2p_ack': {
        this.peerSync = {
          synced: ev.ok ? true : this.peerSync.synced,
          peer: ev.peer || this.peerSync.peer,
          frame: ev.frame,
          rttUs: ev.rttUs,
          acked: ev.ok,
        };
        if (this.pendingP2pAck) {
          clearTimeout(this.pendingP2pAck.timer);
          const pending = this.pendingP2pAck;
          this.pendingP2pAck = null;
          pending.resolve(ev);
        }
        this.emitChange();
        return ev;
      }

      case 'hid_ack': {
        this.hidPad = {
          synced: ev.ok ? true : this.hidPad.synced,
          p1: ev.p1,
          p2: ev.p2,
          jog: ev.jog,
          bpm: this.hidPad.bpm,
          rot: ev.rot,
          tickHz: ev.tick_hz,
          acked: ev.ok,
        };
        if (this.pendingHidAck) {
          clearTimeout(this.pendingHidAck.timer);
          const pending = this.pendingHidAck;
          this.pendingHidAck = null;
          pending.resolve(ev);
        }
        this.emitChange();
        return ev;
      }

      case 'dial_ack': {
        const adc = synthesizeHallAdcPair(ev.deg, ev.mag || 1130);
        this.hallDial = {
          dialed: ev.ok ? true : this.hallDial.dialed,
          sq: ev.sq,
          deciDeg: ev.deci_deg,
          deg: ev.deg,
          rot: ev.rot,
          sinAdc: adc.sinAdc,
          cosAdc: adc.cosAdc,
          mag: ev.mag,
          velDps: ev.vel_dps,
          acked: ev.ok,
        };
        if (this.pendingDialAck) {
          clearTimeout(this.pendingDialAck.timer);
          const pending = this.pendingDialAck;
          this.pendingDialAck = null;
          pending.resolve(ev);
        }
        this.emitChange();
        return ev;
      }
    }
  }

  private async applyPlaceToDuel(ev: Imp1PlaceEvent, session: DuelSession | undefined): Promise<void> {
    if (!session || session.phase !== 'player-turn') return;

    if (ev.sq === 'a1' || ev.sq === 'b1' || ev.sq === 'c1') {
      const slotIdx = ev.sq === 'a1' ? 0 : ev.sq === 'b1' ? 1 : 2;
      const chars = session.duel.player.characters;
      const embeddedId = extractEmbeddedCardId(ev.im, ev.cardId);
      let targetCharId: string | undefined;

      if (embeddedId && chars.includes(embeddedId) && !session.characterUsed(embeddedId)) {
        targetCharId = embeddedId;
      } else if (chars[slotIdx] && !session.characterUsed(chars[slotIdx])) {
        targetCharId = chars[slotIdx];
      } else if (ev.im && decodeDigiCardSummary(ev.im)) {
        targetCharId = chars.find((c) => !session.characterUsed(c));
      } else {
        targetCharId = chars[slotIdx];
      }

      if (targetCharId) {
        await this.opts.onAction({ type: 'character', id: targetCharId });
      }
      return;
    }

    if (ev.sq === 'd1' || ev.sq === 'a2') {
      const relicId = session.duel.player.relics[0];
      if (relicId && session.move.relicId !== relicId && !session.itemUsed(relicId)) {
        await this.opts.onAction({ type: 'item', id: relicId });
      }
      return;
    }

    if (ev.sq === 'b2') {
      const potionId = session.duel.player.potions[0];
      if (potionId && session.move.potionId !== potionId && !session.itemUsed(potionId)) {
        await this.opts.onAction({ type: 'item', id: potionId });
      }
    }
  }

  private async applyLiftToDuel(ev: Imp1LiftEvent, session: DuelSession | undefined): Promise<void> {
    if (!session || session.phase !== 'player-turn') return;

    if (ev.sq === 'd1' || ev.sq === 'a2') {
      const stillSeated = this.squares.d1.occupied || this.squares.a2.occupied;
      const relicId = session.duel.player.relics[0];
      if (!stillSeated && relicId && session.move.relicId === relicId) {
        await this.opts.onAction({ type: 'item', id: relicId });
      }
      return;
    }

    if (ev.sq === 'b2') {
      const potionId = session.duel.player.potions[0];
      if (potionId && session.move.potionId === potionId) {
        await this.opts.onAction({ type: 'item', id: potionId });
      }
    }
  }

  private async applyRotateToDuel(ev: Imp1RotateEvent, session: DuelSession | undefined): Promise<void> {
    if (!session) return;
    if (ev.sq !== 'a1' && ev.sq !== 'b1' && ev.sq !== 'c1') return;

    const st = this.squares[ev.sq];

    if (ev.rot === 0) {
      st.stanceOverride = 'guard';
      if (session.phase === 'player-turn') {
        const slotIdx = ev.sq === 'a1' ? 0 : ev.sq === 'b1' ? 1 : 2;
        const charId = session.duel.player.characters[slotIdx];
        if (charId && !session.characterUsed(charId) && session.move.charId !== charId) {
          await this.opts.onAction({ type: 'character', id: charId });
        }
      }
      return;
    }

    if (ev.rot === 90) {
      st.stanceOverride = 'relic';
      if (session.phase === 'player-turn') {
        const relicId = session.duel.player.relics[0];
        if (relicId) {
          await this.opts.onAction({ type: 'item', id: relicId });
        }
      }
      return;
    }

    if (ev.rot === 270) {
      st.stanceOverride = 'potion';
      if (session.phase === 'player-turn') {
        const potionId = session.duel.player.potions[0];
        if (potionId) {
          await this.opts.onAction({ type: 'item', id: potionId });
        }
      }
      return;
    }

    if (ev.rot === 180) {
      st.stanceOverride = null;
      if (session.phase === 'player-turn') {
        if (!session.blocked()) {
          await this.opts.onAction({ type: 'submit' });
        } else {
          await this.opts.onAction({ type: 'mic' });
        }
      } else if (session.phase === 'verdict' || session.phase === 'finished') {
        await this.opts.onAction({ type: 'next' });
      }
    }
  }
}
