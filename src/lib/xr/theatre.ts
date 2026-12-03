/**
 * The theatre: the duel staged in 3D, for headsets and for a flat screen.
 *
 * One scene serves three ways of looking at it:
 *   - on a desktop or phone, through a fixed camera in the canvas;
 *   - in a Quest, as passthrough AR where the browser offers it, else VR;
 *   - in a Vision Pro, as VR (its Safari has no AR sessions for the web).
 *
 * Everything is a flat panel or a card, picked by pointing: a mouse click, a
 * controller ray, or a hand pinch all arrive as the same pointer event, so no
 * input is special-cased. Verse is spoken, not typed, inside a headset.
 *
 * The theatre draws a DuelSession and reports what the player picks; it holds
 * no rules of its own.
 */
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import { WebXRDefaultExperience } from '@babylonjs/core/XR/webXRDefaultExperience';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Helpers/sceneHelpers';
import { AdvancedDynamicTexture } from '@babylonjs/gui/2D/advancedDynamicTexture';
import { Control } from '@babylonjs/gui/2D/controls/control';
import { Image as GuiImage } from '@babylonjs/gui/2D/controls/image';
import { Rectangle } from '@babylonjs/gui/2D/controls/rectangle';
import { TextBlock } from '@babylonjs/gui/2D/controls/textBlock';

import { getCardById, type Card } from '../cards';
import {
  type VoxelCampAt1Summary,
  type VoxelCampDm1Summary,
  type VoxelCampMp1Summary,
  type VoxelCampPv1Summary,
  type VoxelCampPv2Summary,
  type VoxelCampRp1Summary,
  type VoxelCampSb1Summary,
  type VoxelCampSp1Summary,
  type VoxelCampTr1Summary,
  type VoxelCampVc1Summary,
  type VoxelCampWb1BondKind,
  type VoxelCampWb1Summary,
  getEffectiveVc1RenderOps,
  getMp1CategorySpec,
  getSp1SpecimenSpec,
  getVc1MaterialSpec,
  getWb1ElementSpec,
  normalizeCrossMileAlias,
} from '../story-mode';
import { POTION_CURSE, deviceForHouse, deviceInPlay } from '../verse/devices';
import { JUDGE_POOL, ROUNDS, type RoundResult, type VerseScore } from '../verse/duel';
import { FORM_POINTS } from '../verse/forms';
// Everything written on the stage is a message in the interface language (src/i18n).
import { list, num, t, tm } from '../../i18n';
import { curseName, curseRule, deviceBrief, deviceName, signatureText } from '../../i18n/duel';
import { readsRtl, wrapUnits } from './text-wrap';
import type { DuelSession } from '../verse/session';
import {
  IMP1_FILES,
  IMP1_RANKS,
  IMP1_SQUARES,
  detectLite3dTier,
  type Imp1PlinthSnapshot,
  type Lite3dTierStatus,
} from './imp1-plinth';

export type Action =
  | { type: 'character'; id: string }
  | { type: 'item'; id: string }
  | { type: 'plinth-square'; sq: string }
  | { type: 'mic' }
  | { type: 'clear' }
  | { type: 'submit' }
  | { type: 'next' };

export interface TheatreStatus {
  /** What the microphone button says. */
  mic: string;
  listening: boolean;
  /** Who is judging, for the verdict. */
  judge: string;
}

const GOLD = '#e8b420';

/**
 * Wrap a TextBlock where the script allows (./line-break.ts), and lay a right-to-left text out right to
 * left and from the right (./text-wrap.ts says how). `align` is the alignment the block has for
 * left-to-right text.
 */
function readable(tb: TextBlock, align = Control.HORIZONTAL_ALIGNMENT_LEFT): void {
  tb.wordDivider = '';
  tb.wordSplittingFunction = (line) => wrapUnits(line);
  const first = !tb.metadata?.readable;
  tb.metadata = { ...(tb.metadata ?? {}), readable: true, align };
  if (first) tb.onTextChangedObservable.add(() => direct(tb));
  direct(tb);
}

function direct(tb: TextBlock): void {
  const align = tb.metadata?.align ?? Control.HORIZONTAL_ALIGNMENT_LEFT;
  tb.textHorizontalAlignment = align === Control.HORIZONTAL_ALIGNMENT_LEFT && readsRtl(tb.text) ? Control.HORIZONTAL_ALIGNMENT_RIGHT : align;
}
const INK = '#0d0b09';
const PAPER = '#f4f3f2';
const DIM = '#a9a197';
const CRIMSON = '#f87171';
const GREEN = '#34d399';

/** Pixels per metre for panel textures: enough to read verse in a headset (scaled down on <= 4 GB Lite tier). */
const PPM = 700;
const LITE_PPM = 460;
const STAGE_SERIF_FONT =
  'Georgia, "Hiragino Mincho ProN", "Yu Mincho", "PingFang SC", "Apple SD Gothic Neo", "Geeza Pro", "Kohinoor Devanagari", "Thonburi", serif';
const STAGE_SANS_FONT =
  'system-ui, -apple-system, "Hiragino Sans", "PingFang SC", "Apple SD Gothic Neo", "Geeza Pro", "Kohinoor Devanagari", "Thonburi", sans-serif';

/**
 * The seat's angle of view on a flat screen, in radians. Babylon holds the vertical angle (SEAT_FOV), so a canvas
 * narrower than it is tall, a phone's, saw a slice of the stage too narrow for it: at 390 px the opponent's verse and
 * the round's rules ran off both sides (screenshots of 2026-11-19). Where the vertical angle would show less than
 * SEAT_ACROSS from side to side, the horizontal angle is held at SEAT_ACROSS instead: wide enough for the far panels'
 * outer edges (about 0.85) and the buttons beside the lectern (about 1.0).
 */
const SEAT_FOV = 0.9;
const SEAT_ACROSS = 1.1;

function orientYAxisToDir(unitDir: Vector3): Quaternion {
  if (unitDir.y > 0.9999) return Quaternion.Identity();
  if (unitDir.y < -0.9999) return new Quaternion(1, 0, 0, 0);
  const q = new Quaternion(unitDir.z, 0, -unitDir.x, 1 + unitDir.y);
  q.normalize();
  return q;
}

export interface TheatreVc1PropInfo {
  active: boolean;
  protocol:
    | 'VC1'
    | 'WB1'
    | 'SP1'
    | 'MP1'
    | 'DM1'
    | 'PV1'
    | 'PV2'
    | 'TR1'
    | 'RP1'
    | 'AT1'
    | 'SB1'
    | null;
  catalogId: string | null;
  renderedBlocks: number;
  bondCount: number;
  displayName?: string;
}

export interface TheatrePlinthPoseInfo {
  defaultYawRad: number;
  rotationY: number;
  calibrated: boolean;
  opticalYawDeg: number;
  tagsCount: number;
}

export interface TheatreHallDialStageInfo {
  dialed: boolean;
  sq: string;
  deciDeg: number;
  deg: number;
  targetAzimuthDeg: number;
  targetAzimuthRad: number;
  currentAzimuthDeg: number;
  currentAzimuthRad: number;
  spotlightDirection: readonly [number, number, number];
}

const PLINTH_DEFAULT_YAW_RAD = -0.16;
const HALL_DIAL_SMOOTH_MS = 120;

interface Panel {
  mesh: Mesh;
  ui: AdvancedDynamicTexture;
  text: TextBlock;
  frame: Rectangle;
}

export class Theatre {
  readonly engine: Engine;
  readonly scene: Scene;
  private xr: WebXRDefaultExperience | null = null;
  private houseLight: HemisphericLight;
  private stage: Mesh[] = [];
  private curtainMat: StandardMaterial | null = null;
  private panels: Record<string, Panel> = {};
  private buttons: Record<string, Panel> = {};
  private hand: Mesh[] = [];
  private plinthBase: Mesh | null = null;
  private plinthBaseMat: StandardMaterial | null = null;
  private plinthTiles: Record<string, Mesh> = {};
  private plinthTileMats: Record<string, StandardMaterial> = {};
  private plinthTokens: Record<string, Mesh> = {};
  private plinthActive = false;
  private vc1PropRoot: TransformNode | null = null;
  private vc1PropTurntable: TransformNode | null = null;
  private vc1PropMeshes: Mesh[] = [];
  private vc1PropMats: StandardMaterial[] = [];
  private vc1PropTextures: AdvancedDynamicTexture[] = [];
  private vc1PropTokenKey = '';
  private vc1PropProtocol:
    | 'VC1'
    | 'WB1'
    | 'SP1'
    | 'MP1'
    | 'DM1'
    | 'PV1'
    | 'PV2'
    | 'TR1'
    | 'RP1'
    | 'AT1'
    | 'SB1'
    | null = null;
  private vc1PropCatalogId: string | null = null;
  private vc1PropRenderedBlocks = 0;
  private vc1PropBondCount = 0;
  private vc1PropDisplayName: string | null = null;
  private readonly liteTier: Lite3dTierStatus;
  private readonly panelPpm: number;
  private plinthOpticalCalibrated = false;
  private plinthOpticalYawDeg = 0;
  private plinthOpticalTagsCount = 0;
  private hallDialActive = false;
  private hallDialSq = 'b1';
  private hallDialDeciDeg = 0;
  private hallDialDeg = 0;
  private hallDialFromRad = 0;
  private hallDialTargetRad = 0;
  private hallDialCurrentRad = 0;
  private hallDialStartMs = 0;
  private seat: FreeCamera;
  private handKey = '';
  mode: 'flat' | 'immersive-ar' | 'immersive-vr' = 'flat';

  constructor(
    canvas: HTMLCanvasElement,
    private readonly onAction: (a: Action) => void,
    liteOverride?: boolean,
  ) {
    const detected = detectLite3dTier();
    this.liteTier =
      liteOverride !== undefined
        ? {
            ...detected,
            lite: liteOverride,
            reason: liteOverride ? 'url-lite' : 'none',
            maxPixelRatio: liteOverride ? 1 : 2,
            maxParticles: liteOverride ? 24 : 128,
            shadowMapSize: liteOverride ? 512 : 1024,
          }
        : detected;
    this.panelPpm = this.liteTier.lite ? LITE_PPM : PPM;
    this.engine = new Engine(canvas, !this.liteTier.lite, { stencil: true });
    this.applyPixelRatioClamp();
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.03, 0.025, 0.02, 1);

    const camera = new FreeCamera('seat', new Vector3(0, 1.5, -0.75), this.scene);
    camera.setTarget(new Vector3(0, 1.28, 2));
    camera.minZ = 0.05;
    this.seat = camera;
    this.fitView();

    const light = new HemisphericLight('house-lights', new Vector3(0, 1, -0.3), this.scene);
    light.intensity = 1;
    this.houseLight = light;

    this.buildStage();
    this.buildPanels();
    this.buildPlinth();

    // A press and release on the same mesh is a pick. Mouse, touch, controller rays and hand
    // pinches all arrive as pointer down/up with the mesh they hit, so one rule covers them.
    let pressed: unknown = null;
    this.scene.onPointerObservable.add((info) => {
      if (info.type === PointerEventTypes.POINTERDOWN) {
        pressed = info.pickInfo?.hit ? info.pickInfo.pickedMesh : null;
      } else if (info.type === PointerEventTypes.POINTERUP) {
        const mesh = info.pickInfo?.hit ? info.pickInfo.pickedMesh : null;
        const action = mesh && mesh === pressed ? (mesh.metadata?.action as Action | undefined) : undefined;
        pressed = null;
        if (action) this.onAction(action);
      }
    });

    this.engine.runRenderLoop(() => {
      this.stepHallDialAzimuth();
      if (this.vc1PropTurntable && !this.hallDialActive) {
        this.vc1PropTurntable.rotation.y += 0.007;
        this.hallDialCurrentRad = this.vc1PropTurntable.rotation.y;
      }
      this.scene.render();
    });
    window.addEventListener('resize', this.onResize);
  }

  private stepHallDialAzimuth(nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()) {
    if (!this.hallDialActive) return;
    const elapsed = Math.max(0, nowMs - this.hallDialStartMs);
    const tFrac = Math.min(1, elapsed / HALL_DIAL_SMOOTH_MS);
    const smooth = tFrac * tFrac * (3 - 2 * tFrac);
    const shortestDelta = Math.atan2(
      Math.sin(this.hallDialTargetRad - this.hallDialFromRad),
      Math.cos(this.hallDialTargetRad - this.hallDialFromRad),
    );
    this.hallDialCurrentRad =
      tFrac >= 1 ? this.hallDialTargetRad : this.hallDialFromRad + shortestDelta * smooth;
    if (this.vc1PropTurntable) {
      this.vc1PropTurntable.rotation.y = this.hallDialCurrentRad;
    }
    const sx = Math.round(Math.sin(this.hallDialCurrentRad) * 0.55 * 10000) / 10000;
    const sz = Math.round(-Math.cos(this.hallDialCurrentRad) * 0.55 * 10000) / 10000;
    this.houseLight.direction = new Vector3(sx, 1, sz);
  }

  private onResize = () => {
    this.applyPixelRatioClamp();
    this.engine.resize();
    this.fitView();
  };

  private applyPixelRatioClamp() {
    const dpr =
      typeof window !== 'undefined' &&
      Number.isFinite(window.devicePixelRatio) &&
      window.devicePixelRatio > 0
        ? window.devicePixelRatio
        : 1;
    const clamped = Math.min(dpr, this.liteTier.maxPixelRatio);
    this.engine.setHardwareScalingLevel(dpr / Math.max(1, clamped));
  }

  getQualityProfile(): Lite3dTierStatus & { hardwareScalingLevel: number; panelPpm: number } {
    return {
      ...this.liteTier,
      hardwareScalingLevel: this.engine.getHardwareScalingLevel(),
      panelPpm: this.panelPpm,
    };
  }

  /** Hold the angle of view that shows the whole stage front on this canvas: SEAT_FOV says why. */
  private fitView() {
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
    const narrow = aspect < Math.tan(SEAT_ACROSS / 2) / Math.tan(SEAT_FOV / 2);
    this.seat.fovMode = narrow ? FreeCamera.FOVMODE_HORIZONTAL_FIXED : FreeCamera.FOVMODE_VERTICAL_FIXED;
    this.seat.fov = narrow ? SEAT_ACROSS : SEAT_FOV;
  }

  private buildStage() {
    const floor = MeshBuilder.CreateGround('floor', { width: 8, height: 8 }, this.scene);
    const fm = new StandardMaterial('floor-mat', this.scene);
    fm.diffuseColor = new Color3(0.07, 0.05, 0.04);
    fm.specularColor = new Color3(0.05, 0.04, 0.03);
    floor.material = fm;

    const back = MeshBuilder.CreatePlane('curtain', { width: 7, height: 4 }, this.scene);
    back.position = new Vector3(0, 2, 3.4);
    const bm = new StandardMaterial('curtain-mat', this.scene);
    bm.diffuseColor = new Color3(0.28, 0.04, 0.05);
    bm.emissiveColor = new Color3(0.08, 0.01, 0.015);
    bm.specularColor = Color3.Black();
    back.material = bm;
    this.curtainMat = bm;
    back.isPickable = false;
    floor.isPickable = false;
    this.stage = [floor, back];
  }

  /**
   * 3D 4×4 IMP1 Smart Plinth Miniature beside/below the lectern.
   * Stored outside `this.panels` and `this.stage` so it stays live and pickable
   * inside `immersive-ar` passthrough, `immersive-vr`, and flat-screen play whenever
   * a BLE, USB, or Virtual Plinth is paired.
   */
  private buildPlinth() {
    const base = MeshBuilder.CreateBox('plinth-base', { width: 0.268, height: 0.268, depth: 0.022 }, this.scene);
    base.position = new Vector3(0.82, 0.95, 1.2);
    base.rotation.x = 0.48;
    base.rotation.y = -0.16;
    base.isPickable = false;
    const baseMat = new StandardMaterial('plinth-base-mat', this.scene);
    baseMat.diffuseColor = new Color3(0.09, 0.075, 0.065);
    baseMat.emissiveColor = new Color3(0.03, 0.024, 0.018);
    baseMat.specularColor = new Color3(0.18, 0.14, 0.08);
    base.material = baseMat;
    this.plinthBase = base;
    this.plinthBaseMat = baseMat;

    const tokenMat = new StandardMaterial('plinth-token-mat', this.scene);
    tokenMat.diffuseColor = new Color3(0.92, 0.84, 0.62);
    tokenMat.emissiveColor = new Color3(0.26, 0.2, 0.08);
    tokenMat.specularColor = new Color3(0.3, 0.25, 0.12);

    const step = 0.058;
    for (let col = 0; col < IMP1_FILES.length; col++) {
      for (let row = 0; row < IMP1_RANKS.length; row++) {
        const sq = `${IMP1_FILES[col]}${IMP1_RANKS[row]}`;
        const tile = MeshBuilder.CreateBox(
          `plinth-sq-${sq}`,
          { width: 0.05, height: 0.05, depth: 0.008 },
          this.scene,
        );
        tile.parent = base;
        tile.position = new Vector3((col - 1.5) * step, (row - 1.5) * step, -0.014);
        tile.isPickable = true;
        tile.metadata = { action: { type: 'plinth-square', sq }, sq };

        const mat = new StandardMaterial(`plinth-sq-mat-${sq}`, this.scene);
        mat.diffuseColor = new Color3(0.12, 0.1, 0.09);
        mat.emissiveColor = new Color3(0.02, 0.02, 0.02);
        mat.specularColor = new Color3(0.12, 0.12, 0.12);
        tile.material = mat;

        const token = MeshBuilder.CreateBox(
          `plinth-token-${sq}`,
          { width: 0.03, height: 0.04, depth: 0.005 },
          this.scene,
        );
        token.parent = tile;
        token.position = new Vector3(0, 0, -0.006);
        token.isPickable = false;
        token.material = tokenMat;
        token.setEnabled(false);

        this.plinthTiles[sq] = tile;
        this.plinthTileMats[sq] = mat;
        this.plinthTokens[sq] = token;
      }
    }

    this.setPlinthEnabled(false);
  }

  private setPlinthEnabled(enabled: boolean) {
    this.plinthActive = enabled;
    this.plinthBase?.setEnabled(enabled);
    for (const sq of IMP1_SQUARES) {
      this.plinthTiles[sq]?.setEnabled(enabled);
      if (!enabled) this.plinthTokens[sq]?.setEnabled(false);
    }
  }

  private attachAliasNameplate(parent: TransformNode, label: string, yPos: number) {
    const plate = MeshBuilder.CreatePlane(
      'vc1-alias-plate',
      { width: 0.21, height: 0.046 },
      this.scene,
    );
    plate.parent = parent;
    plate.position = new Vector3(0, yPos, 0);
    plate.billboardMode = 7;
    plate.isPickable = false;
    plate.metadata = { aliasLabel: label };

    const ui = AdvancedDynamicTexture.CreateForMesh(
      plate,
      this.liteTier.lite ? 256 : 384,
      this.liteTier.lite ? 64 : 96,
      false,
    );
    this.vc1PropTextures.push(ui);
    const frame = new Rectangle('vc1-alias-frame');
    frame.background = '#12100ef2';
    frame.color = GOLD;
    frame.thickness = 3;
    frame.cornerRadius = 14;
    ui.addControl(frame);

    const tb = new TextBlock('vc1-alias-text', label);
    tb.color = '#fde68a';
    tb.fontSize = this.liteTier.lite ? 22 : 30;
    tb.fontFamily = STAGE_SANS_FONT;
    tb.textWrapping = false;
    readable(tb, Control.HORIZONTAL_ALIGNMENT_CENTER);
    tb.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    frame.addControl(tb);

    this.vc1PropMeshes.push(plate);
  }

  private disposeVc1StageProp() {
    for (const m of this.vc1PropMeshes) {
      m.dispose(false, false);
    }
    this.vc1PropMeshes = [];
    for (const tex of this.vc1PropTextures) {
      tex.dispose();
    }
    this.vc1PropTextures = [];
    for (const mat of this.vc1PropMats) {
      mat.dispose();
    }
    this.vc1PropMats = [];
    this.vc1PropTurntable?.dispose();
    this.vc1PropTurntable = null;
    this.vc1PropRoot?.dispose();
    this.vc1PropRoot = null;
    this.vc1PropTokenKey = '';
    this.vc1PropProtocol = null;
    this.vc1PropCatalogId = null;
    this.vc1PropRenderedBlocks = 0;
    this.vc1PropBondCount = 0;
    this.vc1PropDisplayName = null;
  }

  /**
   * Materialize (or clear) the 3D Kruzhok Voxel / Workbench Stage Prop (`vc1-stage-prop`) beside
   * the poet's lectern (`x = 0.46, y = 0.96, z = 0.72`), visible across flat screen, Quest 3
   * `immersive-ar` passthrough, and Vision Pro `immersive-vr` with zero network calls.
   */
  syncVc1StageProp(
    summary:
      | VoxelCampVc1Summary
      | VoxelCampWb1Summary
      | VoxelCampSp1Summary
      | VoxelCampMp1Summary
      | VoxelCampDm1Summary
      | VoxelCampPv1Summary
      | VoxelCampPv2Summary
      | VoxelCampTr1Summary
      | VoxelCampRp1Summary
      | VoxelCampAt1Summary
      | VoxelCampSb1Summary
      | null
      | undefined,
  ): TheatreVc1PropInfo {
    if (!summary) {
      this.disposeVc1StageProp();
      return this.getVc1StagePropInfo();
    }
    const cleanAlias =
      'displayName' in summary ? normalizeCrossMileAlias(summary.displayName) : null;
    const cacheKey = cleanAlias ? `${summary.token}::${cleanAlias}` : summary.token;
    if (cacheKey === this.vc1PropTokenKey && this.vc1PropRoot) {
      return this.getVc1StagePropInfo();
    }

    this.disposeVc1StageProp();
    const root = new TransformNode('vc1-stage-prop', this.scene);
    root.position = new Vector3(0.46, 0.96, 0.72);
    this.vc1PropRoot = root;

    const pedMat = new StandardMaterial('vc1-prop-pedestal-mat', this.scene);
    pedMat.diffuseColor = new Color3(0.12, 0.16, 0.22);
    pedMat.emissiveColor = new Color3(0.03, 0.08, 0.13);
    pedMat.specularColor = new Color3(0.24, 0.28, 0.34);
    this.vc1PropMats.push(pedMat);

    const pedestal = MeshBuilder.CreateCylinder(
      'vc1-prop-pedestal',
      { height: 0.042, diameter: 0.2, tessellation: 24 },
      this.scene,
    );
    pedestal.parent = root;
    pedestal.position = new Vector3(0, -0.021, 0);
    pedestal.isPickable = false;
    pedestal.material = pedMat;
    this.vc1PropMeshes.push(pedestal);

    const rimMat = new StandardMaterial('vc1-prop-rim-mat', this.scene);
    rimMat.diffuseColor = new Color3(0.92, 0.74, 0.3);
    rimMat.emissiveColor = new Color3(0.24, 0.18, 0.06);
    rimMat.specularColor = new Color3(0.48, 0.4, 0.18);
    this.vc1PropMats.push(rimMat);

    const rim = MeshBuilder.CreateCylinder(
      'vc1-prop-pedestal-rim',
      { height: 0.012, diameter: 0.218, tessellation: 24 },
      this.scene,
    );
    rim.parent = root;
    rim.position = new Vector3(0, 0.004, 0);
    rim.isPickable = false;
    rim.material = rimMat;
    this.vc1PropMeshes.push(rim);

    const haloMat = new StandardMaterial('vc1-prop-halo-mat', this.scene);
    haloMat.diffuseColor = new Color3(0.18, 0.82, 1.0);
    haloMat.emissiveColor = new Color3(0.08, 0.72, 0.98);
    haloMat.specularColor = new Color3(0.3, 0.85, 1.0);
    this.vc1PropMats.push(haloMat);

    const halo = MeshBuilder.CreateTorus(
      'vc1-prop-halo',
      { diameter: 0.23, thickness: 0.007, tessellation: 36 },
      this.scene,
    );
    halo.parent = root;
    halo.position = new Vector3(0, 0.075, 0);
    halo.rotation.x = 0.44;
    halo.rotation.z = -0.24;
    halo.isPickable = false;
    halo.material = haloMat;
    this.vc1PropMeshes.push(halo);

    const turntable = new TransformNode('vc1-prop-turntable', this.scene);
    turntable.parent = root;
    turntable.position = new Vector3(0, 0.012, 0);
    if (this.hallDialActive) {
      turntable.rotation.y = this.hallDialCurrentRad;
    }
    this.vc1PropTurntable = turntable;

    if ('bundleDigestHex' in summary) {
      // 3D SB1 Gilded Stage Reliquary Vault Chest beside the poet's lectern:
      // treasury dais + gilded vault chest coffer (`sb1-vault-chest`) + arched open hinged lid (`sb1-vault-lid`) + SHA-256-128 manifest hasp seal (`sb1-manifest-seal`) + 4×4 plinth bay pads lighting all bundled relic squares + rising relic pedestals & energy conduits
      const chestMat = new StandardMaterial('sb1-theatre-chest-mat', this.scene);
      if (summary.chestTheme === 1) {
        chestMat.diffuseColor = new Color3(0.08, 0.24, 0.48);
        chestMat.emissiveColor = new Color3(0.035, 0.12, 0.26);
      } else if (summary.chestTheme === 2) {
        chestMat.diffuseColor = new Color3(0.08, 0.32, 0.2);
        chestMat.emissiveColor = new Color3(0.03, 0.15, 0.09);
      } else if (summary.chestTheme === 3) {
        chestMat.diffuseColor = new Color3(0.84, 0.8, 0.72);
        chestMat.emissiveColor = new Color3(0.16, 0.15, 0.12);
      } else {
        chestMat.diffuseColor = new Color3(0.24, 0.16, 0.06);
        chestMat.emissiveColor = new Color3(0.1, 0.065, 0.02);
      }
      chestMat.specularColor = new Color3(0.62, 0.58, 0.44);
      this.vc1PropMats.push(chestMat);

      const gildMat = new StandardMaterial('sb1-theatre-gild-mat', this.scene);
      gildMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      gildMat.emissiveColor = new Color3(0.78, 0.62, 0.15);
      gildMat.specularColor = new Color3(0.96, 0.9, 0.56);
      this.vc1PropMats.push(gildMat);

      const cyanSealMat = new StandardMaterial('sb1-theatre-cyan-seal', this.scene);
      cyanSealMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      cyanSealMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      cyanSealMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMats.push(cyanSealMat);

      const vaultDais = MeshBuilder.CreateCylinder(
        'sb1-vault-dais',
        { height: 0.0165, diameter: 0.22, tessellation: 24 },
        this.scene,
      );
      vaultDais.parent = turntable;
      vaultDais.position = new Vector3(0, 0.0082, 0);
      vaultDais.isPickable = false;
      vaultDais.material = chestMat;
      this.vc1PropMeshes.push(vaultDais);

      const chestY = 0.044;
      const vaultChest = MeshBuilder.CreateBox(
        'sb1-vault-chest',
        { width: 0.09, height: 0.045, depth: 0.06 },
        this.scene,
      );
      vaultChest.parent = turntable;
      vaultChest.position = new Vector3(0, chestY, 0);
      vaultChest.isPickable = false;
      vaultChest.material = chestMat;
      this.vc1PropMeshes.push(vaultChest);

      const chestRim = MeshBuilder.CreateBox(
        'sb1-chest-gilded-rim',
        { width: 0.095, height: 0.008, depth: 0.065 },
        this.scene,
      );
      chestRim.parent = turntable;
      chestRim.position = new Vector3(0, chestY + 0.02, 0);
      chestRim.isPickable = false;
      chestRim.material = gildMat;
      this.vc1PropMeshes.push(chestRim);

      const vaultLid = MeshBuilder.CreateCylinder(
        'sb1-vault-lid',
        { height: 0.092, diameter: 0.058, tessellation: 18 },
        this.scene,
      );
      vaultLid.parent = turntable;
      vaultLid.position = new Vector3(0, chestY + 0.035, 0.014);
      vaultLid.rotation.z = Math.PI / 2;
      vaultLid.rotation.x = -0.52;
      vaultLid.isPickable = false;
      vaultLid.material = gildMat;
      this.vc1PropMeshes.push(vaultLid);

      const manifestSeal = MeshBuilder.CreateTorus(
        'sb1-manifest-seal',
        { diameter: 0.028, thickness: 0.0042, tessellation: 24 },
        this.scene,
      );
      manifestSeal.parent = turntable;
      manifestSeal.position = new Vector3(0, chestY + 0.006, -0.033);
      manifestSeal.rotation.x = Math.PI / 2;
      manifestSeal.isPickable = false;
      manifestSeal.material = summary.chestTheme === 1 ? gildMat : cyanSealMat;
      this.vc1PropMeshes.push(manifestSeal);

      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const dimBayMat = new StandardMaterial('sb1-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const entryBySq = new Map(summary.entries.map((e) => [e.sqIdx, e]));
      const step = 0.038;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const ent = entryBySq.get(sqIdx);
        const pad = MeshBuilder.CreateBox(
          `sb1-relic-sq-${sq}`,
          { width: 0.027, height: 0.0035, depth: 0.027 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.0172, bz);
        pad.isPickable = false;
        if (sqIdx === summary.primarySqIdx) {
          pad.material = gildMat;
        } else if (ent) {
          const [r, g, b] = parseHex01(ent.accentHex);
          const litMat = new StandardMaterial(`sb1-theatre-sq-mat-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.64, g * 0.64, b * 0.64);
          this.vc1PropMats.push(litMat);
          pad.material = litMat;
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      const chestCorePos = new Vector3(0, chestY + 0.026, 0);
      summary.entries.forEach((ent, idx) => {
        const rx = (ent.fileIdx - 1.5) * step;
        const rz = (1.5 - ent.rankIdx) * step;
        const relicY = 0.074 + (idx % 3) * 0.01;
        const [r, g, b] = parseHex01(ent.accentHex);
        const relicMat = new StandardMaterial(`sb1-theatre-relic-${idx}`, this.scene);
        relicMat.diffuseColor = new Color3(r, g, b);
        relicMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
        this.vc1PropMats.push(relicMat);

        const relicGem = MeshBuilder.CreateCylinder(
          `vc1-voxel-${idx}`,
          { height: 0.021, diameterTop: 0.0098, diameterBottom: 0.0145, tessellation: 6 },
          this.scene,
        );
        relicGem.parent = turntable;
        relicGem.position = new Vector3(rx, relicY, rz);
        relicGem.rotation.y = (ent.rotQuarter * Math.PI) / 2;
        relicGem.isPickable = false;
        relicGem.material = ent.sqIdx === summary.primarySqIdx ? gildMat : relicMat;
        this.vc1PropMeshes.push(relicGem);

        const pRelic = new Vector3(rx, relicY - 0.006, rz);
        const delta = pRelic.subtract(chestCorePos);
        const len = delta.length();
        if (len > 1e-4) {
          const conduit = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.0038, tessellation: 8 },
            this.scene,
          );
          conduit.parent = turntable;
          conduit.position = chestCorePos.add(pRelic).scale(0.5);
          conduit.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          conduit.isPickable = false;
          conduit.material = ent.sqIdx === summary.primarySqIdx ? gildMat : cyanSealMat;
          this.vc1PropMeshes.push(conduit);
        }
      });

      if (cleanAlias) {
        this.attachAliasNameplate(root, `★ ${summary.cleanCallsign} · ${cleanAlias}`, 0.21);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'SB1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.entryCount;
      this.vc1PropBondCount = summary.entryCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1StagePropInfo();
    }

    if ('merkleRootHex' in summary) {
      // 3D AT1 Sovereign Merkle Astrolabe & Armillary Sphere beside the poet's lectern:
      // theme-tinted celestial dais + 3 nested Armillary meridian/ecliptic/horizon torus rings + radiant Merkle Root core crystal + 4×4 plinth bay pads highlighting the attested laureate square + Merkle branch proof nodes & struts
      const daisMat = new StandardMaterial('at1-theatre-dais-mat', this.scene);
      if (summary.astrolabeTheme === 1) {
        daisMat.diffuseColor = new Color3(0.07, 0.2, 0.42);
        daisMat.emissiveColor = new Color3(0.03, 0.1, 0.24);
      } else if (summary.astrolabeTheme === 2) {
        daisMat.diffuseColor = new Color3(0.08, 0.3, 0.18);
        daisMat.emissiveColor = new Color3(0.03, 0.14, 0.08);
      } else if (summary.astrolabeTheme === 3) {
        daisMat.diffuseColor = new Color3(0.11, 0.1, 0.16);
        daisMat.emissiveColor = new Color3(0.05, 0.04, 0.09);
      } else {
        daisMat.diffuseColor = new Color3(0.18, 0.14, 0.06);
        daisMat.emissiveColor = new Color3(0.08, 0.055, 0.02);
      }
      daisMat.specularColor = new Color3(0.5, 0.52, 0.56);
      this.vc1PropMats.push(daisMat);

      const astrolabeDais = MeshBuilder.CreateCylinder(
        'at1-astrolabe-dais',
        { height: 0.0165, diameter: 0.22, tessellation: 24 },
        this.scene,
      );
      astrolabeDais.parent = turntable;
      astrolabeDais.position = new Vector3(0, 0.0082, 0);
      astrolabeDais.isPickable = false;
      astrolabeDais.material = daisMat;
      this.vc1PropMeshes.push(astrolabeDais);

      const goldRingMat = new StandardMaterial('at1-theatre-gold-ring', this.scene);
      goldRingMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      goldRingMat.emissiveColor = new Color3(0.76, 0.6, 0.14);
      goldRingMat.specularColor = new Color3(0.95, 0.9, 0.55);
      this.vc1PropMats.push(goldRingMat);

      const cyanRingMat = new StandardMaterial('at1-theatre-cyan-ring', this.scene);
      cyanRingMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      cyanRingMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      cyanRingMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMats.push(cyanRingMat);

      const sphereCenterY = 0.088;
      const merkleCore = MeshBuilder.CreateSphere(
        'at1-merkle-root-core',
        { diameter: 0.038, segments: 14 },
        this.scene,
      );
      merkleCore.parent = turntable;
      merkleCore.position = new Vector3(0, sphereCenterY, 0);
      merkleCore.isPickable = false;
      merkleCore.material = summary.astrolabeTheme === 1 ? cyanRingMat : goldRingMat;
      this.vc1PropMeshes.push(merkleCore);

      const ringSpecs = [
        { diam: 0.126, thick: 0.0048, rx: 0.36, ry: 0.0, rz: 0.18, mat: goldRingMat },
        { diam: 0.105, thick: 0.0042, rx: 1.12, ry: 0.58, rz: -0.32, mat: cyanRingMat },
        { diam: 0.084, thick: 0.0036, rx: -0.68, ry: 1.05, rz: 0.48, mat: goldRingMat },
      ] as const;
      ringSpecs.forEach((spec, rIdx) => {
        const ring = MeshBuilder.CreateTorus(
          `at1-armillary-ring-${rIdx}`,
          { diameter: spec.diam, thickness: spec.thick, tessellation: 32 },
          this.scene,
        );
        ring.parent = turntable;
        ring.position = new Vector3(0, sphereCenterY, 0);
        ring.rotation = new Vector3(spec.rx, spec.ry, spec.rz);
        ring.isPickable = false;
        ring.material = spec.mat;
        this.vc1PropMeshes.push(ring);
      });

      const dimBayMat = new StandardMaterial('at1-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const step = 0.036;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const pad = MeshBuilder.CreateBox(
          `at1-laureate-sq-${sq}`,
          { width: 0.026, height: 0.0035, depth: 0.026 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.0172, bz);
        pad.isPickable = false;
        pad.material = sqIdx === summary.sqIdx ? goldRingMat : dimBayMat;
        this.vc1PropMeshes.push(pad);
      }

      const lx = (summary.fileIdx - 1.5) * step;
      const lz = (1.5 - summary.rankIdx) * step;
      const pedH = 0.052;
      const laureatePedestal = MeshBuilder.CreateCylinder(
        'at1-laureate-pedestal',
        { height: pedH, diameterTop: 0.0115, diameterBottom: 0.0168, tessellation: 8 },
        this.scene,
      );
      laureatePedestal.parent = turntable;
      laureatePedestal.position = new Vector3(lx, 0.018 + pedH * 0.5, lz);
      laureatePedestal.rotation.y = (summary.rotQuarter * Math.PI) / 2;
      laureatePedestal.isPickable = false;
      laureatePedestal.material = goldRingMat;
      this.vc1PropMeshes.push(laureatePedestal);

      const laureateHalo = MeshBuilder.CreateTorus(
        'at1-laureate-halo',
        { diameter: 0.026, thickness: 0.0036, tessellation: 20 },
        this.scene,
      );
      laureateHalo.parent = turntable;
      laureateHalo.position = new Vector3(lx, 0.018 + pedH + 0.0055, lz);
      laureateHalo.isPickable = false;
      laureateHalo.material = cyanRingMat;
      this.vc1PropMeshes.push(laureateHalo);

      const nodePositions: Vector3[] = [];
      const totalNodes = summary.proofDepth + 1;
      const pStart = new Vector3(lx, 0.018 + pedH + 0.006, lz);
      const pEnd = new Vector3(0, sphereCenterY, 0);
      for (let i = 0; i < totalNodes; i++) {
        const tFrac = i / Math.max(1, totalNodes);
        const ang = (i * Math.PI) / 2 + summary.leafIndex * 0.45;
        const arcR = (1 - tFrac) * 0.028;
        const pos = Vector3.Lerp(pStart, pEnd, tFrac).add(
          new Vector3(Math.cos(ang) * arcR, 0.008 * Math.sin(tFrac * Math.PI), Math.sin(ang) * arcR),
        );
        nodePositions.push(pos);
        const node = MeshBuilder.CreateSphere(
          `vc1-voxel-${i}`,
          { diameter: i === 0 ? 0.013 : 0.0108, segments: 10 },
          this.scene,
        );
        node.parent = turntable;
        node.position = pos;
        node.isPickable = false;
        node.material = i === 0 ? goldRingMat : cyanRingMat;
        this.vc1PropMeshes.push(node);
      }

      for (let lvl = 0; lvl < summary.proofDepth; lvl++) {
        const pA = nodePositions[lvl];
        const pB = lvl + 1 < nodePositions.length ? nodePositions[lvl + 1] : pEnd;
        const delta = pB.subtract(pA);
        const len = delta.length();
        if (len > 1e-4) {
          const strut = MeshBuilder.CreateCylinder(
            `vc1-bond-${lvl}`,
            { height: len, diameter: 0.004, tessellation: 8 },
            this.scene,
          );
          strut.parent = turntable;
          strut.position = pA.add(pB).scale(0.5);
          strut.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          strut.isPickable = false;
          strut.material = (((summary.leafIndex >> lvl) & 1) === 0) ? goldRingMat : cyanRingMat;
          this.vc1PropMeshes.push(strut);
        }
      }

      if (cleanAlias) {
        this.attachAliasNameplate(root, `★ ${summary.cleanCallsign} · ${cleanAlias}`, 0.205);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'AT1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.proofDepth + 1;
      this.vc1PropBondCount = summary.proofDepth;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1StagePropInfo();
    }

    if ('rleStream' in summary) {
      // 3D RP1 Brass Replay Cartridge & Rotating Mechanical Zoetrope Drum beside the poet's lectern:
      // shell-themed dais + machined Brass Replay Cartridge ROM block with 64-bit state-fingerprint seal + elevated rotating Mechanical Zoetrope Drum & RLE frame slats + 4×4 actor pads & figurines
      const shellMat = new StandardMaterial('rp1-theatre-shell-mat', this.scene);
      if (summary.shellTheme === 1) {
        shellMat.diffuseColor = new Color3(0.08, 0.3, 0.46);
        shellMat.emissiveColor = new Color3(0.04, 0.16, 0.28);
      } else if (summary.shellTheme === 2) {
        shellMat.diffuseColor = new Color3(0.34, 0.08, 0.12);
        shellMat.emissiveColor = new Color3(0.14, 0.03, 0.05);
      } else if (summary.shellTheme === 3) {
        shellMat.diffuseColor = new Color3(0.1, 0.28, 0.22);
        shellMat.emissiveColor = new Color3(0.04, 0.13, 0.09);
      } else {
        shellMat.diffuseColor = new Color3(0.12, 0.11, 0.09);
        shellMat.emissiveColor = new Color3(0.05, 0.04, 0.02);
      }
      shellMat.specularColor = new Color3(0.45, 0.48, 0.52);
      this.vc1PropMats.push(shellMat);

      const cartridgeBase = MeshBuilder.CreateCylinder(
        'rp1-cartridge-base',
        { height: 0.016, diameter: 0.22, tessellation: 16 },
        this.scene,
      );
      cartridgeBase.parent = turntable;
      cartridgeBase.position = new Vector3(0, 0.008, 0);
      cartridgeBase.isPickable = false;
      cartridgeBase.material = shellMat;
      this.vc1PropMeshes.push(cartridgeBase);

      const goldAccentMat = new StandardMaterial('rp1-theatre-gold-mat', this.scene);
      goldAccentMat.diffuseColor = new Color3(0.98, 0.82, 0.28);
      goldAccentMat.emissiveColor = new Color3(0.68, 0.52, 0.12);
      goldAccentMat.specularColor = new Color3(0.95, 0.88, 0.5);
      this.vc1PropMats.push(goldAccentMat);

      const cyanAccentMat = new StandardMaterial('rp1-theatre-cyan-mat', this.scene);
      cyanAccentMat.diffuseColor = new Color3(0.16, 0.88, 1.0);
      cyanAccentMat.emissiveColor = new Color3(0.12, 0.72, 0.96);
      cyanAccentMat.specularColor = new Color3(0.5, 0.92, 1.0);
      this.vc1PropMats.push(cyanAccentMat);

      const brassCartridge = MeshBuilder.CreateBox(
        'rp1-brass-cartridge',
        { width: 0.056, height: 0.045, depth: 0.02 },
        this.scene,
      );
      brassCartridge.parent = turntable;
      brassCartridge.position = new Vector3(0, 0.039, 0);
      brassCartridge.isPickable = false;
      brassCartridge.material = summary.shellTheme === 1 ? cyanAccentMat : rimMat;
      this.vc1PropMeshes.push(brassCartridge);

      const fingerprintSeal = MeshBuilder.CreateTorus(
        'rp1-fingerprint-seal',
        { diameter: 0.033, thickness: 0.0042, tessellation: 24 },
        this.scene,
      );
      fingerprintSeal.parent = turntable;
      fingerprintSeal.position = new Vector3(0, 0.039, -0.0115);
      fingerprintSeal.rotation.x = Math.PI / 2;
      fingerprintSeal.isPickable = false;
      fingerprintSeal.material = goldAccentMat;
      this.vc1PropMeshes.push(fingerprintSeal);

      const drumY = 0.088;
      const zoetropeDrum = MeshBuilder.CreateCylinder(
        'rp1-zoetrope-drum',
        { height: 0.034, diameter: 0.126, tessellation: 24 },
        this.scene,
      );
      zoetropeDrum.parent = turntable;
      zoetropeDrum.position = new Vector3(0, drumY, 0);
      zoetropeDrum.isPickable = false;
      zoetropeDrum.material = shellMat;
      this.vc1PropMeshes.push(zoetropeDrum);

      const zoetropeCrown = MeshBuilder.CreateTorus(
        'rp1-zoetrope-crown',
        { diameter: 0.132, thickness: 0.0048, tessellation: 32 },
        this.scene,
      );
      zoetropeCrown.parent = turntable;
      zoetropeCrown.position = new Vector3(0, drumY + 0.018, 0);
      zoetropeCrown.isPickable = false;
      zoetropeCrown.material = goldAccentMat;
      this.vc1PropMeshes.push(zoetropeCrown);

      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const dimBayMat = new StandardMaterial('rp1-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const actorBySq = new Map(summary.actors.map((a) => [a.sqIdx, a]));
      const step = 0.036;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const act = actorBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `rp1-actor-sq-${sq}`,
          { width: 0.026, height: 0.0035, depth: 0.026 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.0172, bz);
        pad.isPickable = false;
        if (act) {
          if (act.isWinner) {
            pad.material = goldAccentMat;
          } else {
            const [r, g, b] = parseHex01(act.accentHex);
            const litMat = new StandardMaterial(`rp1-theatre-sq-mat-${sq}`, this.scene);
            litMat.diffuseColor = new Color3(r, g, b);
            litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
            this.vc1PropMats.push(litMat);
            pad.material = litMat;
          }
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      summary.actors.forEach((act, aIdx) => {
        const ax = (act.fileIdx - 1.5) * step;
        const az = (1.5 - act.rankIdx) * step;
        const figH = act.isWinner ? 0.057 : 0.044;
        const [r, g, b] = parseHex01(act.accentHex);
        const figMat = new StandardMaterial(`rp1-theatre-actor-${aIdx}`, this.scene);
        figMat.diffuseColor = new Color3(r, g, b);
        figMat.emissiveColor = new Color3(r * 0.56, g * 0.56, b * 0.56);
        this.vc1PropMats.push(figMat);

        const figurine = MeshBuilder.CreateCylinder(
          `rp1-actor-figurine-${aIdx}`,
          { height: figH, diameterTop: 0.0096, diameterBottom: 0.015, tessellation: 8 },
          this.scene,
        );
        figurine.parent = turntable;
        figurine.position = new Vector3(ax, 0.018 + figH * 0.5, az);
        figurine.rotation.y = (act.rotQuarter * Math.PI) / 2;
        figurine.isPickable = false;
        figurine.material = act.isWinner ? goldAccentMat : figMat;
        this.vc1PropMeshes.push(figurine);

        if (act.isWinner) {
          const winHalo = MeshBuilder.CreateTorus(
            'rp1-winner-halo',
            { diameter: 0.024, thickness: 0.0034, tessellation: 20 },
            this.scene,
          );
          winHalo.parent = turntable;
          winHalo.position = new Vector3(ax, 0.018 + figH + 0.005, az);
          winHalo.isPickable = false;
          winHalo.material = cyanAccentMat;
          this.vc1PropMeshes.push(winHalo);
        }

        const pCart = new Vector3(0, 0.036, 0);
        const pAct = new Vector3(ax, 0.018 + figH * 0.65, az);
        const delta = pCart.subtract(pAct);
        const len = delta.length();
        if (len > 1e-4) {
          const spoke = MeshBuilder.CreateCylinder(
            `vc1-bond-${aIdx}`,
            { height: len, diameter: 0.0042, tessellation: 8 },
            this.scene,
          );
          spoke.parent = turntable;
          spoke.position = pAct.add(pCart).scale(0.5);
          spoke.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          spoke.isPickable = false;
          spoke.material = act.isWinner ? goldAccentMat : cyanAccentMat;
          this.vc1PropMeshes.push(spoke);
        }
      });

      const drumR = 0.066;
      const slatCount = Math.max(1, summary.rleStream.length);
      summary.rleStream.forEach((seg, sIdx) => {
        const ang = (sIdx * 2 * Math.PI) / slatCount;
        const sx = Math.cos(ang) * drumR;
        const sz = Math.sin(ang) * drumR;
        const slatH = 0.011 + Math.min(0.022, (seg.holdFrames / 255) * 0.022);

        const slat = MeshBuilder.CreateBox(
          `vc1-voxel-${sIdx}`,
          { width: 0.0038, height: slatH, depth: 0.0105 },
          this.scene,
        );
        slat.parent = turntable;
        slat.position = new Vector3(sx, drumY, sz);
        slat.rotation.y = -ang;
        slat.isPickable = false;
        slat.material = seg.eventCode >= 4 ? goldAccentMat : cyanAccentMat;
        this.vc1PropMeshes.push(slat);
      });

      if (cleanAlias) {
        const winCallsign =
          (summary.actors.find((a) => a.isWinner) ?? summary.actors[0])?.cleanCallsign ?? 'DUEL';
        this.attachAliasNameplate(root, `★ ${winCallsign} · ${cleanAlias}`, 0.205);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'RP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.rleCount;
      this.vc1PropBondCount = summary.actorCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1StagePropInfo();
    }

    if ('entrants' in summary) {
      // 3D TR1 Championship Trophy Chalice & 4/8-Seed Bracket Obelisk beside the poet's lectern:
      // stepped championship dais + central tapered 4-sided Bracket Obelisk + crowning Trophy Chalice + 4×4 seed pads + 4/8 entrant pillars highlighting the crowned champion pillar in radiant gold/cyan + match energy arcs
      const daisMat = new StandardMaterial('tr1-theatre-dais-mat', this.scene);
      if (summary.trophyTheme === 1) {
        daisMat.diffuseColor = new Color3(0.07, 0.16, 0.32);
        daisMat.emissiveColor = new Color3(0.025, 0.085, 0.2);
      } else if (summary.trophyTheme === 2) {
        daisMat.diffuseColor = new Color3(0.08, 0.24, 0.16);
        daisMat.emissiveColor = new Color3(0.025, 0.11, 0.07);
      } else if (summary.trophyTheme === 3) {
        daisMat.diffuseColor = new Color3(0.09, 0.26, 0.24);
        daisMat.emissiveColor = new Color3(0.03, 0.12, 0.11);
      } else {
        daisMat.diffuseColor = new Color3(0.15, 0.12, 0.07);
        daisMat.emissiveColor = new Color3(0.065, 0.048, 0.02);
      }
      daisMat.specularColor = new Color3(0.42, 0.46, 0.52);
      this.vc1PropMats.push(daisMat);

      const bracketDais = MeshBuilder.CreateCylinder(
        'tr1-bracket-dais',
        { height: 0.0165, diameter: 0.22, tessellation: 12 },
        this.scene,
      );
      bracketDais.parent = turntable;
      bracketDais.position = new Vector3(0, 0.0082, 0);
      bracketDais.isPickable = false;
      bracketDais.material = daisMat;
      this.vc1PropMeshes.push(bracketDais);

      const champGoldMat = new StandardMaterial('tr1-theatre-champ-gold', this.scene);
      champGoldMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      champGoldMat.emissiveColor = new Color3(0.78, 0.62, 0.14);
      champGoldMat.specularColor = new Color3(0.95, 0.9, 0.55);
      this.vc1PropMats.push(champGoldMat);

      const champCyanMat = new StandardMaterial('tr1-theatre-champ-cyan', this.scene);
      champCyanMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      champCyanMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      champCyanMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMats.push(champCyanMat);

      const obeliskMat = new StandardMaterial('tr1-theatre-obelisk-mat', this.scene);
      if (summary.trophyTheme === 1) {
        obeliskMat.diffuseColor = new Color3(0.12, 0.36, 0.68);
        obeliskMat.emissiveColor = new Color3(0.06, 0.22, 0.48);
      } else {
        obeliskMat.diffuseColor = new Color3(0.2, 0.23, 0.3);
        obeliskMat.emissiveColor = new Color3(0.05, 0.09, 0.16);
      }
      obeliskMat.specularColor = new Color3(0.48, 0.54, 0.65);
      this.vc1PropMats.push(obeliskMat);

      const obeliskH = summary.entrantCount === 8 ? 0.096 : 0.082;
      const bracketObelisk = MeshBuilder.CreateCylinder(
        'tr1-bracket-obelisk',
        { height: obeliskH, diameterTop: 0.02, diameterBottom: 0.04, tessellation: 4 },
        this.scene,
      );
      bracketObelisk.parent = turntable;
      bracketObelisk.position = new Vector3(0, 0.0165 + obeliskH * 0.5, 0);
      bracketObelisk.rotation.y = Math.PI / 4;
      bracketObelisk.isPickable = false;
      bracketObelisk.material = obeliskMat;
      this.vc1PropMeshes.push(bracketObelisk);

      const stemY = 0.0165 + obeliskH;
      const chaliceStem = MeshBuilder.CreateCylinder(
        'tr1-chalice-stem',
        { height: 0.016, diameterTop: 0.008, diameterBottom: 0.016, tessellation: 14 },
        this.scene,
      );
      chaliceStem.parent = turntable;
      chaliceStem.position = new Vector3(0, stemY + 0.008, 0);
      chaliceStem.isPickable = false;
      chaliceStem.material = champGoldMat;
      this.vc1PropMeshes.push(chaliceStem);

      const trophyChalice = MeshBuilder.CreateCylinder(
        'tr1-trophy-chalice',
        { height: 0.029, diameterTop: 0.038, diameterBottom: 0.011, tessellation: 18 },
        this.scene,
      );
      trophyChalice.parent = turntable;
      trophyChalice.position = new Vector3(0, stemY + 0.029, 0);
      trophyChalice.isPickable = false;
      trophyChalice.material = summary.trophyTheme === 1 ? champCyanMat : champGoldMat;
      this.vc1PropMeshes.push(trophyChalice);

      const chaliceHalo = MeshBuilder.CreateTorus(
        'tr1-chalice-halo',
        { diameter: 0.056, thickness: 0.0046, tessellation: 28 },
        this.scene,
      );
      chaliceHalo.parent = turntable;
      chaliceHalo.position = new Vector3(0, stemY + 0.044, 0);
      chaliceHalo.isPickable = false;
      chaliceHalo.material = summary.trophyTheme === 1 ? champGoldMat : champCyanMat;
      this.vc1PropMeshes.push(chaliceHalo);

      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const dimBayMat = new StandardMaterial('tr1-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const entrantBySq = new Map(summary.entrants.map((e) => [e.sqIdx, e]));
      const step = 0.036;

      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const ent = entrantBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `tr1-seed-sq-${sq}`,
          { width: 0.027, height: 0.0035, depth: 0.027 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.0175, bz);
        pad.isPickable = false;

        if (ent) {
          if (ent.isChampion) {
            pad.material = champGoldMat;
          } else {
            const [r, g, b] = parseHex01(ent.accentHex);
            const litMat = new StandardMaterial(`tr1-theatre-sq-mat-${sq}`, this.scene);
            litMat.diffuseColor = new Color3(r, g, b);
            litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
            this.vc1PropMats.push(litMat);
            pad.material = litMat;
          }
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      const pillarPositions: Vector3[] = [];
      summary.entrants.forEach((ent, idx) => {
        const px = (ent.fileIdx - 1.5) * step;
        const pz = (1.5 - ent.rankIdx) * step;
        const pillarH = ent.isChampion ? 0.08 : 0.052;
        const [r, g, b] = parseHex01(ent.accentHex);

        const entMat = new StandardMaterial(`tr1-theatre-entrant-${idx}`, this.scene);
        entMat.diffuseColor = new Color3(r, g, b);
        entMat.emissiveColor = new Color3(r * 0.54, g * 0.54, b * 0.54);
        this.vc1PropMats.push(entMat);

        const pillar = MeshBuilder.CreateCylinder(
          `tr1-entrant-pillar-${idx}`,
          {
            height: pillarH,
            diameterTop: ent.isChampion ? 0.0128 : 0.009,
            diameterBottom: ent.isChampion ? 0.017 : 0.012,
            tessellation: 6,
          },
          this.scene,
        );
        pillar.parent = turntable;
        pillar.position = new Vector3(px, 0.018 + pillarH * 0.5, pz);
        pillar.rotation.y = (ent.rotQuarter * Math.PI) / 2;
        pillar.isPickable = false;
        pillar.material = ent.isChampion ? champGoldMat : entMat;
        this.vc1PropMeshes.push(pillar);
        pillarPositions.push(new Vector3(px, 0.018 + pillarH, pz));

        if (ent.isChampion) {
          const champCrown = MeshBuilder.CreateTorus(
            'tr1-champion-crown',
            { diameter: 0.026, thickness: 0.0038, tessellation: 20 },
            this.scene,
          );
          champCrown.parent = turntable;
          champCrown.position = new Vector3(px, 0.018 + pillarH + 0.0055, pz);
          champCrown.isPickable = false;
          champCrown.material = champCyanMat;
          this.vc1PropMeshes.push(champCrown);
        }

        const capGem = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: ent.isChampion ? 0.014 : 0.0098, segments: 8 },
          this.scene,
        );
        capGem.parent = turntable;
        capGem.position = new Vector3(px, 0.018 + pillarH + (ent.isChampion ? 0.013 : 0.006), pz);
        capGem.isPickable = false;
        capGem.material = ent.isChampion ? champCyanMat : champGoldMat;
        this.vc1PropMeshes.push(capGem);
      });

      summary.matches.forEach((m, mIdx) => {
        const pWin = pillarPositions[m.winnerSlot];
        const tierY = 0.032 + (m.roundIdx + 1) * 0.02;
        const pCenter = new Vector3(0, tierY, 0);
        if (!pWin) return;
        const delta = pCenter.subtract(pWin);
        const len = delta.length();
        if (len > 1e-4) {
          const arc = MeshBuilder.CreateCylinder(
            `vc1-bond-${mIdx}`,
            { height: len, diameter: mIdx === summary.matchCount - 1 ? 0.005 : 0.0035, tessellation: 8 },
            this.scene,
          );
          arc.parent = turntable;
          arc.position = pWin.add(pCenter).scale(0.5);
          arc.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          arc.isPickable = false;
          arc.material = mIdx === summary.matchCount - 1 ? champGoldMat : champCyanMat;
          this.vc1PropMeshes.push(arc);
        }
      });

      if (cleanAlias) {
        this.attachAliasNameplate(root, `★ ${summary.championCallsign} · ${cleanAlias}`, 0.22);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'TR1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.entrantCount;
      this.vc1PropBondCount = summary.matchCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1StagePropInfo();
    }

    if ('members' in summary) {
      // 3D PV2 Multi-Banner Guild Standard & Formation Dais beside the poet's lectern:
      // octagonal guild dais + central SHA-256 charter seal + 4×4 convoy formation bays + 2..=4 heraldic masts, rotated pennants, and crowned finials
      const daisMat = new StandardMaterial('pv2-theatre-dais-mat', this.scene);
      if (summary.guildTheme === 1) {
        daisMat.diffuseColor = new Color3(0.08, 0.16, 0.28);
        daisMat.emissiveColor = new Color3(0.025, 0.08, 0.16);
      } else if (summary.guildTheme === 2) {
        daisMat.diffuseColor = new Color3(0.07, 0.22, 0.16);
        daisMat.emissiveColor = new Color3(0.02, 0.1, 0.07);
      } else if (summary.guildTheme === 3) {
        daisMat.diffuseColor = new Color3(0.28, 0.08, 0.1);
        daisMat.emissiveColor = new Color3(0.11, 0.025, 0.035);
      } else {
        daisMat.diffuseColor = new Color3(0.14, 0.12, 0.08);
        daisMat.emissiveColor = new Color3(0.06, 0.045, 0.02);
      }
      daisMat.specularColor = new Color3(0.38, 0.42, 0.48);
      this.vc1PropMats.push(daisMat);

      const formationDais = MeshBuilder.CreateCylinder(
        'pv2-formation-dais',
        { height: 0.0155, diameter: 0.214, tessellation: 8 },
        this.scene,
      );
      formationDais.parent = turntable;
      formationDais.position = new Vector3(0, 0.0078, 0);
      formationDais.isPickable = false;
      formationDais.material = daisMat;
      this.vc1PropMeshes.push(formationDais);

      const crownMat = new StandardMaterial('pv2-theatre-crown-gold', this.scene);
      crownMat.diffuseColor = new Color3(0.98, 0.84, 0.32);
      crownMat.emissiveColor = new Color3(0.62, 0.48, 0.12);
      this.vc1PropMats.push(crownMat);

      const charterSeal = MeshBuilder.CreateCylinder(
        'pv2-charter-seal',
        { height: 0.0075, diameter: 0.054, tessellation: 20 },
        this.scene,
      );
      charterSeal.parent = turntable;
      charterSeal.position = new Vector3(0, 0.0185, 0);
      charterSeal.isPickable = false;
      charterSeal.material = crownMat;
      this.vc1PropMeshes.push(charterSeal);

      if (summary.hasDm1) {
        const dmRing = MeshBuilder.CreateTorus(
          'pv2-dm1-reliquary-ring',
          { diameter: 0.198, thickness: 0.0055, tessellation: 32 },
          this.scene,
        );
        dmRing.parent = turntable;
        dmRing.position = new Vector3(0, 0.017, 0);
        dmRing.isPickable = false;
        dmRing.material = haloMat;
        this.vc1PropMeshes.push(dmRing);
      }

      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const dimBayMat = new StandardMaterial('pv2-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const memberBySq = new Map(summary.members.map((m) => [m.sqIdx, m]));
      const step = 0.0355;

      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const mem = memberBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `pv2-formation-sq-${sq}`,
          { width: 0.028, height: 0.0035, depth: 0.028 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.017, bz);
        pad.isPickable = false;

        if (mem) {
          const [r, g, b] = parseHex01(mem.accentHex);
          const litMat = new StandardMaterial(`pv2-theatre-sq-mat-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.65, g * 0.65, b * 0.65);
          this.vc1PropMats.push(litMat);
          pad.material = litMat;
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      summary.members.forEach((member, idx) => {
        const mx = (member.fileIdx - 1.5) * step;
        const mz = (1.5 - member.rankIdx) * step;
        const mastH = member.roleId === 0 ? 0.102 : 0.086;
        const [r, g, b] = parseHex01(member.accentHex);

        const bannerMat = new StandardMaterial(`pv2-theatre-banner-${idx}`, this.scene);
        bannerMat.diffuseColor = new Color3(r, g, b);
        bannerMat.emissiveColor = new Color3(r * 0.56, g * 0.56, b * 0.56);
        bannerMat.backFaceCulling = false;
        this.vc1PropMats.push(bannerMat);

        const mast = MeshBuilder.CreateCylinder(
          `pv2-heraldic-mast-${idx}`,
          { height: mastH, diameter: 0.0068, tessellation: 12 },
          this.scene,
        );
        mast.parent = turntable;
        mast.position = new Vector3(mx, 0.0175 + mastH * 0.5, mz);
        mast.isPickable = false;
        mast.material = rimMat;
        this.vc1PropMeshes.push(mast);

        const pennant = MeshBuilder.CreateBox(
          `pv2-guild-pennant-${idx}`,
          { width: 0.041, height: 0.0265, depth: 0.003 },
          this.scene,
        );
        pennant.parent = turntable;
        const yawRad = (member.rotQuarter * Math.PI) / 2;
        pennant.position = new Vector3(
          mx + Math.cos(yawRad) * 0.021,
          0.0175 + mastH - 0.0185,
          mz - Math.sin(yawRad) * 0.021,
        );
        pennant.rotation.y = yawRad;
        pennant.isPickable = false;
        pennant.material = bannerMat;
        this.vc1PropMeshes.push(pennant);

        const finial = MeshBuilder.CreateCylinder(
          `pv2-crowned-finial-${idx}`,
          { height: 0.0135, diameterTop: 0.002, diameterBottom: 0.011, tessellation: 6 },
          this.scene,
        );
        finial.parent = turntable;
        finial.position = new Vector3(mx, 0.0175 + mastH + 0.0068, mz);
        finial.isPickable = false;
        finial.material = crownMat;
        this.vc1PropMeshes.push(finial);

        const jewel = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: 0.0098, segments: 8 },
          this.scene,
        );
        jewel.parent = turntable;
        jewel.position = new Vector3(mx, 0.0175 + mastH + 0.016, mz);
        jewel.isPickable = false;
        jewel.material = bannerMat;
        this.vc1PropMeshes.push(jewel);

        const pA = new Vector3(0, 0.0205, 0);
        const pB = new Vector3(mx, 0.0205, mz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        if (len > 1e-4) {
          const spoke = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.0038, tessellation: 8 },
            this.scene,
          );
          spoke.parent = turntable;
          spoke.position = pA.add(pB).scale(0.5);
          spoke.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          spoke.isPickable = false;
          spoke.material = crownMat;
          this.vc1PropMeshes.push(spoke);
        }
      });

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'PV2';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks =
        summary.memberCount + (summary.hasDm1 ? (summary.dm1?.occupiedCount ?? 0) : 0);
      this.vc1PropBondCount = summary.memberCount;
      return this.getVc1StagePropInfo();
    }

    if ('slotMask' in summary) {
      // 3D PV1 5-Mile Sovereign Reliquary & Astrolabe beside the poet's lectern:
      // pentagonal Sovereign dais + 5 Milestone Obelisks lit by milesMask + central Sovereign Passport Codex & golden Astrolabe halo + slot emblem nodes for each carried protocol
      const daisMat = new StandardMaterial('pv1-theatre-dais-mat', this.scene);
      if (summary.passportTheme === 1) {
        daisMat.diffuseColor = new Color3(0.24, 0.14, 0.06);
        daisMat.emissiveColor = new Color3(0.08, 0.045, 0.015);
      } else if (summary.passportTheme === 2) {
        daisMat.diffuseColor = new Color3(0.08, 0.16, 0.26);
        daisMat.emissiveColor = new Color3(0.025, 0.075, 0.14);
      } else if (summary.passportTheme === 3) {
        daisMat.diffuseColor = new Color3(0.8, 0.78, 0.72);
        daisMat.emissiveColor = new Color3(0.14, 0.13, 0.1);
      } else {
        daisMat.diffuseColor = new Color3(0.09, 0.1, 0.15);
        daisMat.emissiveColor = new Color3(0.03, 0.045, 0.08);
      }
      daisMat.specularColor = new Color3(0.36, 0.4, 0.46);
      this.vc1PropMats.push(daisMat);

      const reliquaryPlinth = MeshBuilder.CreateCylinder(
        'pv1-reliquary-plinth',
        { height: 0.0145, diameter: 0.204, tessellation: 5 },
        this.scene,
      );
      reliquaryPlinth.parent = turntable;
      reliquaryPlinth.position = new Vector3(0, 0.0072, 0);
      reliquaryPlinth.isPickable = false;
      reliquaryPlinth.material = daisMat;
      this.vc1PropMeshes.push(reliquaryPlinth);

      const vellumMat = new StandardMaterial('pv1-theatre-vellum-mat', this.scene);
      vellumMat.diffuseColor = new Color3(0.97, 0.93, 0.81);
      vellumMat.emissiveColor = new Color3(0.22, 0.19, 0.11);
      this.vc1PropMats.push(vellumMat);

      const goldHaloMat = new StandardMaterial('pv1-theatre-gold-halo', this.scene);
      goldHaloMat.diffuseColor = new Color3(0.98, 0.82, 0.3);
      goldHaloMat.emissiveColor = new Color3(0.58, 0.44, 0.1);
      this.vc1PropMats.push(goldHaloMat);

      const spine = MeshBuilder.CreateCylinder(
        'pv1-passport-spine',
        { height: 0.054, diameter: 0.01, tessellation: 14 },
        this.scene,
      );
      spine.parent = turntable;
      spine.position = new Vector3(0, 0.035, 0);
      spine.rotation.x = Math.PI / 2 - 0.34;
      spine.isPickable = false;
      spine.material = rimMat;
      this.vc1PropMeshes.push(spine);

      const codexLeft = MeshBuilder.CreateBox(
        'pv1-passport-codex-left',
        { width: 0.0405, height: 0.005, depth: 0.0525 },
        this.scene,
      );
      codexLeft.parent = turntable;
      codexLeft.position = new Vector3(-0.0215, 0.039, 0);
      codexLeft.rotation.z = -0.26;
      codexLeft.rotation.x = -0.34;
      codexLeft.isPickable = false;
      codexLeft.material = vellumMat;
      this.vc1PropMeshes.push(codexLeft);

      const codexRight = MeshBuilder.CreateBox(
        'pv1-passport-codex-right',
        { width: 0.0405, height: 0.005, depth: 0.0525 },
        this.scene,
      );
      codexRight.parent = turntable;
      codexRight.position = new Vector3(0.0215, 0.039, 0);
      codexRight.rotation.z = 0.26;
      codexRight.rotation.x = -0.34;
      codexRight.isPickable = false;
      codexRight.material = vellumMat;
      this.vc1PropMeshes.push(codexRight);

      const astrolabeRing = MeshBuilder.CreateTorus(
        'pv1-astrolabe-ring',
        { diameter: 0.102, thickness: 0.0055, tessellation: 32 },
        this.scene,
      );
      astrolabeRing.parent = turntable;
      astrolabeRing.position = new Vector3(0, 0.056, 0);
      astrolabeRing.rotation.x = 0.72;
      astrolabeRing.rotation.y = 0.35;
      astrolabeRing.isPickable = false;
      astrolabeRing.material = goldHaloMat;
      this.vc1PropMeshes.push(astrolabeRing);

      const mileHexes = ['#F87171', '#3B82F6', '#D9A441', '#0EA5E9', '#34D399'] as const;
      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const unlitObeliskMat = new StandardMaterial('pv1-theatre-obelisk-dim', this.scene);
      unlitObeliskMat.diffuseColor = new Color3(0.16, 0.19, 0.24);
      unlitObeliskMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(unlitObeliskMat);

      const obeliskR = 0.0825;
      for (let m = 0; m < 5; m++) {
        const ang = -Math.PI / 2 + (m * 2 * Math.PI) / 5;
        const ox = Math.cos(ang) * obeliskR;
        const oz = Math.sin(ang) * obeliskR;
        const isLit = (summary.milesMask & (1 << m)) !== 0;
        const obH = isLit ? 0.0525 : 0.033;

        const obelisk = MeshBuilder.CreateCylinder(
          `pv1-mile-obelisk-${m}`,
          { height: obH, diameterTop: 0.0068, diameterBottom: 0.0155, tessellation: 4 },
          this.scene,
        );
        obelisk.parent = turntable;
        obelisk.position = new Vector3(ox, 0.0145 + obH * 0.5, oz);
        obelisk.isPickable = false;

        if (isLit) {
          const [r, g, b] = parseHex01(mileHexes[m]);
          const litMat = new StandardMaterial(`pv1-theatre-mile-${m}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
          this.vc1PropMats.push(litMat);
          obelisk.material = litMat;
        } else {
          obelisk.material = unlitObeliskMat;
        }
        this.vc1PropMeshes.push(obelisk);
      }

      const slotR = 0.0525;
      summary.slots.forEach((slot, idx) => {
        const ang = (idx * 2 * Math.PI) / Math.max(1, summary.slots.length);
        const sx = Math.cos(ang) * slotR;
        const sz = Math.sin(ang) * slotR;
        const [r, g, b] = parseHex01(slot.accentHex);

        const sMat = new StandardMaterial(`pv1-theatre-slot-${slot.code}`, this.scene);
        sMat.diffuseColor = new Color3(r, g, b);
        sMat.emissiveColor = new Color3(r * 0.58, g * 0.58, b * 0.58);
        this.vc1PropMats.push(sMat);

        const emblem = MeshBuilder.CreateSphere(
          `pv1-slot-emblem-${slot.code}`,
          { diameter: 0.0175, segments: 12 },
          this.scene,
        );
        emblem.parent = turntable;
        emblem.position = new Vector3(sx, 0.0285, sz);
        emblem.isPickable = false;
        emblem.material = sMat;
        this.vc1PropMeshes.push(emblem);

        const capGem = MeshBuilder.CreateBox(
          `vc1-voxel-${idx}`,
          { size: 0.008 },
          this.scene,
        );
        capGem.parent = turntable;
        capGem.position = new Vector3(sx, 0.041, sz);
        capGem.rotation.y = ang;
        capGem.isPickable = false;
        capGem.material = goldHaloMat;
        this.vc1PropMeshes.push(capGem);

        const pA = new Vector3(0, 0.0285, 0);
        const pB = new Vector3(sx, 0.0285, sz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        const spoke = MeshBuilder.CreateCylinder(
          `vc1-bond-${idx}`,
          { height: len, diameter: 0.0036, tessellation: 8 },
          this.scene,
        );
        spoke.parent = turntable;
        spoke.position = pA.add(pB).scale(0.5);
        spoke.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
        spoke.isPickable = false;
        spoke.material = goldHaloMat;
        this.vc1PropMeshes.push(spoke);
      });

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'PV1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.slotCount + summary.milesCount;
      this.vc1PropBondCount = summary.slotCount;
      return this.getVc1StagePropInfo();
    }

    if ('entries' in summary) {
      // 3D 4×4 Multi-Plinth Tabletop Diorama beside the poet's lectern:
      // 16-bay obsidian/brass 4×4 stage board with glowing SK6812 square pads + rotated miniature towers/vials/codex/turntable on each occupied a1..d4 bay
      const chassisMat = new StandardMaterial('dm1-theatre-chassis-mat', this.scene);
      if (summary.boardTheme === 1) {
        chassisMat.diffuseColor = new Color3(0.22, 0.08, 0.06);
        chassisMat.emissiveColor = new Color3(0.06, 0.02, 0.015);
      } else if (summary.boardTheme === 2) {
        chassisMat.diffuseColor = new Color3(0.1, 0.15, 0.22);
        chassisMat.emissiveColor = new Color3(0.025, 0.06, 0.11);
      } else if (summary.boardTheme === 3) {
        chassisMat.diffuseColor = new Color3(0.78, 0.76, 0.72);
        chassisMat.emissiveColor = new Color3(0.12, 0.11, 0.09);
      } else {
        chassisMat.diffuseColor = new Color3(0.09, 0.1, 0.13);
        chassisMat.emissiveColor = new Color3(0.02, 0.035, 0.055);
      }
      chassisMat.specularColor = new Color3(0.32, 0.36, 0.42);
      this.vc1PropMats.push(chassisMat);

      const frame = MeshBuilder.CreateBox(
        'dm1-board-brass-frame',
        { width: 0.204, height: 0.0085, depth: 0.204 },
        this.scene,
      );
      frame.parent = turntable;
      frame.position = new Vector3(0, 0.0042, 0);
      frame.isPickable = false;
      frame.material = rimMat;
      this.vc1PropMeshes.push(frame);

      const board = MeshBuilder.CreateBox(
        'dm1-board-chassis',
        { width: 0.192, height: 0.011, depth: 0.192 },
        this.scene,
      );
      board.parent = turntable;
      board.position = new Vector3(0, 0.01, 0);
      board.isPickable = false;
      board.material = chassisMat;
      this.vc1PropMeshes.push(board);

      const dimBayMat = new StandardMaterial('dm1-theatre-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMats.push(dimBayMat);

      const parchmentMat = new StandardMaterial('dm1-theatre-parchment', this.scene);
      parchmentMat.diffuseColor = new Color3(0.95, 0.91, 0.8);
      parchmentMat.emissiveColor = new Color3(0.18, 0.16, 0.11);
      this.vc1PropMats.push(parchmentMat);

      const bySq = new Map(summary.entries.map((e) => [e.sqIdx, e]));
      const step = 0.0425;

      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const entry = bySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `dm1-bay-${sq}`,
          { width: 0.035, height: 0.004, depth: 0.035 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.0165, bz);
        pad.isPickable = false;

        if (entry) {
          const [r, g, b] = parseHex01(entry.accentHex);
          const litMat = new StandardMaterial(`dm1-theatre-bay-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
          this.vc1PropMats.push(litMat);
          pad.material = litMat;
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      summary.entries.forEach((entry, idx) => {
        const bx = (entry.fileIdx - 1.5) * step;
        const bz = (1.5 - entry.rankIdx) * step;
        const [r, g, b] = parseHex01(entry.accentHex);
        const accentMat = new StandardMaterial(`dm1-theatre-accent-${entry.sq}`, this.scene);
        accentMat.diffuseColor = new Color3(r, g, b);
        accentMat.emissiveColor = new Color3(r * 0.55, g * 0.55, b * 0.55);
        this.vc1PropMats.push(accentMat);

        const miniDisc = MeshBuilder.CreateCylinder(
          `dm1-mini-${entry.sq}`,
          { height: 0.0045, diameter: 0.0275, tessellation: 16 },
          this.scene,
        );
        miniDisc.parent = turntable;
        miniDisc.position = new Vector3(bx, 0.0205, bz);
        miniDisc.rotation.y = (entry.rotIdx * Math.PI) / 2;
        miniDisc.isPickable = false;
        miniDisc.material = rimMat;
        this.vc1PropMeshes.push(miniDisc);

        if (entry.childProtocol === 'VC1') {
          const tower = MeshBuilder.CreateBox(
            `dm1-tower-${entry.sq}`,
            { width: 0.0145, height: 0.029, depth: 0.0145 },
            this.scene,
          );
          tower.parent = miniDisc;
          tower.position = new Vector3(0, 0.0165, 0);
          tower.isPickable = false;
          tower.material = accentMat;
          this.vc1PropMeshes.push(tower);
        } else if (entry.childProtocol === 'WB1') {
          const core = MeshBuilder.CreateSphere(
            `dm1-workbench-${entry.sq}`,
            { diameter: 0.0165, segments: 10 },
            this.scene,
          );
          core.parent = miniDisc;
          core.position = new Vector3(0, 0.014, 0);
          core.isPickable = false;
          core.material = accentMat;
          this.vc1PropMeshes.push(core);
        } else if (entry.childProtocol === 'WS1') {
          const platter = MeshBuilder.CreateCylinder(
            `dm1-turntable-${entry.sq}`,
            { height: 0.004, diameter: 0.0235, tessellation: 16 },
            this.scene,
          );
          platter.parent = miniDisc;
          platter.position = new Vector3(0, 0.0055, 0);
          platter.isPickable = false;
          platter.material = accentMat;
          this.vc1PropMeshes.push(platter);
        } else if (entry.childProtocol === 'SP1') {
          const vial = MeshBuilder.CreateCylinder(
            `dm1-vial-${entry.sq}`,
            { height: 0.0265, diameter: 0.012, tessellation: 12 },
            this.scene,
          );
          vial.parent = miniDisc;
          vial.position = new Vector3(0, 0.0155, 0);
          vial.isPickable = false;
          vial.material = accentMat;
          this.vc1PropMeshes.push(vial);
        } else if (entry.childProtocol === 'MP1') {
          const codex = MeshBuilder.CreateBox(
            `dm1-codex-${entry.sq}`,
            { width: 0.0205, height: 0.005, depth: 0.0165 },
            this.scene,
          );
          codex.parent = miniDisc;
          codex.position = new Vector3(0, 0.008, 0);
          codex.rotation.x = -0.22;
          codex.isPickable = false;
          codex.material = parchmentMat;
          this.vc1PropMeshes.push(codex);
        } else {
          const piece = MeshBuilder.CreateCylinder(
            `dm1-piece-${entry.sq}`,
            { height: 0.023, diameterTop: 0.0075, diameterBottom: 0.0145, tessellation: 12 },
            this.scene,
          );
          piece.parent = miniDisc;
          piece.position = new Vector3(0, 0.0135, 0);
          piece.isPickable = false;
          piece.material = accentMat;
          this.vc1PropMeshes.push(piece);
        }

        const beacon = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: 0.0085, segments: 8 },
          this.scene,
        );
        beacon.parent = miniDisc;
        beacon.position = new Vector3(0, 0.034, 0);
        beacon.isPickable = false;
        beacon.material = accentMat;
        this.vc1PropMeshes.push(beacon);

        const pA = new Vector3(0, 0.0175, 0);
        const pB = new Vector3(bx, 0.0175, bz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        if (len > 1e-4) {
          const trace = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.0034, tessellation: 8 },
            this.scene,
          );
          trace.parent = turntable;
          trace.position = pA.add(pB).scale(0.5);
          trace.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          trace.isPickable = false;
          trace.material = accentMat;
          this.vc1PropMeshes.push(trace);
        }
      });

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'DM1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.occupiedCount;
      this.vc1PropBondCount = summary.occupiedCount;
      return this.getVc1StagePropInfo();
    }

    if ('actuatorU8' in summary) {
      // 3D Archival Manuscript Codex & Optical Breadboard Stage Prop beside the poet's lectern:
      // obsidian breadboard + open parchment/obsidian codex folio on brass spine + 3 calibrated optical actuator columns + stepped OLS regression bars + SYN-01..04 corner beacons
      const catSpec = getMp1CategorySpec(summary.categoryIdx);

      const boardMat = new StandardMaterial('mp1-theatre-board-mat', this.scene);
      boardMat.diffuseColor = new Color3(0.09, 0.12, 0.17);
      boardMat.emissiveColor = new Color3(0.02, 0.05, 0.09);
      boardMat.specularColor = new Color3(0.32, 0.38, 0.46);
      this.vc1PropMats.push(boardMat);

      const breadboard = MeshBuilder.CreateBox(
        'mp1-breadboard',
        { width: 0.184, height: 0.013, depth: 0.166 },
        this.scene,
      );
      breadboard.parent = turntable;
      breadboard.position = new Vector3(0, 0.007, 0);
      breadboard.isPickable = false;
      breadboard.material = boardMat;
      this.vc1PropMeshes.push(breadboard);

      const parchmentMat = new StandardMaterial('mp1-theatre-parchment-mat', this.scene);
      parchmentMat.diffuseColor = new Color3(0.95, 0.91, 0.8);
      parchmentMat.emissiveColor = new Color3(0.18, 0.16, 0.11);
      parchmentMat.specularColor = new Color3(0.16, 0.14, 0.1);
      this.vc1PropMats.push(parchmentMat);

      const catMat = new StandardMaterial(`mp1-theatre-cat-${catSpec.id}`, this.scene);
      catMat.diffuseColor = new Color3(catSpec.diffuseRgb[0], catSpec.diffuseRgb[1], catSpec.diffuseRgb[2]);
      catMat.emissiveColor = new Color3(
        Math.min(1, catSpec.emissiveRgb[0] * 1.25),
        Math.min(1, catSpec.emissiveRgb[1] * 1.25),
        Math.min(1, catSpec.emissiveRgb[2] * 1.25),
      );
      this.vc1PropMats.push(catMat);

      const codexZ = 0.034;
      const spine = MeshBuilder.CreateCylinder(
        'mp1-codex-spine',
        { height: 0.065, diameter: 0.011, tessellation: 14 },
        this.scene,
      );
      spine.parent = turntable;
      spine.position = new Vector3(0, 0.021, codexZ);
      spine.rotation.x = Math.PI / 2 - 0.18;
      spine.isPickable = false;
      spine.material = rimMat;
      this.vc1PropMeshes.push(spine);

      const folioLeft = MeshBuilder.CreateBox(
        'mp1-codex-folio-left',
        { width: 0.049, height: 0.0055, depth: 0.062 },
        this.scene,
      );
      folioLeft.parent = turntable;
      folioLeft.position = new Vector3(-0.026, 0.026, codexZ);
      folioLeft.rotation.z = -0.24;
      folioLeft.rotation.x = -0.18;
      folioLeft.isPickable = false;
      folioLeft.material = parchmentMat;
      this.vc1PropMeshes.push(folioLeft);

      const folioRight = MeshBuilder.CreateBox(
        'mp1-codex-folio-right',
        { width: 0.049, height: 0.0055, depth: 0.062 },
        this.scene,
      );
      folioRight.parent = turntable;
      folioRight.position = new Vector3(0.026, 0.026, codexZ);
      folioRight.rotation.z = 0.24;
      folioRight.rotation.x = -0.18;
      folioRight.isPickable = false;
      folioRight.material = parchmentMat;
      this.vc1PropMeshes.push(folioRight);

      const seal = MeshBuilder.CreateCylinder(
        'mp1-codex-seal',
        { height: 0.005, diameter: 0.016, tessellation: 16 },
        this.scene,
      );
      seal.parent = turntable;
      seal.position = new Vector3(0, 0.029, codexZ + 0.013);
      seal.rotation.x = -0.18;
      seal.isPickable = false;
      seal.material = catMat;
      this.vc1PropMeshes.push(seal);

      let voxelIdx = 0;
      const actZ = -0.04;
      for (let a = 0; a < 3; a++) {
        const ax = (a - 1) * 0.044;
        const normAct = summary.actuatorU8[a] / 255;
        const colH = 0.032 + normAct * 0.054;
        const col = MeshBuilder.CreateCylinder(
          `mp1-actuator-col-${a}`,
          { height: colH, diameter: 0.016, tessellation: 14 },
          this.scene,
        );
        col.parent = turntable;
        col.position = new Vector3(ax, 0.0135 + colH * 0.5, actZ);
        col.isPickable = false;
        col.material = rimMat;
        this.vc1PropMeshes.push(col);

        const lens = MeshBuilder.CreateSphere(
          `vc1-voxel-${voxelIdx++}`,
          { diameter: 0.0185, segments: 12 },
          this.scene,
        );
        lens.parent = turntable;
        lens.position = new Vector3(ax, 0.0135 + colH + 0.004, actZ);
        lens.isPickable = false;
        lens.material = catMat;
        this.vc1PropMeshes.push(lens);

        const pA = new Vector3(ax, 0.017, actZ);
        const pB = new Vector3(0, 0.021, codexZ);
        const delta = pB.subtract(pA);
        const len = delta.length();
        const rail = MeshBuilder.CreateCylinder(
          `vc1-bond-${a}`,
          { height: len, diameter: 0.0042, tessellation: 8 },
          this.scene,
        );
        rail.parent = turntable;
        rail.position = pA.add(pB).scale(0.5);
        rail.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
        rail.isPickable = false;
        rail.material = catMat;
        this.vc1PropMeshes.push(rail);
      }

      const r2Gain = Math.max(0.35, summary.rSquaredBp / 10000);
      const slopeSign = summary.slopeMilli >= 0 ? 1 : -1;
      const barPositions: Vector3[] = [];
      for (let k = 0; k < 4; k++) {
        const bx = -0.04 + k * 0.0265;
        const stepT = slopeSign >= 0 ? k / 3 : (3 - k) / 3;
        const barH = (0.016 + stepT * 0.034) * (0.75 + 0.25 * r2Gain);
        const bar = MeshBuilder.CreateBox(
          `mp1-ols-bar-${k}`,
          { width: 0.0135, height: barH, depth: 0.0135 },
          this.scene,
        );
        bar.parent = turntable;
        bar.position = new Vector3(bx, 0.0135 + barH * 0.5, -0.004);
        bar.isPickable = false;
        bar.material = catMat;
        this.vc1PropMeshes.push(bar);

        const capNode = MeshBuilder.CreateBox(
          `vc1-voxel-${voxelIdx++}`,
          { width: 0.015, height: 0.0036, depth: 0.015 },
          this.scene,
        );
        capNode.parent = turntable;
        const topPos = new Vector3(bx, 0.0135 + barH + 0.0018, -0.004);
        capNode.position = topPos;
        capNode.isPickable = false;
        capNode.material = rimMat;
        this.vc1PropMeshes.push(capNode);
        barPositions.push(topPos);
      }

      const fitStart = barPositions[0];
      const fitEnd = barPositions[3];
      const fitDelta = fitEnd.subtract(fitStart);
      const fitLen = fitDelta.length();
      const fitLine = MeshBuilder.CreateCylinder(
        'vc1-bond-3',
        { height: fitLen, diameter: 0.0042, tessellation: 8 },
        this.scene,
      );
      fitLine.parent = turntable;
      fitLine.position = fitStart.add(fitEnd).scale(0.5);
      fitLine.rotationQuaternion = orientYAxisToDir(fitDelta.scale(1 / fitLen));
      fitLine.isPickable = false;
      fitLine.material = rimMat;
      this.vc1PropMeshes.push(fitLine);

      const synLitMat = new StandardMaterial('mp1-theatre-syn-lit', this.scene);
      synLitMat.diffuseColor = new Color3(0.22, 0.98, 0.72);
      synLitMat.emissiveColor = new Color3(0.14, 0.78, 0.54);
      this.vc1PropMats.push(synLitMat);

      const synDimMat = new StandardMaterial('mp1-theatre-syn-dim', this.scene);
      synDimMat.diffuseColor = new Color3(0.18, 0.22, 0.28);
      synDimMat.emissiveColor = new Color3(0.02, 0.03, 0.05);
      this.vc1PropMats.push(synDimMat);

      const corners: ReadonlyArray<readonly [number, number]> = [
        [-0.076, -0.067],
        [0.076, -0.067],
        [0.076, 0.067],
        [-0.076, 0.067],
      ];
      for (let b = 0; b < 4; b++) {
        const [cx, cz] = corners[b];
        const isLit = (summary.synthesizedMask & (1 << b)) !== 0;

        const post = MeshBuilder.CreateCylinder(
          `mp1-syn-post-${b}`,
          { height: 0.026, diameter: 0.006, tessellation: 8 },
          this.scene,
        );
        post.parent = turntable;
        post.position = new Vector3(cx, 0.026, cz);
        post.isPickable = false;
        post.material = boardMat;
        this.vc1PropMeshes.push(post);

        const beacon = MeshBuilder.CreateSphere(
          `mp1-syn-beacon-${b}`,
          { diameter: isLit ? 0.0145 : 0.01, segments: 10 },
          this.scene,
        );
        beacon.parent = turntable;
        beacon.position = new Vector3(cx, 0.042, cz);
        beacon.isPickable = false;
        beacon.material = isLit ? synLitMat : synDimMat;
        this.vc1PropMeshes.push(beacon);
      }

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'MP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = 3 + 4 + summary.synthesizedCount;
      this.vc1PropBondCount = 4;
      return this.getVc1StagePropInfo();
    }

    if ('slots' in summary) {
      // 3D Cryo-Specimen Caddy Stage Prop: hexagonal manifold + central mounted ampoule + 6-slot cryo-vial ring + SYN-01..04 corner beacons
      const chassisMat = new StandardMaterial('sp1-theatre-chassis-mat', this.scene);
      chassisMat.diffuseColor = new Color3(0.11, 0.16, 0.24);
      chassisMat.emissiveColor = new Color3(0.03, 0.08, 0.14);
      chassisMat.specularColor = new Color3(0.36, 0.44, 0.54);
      this.vc1PropMats.push(chassisMat);

      const cryoRing = MeshBuilder.CreateCylinder(
        'sp1-cryo-ring',
        { height: 0.016, diameter: 0.18, tessellation: 6 },
        this.scene,
      );
      cryoRing.parent = turntable;
      cryoRing.position = new Vector3(0, 0.008, 0);
      cryoRing.isPickable = false;
      cryoRing.material = chassisMat;
      this.vc1PropMeshes.push(cryoRing);

      const glassMat = new StandardMaterial('sp1-theatre-glass-mat', this.scene);
      glassMat.diffuseColor = new Color3(0.55, 0.85, 0.98);
      glassMat.emissiveColor = new Color3(0.08, 0.24, 0.34);
      glassMat.alpha = 0.38;
      this.vc1PropMats.push(glassMat);

      const conduitMat = new StandardMaterial('sp1-theatre-conduit-mat', this.scene);
      conduitMat.diffuseColor = new Color3(0.28, 0.82, 0.98);
      conduitMat.emissiveColor = new Color3(0.12, 0.52, 0.72);
      this.vc1PropMats.push(conduitMat);

      let voxelIdx = 0;
      if (summary.hasMounted && summary.mounted) {
        const mSpec = getSp1SpecimenSpec(summary.mounted.specimenId);
        const coreMat = new StandardMaterial(`sp1-theatre-mounted-${mSpec.id}`, this.scene);
        coreMat.diffuseColor = new Color3(mSpec.diffuseRgb[0], mSpec.diffuseRgb[1], mSpec.diffuseRgb[2]);
        coreMat.emissiveColor = new Color3(
          Math.min(1, mSpec.emissiveRgb[0] * 1.35),
          Math.min(1, mSpec.emissiveRgb[1] * 1.35),
          Math.min(1, mSpec.emissiveRgb[2] * 1.35),
        );
        this.vc1PropMats.push(coreMat);

        const purityScale = 0.7 + (summary.mounted.purityPct / 100) * 0.3;
        const ampouleH = 0.082 * purityScale;
        const sleeve = MeshBuilder.CreateCylinder(
          'sp1-mounted-ampoule',
          { height: ampouleH + 0.012, diameter: 0.038, tessellation: 18 },
          this.scene,
        );
        sleeve.parent = turntable;
        sleeve.position = new Vector3(0, 0.016 + (ampouleH + 0.012) * 0.5, 0);
        sleeve.isPickable = false;
        sleeve.material = glassMat;
        this.vc1PropMeshes.push(sleeve);

        const core = MeshBuilder.CreateCylinder(
          `vc1-voxel-${voxelIdx++}`,
          { height: ampouleH, diameter: 0.026, tessellation: 16 },
          this.scene,
        );
        core.parent = turntable;
        core.position = new Vector3(0, 0.019 + ampouleH * 0.5, 0);
        core.isPickable = false;
        core.material = coreMat;
        this.vc1PropMeshes.push(core);

        const orb = MeshBuilder.CreateSphere(
          'sp1-mounted-core',
          { diameter: 0.027, segments: 12 },
          this.scene,
        );
        orb.parent = turntable;
        orb.position = new Vector3(0, 0.019 + ampouleH, 0);
        orb.isPickable = false;
        orb.material = coreMat;
        this.vc1PropMeshes.push(orb);
      }

      const ringR = 0.062;
      for (let slotIdx = 0; slotIdx < 6; slotIdx++) {
        const ang = (slotIdx * Math.PI) / 3;
        const sx = Math.cos(ang) * ringR;
        const sz = Math.sin(ang) * ringR;

        const socket = MeshBuilder.CreateCylinder(
          `sp1-hex-socket-${slotIdx}`,
          { height: 0.008, diameter: 0.026, tessellation: 6 },
          this.scene,
        );
        socket.parent = turntable;
        socket.position = new Vector3(sx, 0.019, sz);
        socket.isPickable = false;
        socket.material = rimMat;
        this.vc1PropMeshes.push(socket);

        const slot = summary.slots[slotIdx];
        if (slot) {
          const vSpec = getSp1SpecimenSpec(slot.specimenId);
          const vMat = new StandardMaterial(`sp1-theatre-slot-${slotIdx}-${vSpec.id}`, this.scene);
          vMat.diffuseColor = new Color3(vSpec.diffuseRgb[0], vSpec.diffuseRgb[1], vSpec.diffuseRgb[2]);
          vMat.emissiveColor = new Color3(vSpec.emissiveRgb[0], vSpec.emissiveRgb[1], vSpec.emissiveRgb[2]);
          this.vc1PropMats.push(vMat);

          const vialH = 0.032 + (slot.purityPct / 100) * 0.018 + slot.quantity * 0.004;
          const vial = MeshBuilder.CreateCylinder(
            `sp1-slot-vial-${slotIdx}`,
            { height: vialH, diameter: 0.017, tessellation: 12 },
            this.scene,
          );
          vial.parent = turntable;
          vial.position = new Vector3(sx, 0.022 + vialH * 0.5, sz);
          vial.isPickable = false;
          vial.material = vMat;
          this.vc1PropMeshes.push(vial);

          const capSphere = MeshBuilder.CreateSphere(
            `vc1-voxel-${voxelIdx++}`,
            { diameter: 0.017, segments: 10 },
            this.scene,
          );
          capSphere.parent = turntable;
          capSphere.position = new Vector3(sx, 0.022 + vialH, sz);
          capSphere.isPickable = false;
          capSphere.material = vMat;
          this.vc1PropMeshes.push(capSphere);

          const pA = new Vector3(0, 0.028, 0);
          const pB = new Vector3(sx, 0.028, sz);
          const delta = pB.subtract(pA);
          const len = delta.length();
          const conduit = MeshBuilder.CreateCylinder(
            `vc1-bond-${slotIdx}`,
            { height: len, diameter: 0.0045, tessellation: 8 },
            this.scene,
          );
          conduit.parent = turntable;
          conduit.position = pA.add(pB).scale(0.5);
          conduit.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          conduit.isPickable = false;
          conduit.material = conduitMat;
          this.vc1PropMeshes.push(conduit);
        }
      }

      const synLitMat = new StandardMaterial('sp1-theatre-syn-lit', this.scene);
      synLitMat.diffuseColor = new Color3(0.22, 0.98, 0.72);
      synLitMat.emissiveColor = new Color3(0.14, 0.78, 0.54);
      this.vc1PropMats.push(synLitMat);

      const synDimMat = new StandardMaterial('sp1-theatre-syn-dim', this.scene);
      synDimMat.diffuseColor = new Color3(0.18, 0.22, 0.28);
      synDimMat.emissiveColor = new Color3(0.02, 0.03, 0.05);
      this.vc1PropMats.push(synDimMat);

      const beaconR = 0.088;
      for (let b = 0; b < 4; b++) {
        const ang = Math.PI / 4 + (b * Math.PI) / 2;
        const bx = Math.cos(ang) * beaconR;
        const bz = Math.sin(ang) * beaconR;
        const isLit = (summary.synthesizedMask & (1 << b)) !== 0;

        const post = MeshBuilder.CreateCylinder(
          `sp1-syn-post-${b}`,
          { height: 0.028, diameter: 0.006, tessellation: 8 },
          this.scene,
        );
        post.parent = turntable;
        post.position = new Vector3(bx, 0.022, bz);
        post.isPickable = false;
        post.material = chassisMat;
        this.vc1PropMeshes.push(post);

        const beacon = MeshBuilder.CreateSphere(
          `sp1-syn-beacon-${b}`,
          { diameter: isLit ? 0.015 : 0.01, segments: 10 },
          this.scene,
        );
        beacon.parent = turntable;
        beacon.position = new Vector3(bx, 0.04, bz);
        beacon.isPickable = false;
        beacon.material = isLit ? synLitMat : synDimMat;
        this.vc1PropMeshes.push(beacon);
      }

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'SP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = (summary.hasMounted ? 1 : 0) + summary.slotCount + summary.synthesizedCount;
      this.vc1PropBondCount = summary.slotCount;
      return this.getVc1StagePropInfo();
    }

    if ('cells' in summary) {
      const { cells, bonds } = summary;
      const cellPositions: Vector3[] = [];
      if (cells.length > 0) {
        let sumX = 0;
        let sumZ = 0;
        let minY = Infinity;
        for (const c of cells) {
          sumX += c.x;
          sumZ += c.z;
          if (c.y < minY) minY = c.y;
        }
        const cx = sumX / cells.length;
        const cz = sumZ / cells.length;
        const pitch = 0.026;
        const matByKind = new Map<number, StandardMaterial>();

        cells.forEach((cell, idx) => {
          const spec = getWb1ElementSpec(cell.kind);
          let mat = matByKind.get(spec.kind);
          if (!mat) {
            mat = new StandardMaterial(`wb1-theatre-kind-${spec.kind}`, this.scene);
            mat.diffuseColor = new Color3(spec.diffuseRgb[0], spec.diffuseRgb[1], spec.diffuseRgb[2]);
            mat.emissiveColor = new Color3(spec.emissiveRgb[0], spec.emissiveRgb[1], spec.emissiveRgb[2]);
            mat.specularColor = new Color3(0.24, 0.24, 0.28);
            matByKind.set(spec.kind, mat);
            this.vc1PropMats.push(mat);
          }
          const pos = new Vector3(
            (cell.x - cx) * pitch,
            (cell.y - minY) * pitch + pitch * 0.45,
            (cell.z - cz) * pitch,
          );
          cellPositions.push(pos);
          const mesh =
            spec.shape === 'sphere'
              ? MeshBuilder.CreateSphere(
                  `vc1-voxel-${idx}`,
                  { diameter: pitch * 0.78, segments: 12 },
                  this.scene,
                )
              : MeshBuilder.CreateBox(`vc1-voxel-${idx}`, { size: pitch * 0.82 }, this.scene);
          mesh.parent = turntable;
          mesh.position = pos;
          mesh.isPickable = false;
          mesh.material = mat;
          this.vc1PropMeshes.push(mesh);
        });

        const bondMats = new Map<VoxelCampWb1BondKind, StandardMaterial>();
        const getBondMat = (bKind: VoxelCampWb1BondKind): StandardMaterial => {
          const existing = bondMats.get(bKind);
          if (existing) return existing;
          const m = new StandardMaterial(`wb1-theatre-bond-${bKind}`, this.scene);
          if (bKind === 'covalent') {
            m.diffuseColor = new Color3(0.82, 0.9, 0.98);
            m.emissiveColor = new Color3(0.28, 0.44, 0.58);
          } else if (bKind === 'neural_axon') {
            m.diffuseColor = new Color3(0.84, 0.46, 0.99);
            m.emissiveColor = new Color3(0.45, 0.18, 0.68);
          } else {
            m.diffuseColor = new Color3(0.96, 0.66, 0.28);
            m.emissiveColor = new Color3(0.4, 0.24, 0.08);
          }
          bondMats.set(bKind, m);
          this.vc1PropMats.push(m);
          return m;
        };

        bonds.forEach((bond, bIdx) => {
          const pA = cellPositions[bond.fromIdx];
          const pB = cellPositions[bond.toIdx];
          if (!pA || !pB) return;
          const delta = pB.subtract(pA);
          const len = delta.length();
          if (len < 1e-5) return;
          const strut = MeshBuilder.CreateCylinder(
            `vc1-bond-${bIdx}`,
            { height: len, diameter: 0.0055, tessellation: 10 },
            this.scene,
          );
          strut.parent = turntable;
          strut.position = pA.add(pB).scale(0.5);
          strut.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
          strut.isPickable = false;
          strut.material = getBondMat(bond.kind);
          this.vc1PropMeshes.push(strut);
        });
      }

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'WB1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = cells.length;
      this.vc1PropBondCount = bonds.length;
      return this.getVc1StagePropInfo();
    }

    const ops = getEffectiveVc1RenderOps(summary);
    if (ops.length > 0) {
      let sumX = 0;
      let sumZ = 0;
      let minY = Infinity;
      for (const op of ops) {
        sumX += op.x;
        sumZ += op.z;
        if (op.y < minY) minY = op.y;
      }
      const cx = sumX / ops.length;
      const cz = sumZ / ops.length;
      const pitch = 0.022;
      const boxSize = 0.02;
      const matByKind = new Map<number, StandardMaterial>();

      ops.forEach((op, idx) => {
        let mat = matByKind.get(op.kind);
        if (!mat) {
          const spec = getVc1MaterialSpec(op.kind);
          mat = new StandardMaterial(`vc1-theatre-kind-${spec.kind}`, this.scene);
          mat.diffuseColor = new Color3(spec.diffuseRgb[0], spec.diffuseRgb[1], spec.diffuseRgb[2]);
          mat.emissiveColor = new Color3(spec.emissiveRgb[0], spec.emissiveRgb[1], spec.emissiveRgb[2]);
          mat.specularColor = new Color3(0.22, 0.22, 0.24);
          matByKind.set(op.kind, mat);
          this.vc1PropMats.push(mat);
        }
        const voxel = MeshBuilder.CreateBox(`vc1-voxel-${idx}`, { size: boxSize }, this.scene);
        voxel.parent = turntable;
        voxel.position = new Vector3(
          (op.x - cx) * pitch,
          (op.y - minY) * pitch + boxSize * 0.5,
          (op.z - cz) * pitch,
        );
        voxel.isPickable = false;
        voxel.material = mat;
        this.vc1PropMeshes.push(voxel);
      });
    }

    this.vc1PropTokenKey = summary.token;
    this.vc1PropProtocol = 'VC1';
    this.vc1PropCatalogId = summary.catalogId;
    this.vc1PropRenderedBlocks = ops.length;
    this.vc1PropBondCount = 0;
    return this.getVc1StagePropInfo();
  }

  getVc1StagePropInfo(): TheatreVc1PropInfo {
    return {
      active: Boolean(this.vc1PropRoot && this.vc1PropProtocol !== null),
      protocol: this.vc1PropProtocol,
      catalogId: this.vc1PropCatalogId,
      renderedBlocks: this.vc1PropRenderedBlocks,
      bondCount: this.vc1PropBondCount,
      ...(this.vc1PropDisplayName ? { displayName: this.vc1PropDisplayName } : {}),
    };
  }

  getPlinthPoseInfo(): TheatrePlinthPoseInfo {
    return {
      defaultYawRad: PLINTH_DEFAULT_YAW_RAD,
      rotationY: this.plinthBase?.rotation.y ?? PLINTH_DEFAULT_YAW_RAD,
      calibrated: this.plinthOpticalCalibrated,
      opticalYawDeg: this.plinthOpticalYawDeg,
      tagsCount: this.plinthOpticalTagsCount,
    };
  }

  getHallDialStageInfo(): TheatreHallDialStageInfo {
    this.stepHallDialAzimuth();
    const curRad = this.vc1PropTurntable?.rotation.y ?? this.hallDialCurrentRad;
    const curDeg = +((((curRad * 180) / Math.PI) % 360 + 360) % 360).toFixed(1);
    const dir = this.houseLight.direction;
    return {
      dialed: this.hallDialActive,
      sq: this.hallDialSq,
      deciDeg: this.hallDialDeciDeg,
      deg: this.hallDialDeg,
      targetAzimuthDeg: this.hallDialDeg,
      targetAzimuthRad: this.hallDialTargetRad,
      currentAzimuthDeg: curDeg,
      currentAzimuthRad: curRad,
      spotlightDirection: [
        Math.round(dir.x * 10000) / 10000,
        Math.round(dir.y * 10000) / 10000,
        Math.round(dir.z * 10000) / 10000,
      ],
    };
  }

  /** Sync the 3D Smart Plinth Miniature, VC1/WB1/SP1/MP1/DM1/PV1/PV2/TR1/RP1/AT1/SB1 Stage Prop, opt_pose yaw, hall_dial azimuth, and Cross-Mile curtain tint from `Imp1PlinthController`. */
  updatePlinth(snapshot: Imp1PlinthSnapshot | null) {
    const resonanceKind = snapshot?.resonance.kind ?? 'none';
    const sb1Active = snapshot?.resonance.sb1 ?? null;
    const sb1BySq = sb1Active ? new Map(sb1Active.entries.map((e) => [e.sq, e])) : null;
    const at1Active = snapshot?.resonance.at1 ?? null;
    const rp1BySq = snapshot?.resonance.rp1
      ? new Map(snapshot.resonance.rp1.actors.map((a) => [a.sq, a]))
      : null;
    const tr1BySq = snapshot?.resonance.tr1
      ? new Map(snapshot.resonance.tr1.entrants.map((e) => [e.sq, e]))
      : null;
    const pv2BySq = snapshot?.resonance.pv2
      ? new Map(snapshot.resonance.pv2.members.map((m) => [m.sq, m]))
      : null;
    const dm1Source = snapshot?.resonance.dm1 ?? snapshot?.resonance.pv2?.dm1 ?? null;
    const dm1BySq = dm1Source ? new Map(dm1Source.entries.map((e) => [e.sq, e])) : null;

    const dial = snapshot?.hallDial;
    if (dial?.dialed) {
      const nextTargetRad = (dial.deg * Math.PI) / 180;
      if (!this.hallDialActive || Math.abs(nextTargetRad - this.hallDialTargetRad) > 1e-6) {
        this.hallDialFromRad = this.vc1PropTurntable?.rotation.y ?? this.hallDialCurrentRad;
        this.hallDialTargetRad = nextTargetRad;
        this.hallDialStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
      this.hallDialActive = true;
      this.hallDialSq = dial.sq;
      this.hallDialDeciDeg = dial.deciDeg;
      this.hallDialDeg = dial.deg;
      this.stepHallDialAzimuth();
    } else if (this.hallDialActive) {
      this.hallDialActive = false;
      this.hallDialDeciDeg = 0;
      this.hallDialDeg = 0;
      this.hallDialTargetRad = 0;
      this.houseLight.direction = new Vector3(0, 1, -0.3);
    }

    this.syncVc1StageProp(
      resonanceKind === 'vc1'
        ? (snapshot?.resonance.sb1 ??
            snapshot?.resonance.at1 ??
            snapshot?.resonance.rp1 ??
            snapshot?.resonance.tr1 ??
            snapshot?.resonance.pv2 ??
            snapshot?.resonance.pv1 ??
            snapshot?.resonance.dm1 ??
            snapshot?.resonance.mp1 ??
            snapshot?.resonance.sp1 ??
            snapshot?.resonance.wb1 ??
            snapshot?.resonance.vc1 ??
            null)
        : null,
    );
    if (this.hallDialActive) {
      this.stepHallDialAzimuth();
    }

    const optPose = snapshot?.opticalPose;
    this.plinthOpticalCalibrated = Boolean(optPose?.calibrated);
    this.plinthOpticalYawDeg = optPose?.calibrated ? optPose.yawDeg : 0;
    this.plinthOpticalTagsCount = optPose?.calibrated ? optPose.tagsCount : 0;
    if (this.plinthBase) {
      this.plinthBase.rotation.y = this.plinthOpticalCalibrated
        ? PLINTH_DEFAULT_YAW_RAD + (this.plinthOpticalYawDeg * Math.PI) / 180
        : PLINTH_DEFAULT_YAW_RAD;
      this.plinthBase.metadata = {
        ...(this.plinthBase.metadata ?? {}),
        defaultYawRad: PLINTH_DEFAULT_YAW_RAD,
        calibrated: this.plinthOpticalCalibrated,
        opticalYawDeg: this.plinthOpticalYawDeg,
        tagsCount: this.plinthOpticalTagsCount,
      };
    }
    if (this.curtainMat) {
      if (resonanceKind === 'vc1') {
        // VoxelCamp Kruzhok Cobalt-Cyan resonance
        this.curtainMat.diffuseColor = new Color3(0.05, 0.24, 0.36);
        this.curtainMat.emissiveColor = new Color3(0.02, 0.11, 0.18);
      } else if (resonanceKind === 'ws1') {
        // Meiji brass-gold resonance
        this.curtainMat.diffuseColor = new Color3(0.34, 0.24, 0.06);
        this.curtainMat.emissiveColor = new Color3(0.14, 0.095, 0.02);
      } else if (resonanceKind === 'im') {
        // Sovereign Iron-Gold resonance
        this.curtainMat.diffuseColor = new Color3(0.31, 0.14, 0.05);
        this.curtainMat.emissiveColor = new Color3(0.11, 0.05, 0.018);
      } else {
        this.curtainMat.diffuseColor = new Color3(0.28, 0.04, 0.05);
        this.curtainMat.emissiveColor = new Color3(0.08, 0.01, 0.015);
      }
    }

    if (!snapshot || !snapshot.active) {
      if (this.plinthActive) this.setPlinthEnabled(false);
      return;
    }

    if (!this.plinthActive) this.setPlinthEnabled(true);
    if (this.plinthBaseMat) {
      this.plinthBaseMat.emissiveColor =
        resonanceKind === 'vc1'
          ? new Color3(0.025, 0.12, 0.18)
          : resonanceKind === 'ws1'
            ? new Color3(0.16, 0.115, 0.03)
            : resonanceKind === 'im'
              ? new Color3(0.12, 0.085, 0.025)
              : new Color3(0.03, 0.024, 0.018);
    }

    for (const sq of IMP1_SQUARES) {
      const sqState = snapshot.squares[sq];
      const mat = this.plinthTileMats[sq];
      const tile = this.plinthTiles[sq];
      const token = this.plinthTokens[sq];
      if (!sqState || !mat || !tile) continue;

      const [r, g, b] = sqState.led.rgb;
      const nr = r / 255;
      const ng = g / 255;
      const nb = b / 255;
      const gain =
        sqState.led.mode === 'off'
          ? 0.12
          : sqState.led.mode === 'strobe'
            ? 1.0
            : sqState.led.mode === 'pulse'
              ? 0.94
              : sqState.led.mode === 'breathe'
                ? 0.8
                : 0.88;
      mat.emissiveColor = new Color3(nr * gain, ng * gain, nb * gain);
      mat.diffuseColor = new Color3(0.08 + nr * 0.45, 0.07 + ng * 0.45, 0.06 + nb * 0.45);
      tile.metadata = {
        action: { type: 'plinth-square', sq },
        sq,
        occupied: sqState.occupied,
        rot: sqState.rot,
        ledMode: sqState.led.mode,
        rgb: sqState.led.rgb,
      };

      if (token) {
        const sb1Entry = sb1BySq?.get(sq);
        const sb1PrimaryMatch = sb1Active && sb1Active.primarySq === sq ? sb1Active : null;
        const at1Match = at1Active && at1Active.sq === sq ? at1Active : null;
        const rp1Actor = rp1BySq?.get(sq);
        const tr1Entrant = tr1BySq?.get(sq);
        const pv2Member = pv2BySq?.get(sq);
        const dmEntry = dm1BySq?.get(sq);
        const dialMatch = this.hallDialActive && this.hallDialSq === sq;
        const showToken =
          sqState.occupied ||
          dialMatch ||
          Boolean(sb1Entry) ||
          Boolean(sb1PrimaryMatch) ||
          Boolean(at1Match) ||
          Boolean(rp1Actor) ||
          Boolean(tr1Entrant) ||
          Boolean(pv2Member) ||
          Boolean(dmEntry);
        const rotDeg = dialMatch
          ? this.hallDialDeg
          : sqState.occupied
            ? sqState.rot
            : sb1Entry
              ? sb1Entry.rotationDeg
              : sb1PrimaryMatch
                ? sb1PrimaryMatch.primaryRotationDeg
                : at1Match
                  ? at1Match.rotationDeg
                  : rp1Actor
                    ? rp1Actor.rotationDeg
                    : tr1Entrant
                      ? tr1Entrant.rotationDeg
                      : pv2Member
                        ? pv2Member.rotationDeg
                        : (dmEntry?.rotationDeg ?? 0);
        token.setEnabled(showToken);
        token.rotation.z = -(rotDeg * Math.PI) / 180;
      }
    }
  }

  /** A flat panel of text, sized in metres. */
  private panel(name: string, w: number, h: number, pos: Vector3, tiltX = 0, fontPx = 34): Panel {
    const scaleRatio = this.panelPpm / PPM;
    const mesh = MeshBuilder.CreatePlane(name, { width: w, height: h }, this.scene);
    mesh.position = pos;
    mesh.rotation.x = tiltX;
    const ui = AdvancedDynamicTexture.CreateForMesh(
      mesh,
      Math.round(w * this.panelPpm),
      Math.round(h * this.panelPpm),
      false,
    );
    const frame = new Rectangle(`${name}-frame`);
    frame.background = '#1a1714f0';
    frame.color = '#584e48';
    frame.thickness = Math.max(2, Math.round(3 * scaleRatio));
    frame.cornerRadius = Math.max(10, Math.round(18 * scaleRatio));
    ui.addControl(frame);
    const text = new TextBlock(`${name}-text`, '');
    text.color = PAPER;
    text.fontSize = Math.max(16, Math.round(fontPx * scaleRatio));
    text.fontFamily = STAGE_SERIF_FONT;
    text.textWrapping = true;
    // Break where the scripts allow (./line-break: words as Intl.Segmenter finds them, kinsoku), and set
    // a right-to-left text from the right in its own direction (./text-wrap).
    readable(text);
    text.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    const padPx = `${Math.max(14, Math.round(26 * scaleRatio))}px`;
    text.paddingLeft = text.paddingRight = text.paddingTop = text.paddingBottom = padPx;
    text.lineSpacing = `${Math.max(4, Math.round(8 * scaleRatio))}px`;
    frame.addControl(text);
    return { mesh, ui, text, frame };
  }

  private button(name: string, pos: Vector3, action: Action, w = 0.42): Panel {
    const p = this.panel(name, w, 0.13, pos, 0.45, 40);
    readable(p.text, Control.HORIZONTAL_ALIGNMENT_CENTER);
    p.text.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    p.text.paddingTop = p.text.paddingBottom = '0px';
    p.text.fontFamily = STAGE_SANS_FONT;
    p.mesh.metadata = { action };
    return p;
  }

  private buildPanels() {
    // Far wall: the opponent on the left, the rules of the round on the right.
    this.panels.opponent = this.panel('opponent', 1.25, 1.0, new Vector3(-0.7, 1.75, 2.3));
    this.panels.round = this.panel('round', 1.25, 1.0, new Vector3(0.7, 1.75, 2.3), 0, 30);
    this.panels.opponent.mesh.rotation.y = -0.22;
    this.panels.round.mesh.rotation.y = 0.22;
    // Near, tilted like a lectern: the player's own verse.
    this.panels.verse = this.panel('verse', 1.2, 0.4, new Vector3(0, 1.17, 1.3), 0.45, 36);
    // The verdict covers the far wall when a round ends.
    this.panels.verdict = this.panel('verdict', 2.3, 1.15, new Vector3(0, 1.75, 2.1), 0, 32);
    this.panels.verdict.frame.color = GOLD;

    // Controls flank the lectern, clear of the hand of cards laid in front of it.
    this.buttons.mic = this.button('btn-mic', new Vector3(-0.88, 1.24, 1.3), { type: 'mic' }, 0.46);
    this.buttons.clear = this.button('btn-clear', new Vector3(-0.88, 1.07, 1.24), { type: 'clear' }, 0.3);
    this.buttons.submit = this.button('btn-submit', new Vector3(0.88, 1.24, 1.3), { type: 'submit' }, 0.46);
    this.buttons.next = this.button('btn-next', new Vector3(0, 1.08, 1.9), { type: 'next' }, 0.6);
    this.buttons.next.mesh.rotation.x = 0;
    this.buttons.submit.frame.background = '#b7740af0';
    this.buttons.next.frame.background = '#b7740af0';
  }

  /** One card of the player's hand, as a pickable plane. */
  private cardMesh(card: Card, pos: Vector3, action: Action, state: 'ready' | 'chosen' | 'spent', sub: string, scale = 1): Mesh {
    const w = 0.2 * scale;
    const h = 0.28 * scale;
    const cardScale = this.liteTier.lite ? 0.64 : 1;
    const mesh = MeshBuilder.CreatePlane(`hand-${card.id}`, { width: w, height: h }, this.scene);
    mesh.position = pos;
    mesh.rotation.x = 0.45;
    mesh.metadata = state === 'spent' ? {} : { action };
    mesh.isPickable = state !== 'spent';
    const ui = AdvancedDynamicTexture.CreateForMesh(
      mesh,
      Math.round(400 * cardScale),
      Math.round(560 * cardScale),
      false,
    );
    const frame = new Rectangle();
    frame.background = '#1a1714';
    frame.color = state === 'chosen' ? GOLD : '#584e48';
    frame.thickness = Math.max(2, Math.round((state === 'chosen' ? 14 : 4) * cardScale));
    frame.cornerRadius = Math.max(12, Math.round(22 * cardScale));
    frame.alpha = state === 'spent' ? 0.25 : 1;
    ui.addControl(frame);
    if (card.image && !this.liteTier.saveData) {
      const img = new GuiImage(`img-${card.id}`, card.image);
      img.stretch = GuiImage.STRETCH_UNIFORM;
      img.height = '66%';
      img.width = '94%';
      img.top = '2%';
      img.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
      // The texture is drawn once; redraw it when the picture arrives.
      img.onImageLoadedObservable.addOnce(() => ui.markAsDirty());
      frame.addControl(img);
    } else {
      const icon = new TextBlock(`icon-${card.id}`, card.icon);
      icon.fontSize = Math.round(170 * cardScale);
      icon.height = '68%';
      icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
      frame.addControl(icon);
    }
    const label = new TextBlock(`label-${card.id}`, `${card.name}\n${sub}`);
    label.color = PAPER;
    label.fontSize = Math.max(22, Math.round(42 * cardScale));
    label.fontFamily = STAGE_SANS_FONT;
    label.fontStyle = 'normal';
    label.textWrapping = true;
    readable(label, Control.HORIZONTAL_ALIGNMENT_CENTER);
    label.height = '32%';
    label.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
    frame.addControl(label);
    return mesh;
  }

  private layHand(s: DuelSession) {
    const key = JSON.stringify([s.roundIndex, s.phase, s.move, s.moves.length, s.ink]);
    if (key === this.handKey) return;
    this.handKey = key;
    for (const m of this.hand) m.dispose(false, true);
    this.hand = [];
    if (s.phase !== 'player-turn') return;

    const chars = s.duel.player.characters.map((id) => getCardById(id)).filter((c): c is Card => !!c);
    const items = [...s.duel.player.relics, ...s.duel.player.potions].map((id) => getCardById(id)).filter((c): c is Card => !!c);
    // One row within arm's reach: characters, a gap, then the smaller relics and potions.
    const step = 0.215;
    const itemStep = 0.165;
    const width = chars.length * step + (items.length ? 0.06 + items.length * itemStep : 0);
    let x = -width / 2 + step / 2;
    for (const card of chars) {
      const state = s.characterUsed(card.id) ? 'spent' : s.move.charId === card.id ? 'chosen' : 'ready';
      this.hand.push(this.cardMesh(card, new Vector3(x, 0.93, 0.78), { type: 'character', id: card.id }, state, tm(deviceForHouse(card.house, s.duel.lang).name)));
      x += step;
    }
    x += 0.06 - (step - itemStep) / 2;
    for (const card of items) {
      const chosen = s.move.relicId === card.id || s.move.potionId === card.id;
      // Out of reach: used, no ink for it, or a potion with no verse left to curse.
      const state = s.itemUsed(card.id) || (!chosen && (s.ink < 1 || !!s.itemRefused(card.id))) ? 'spent' : chosen ? 'chosen' : 'ready';
      const cast = POTION_CURSE[card.id];
      const sub = card.type === 'Relic' ? t('chip.powerWords') : cast ? curseName(cast) : t('chip.curse');
      this.hand.push(this.cardMesh(card, new Vector3(x, 0.915, 0.78), { type: 'item', id: card.id }, state, sub, 0.75));
      x += itemStep;
    }
  }

  private show(p: Panel, visible: boolean) {
    p.mesh.setEnabled(visible);
  }

  private side(title: string, v: VerseScore, judge: number, total: number): string {
    const lines = [
      title,
      `${t('verdict.form')} ${v.form.earned}/${FORM_POINTS}${v.form.kept ? ' ✓' : ''}`,
      `${deviceName(v.device.id)}: ${v.device.met ? '+½' : t('verdict.missed')}   ${t('verdict.signature')}: ${v.signature.met ? '+½' : t('verdict.missed')}`,
    ];
    if (v.powerWords) lines.push(`${t('verdict.powerWords')}: ${v.powerWords.met ? `+${v.powerWords.bonus}` : t('verdict.notUsed')}`);
    if (v.curse) lines.push(`${t('verdict.curse', { name: curseName(v.curse.id) })}: ${v.curse.penalty ? `−${v.curse.penalty}` : t('verdict.held')}`);
    if (v.voided && v.voided !== 'empty') lines.push(`${t('void.label')}: ${t(`void.${v.voided}`)}`);
    lines.push(`${t('verdict.craft')} ${v.craft}  +  ${t('verdict.judge')} ${judge}/${JUDGE_POOL}  =  ${total}`);
    return lines.join('\n');
  }

  private verdictText(s: DuelSession, r: RoundResult, status: TheatreStatus): string {
    if (s.phase === 'finished') {
      return [
        s.winner === 'player' ? t('end.won') : t('end.lost'),
        '',
        t('end.tally', { you: s.playerRounds, them: s.opponentRounds, total: s.results.reduce((n, x) => n + x.playerTotal, 0) }),
      ].join('\n');
    }
    return [
      r.winner === 'player' ? t('verdict.roundYours') : t('verdict.roundTheirs', { card: s.opponentCard.name }),
      '',
      this.side(t('battle.you').toLocaleUpperCase(), r.player, r.judge.player, r.playerTotal),
      '',
      this.side(t('battle.opponent').toLocaleUpperCase(), r.opponent, r.judge.opponent, r.opponentTotal),
      '',
      status.judge,
    ].join('\n');
  }

  /** Redraw from the session. Cheap enough to call on every change. */
  render(s: DuelSession, status: TheatreStatus) {
    const ended = s.phase === 'verdict' || s.phase === 'finished';
    const last = s.results.at(-1);

    this.show(this.panels.opponent, !ended);
    this.show(this.panels.round, !ended);
    this.show(this.panels.verdict, ended);
    this.show(this.panels.verse, !ended);
    this.show(this.buttons.next, ended);
    for (const b of ['mic', 'clear', 'submit'] as const) this.show(this.buttons[b], s.phase === 'player-turn');

    const opp = s.opponentCard;
    const curse = s.plan.opponent.curse;
    this.panels.opponent.text.text = [
      `${opp.name}`,
      // A Riposte house that opens the duel has nothing to turn back; it is held to its opening device.
      `${tm(deviceInPlay(opp.house, s.duel.lang, s.roundIndex > 0).name)}`,
      curse ? `\n${t('theatre.cursesYou', { rule: curseRule(curse.curseId, curse.param, s.duel.lang) })}` : '',
      '',
      s.phase === 'opponent-writing'
        ? s.drafting && s.drafting.of > 1
          ? t('theatre.composingDraft', { n: s.drafting.draft, total: s.drafting.of })
          : t('theatre.composing')
        // A verse a model wrote is labelled on the stage too (owner decision D-12): the label in the
        // interface's language, then the model's name.
        : s.opponentModel
          ? `${t('ai.label')} · ${s.opponentModel.label}\n${s.opponentVerse}`
          : s.opponentVerse,
    ].join('\n');

    const preview = s.preview();
    const checks: string[] = [];
    if (preview) {
      for (const c of preview.form.checks) checks.push(`${c.met ? '✓' : '○'} ${tm(c.label)}`);
      checks.push(`${preview.device.met ? '✓' : '○'} ${t('round.device', { name: deviceName(preview.device.id), brief: deviceBrief(preview.device.id, s.duel.lang) })}`);
      checks.push(`${preview.signature.met ? '✓' : '○'} ${t('verdict.signature')}: ${signatureText(preview.signature)}`);
      if (preview.powerWords) checks.push(`${preview.powerWords.met ? '✓' : '○'} ${t('verdict.powerWords')}: ${list(s.duel.playerRelics[s.move.relicId!].words)}`);
      if (preview.curse) checks.push(`${preview.curse.violations ? '✗' : '✓'} ${t('live.curse', { name: curseName(preview.curse.id) })}`);
      if (preview.voided && preview.voided !== 'empty') checks.push(`✗ ${t('void.label')}: ${t(`void.${preview.voided}`)}`);
      const unread = s.judgeUnread();
      if (unread.length) checks.push(`✗ ${t('live.judgeUnread', { lines: unread.map((u) => t('live.judgeUnreadLine', { line: u.line, word: u.word })) })}`);
      if (s.potionAtRisk()) checks.push(`! ${t('hand.potionGamble')}`);
      checks.push(`${t('round.craftSoFar')} ${num(preview.craft)}`);
    } else checks.push(t('theatre.pick'));
    this.panels.round.text.text = [
      [
        t('round.label', { n: s.roundIndex + 1, total: ROUNDS }).toLocaleUpperCase(),
        t('theatre.score', { you: t('battle.you'), a: s.playerRounds, b: s.opponentRounds, them: t('battle.opponent') }),
        `${t('round.ink')} ${num(s.ink)}`,
      ].join('   ·   '),
      t('round.device', { name: tm(s.form.name), brief: tm(s.form.brief(s.plan.ctx)) }),
      '',
      ...checks,
    ].join('\n');

    this.panels.verse.text.text = s.verse || (s.phase === 'player-turn' ? t('theatre.versePrompt') : '');
    this.panels.verse.text.color = s.verse ? PAPER : DIM;

    this.buttons.mic.text.text = status.mic;
    this.buttons.mic.frame.color = status.listening ? CRIMSON : '#584e48';
    this.buttons.mic.text.color = status.listening ? CRIMSON : PAPER;
    this.buttons.clear.text.text = t('theatre.clear');
    this.buttons.submit.text.text = s.phase === 'judging' ? t('theatre.judging') : t('theatre.submit');
    this.buttons.submit.text.color = INK;
    this.buttons.submit.frame.alpha = s.blocked() ? 0.35 : 1;
    this.buttons.next.text.text = s.phase === 'finished' ? t('end.again') : s.winner ? t('verdict.seeResult') : t('verdict.next');
    this.buttons.next.text.color = INK;

    if (ended && last) {
      this.panels.verdict.text.text = this.verdictText(s, last, status);
      this.panels.verdict.frame.color = (s.phase === 'finished' ? s.winner === 'player' : last.winner === 'player') ? GREEN : CRIMSON;
    }
    this.layHand(s);
  }

  /** Which immersive session this device offers, preferring passthrough. */
  static async supportedMode(): Promise<'immersive-ar' | 'immersive-vr' | null> {
    const xr = (navigator as any).xr;
    if (!xr?.isSessionSupported) return null;
    try {
      if (await xr.isSessionSupported('immersive-ar')) return 'immersive-ar';
      if (await xr.isSessionSupported('immersive-vr')) return 'immersive-vr';
    } catch {
      /* treated as unsupported */
    }
    return null;
  }

  /**
   * Enter the headset. Must be called from a click or pinch: browsers only
   * start an immersive session in answer to a user's own action.
   */
  async enterXR(): Promise<'immersive-ar' | 'immersive-vr' | null> {
    const mode = await Theatre.supportedMode();
    if (!mode) return null;
    if (!this.xr) {
      this.xr = await WebXRDefaultExperience.CreateAsync(this.scene, {
        disableDefaultUI: true,
        disableTeleportation: true,
        // Babylon's hand-tracking and near-interaction features download hand models and a
        // material from assets.babylonjs.com when a session starts (seen as page errors under
        // emulation). Nothing here may fetch from a third party at play time, so both are
        // off. A pinch still selects: the headset reports it as a select on the hand's ray.
        disableHandTracking: true,
        disableNearInteraction: true,
        // Likewise controller models, which come from controllers.babylonjs.com. The pointer
        // ray and its cursor are drawn locally and are all the player needs to aim.
        inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true },
        optionalFeatures: true,
      });
      this.xr.baseExperience.sessionManager.onXRSessionEnded.add(() => this.setMode('flat'));
    }
    await this.xr.baseExperience.enterXRAsync(mode, 'local-floor');
    this.setMode(mode);
    return mode;
  }

  async exitXR() {
    await this.xr?.baseExperience.exitXRAsync();
  }

  private setMode(mode: Theatre['mode']) {
    this.mode = mode;
    // In passthrough the room is the stage: hide ours and let the camera feed through.
    const ar = mode === 'immersive-ar';
    for (const m of this.stage) m.setEnabled(!ar);
    this.scene.clearColor = ar ? new Color4(0, 0, 0, 0) : new Color4(0.03, 0.025, 0.02, 1);
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.disposeVc1StageProp();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}

export { Theatre as TheatreStage };
