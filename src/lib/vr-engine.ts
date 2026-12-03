/**
 * VR Engine — Babylon.js scene with WebXR for card gallery and battle spectator.
 *
 * Platform support:
 * - Quest 3: Full WebXR VR+AR
 * - Vision Pro: WebXR VR (gaze+pinch)
 * - Desktop / Laptop / Tablet / Phone: 3D viewer fallback (orbit & touch)
 */

import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, Quaternion, Color3, Color4, MeshBuilder, StandardMaterial, Texture, DynamicTexture, WebXRDefaultExperience, PointerEventTypes, TransformNode, type Mesh } from '@babylonjs/core';
import '@babylonjs/loaders';

import { CARD_CATALOG } from './cards';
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
} from './story-mode';
import { msg, type Msg } from './verse/msg';
import {
  type CrossMileStageMotif,
  type CrossMileStagePalette,
  getCrossMileStagePalette,
} from './vr-crossmile';
import { detectLite3dTier, type Lite3dTierStatus } from './xr/imp1-plinth';

export interface Vc1StagePropState {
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

function orientYAxisToDir(unitDir: Vector3): Quaternion {
  if (unitDir.y > 0.9999) return Quaternion.Identity();
  if (unitDir.y < -0.9999) return new Quaternion(1, 0, 0, 0);
  const q = new Quaternion(unitDir.z, 0, -unitDir.x, 1 + unitDir.y);
  q.normalize();
  return q;
}

export interface VREngineOptions {
  canvas: HTMLCanvasElement;
  /** Optional Cross-Mile stage motif ('lantern', 'crown', 'rose', 'dagger', 'tempest', 'lute', 'mask', 'banner', 'ws1', 'vc1', or keyword). */
  initialMotif?: string | null;
  /** Optional decoded VC1, WB1, SP1, MP1, DM1, PV1, PV2, TR1, RP1, AT1, or SB1 token materialized as a 3D Kruzhok/Sovereign stage prop. */
  initialVc1?:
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
    | null;
  /** Optional Save-Data / low-RAM 3D Lite tier override (auto-detected from ?lite=1, saveData, or deviceMemory <= 4). */
  liteMode?: boolean;
  /**
   * What the gallery is doing, as a message key and its variables (src/i18n/pages/viewer),
   * never a sentence: the page says it in the interface language.
   */
  onStatusChange?: (status: Msg) => void;
  /** What went wrong, likewise as a key. The technical detail goes to the console. */
  onError?: (error: Msg) => void;
}

const ALIAS_PLATE_FONT =
  '600 30px system-ui, -apple-system, "Hiragino Sans", "PingFang SC", "Apple SD Gothic Neo", "Geeza Pro", "Kohinoor Devanagari", "Thonburi", sans-serif';

export class VRCardEngine {
  private engine: Engine;
  private scene: Scene;
  private camera: ArcRotateCamera;
  private hemiLight: HemisphericLight;
  private rimLight: HemisphericLight;
  private xrExperience: WebXRDefaultExperience | null = null;
  private options: VREngineOptions;
  private liteTier: Lite3dTierStatus;
  private cardMeshes: Map<string, any> = new Map();
  private pedestalMaterials: StandardMaterial[] = [];
  private stageRingMaterial: StandardMaterial | null = null;
  private stageMedallionMaterial: StandardMaterial | null = null;
  private floorMaterial: StandardMaterial | null = null;
  private activeMotif: CrossMileStageMotif = 'default';
  private resizeHandler: (() => void) | null = null;
  private vc1PropRoot: TransformNode | null = null;
  private vc1PropTurntable: TransformNode | null = null;
  private vc1PropMeshes: Mesh[] = [];
  private vc1PropMaterials: StandardMaterial[] = [];
  private vc1PropTextures: DynamicTexture[] = [];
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

  constructor(options: VREngineOptions) {
    this.options = options;
    const detectedLite = detectLite3dTier();
    this.liteTier =
      options.liteMode !== undefined
        ? {
            ...detectedLite,
            lite: options.liteMode,
            reason: options.liteMode ? 'url-lite' : 'none',
            maxPixelRatio: options.liteMode ? 1 : 2,
            maxParticles: options.liteMode ? 24 : 128,
            shadowMapSize: options.liteMode ? 512 : 1024,
          }
        : detectedLite;

    // Create Babylon engine (clamped for Save-Data & <= 4 GB RAM phones so mobile GPUs never OOM)
    this.engine = new Engine(options.canvas, !this.liteTier.lite, {
      preserveDrawingBuffer: !this.liteTier.lite,
      stencil: true,
    });
    this.applyPixelRatioClamp();

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.03, 0.03, 0.06, 1); // Dark obsidian

    // Camera — orbits around the gallery center
    this.camera = new ArcRotateCamera(
      'camera',
      -Math.PI / 2,
      Math.PI / 3,
      12,
      Vector3.Zero(),
      this.scene
    );
    this.camera.attachControl(options.canvas, true);
    this.camera.lowerRadiusLimit = 4;
    this.camera.upperRadiusLimit = 25;
    this.camera.wheelDeltaPercentage = 0.01;

    // Lighting
    this.hemiLight = new HemisphericLight('light', new Vector3(0, 1, 0), this.scene);
    this.hemiLight.intensity = 0.9;
    this.hemiLight.groundColor = new Color3(0.15, 0.1, 0.05);

    // Second fill/rim light for card readability & Cross-Mile stage tint
    this.rimLight = new HemisphericLight('fill', new Vector3(0, -0.5, 1), this.scene);
    this.rimLight.intensity = 0.4;

    // Build scene
    this.buildGallery();
    this.buildFloor();
    this.setupInteraction();

    if (options.initialMotif) {
      this.applyCrossMileStageMotif(options.initialMotif);
    }
    if (options.initialVc1) {
      this.syncVc1StageProp(options.initialVc1);
    }
  }

  /** Arrange cards in a circular gallery */
  private buildGallery(): void {
    const characterCards = CARD_CATALOG.filter(c => c.type === 'Character');
    const radius = 6;
    const angleStep = (2 * Math.PI) / characterCards.length;

    characterCards.forEach((card, i) => {
      const angle = i * angleStep;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Card plane (portrait ratio 2.5:3.5)
      const cardMesh = MeshBuilder.CreatePlane(
        `card-${card.id}`,
        { width: 2, height: 2.8 },
        this.scene
      );
      cardMesh.position = new Vector3(x, 1.8, z);
      // Face the center
      cardMesh.lookAt(Vector3.Zero());

      // Material with card image (respects Save-Data & disables mipmaps on low-RAM Lite tier)
      const mat = new StandardMaterial(`mat-${card.id}`, this.scene);
      // Only cards that have artwork get a texture; asking for the rest was a 404 per card.
      if (card.image && !this.liteTier.saveData) {
        mat.diffuseTexture = new Texture(card.image, this.scene, this.liteTier.lite);
      } else {
        mat.diffuseColor = new Color3(0.2, 0.17, 0.12);
      }
      mat.emissiveColor = new Color3(0.3, 0.3, 0.3); // Slight self-illumination
      mat.backFaceCulling = false;
      cardMesh.material = mat;

      // Metadata for interaction
      cardMesh.metadata = { cardId: card.id, cardName: card.name };

      // Pedestal
      const pedestal = MeshBuilder.CreateCylinder(
        `pedestal-${card.id}`,
        { height: 0.3, diameter: 0.8, tessellation: 12 },
        this.scene
      );
      pedestal.position = new Vector3(x, 0.15, z);
      const pedestalMat = new StandardMaterial(`pedMat-${card.id}`, this.scene);
      pedestalMat.diffuseColor = new Color3(0.12, 0.1, 0.08);
      pedestalMat.emissiveColor = new Color3(0.05, 0.04, 0.02);
      pedestal.material = pedestalMat;
      this.pedestalMaterials.push(pedestalMat);

      // Name label below card
      const namePlate = MeshBuilder.CreatePlane(
        `name-${card.id}`,
        { width: 2, height: 0.3 },
        this.scene
      );
      namePlate.position = new Vector3(x, 0.35, z);
      namePlate.lookAt(Vector3.Zero());
      const nameMat = new StandardMaterial(`nameMat-${card.id}`, this.scene);
      nameMat.diffuseColor = new Color3(0.8, 0.7, 0.3); // Gold
      nameMat.emissiveColor = new Color3(0.4, 0.35, 0.15);
      namePlate.material = nameMat;

      this.cardMeshes.set(card.id, cardMesh);
    });

    // Item cards arranged in an inner circle
    const itemCards = CARD_CATALOG.filter(c => c.type !== 'Character');
    const innerRadius = 3;
    const innerStep = (2 * Math.PI) / itemCards.length;

    itemCards.forEach((card, i) => {
      const angle = i * innerStep + (innerStep / 2); // Offset from characters
      const x = Math.cos(angle) * innerRadius;
      const z = Math.sin(angle) * innerRadius;

      const cardMesh = MeshBuilder.CreatePlane(
        `card-${card.id}`,
        { width: 1.4, height: 1.96 },
        this.scene
      );
      cardMesh.position = new Vector3(x, 1.2, z);
      cardMesh.lookAt(Vector3.Zero());

      const mat = new StandardMaterial(`mat-${card.id}`, this.scene);
      // Only cards that have artwork get a texture; asking for the rest was a 404 per card.
      if (card.image && !this.liteTier.saveData) {
        mat.diffuseTexture = new Texture(card.image, this.scene, this.liteTier.lite);
      } else {
        mat.diffuseColor = new Color3(0.2, 0.17, 0.12);
      }
      mat.emissiveColor = new Color3(0.2, 0.2, 0.2);
      mat.backFaceCulling = false;
      cardMesh.material = mat;
      cardMesh.metadata = { cardId: card.id, cardName: card.name };

      this.cardMeshes.set(card.id, cardMesh);
    });
  }

  /** Build a reflective floor with central Cross-Mile resonance stage ring & medallion */
  private buildFloor(): void {
    const floor = MeshBuilder.CreateGround(
      'floor',
      { width: 20, height: 20 },
      this.scene
    );
    const floorMat = new StandardMaterial('floorMat', this.scene);
    floorMat.diffuseColor = new Color3(0.05, 0.04, 0.06);
    floorMat.specularColor = new Color3(0.1, 0.08, 0.12);
    floorMat.emissiveColor = new Color3(0.02, 0.015, 0.03);
    floor.material = floorMat;
    this.floorMaterial = floorMat;

    // Central Cross-Mile resonance ring around the inner sanctuary
    const stageRing = MeshBuilder.CreateTorus(
      'stage-ring',
      { diameter: 4.8, thickness: 0.09, tessellation: 48 },
      this.scene
    );
    stageRing.position = new Vector3(0, 0.04, 0);
    stageRing.isPickable = false;
    const ringMat = new StandardMaterial('stageRingMat', this.scene);
    ringMat.diffuseColor = new Color3(0.35, 0.28, 0.14);
    ringMat.emissiveColor = new Color3(0.22, 0.17, 0.09);
    stageRing.material = ringMat;
    this.stageRingMaterial = ringMat;

    // Central plinth medallion at gallery origin
    const medallion = MeshBuilder.CreateCylinder(
      'stage-medallion',
      { height: 0.04, diameter: 1.7, tessellation: 32 },
      this.scene
    );
    medallion.position = new Vector3(0, 0.02, 0);
    medallion.isPickable = false;
    const medallionMat = new StandardMaterial('stageMedallionMat', this.scene);
    medallionMat.diffuseColor = new Color3(0.14, 0.11, 0.08);
    medallionMat.emissiveColor = new Color3(0.08, 0.06, 0.03);
    medallion.material = medallionMat;
    this.stageMedallionMaterial = medallionMat;
  }

  /**
   * Shift the WebXR / 3D gallery hemisphere & rim lighting, central stage ring,
   * and card pedestal emissive accents to match a Cross-Mile motif or keyword.
   */
  applyCrossMileStageMotif(motif: string): CrossMileStagePalette {
    const pal = getCrossMileStagePalette(motif);
    this.activeMotif = pal.motif;

    this.scene.clearColor = new Color4(
      pal.clearColor[0],
      pal.clearColor[1],
      pal.clearColor[2],
      pal.clearColor[3]
    );
    this.hemiLight.diffuse = new Color3(pal.hemiDiffuse[0], pal.hemiDiffuse[1], pal.hemiDiffuse[2]);
    this.hemiLight.groundColor = new Color3(pal.hemiGround[0], pal.hemiGround[1], pal.hemiGround[2]);
    this.hemiLight.intensity = pal.hemiIntensity;

    this.rimLight.diffuse = new Color3(pal.rimDiffuse[0], pal.rimDiffuse[1], pal.rimDiffuse[2]);
    this.rimLight.intensity = pal.rimIntensity;

    if (this.stageRingMaterial) {
      this.stageRingMaterial.diffuseColor = new Color3(pal.ringDiffuse[0], pal.ringDiffuse[1], pal.ringDiffuse[2]);
      this.stageRingMaterial.emissiveColor = new Color3(pal.ringEmissive[0], pal.ringEmissive[1], pal.ringEmissive[2]);
    }
    if (this.stageMedallionMaterial) {
      this.stageMedallionMaterial.emissiveColor = new Color3(
        pal.ringEmissive[0] * 0.42,
        pal.ringEmissive[1] * 0.42,
        pal.ringEmissive[2] * 0.42
      );
    }
    for (const pedMat of this.pedestalMaterials) {
      pedMat.emissiveColor = new Color3(
        pal.pedestalEmissive[0],
        pal.pedestalEmissive[1],
        pal.pedestalEmissive[2]
      );
    }
    if (this.floorMaterial) {
      this.floorMaterial.emissiveColor = new Color3(
        pal.floorEmissive[0],
        pal.floorEmissive[1],
        pal.floorEmissive[2]
      );
      this.floorMaterial.specularColor = new Color3(
        pal.floorSpecular[0],
        pal.floorSpecular[1],
        pal.floorSpecular[2]
      );
    }
    return pal;
  }

  getActiveStageMotif(): CrossMileStageMotif {
    return this.activeMotif;
  }

  getStageLightingSnapshot(): {
    motif: CrossMileStageMotif;
    clearColor: [number, number, number, number];
    ringEmissive: [number, number, number] | null;
    pedestalEmissive: [number, number, number] | null;
    hemiGround: [number, number, number];
    rimDiffuse: [number, number, number];
  } {
    const c = this.scene.clearColor;
    const re = this.stageRingMaterial?.emissiveColor;
    const pe = this.pedestalMaterials[0]?.emissiveColor;
    const hg = this.hemiLight.groundColor;
    const rd = this.rimLight.diffuse;
    return {
      motif: this.activeMotif,
      clearColor: [c.r, c.g, c.b, c.a],
      ringEmissive: re ? [re.r, re.g, re.b] : null,
      pedestalEmissive: pe ? [pe.r, pe.g, pe.b] : null,
      hemiGround: [hg.r, hg.g, hg.b],
      rimDiffuse: [rd.r, rd.g, rd.b],
    };
  }

  private applyPixelRatioClamp(): void {
    const dpr =
      typeof window !== 'undefined' &&
      Number.isFinite(window.devicePixelRatio) &&
      window.devicePixelRatio > 0
        ? window.devicePixelRatio
        : 1;
    const clamped = Math.min(dpr, this.liteTier.maxPixelRatio);
    this.engine.setHardwareScalingLevel(dpr / Math.max(1, clamped));
  }

  getQualityProfile(): Lite3dTierStatus & { hardwareScalingLevel: number } {
    return {
      ...this.liteTier,
      hardwareScalingLevel: this.engine.getHardwareScalingLevel(),
    };
  }

  private attachAliasNameplate(parent: TransformNode, label: string, yPos: number): void {
    const plate = MeshBuilder.CreatePlane(
      'vc1-alias-plate',
      { width: 0.62, height: 0.13 },
      this.scene,
    );
    plate.parent = parent;
    plate.position = new Vector3(0, yPos, 0);
    plate.billboardMode = 7;
    plate.isPickable = false;
    plate.metadata = { aliasLabel: label };

    const dynTex = new DynamicTexture(
      'vc1-alias-tex',
      { width: 512, height: 112 },
      this.scene,
      false,
    );
    const ctx = dynTex.getContext();
    ctx.clearRect(0, 0, 512, 112);
    ctx.fillStyle = 'rgba(13, 11, 9, 0.92)';
    ctx.fillRect(6, 10, 500, 92);
    ctx.strokeStyle = '#e8b420';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 10, 500, 92);
    ctx.font = ALIAS_PLATE_FONT;
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 57, 476);
    dynTex.update();
    this.vc1PropTextures.push(dynTex);

    const plateMat = new StandardMaterial('vc1-alias-mat', this.scene);
    plateMat.diffuseTexture = dynTex;
    plateMat.emissiveTexture = dynTex;
    plateMat.emissiveColor = new Color3(0.95, 0.9, 0.72);
    plateMat.backFaceCulling = false;
    plate.material = plateMat;
    this.vc1PropMaterials.push(plateMat);
    this.vc1PropMeshes.push(plate);
  }

  private disposeVc1StageProp(): void {
    for (const m of this.vc1PropMeshes) {
      m.dispose(false, false);
    }
    this.vc1PropMeshes = [];
    for (const tex of this.vc1PropTextures) {
      tex.dispose();
    }
    this.vc1PropTextures = [];
    for (const mat of this.vc1PropMaterials) {
      mat.dispose();
    }
    this.vc1PropMaterials = [];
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
   * Materialize (or clear) the 3D Kruzhok Voxel / Workbench Stage Pedestal & Sculpture (`vc1-stage-prop`)
   * inside the `/vr` sanctuary beside the central medallion (`x = 1.35, z = -0.35`).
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
  ): Vc1StagePropState {
    if (!summary) {
      this.disposeVc1StageProp();
      return this.getVc1PropState();
    }
    const cleanAlias =
      'displayName' in summary ? normalizeCrossMileAlias(summary.displayName) : null;
    const cacheKey = cleanAlias ? `${summary.token}::${cleanAlias}` : summary.token;
    if (cacheKey === this.vc1PropTokenKey && this.vc1PropRoot) {
      return this.getVc1PropState();
    }

    this.disposeVc1StageProp();
    const root = new TransformNode('vc1-stage-prop', this.scene);
    root.position = new Vector3(1.35, 0, -0.35);
    this.vc1PropRoot = root;

    // Stepped dark-basalt plinth base
    const baseMat = new StandardMaterial('vc1-vr-base-mat', this.scene);
    baseMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
    baseMat.emissiveColor = new Color3(0.03, 0.06, 0.1);
    baseMat.specularColor = new Color3(0.2, 0.25, 0.32);
    this.vc1PropMaterials.push(baseMat);

    const base = MeshBuilder.CreateCylinder(
      'vc1-prop-pedestal-base',
      { height: 0.22, diameter: 0.84, tessellation: 24 },
      this.scene,
    );
    base.parent = root;
    base.position = new Vector3(0, 0.11, 0);
    base.isPickable = false;
    base.material = baseMat;
    this.vc1PropMeshes.push(base);

    // Sovereign Brass crown cap
    const brassMat = new StandardMaterial('vc1-vr-brass-mat', this.scene);
    brassMat.diffuseColor = new Color3(0.92, 0.74, 0.3);
    brassMat.emissiveColor = new Color3(0.24, 0.18, 0.06);
    brassMat.specularColor = new Color3(0.55, 0.46, 0.22);
    this.vc1PropMaterials.push(brassMat);

    const cap = MeshBuilder.CreateCylinder(
      'vc1-prop-pedestal-cap',
      { height: 0.065, diameter: 0.7, tessellation: 24 },
      this.scene,
    );
    cap.parent = root;
    cap.position = new Vector3(0, 0.252, 0);
    cap.isPickable = false;
    cap.material = brassMat;
    this.vc1PropMeshes.push(cap);

    // Glowing Kruzhok cobalt-cyan astrolabe halo ring
    const haloMat = new StandardMaterial('vc1-vr-halo-mat', this.scene);
    haloMat.diffuseColor = new Color3(0.18, 0.82, 1.0);
    haloMat.emissiveColor = new Color3(0.08, 0.72, 0.98);
    haloMat.specularColor = new Color3(0.3, 0.85, 1.0);
    this.vc1PropMaterials.push(haloMat);

    const halo = MeshBuilder.CreateTorus(
      'vc1-prop-halo',
      { diameter: 0.9, thickness: 0.028, tessellation: 40 },
      this.scene,
    );
    halo.parent = root;
    halo.position = new Vector3(0, 0.58, 0);
    halo.rotation.x = 0.42;
    halo.rotation.z = -0.22;
    halo.isPickable = false;
    halo.material = haloMat;
    this.vc1PropMeshes.push(halo);

    // Rotating turntable for the unpacked VC1 / WB1 / SP1 / MP1 / DM1 / PV1 / PV2 / TR1 / RP1 / AT1 / SB1 sculpture
    const turntable = new TransformNode('vc1-prop-turntable', this.scene);
    turntable.parent = root;
    turntable.position = new Vector3(0, 0.31, 0);
    this.vc1PropTurntable = turntable;

    if ('bundleDigestHex' in summary) {
      // 3D SB1 Gilded Stage Reliquary Vault Chest:
      // treasury dais + gilded vault chest coffer (`sb1-vault-chest`) + arched open hinged lid (`sb1-vault-lid`) + SHA-256-128 manifest hasp seal (`sb1-manifest-seal`) + 4×4 plinth bay pads lighting all bundled relic squares + rising relic pedestals & energy conduits
      const chestMat = new StandardMaterial('sb1-vr-chest-mat', this.scene);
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
      this.vc1PropMaterials.push(chestMat);

      const gildMat = new StandardMaterial('sb1-vr-gild-mat', this.scene);
      gildMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      gildMat.emissiveColor = new Color3(0.78, 0.62, 0.15);
      gildMat.specularColor = new Color3(0.96, 0.9, 0.56);
      this.vc1PropMaterials.push(gildMat);

      const cyanSealMat = new StandardMaterial('sb1-vr-cyan-seal', this.scene);
      cyanSealMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      cyanSealMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      cyanSealMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMaterials.push(cyanSealMat);

      const vaultDais = MeshBuilder.CreateCylinder(
        'sb1-vault-dais',
        { height: 0.056, diameter: 0.74, tessellation: 24 },
        this.scene,
      );
      vaultDais.parent = turntable;
      vaultDais.position = new Vector3(0, 0.028, 0);
      vaultDais.isPickable = false;
      vaultDais.material = chestMat;
      this.vc1PropMeshes.push(vaultDais);

      const chestY = 0.145;
      const vaultChest = MeshBuilder.CreateBox(
        'sb1-vault-chest',
        { width: 0.3, height: 0.15, depth: 0.2 },
        this.scene,
      );
      vaultChest.parent = turntable;
      vaultChest.position = new Vector3(0, chestY, 0);
      vaultChest.isPickable = false;
      vaultChest.material = chestMat;
      this.vc1PropMeshes.push(vaultChest);

      const chestRim = MeshBuilder.CreateBox(
        'sb1-chest-gilded-rim',
        { width: 0.316, height: 0.026, depth: 0.216 },
        this.scene,
      );
      chestRim.parent = turntable;
      chestRim.position = new Vector3(0, chestY + 0.068, 0);
      chestRim.isPickable = false;
      chestRim.material = gildMat;
      this.vc1PropMeshes.push(chestRim);

      const vaultLid = MeshBuilder.CreateCylinder(
        'sb1-vault-lid',
        { height: 0.304, diameter: 0.196, tessellation: 20 },
        this.scene,
      );
      vaultLid.parent = turntable;
      vaultLid.position = new Vector3(0, chestY + 0.118, 0.048);
      vaultLid.rotation.z = Math.PI / 2;
      vaultLid.rotation.x = -0.52;
      vaultLid.isPickable = false;
      vaultLid.material = gildMat;
      this.vc1PropMeshes.push(vaultLid);

      const manifestSeal = MeshBuilder.CreateTorus(
        'sb1-manifest-seal',
        { diameter: 0.092, thickness: 0.014, tessellation: 28 },
        this.scene,
      );
      manifestSeal.parent = turntable;
      manifestSeal.position = new Vector3(0, chestY + 0.02, -0.108);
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

      const dimBayMat = new StandardMaterial('sb1-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const entryBySq = new Map(summary.entries.map((e) => [e.sqIdx, e]));
      const step = 0.128;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const ent = entryBySq.get(sqIdx);
        const pad = MeshBuilder.CreateBox(
          `sb1-relic-sq-${sq}`,
          { width: 0.09, height: 0.011, depth: 0.09 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.058, bz);
        pad.isPickable = false;
        if (sqIdx === summary.primarySqIdx) {
          pad.material = gildMat;
        } else if (ent) {
          const [r, g, b] = parseHex01(ent.accentHex);
          const litMat = new StandardMaterial(`sb1-vr-sq-mat-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.64, g * 0.64, b * 0.64);
          this.vc1PropMaterials.push(litMat);
          pad.material = litMat;
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      const chestCorePos = new Vector3(0, chestY + 0.085, 0);
      summary.entries.forEach((ent, idx) => {
        const rx = (ent.fileIdx - 1.5) * step;
        const rz = (1.5 - ent.rankIdx) * step;
        const relicY = 0.245 + (idx % 3) * 0.032;
        const [r, g, b] = parseHex01(ent.accentHex);
        const relicMat = new StandardMaterial(`sb1-vr-relic-${idx}`, this.scene);
        relicMat.diffuseColor = new Color3(r, g, b);
        relicMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
        this.vc1PropMaterials.push(relicMat);

        const relicGem = MeshBuilder.CreateCylinder(
          `vc1-voxel-${idx}`,
          { height: 0.068, diameterTop: 0.032, diameterBottom: 0.048, tessellation: 6 },
          this.scene,
        );
        relicGem.parent = turntable;
        relicGem.position = new Vector3(rx, relicY, rz);
        relicGem.rotation.y = (ent.rotQuarter * Math.PI) / 2;
        relicGem.isPickable = false;
        relicGem.material = ent.sqIdx === summary.primarySqIdx ? gildMat : relicMat;
        this.vc1PropMeshes.push(relicGem);

        const pRelic = new Vector3(rx, relicY - 0.02, rz);
        const delta = pRelic.subtract(chestCorePos);
        const len = delta.length();
        if (len > 1e-4) {
          const conduit = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.012, tessellation: 8 },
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
        this.attachAliasNameplate(root, `★ ${summary.cleanCallsign} · ${cleanAlias}`, 0.92);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'SB1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.entryCount;
      this.vc1PropBondCount = summary.entryCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1PropState();
    }

    if ('merkleRootHex' in summary) {
      // 3D AT1 Sovereign Merkle Astrolabe & Armillary Sphere:
      // theme-tinted celestial dais + 3 nested Armillary meridian/ecliptic/horizon torus rings + radiant Merkle Root core crystal + 4×4 plinth bay pads highlighting the attested laureate square + Merkle branch proof nodes & struts
      const daisMat = new StandardMaterial('at1-vr-dais-mat', this.scene);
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
      this.vc1PropMaterials.push(daisMat);

      const astrolabeDais = MeshBuilder.CreateCylinder(
        'at1-astrolabe-dais',
        { height: 0.056, diameter: 0.74, tessellation: 24 },
        this.scene,
      );
      astrolabeDais.parent = turntable;
      astrolabeDais.position = new Vector3(0, 0.028, 0);
      astrolabeDais.isPickable = false;
      astrolabeDais.material = daisMat;
      this.vc1PropMeshes.push(astrolabeDais);

      const goldRingMat = new StandardMaterial('at1-vr-gold-ring', this.scene);
      goldRingMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      goldRingMat.emissiveColor = new Color3(0.76, 0.6, 0.14);
      goldRingMat.specularColor = new Color3(0.95, 0.9, 0.55);
      this.vc1PropMaterials.push(goldRingMat);

      const cyanRingMat = new StandardMaterial('at1-vr-cyan-ring', this.scene);
      cyanRingMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      cyanRingMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      cyanRingMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMaterials.push(cyanRingMat);

      const sphereCenterY = 0.295;
      const merkleCore = MeshBuilder.CreateSphere(
        'at1-merkle-root-core',
        { diameter: 0.125, segments: 18 },
        this.scene,
      );
      merkleCore.parent = turntable;
      merkleCore.position = new Vector3(0, sphereCenterY, 0);
      merkleCore.isPickable = false;
      merkleCore.material = summary.astrolabeTheme === 1 ? cyanRingMat : goldRingMat;
      this.vc1PropMeshes.push(merkleCore);

      const ringSpecs = [
        { diam: 0.42, thick: 0.016, rx: 0.36, ry: 0.0, rz: 0.18, mat: goldRingMat },
        { diam: 0.35, thick: 0.014, rx: 1.12, ry: 0.58, rz: -0.32, mat: cyanRingMat },
        { diam: 0.28, thick: 0.012, rx: -0.68, ry: 1.05, rz: 0.48, mat: goldRingMat },
      ] as const;
      ringSpecs.forEach((spec, rIdx) => {
        const ring = MeshBuilder.CreateTorus(
          `at1-armillary-ring-${rIdx}`,
          { diameter: spec.diam, thickness: spec.thick, tessellation: 40 },
          this.scene,
        );
        ring.parent = turntable;
        ring.position = new Vector3(0, sphereCenterY, 0);
        ring.rotation = new Vector3(spec.rx, spec.ry, spec.rz);
        ring.isPickable = false;
        ring.material = spec.mat;
        this.vc1PropMeshes.push(ring);
      });

      const dimBayMat = new StandardMaterial('at1-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const step = 0.12;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const pad = MeshBuilder.CreateBox(
          `at1-laureate-sq-${sq}`,
          { width: 0.086, height: 0.01, depth: 0.086 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.058, bz);
        pad.isPickable = false;
        pad.material = sqIdx === summary.sqIdx ? goldRingMat : dimBayMat;
        this.vc1PropMeshes.push(pad);
      }

      const lx = (summary.fileIdx - 1.5) * step;
      const lz = (1.5 - summary.rankIdx) * step;
      const pedH = 0.175;
      const laureatePedestal = MeshBuilder.CreateCylinder(
        'at1-laureate-pedestal',
        { height: pedH, diameterTop: 0.038, diameterBottom: 0.056, tessellation: 8 },
        this.scene,
      );
      laureatePedestal.parent = turntable;
      laureatePedestal.position = new Vector3(lx, 0.06 + pedH * 0.5, lz);
      laureatePedestal.rotation.y = (summary.rotQuarter * Math.PI) / 2;
      laureatePedestal.isPickable = false;
      laureatePedestal.material = goldRingMat;
      this.vc1PropMeshes.push(laureatePedestal);

      const laureateHalo = MeshBuilder.CreateTorus(
        'at1-laureate-halo',
        { diameter: 0.088, thickness: 0.012, tessellation: 24 },
        this.scene,
      );
      laureateHalo.parent = turntable;
      laureateHalo.position = new Vector3(lx, 0.06 + pedH + 0.018, lz);
      laureateHalo.isPickable = false;
      laureateHalo.material = cyanRingMat;
      this.vc1PropMeshes.push(laureateHalo);

      // Merkle proof leaf + sibling branch nodes ascending from the laureate pedestal into the Merkle root core
      const nodePositions: Vector3[] = [];
      const totalNodes = summary.proofDepth + 1;
      const pStart = new Vector3(lx, 0.06 + pedH + 0.02, lz);
      const pEnd = new Vector3(0, sphereCenterY, 0);
      for (let i = 0; i < totalNodes; i++) {
        const tFrac = i / Math.max(1, totalNodes);
        const ang = (i * Math.PI) / 2 + summary.leafIndex * 0.45;
        const arcR = (1 - tFrac) * 0.095;
        const pos = Vector3.Lerp(pStart, pEnd, tFrac).add(
          new Vector3(Math.cos(ang) * arcR, 0.025 * Math.sin(tFrac * Math.PI), Math.sin(ang) * arcR),
        );
        nodePositions.push(pos);
        const node = MeshBuilder.CreateSphere(
          `vc1-voxel-${i}`,
          { diameter: i === 0 ? 0.044 : 0.036, segments: 12 },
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
            { height: len, diameter: 0.013, tessellation: 8 },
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
        this.attachAliasNameplate(root, `★ ${summary.cleanCallsign} · ${cleanAlias}`, 0.9);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'AT1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.proofDepth + 1;
      this.vc1PropBondCount = summary.proofDepth;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1PropState();
    }

    if ('rleStream' in summary) {
      // 3D RP1 Brass Replay Cartridge & Rotating Mechanical Zoetrope Drum:
      // shell-themed dais + machined Brass Replay Cartridge ROM block with 64-bit state-fingerprint seal + elevated rotating Mechanical Zoetrope Drum & RLE frame slats + 4×4 actor pads & figurines
      const shellMat = new StandardMaterial('rp1-vr-shell-mat', this.scene);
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
      this.vc1PropMaterials.push(shellMat);

      const cartridgeBase = MeshBuilder.CreateCylinder(
        'rp1-cartridge-base',
        { height: 0.054, diameter: 0.74, tessellation: 16 },
        this.scene,
      );
      cartridgeBase.parent = turntable;
      cartridgeBase.position = new Vector3(0, 0.027, 0);
      cartridgeBase.isPickable = false;
      cartridgeBase.material = shellMat;
      this.vc1PropMeshes.push(cartridgeBase);

      const goldAccentMat = new StandardMaterial('rp1-vr-gold-mat', this.scene);
      goldAccentMat.diffuseColor = new Color3(0.98, 0.82, 0.28);
      goldAccentMat.emissiveColor = new Color3(0.68, 0.52, 0.12);
      goldAccentMat.specularColor = new Color3(0.95, 0.88, 0.5);
      this.vc1PropMaterials.push(goldAccentMat);

      const cyanAccentMat = new StandardMaterial('rp1-vr-cyan-mat', this.scene);
      cyanAccentMat.diffuseColor = new Color3(0.16, 0.88, 1.0);
      cyanAccentMat.emissiveColor = new Color3(0.12, 0.72, 0.96);
      cyanAccentMat.specularColor = new Color3(0.5, 0.92, 1.0);
      this.vc1PropMaterials.push(cyanAccentMat);

      // Machined Brass Replay Cartridge housing in the center
      const brassCartridge = MeshBuilder.CreateBox(
        'rp1-brass-cartridge',
        { width: 0.19, height: 0.15, depth: 0.068 },
        this.scene,
      );
      brassCartridge.parent = turntable;
      brassCartridge.position = new Vector3(0, 0.132, 0);
      brassCartridge.isPickable = false;
      brassCartridge.material = summary.shellTheme === 1 ? cyanAccentMat : brassMat;
      this.vc1PropMeshes.push(brassCartridge);

      const fingerprintSeal = MeshBuilder.CreateTorus(
        'rp1-fingerprint-seal',
        { diameter: 0.11, thickness: 0.014, tessellation: 28 },
        this.scene,
      );
      fingerprintSeal.parent = turntable;
      fingerprintSeal.position = new Vector3(0, 0.132, -0.038);
      fingerprintSeal.rotation.x = Math.PI / 2;
      fingerprintSeal.isPickable = false;
      fingerprintSeal.material = goldAccentMat;
      this.vc1PropMeshes.push(fingerprintSeal);

      // Elevated Rotating Mechanical Zoetrope Drum & Slotted Crown above the cartridge
      const drumY = 0.295;
      const zoetropeDrum = MeshBuilder.CreateCylinder(
        'rp1-zoetrope-drum',
        { height: 0.115, diameter: 0.42, tessellation: 24 },
        this.scene,
      );
      zoetropeDrum.parent = turntable;
      zoetropeDrum.position = new Vector3(0, drumY, 0);
      zoetropeDrum.isPickable = false;
      zoetropeDrum.material = shellMat;
      this.vc1PropMeshes.push(zoetropeDrum);

      const zoetropeCrown = MeshBuilder.CreateTorus(
        'rp1-zoetrope-crown',
        { diameter: 0.44, thickness: 0.016, tessellation: 36 },
        this.scene,
      );
      zoetropeCrown.parent = turntable;
      zoetropeCrown.position = new Vector3(0, drumY + 0.06, 0);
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

      const dimBayMat = new StandardMaterial('rp1-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const actorBySq = new Map(summary.actors.map((a) => [a.sqIdx, a]));
      const step = 0.12;
      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const act = actorBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `rp1-actor-sq-${sq}`,
          { width: 0.086, height: 0.01, depth: 0.086 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.058, bz);
        pad.isPickable = false;
        if (act) {
          if (act.isWinner) {
            pad.material = goldAccentMat;
          } else {
            const [r, g, b] = parseHex01(act.accentHex);
            const litMat = new StandardMaterial(`rp1-vr-sq-mat-${sq}`, this.scene);
            litMat.diffuseColor = new Color3(r, g, b);
            litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
            this.vc1PropMaterials.push(litMat);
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
        const figH = act.isWinner ? 0.19 : 0.145;
        const [r, g, b] = parseHex01(act.accentHex);
        const figMat = new StandardMaterial(`rp1-vr-actor-${aIdx}`, this.scene);
        figMat.diffuseColor = new Color3(r, g, b);
        figMat.emissiveColor = new Color3(r * 0.56, g * 0.56, b * 0.56);
        this.vc1PropMaterials.push(figMat);

        const figurine = MeshBuilder.CreateCylinder(
          `rp1-actor-figurine-${aIdx}`,
          { height: figH, diameterTop: 0.032, diameterBottom: 0.05, tessellation: 8 },
          this.scene,
        );
        figurine.parent = turntable;
        figurine.position = new Vector3(ax, 0.06 + figH * 0.5, az);
        figurine.rotation.y = (act.rotQuarter * Math.PI) / 2;
        figurine.isPickable = false;
        figurine.material = act.isWinner ? goldAccentMat : figMat;
        this.vc1PropMeshes.push(figurine);

        if (act.isWinner) {
          const winHalo = MeshBuilder.CreateTorus(
            'rp1-winner-halo',
            { diameter: 0.082, thickness: 0.011, tessellation: 24 },
            this.scene,
          );
          winHalo.parent = turntable;
          winHalo.position = new Vector3(ax, 0.06 + figH + 0.016, az);
          winHalo.isPickable = false;
          winHalo.material = cyanAccentMat;
          this.vc1PropMeshes.push(winHalo);
        }

        const pCart = new Vector3(0, 0.12, 0);
        const pAct = new Vector3(ax, 0.06 + figH * 0.65, az);
        const delta = pCart.subtract(pAct);
        const len = delta.length();
        if (len > 1e-4) {
          const spoke = MeshBuilder.CreateCylinder(
            `vc1-bond-${aIdx}`,
            { height: len, diameter: 0.014, tessellation: 8 },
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

      // RLE Zoetrope Frame Slats around the outer circumference of the drum
      const drumR = 0.218;
      const slatCount = Math.max(1, summary.rleStream.length);
      summary.rleStream.forEach((seg, sIdx) => {
        const ang = (sIdx * 2 * Math.PI) / slatCount;
        const sx = Math.cos(ang) * drumR;
        const sz = Math.sin(ang) * drumR;
        const slatH = 0.036 + Math.min(0.072, (seg.holdFrames / 255) * 0.072);

        const slat = MeshBuilder.CreateBox(
          `vc1-voxel-${sIdx}`,
          { width: 0.012, height: slatH, depth: 0.034 },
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
        this.attachAliasNameplate(root, `★ ${winCallsign} · ${cleanAlias}`, 0.9);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'RP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.rleCount;
      this.vc1PropBondCount = summary.actorCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1PropState();
    }

    if ('entrants' in summary) {
      // 3D TR1 Championship Trophy Chalice & 4/8-Seed Bracket Obelisk:
      // stepped championship dais + central tapered 4-sided Bracket Obelisk + crowning Trophy Chalice + 4×4 seed pads + 4/8 entrant pillars highlighting the crowned champion pillar in radiant gold/cyan + match energy arcs
      const daisMat = new StandardMaterial('tr1-vr-dais-mat', this.scene);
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
      this.vc1PropMaterials.push(daisMat);

      const bracketDais = MeshBuilder.CreateCylinder(
        'tr1-bracket-dais',
        { height: 0.056, diameter: 0.74, tessellation: 12 },
        this.scene,
      );
      bracketDais.parent = turntable;
      bracketDais.position = new Vector3(0, 0.028, 0);
      bracketDais.isPickable = false;
      bracketDais.material = daisMat;
      this.vc1PropMeshes.push(bracketDais);

      const champGoldMat = new StandardMaterial('tr1-vr-champ-gold', this.scene);
      champGoldMat.diffuseColor = new Color3(1.0, 0.86, 0.3);
      champGoldMat.emissiveColor = new Color3(0.78, 0.62, 0.14);
      champGoldMat.specularColor = new Color3(0.95, 0.9, 0.55);
      this.vc1PropMaterials.push(champGoldMat);

      const champCyanMat = new StandardMaterial('tr1-vr-champ-cyan', this.scene);
      champCyanMat.diffuseColor = new Color3(0.18, 0.9, 1.0);
      champCyanMat.emissiveColor = new Color3(0.14, 0.78, 0.98);
      champCyanMat.specularColor = new Color3(0.5, 0.95, 1.0);
      this.vc1PropMaterials.push(champCyanMat);

      const obeliskMat = new StandardMaterial('tr1-vr-obelisk-mat', this.scene);
      if (summary.trophyTheme === 1) {
        obeliskMat.diffuseColor = new Color3(0.12, 0.36, 0.68);
        obeliskMat.emissiveColor = new Color3(0.06, 0.22, 0.48);
      } else {
        obeliskMat.diffuseColor = new Color3(0.2, 0.23, 0.3);
        obeliskMat.emissiveColor = new Color3(0.05, 0.09, 0.16);
      }
      obeliskMat.specularColor = new Color3(0.48, 0.54, 0.65);
      this.vc1PropMaterials.push(obeliskMat);

      const obeliskH = summary.entrantCount === 8 ? 0.32 : 0.27;
      const bracketObelisk = MeshBuilder.CreateCylinder(
        'tr1-bracket-obelisk',
        { height: obeliskH, diameterTop: 0.068, diameterBottom: 0.135, tessellation: 4 },
        this.scene,
      );
      bracketObelisk.parent = turntable;
      bracketObelisk.position = new Vector3(0, 0.056 + obeliskH * 0.5, 0);
      bracketObelisk.rotation.y = Math.PI / 4;
      bracketObelisk.isPickable = false;
      bracketObelisk.material = obeliskMat;
      this.vc1PropMeshes.push(bracketObelisk);

      // Crowning Championship Trophy Chalice atop the obelisk
      const stemY = 0.056 + obeliskH;
      const chaliceStem = MeshBuilder.CreateCylinder(
        'tr1-chalice-stem',
        { height: 0.052, diameterTop: 0.026, diameterBottom: 0.054, tessellation: 16 },
        this.scene,
      );
      chaliceStem.parent = turntable;
      chaliceStem.position = new Vector3(0, stemY + 0.026, 0);
      chaliceStem.isPickable = false;
      chaliceStem.material = champGoldMat;
      this.vc1PropMeshes.push(chaliceStem);

      const trophyChalice = MeshBuilder.CreateCylinder(
        'tr1-trophy-chalice',
        { height: 0.095, diameterTop: 0.128, diameterBottom: 0.036, tessellation: 20 },
        this.scene,
      );
      trophyChalice.parent = turntable;
      trophyChalice.position = new Vector3(0, stemY + 0.096, 0);
      trophyChalice.isPickable = false;
      trophyChalice.material = summary.trophyTheme === 1 ? champCyanMat : champGoldMat;
      this.vc1PropMeshes.push(trophyChalice);

      const chaliceHalo = MeshBuilder.CreateTorus(
        'tr1-chalice-halo',
        { diameter: 0.19, thickness: 0.015, tessellation: 32 },
        this.scene,
      );
      chaliceHalo.parent = turntable;
      chaliceHalo.position = new Vector3(0, stemY + 0.145, 0);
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

      const dimBayMat = new StandardMaterial('tr1-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const entrantBySq = new Map(summary.entrants.map((e) => [e.sqIdx, e]));
      const step = 0.12;

      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const ent = entrantBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `tr1-seed-sq-${sq}`,
          { width: 0.088, height: 0.01, depth: 0.088 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.058, bz);
        pad.isPickable = false;

        if (ent) {
          if (ent.isChampion) {
            pad.material = champGoldMat;
          } else {
            const [r, g, b] = parseHex01(ent.accentHex);
            const litMat = new StandardMaterial(`tr1-vr-sq-mat-${sq}`, this.scene);
            litMat.diffuseColor = new Color3(r, g, b);
            litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
            this.vc1PropMaterials.push(litMat);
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
        const pillarH = ent.isChampion ? 0.265 : 0.175;
        const [r, g, b] = parseHex01(ent.accentHex);

        const entMat = new StandardMaterial(`tr1-vr-entrant-${idx}`, this.scene);
        entMat.diffuseColor = new Color3(r, g, b);
        entMat.emissiveColor = new Color3(r * 0.54, g * 0.54, b * 0.54);
        this.vc1PropMaterials.push(entMat);

        const pillar = MeshBuilder.CreateCylinder(
          `tr1-entrant-pillar-${idx}`,
          {
            height: pillarH,
            diameterTop: ent.isChampion ? 0.042 : 0.03,
            diameterBottom: ent.isChampion ? 0.056 : 0.04,
            tessellation: 6,
          },
          this.scene,
        );
        pillar.parent = turntable;
        pillar.position = new Vector3(px, 0.06 + pillarH * 0.5, pz);
        pillar.rotation.y = (ent.rotQuarter * Math.PI) / 2;
        pillar.isPickable = false;
        pillar.material = ent.isChampion ? champGoldMat : entMat;
        this.vc1PropMeshes.push(pillar);
        pillarPositions.push(new Vector3(px, 0.06 + pillarH, pz));

        if (ent.isChampion) {
          const champCrown = MeshBuilder.CreateTorus(
            'tr1-champion-crown',
            { diameter: 0.086, thickness: 0.012, tessellation: 24 },
            this.scene,
          );
          champCrown.parent = turntable;
          champCrown.position = new Vector3(px, 0.06 + pillarH + 0.018, pz);
          champCrown.isPickable = false;
          champCrown.material = champCyanMat;
          this.vc1PropMeshes.push(champCrown);
        }

        const capGem = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: ent.isChampion ? 0.046 : 0.032, segments: 10 },
          this.scene,
        );
        capGem.parent = turntable;
        capGem.position = new Vector3(px, 0.06 + pillarH + (ent.isChampion ? 0.042 : 0.02), pz);
        capGem.isPickable = false;
        capGem.material = ent.isChampion ? champCyanMat : champGoldMat;
        this.vc1PropMeshes.push(capGem);
      });

      summary.matches.forEach((m, mIdx) => {
        const pWin = pillarPositions[m.winnerSlot];
        const tierY = 0.11 + (m.roundIdx + 1) * 0.065;
        const pCenter = new Vector3(0, tierY, 0);
        if (!pWin) return;
        const delta = pCenter.subtract(pWin);
        const len = delta.length();
        if (len > 1e-4) {
          const arc = MeshBuilder.CreateCylinder(
            `vc1-bond-${mIdx}`,
            { height: len, diameter: mIdx === summary.matchCount - 1 ? 0.016 : 0.011, tessellation: 8 },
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
        this.attachAliasNameplate(root, `★ ${summary.championCallsign} · ${cleanAlias}`, 0.96);
      }
      this.vc1PropTokenKey = cacheKey;
      this.vc1PropProtocol = 'TR1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = summary.entrantCount;
      this.vc1PropBondCount = summary.matchCount;
      this.vc1PropDisplayName = cleanAlias;
      return this.getVc1PropState();
    }

    if ('members' in summary) {
      // 3D PV2 Multi-Banner Guild Standard & Formation Dais:
      // octagonal guild dais + central SHA-256 charter seal + 4×4 convoy formation bays + 2..=4 heraldic masts, rotated pennants, and crowned finials
      const daisMat = new StandardMaterial('pv2-vr-dais-mat', this.scene);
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
      this.vc1PropMaterials.push(daisMat);

      const formationDais = MeshBuilder.CreateCylinder(
        'pv2-formation-dais',
        { height: 0.052, diameter: 0.72, tessellation: 8 },
        this.scene,
      );
      formationDais.parent = turntable;
      formationDais.position = new Vector3(0, 0.026, 0);
      formationDais.isPickable = false;
      formationDais.material = daisMat;
      this.vc1PropMeshes.push(formationDais);

      const crownMat = new StandardMaterial('pv2-vr-crown-gold', this.scene);
      crownMat.diffuseColor = new Color3(0.98, 0.84, 0.32);
      crownMat.emissiveColor = new Color3(0.62, 0.48, 0.12);
      this.vc1PropMaterials.push(crownMat);

      const charterSeal = MeshBuilder.CreateCylinder(
        'pv2-charter-seal',
        { height: 0.024, diameter: 0.18, tessellation: 24 },
        this.scene,
      );
      charterSeal.parent = turntable;
      charterSeal.position = new Vector3(0, 0.062, 0);
      charterSeal.isPickable = false;
      charterSeal.material = crownMat;
      this.vc1PropMeshes.push(charterSeal);

      if (summary.hasDm1) {
        const dmRing = MeshBuilder.CreateTorus(
          'pv2-dm1-reliquary-ring',
          { diameter: 0.66, thickness: 0.018, tessellation: 36 },
          this.scene,
        );
        dmRing.parent = turntable;
        dmRing.position = new Vector3(0, 0.056, 0);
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

      const dimBayMat = new StandardMaterial('pv2-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const memberBySq = new Map(summary.members.map((m) => [m.sqIdx, m]));
      const step = 0.118;

      for (let sqIdx = 0; sqIdx < 16; sqIdx++) {
        const col = sqIdx & 3;
        const row = (sqIdx >> 2) & 3;
        const sq = `${String.fromCharCode(97 + col)}${row + 1}`;
        const bx = (col - 1.5) * step;
        const bz = (1.5 - row) * step;
        const mem = memberBySq.get(sqIdx);

        const pad = MeshBuilder.CreateBox(
          `pv2-formation-sq-${sq}`,
          { width: 0.092, height: 0.01, depth: 0.092 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.056, bz);
        pad.isPickable = false;

        if (mem) {
          const [r, g, b] = parseHex01(mem.accentHex);
          const litMat = new StandardMaterial(`pv2-vr-sq-mat-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.65, g * 0.65, b * 0.65);
          this.vc1PropMaterials.push(litMat);
          pad.material = litMat;
        } else {
          pad.material = dimBayMat;
        }
        this.vc1PropMeshes.push(pad);
      }

      summary.members.forEach((member, idx) => {
        const mx = (member.fileIdx - 1.5) * step;
        const mz = (1.5 - member.rankIdx) * step;
        const mastH = member.roleId === 0 ? 0.34 : 0.285;
        const [r, g, b] = parseHex01(member.accentHex);

        const bannerMat = new StandardMaterial(`pv2-vr-banner-${idx}`, this.scene);
        bannerMat.diffuseColor = new Color3(r, g, b);
        bannerMat.emissiveColor = new Color3(r * 0.56, g * 0.56, b * 0.56);
        bannerMat.backFaceCulling = false;
        this.vc1PropMaterials.push(bannerMat);

        const mast = MeshBuilder.CreateCylinder(
          `pv2-heraldic-mast-${idx}`,
          { height: mastH, diameter: 0.022, tessellation: 14 },
          this.scene,
        );
        mast.parent = turntable;
        mast.position = new Vector3(mx, 0.058 + mastH * 0.5, mz);
        mast.isPickable = false;
        mast.material = brassMat;
        this.vc1PropMeshes.push(mast);

        const pennant = MeshBuilder.CreateBox(
          `pv2-guild-pennant-${idx}`,
          { width: 0.135, height: 0.088, depth: 0.008 },
          this.scene,
        );
        pennant.parent = turntable;
        const yawRad = (member.rotQuarter * Math.PI) / 2;
        pennant.position = new Vector3(
          mx + Math.cos(yawRad) * 0.068,
          0.058 + mastH - 0.062,
          mz - Math.sin(yawRad) * 0.068,
        );
        pennant.rotation.y = yawRad;
        pennant.isPickable = false;
        pennant.material = bannerMat;
        this.vc1PropMeshes.push(pennant);

        const finial = MeshBuilder.CreateCylinder(
          `pv2-crowned-finial-${idx}`,
          { height: 0.044, diameterTop: 0.006, diameterBottom: 0.036, tessellation: 6 },
          this.scene,
        );
        finial.parent = turntable;
        finial.position = new Vector3(mx, 0.058 + mastH + 0.022, mz);
        finial.isPickable = false;
        finial.material = crownMat;
        this.vc1PropMeshes.push(finial);

        const jewel = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: 0.032, segments: 10 },
          this.scene,
        );
        jewel.parent = turntable;
        jewel.position = new Vector3(mx, 0.058 + mastH + 0.052, mz);
        jewel.isPickable = false;
        jewel.material = bannerMat;
        this.vc1PropMeshes.push(jewel);

        const pA = new Vector3(0, 0.068, 0);
        const pB = new Vector3(mx, 0.068, mz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        if (len > 1e-4) {
          const spoke = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.012, tessellation: 8 },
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
      return this.getVc1PropState();
    }

    if ('slotMask' in summary) {
      // 3D PV1 5-Mile Sovereign Reliquary & Astrolabe:
      // pentagonal Sovereign dais + 5 Milestone Obelisks lit by milesMask + central Sovereign Passport Codex & golden Astrolabe halo + slot emblem nodes for each carried protocol
      const daisMat = new StandardMaterial('pv1-vr-dais-mat', this.scene);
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
      this.vc1PropMaterials.push(daisMat);

      const reliquaryPlinth = MeshBuilder.CreateCylinder(
        'pv1-reliquary-plinth',
        { height: 0.048, diameter: 0.68, tessellation: 5 },
        this.scene,
      );
      reliquaryPlinth.parent = turntable;
      reliquaryPlinth.position = new Vector3(0, 0.024, 0);
      reliquaryPlinth.isPickable = false;
      reliquaryPlinth.material = daisMat;
      this.vc1PropMeshes.push(reliquaryPlinth);

      const vellumMat = new StandardMaterial('pv1-vr-vellum-mat', this.scene);
      vellumMat.diffuseColor = new Color3(0.97, 0.93, 0.81);
      vellumMat.emissiveColor = new Color3(0.22, 0.19, 0.11);
      this.vc1PropMaterials.push(vellumMat);

      const goldHaloMat = new StandardMaterial('pv1-vr-gold-halo', this.scene);
      goldHaloMat.diffuseColor = new Color3(0.98, 0.82, 0.3);
      goldHaloMat.emissiveColor = new Color3(0.58, 0.44, 0.1);
      this.vc1PropMaterials.push(goldHaloMat);

      // Central Sovereign Passport Codex on brass spine + golden Astrolabe meridian ring
      const spine = MeshBuilder.CreateCylinder(
        'pv1-passport-spine',
        { height: 0.18, diameter: 0.034, tessellation: 16 },
        this.scene,
      );
      spine.parent = turntable;
      spine.position = new Vector3(0, 0.115, 0);
      spine.rotation.x = Math.PI / 2 - 0.34;
      spine.isPickable = false;
      spine.material = brassMat;
      this.vc1PropMeshes.push(spine);

      const codexLeft = MeshBuilder.CreateBox(
        'pv1-passport-codex-left',
        { width: 0.135, height: 0.016, depth: 0.175 },
        this.scene,
      );
      codexLeft.parent = turntable;
      codexLeft.position = new Vector3(-0.072, 0.13, 0);
      codexLeft.rotation.z = -0.26;
      codexLeft.rotation.x = -0.34;
      codexLeft.isPickable = false;
      codexLeft.material = vellumMat;
      this.vc1PropMeshes.push(codexLeft);

      const codexRight = MeshBuilder.CreateBox(
        'pv1-passport-codex-right',
        { width: 0.135, height: 0.016, depth: 0.175 },
        this.scene,
      );
      codexRight.parent = turntable;
      codexRight.position = new Vector3(0.072, 0.13, 0);
      codexRight.rotation.z = 0.26;
      codexRight.rotation.x = -0.34;
      codexRight.isPickable = false;
      codexRight.material = vellumMat;
      this.vc1PropMeshes.push(codexRight);

      const astrolabeRing = MeshBuilder.CreateTorus(
        'pv1-astrolabe-ring',
        { diameter: 0.34, thickness: 0.018, tessellation: 36 },
        this.scene,
      );
      astrolabeRing.parent = turntable;
      astrolabeRing.position = new Vector3(0, 0.185, 0);
      astrolabeRing.rotation.x = 0.72;
      astrolabeRing.rotation.y = 0.35;
      astrolabeRing.isPickable = false;
      astrolabeRing.material = goldHaloMat;
      this.vc1PropMeshes.push(astrolabeRing);

      // 5 Milestone Obelisks arranged in outer pentagon lit by milesMask (bits 0..4)
      const mileHexes = ['#F87171', '#3B82F6', '#D9A441', '#0EA5E9', '#34D399'] as const;
      const parseHex01 = (hex: string): [number, number, number] => {
        const clean = hex.replace(/^#/, '');
        return [
          Number.parseInt(clean.slice(0, 2), 16) / 255,
          Number.parseInt(clean.slice(2, 4), 16) / 255,
          Number.parseInt(clean.slice(4, 6), 16) / 255,
        ];
      };

      const unlitObeliskMat = new StandardMaterial('pv1-vr-obelisk-dim', this.scene);
      unlitObeliskMat.diffuseColor = new Color3(0.16, 0.19, 0.24);
      unlitObeliskMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(unlitObeliskMat);

      const obeliskR = 0.275;
      for (let m = 0; m < 5; m++) {
        const ang = -Math.PI / 2 + (m * 2 * Math.PI) / 5;
        const ox = Math.cos(ang) * obeliskR;
        const oz = Math.sin(ang) * obeliskR;
        const isLit = (summary.milesMask & (1 << m)) !== 0;
        const obH = isLit ? 0.175 : 0.11;

        const obelisk = MeshBuilder.CreateCylinder(
          `pv1-mile-obelisk-${m}`,
          { height: obH, diameterTop: 0.022, diameterBottom: 0.052, tessellation: 4 },
          this.scene,
        );
        obelisk.parent = turntable;
        obelisk.position = new Vector3(ox, 0.048 + obH * 0.5, oz);
        obelisk.isPickable = false;

        if (isLit) {
          const [r, g, b] = parseHex01(mileHexes[m]);
          const litMat = new StandardMaterial(`pv1-vr-mile-${m}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
          this.vc1PropMaterials.push(litMat);
          obelisk.material = litMat;
        } else {
          obelisk.material = unlitObeliskMat;
        }
        this.vc1PropMeshes.push(obelisk);
      }

      // Carried protocol slot emblem nodes along inner astrolabe ring + radial spokes
      const slotR = 0.175;
      summary.slots.forEach((slot, idx) => {
        const ang = (idx * 2 * Math.PI) / Math.max(1, summary.slots.length);
        const sx = Math.cos(ang) * slotR;
        const sz = Math.sin(ang) * slotR;
        const [r, g, b] = parseHex01(slot.accentHex);

        const sMat = new StandardMaterial(`pv1-vr-slot-${slot.code}`, this.scene);
        sMat.diffuseColor = new Color3(r, g, b);
        sMat.emissiveColor = new Color3(r * 0.58, g * 0.58, b * 0.58);
        this.vc1PropMaterials.push(sMat);

        const emblem = MeshBuilder.CreateSphere(
          `pv1-slot-emblem-${slot.code}`,
          { diameter: 0.058, segments: 14 },
          this.scene,
        );
        emblem.parent = turntable;
        emblem.position = new Vector3(sx, 0.095, sz);
        emblem.isPickable = false;
        emblem.material = sMat;
        this.vc1PropMeshes.push(emblem);

        const capGem = MeshBuilder.CreateBox(
          `vc1-voxel-${idx}`,
          { size: 0.026 },
          this.scene,
        );
        capGem.parent = turntable;
        capGem.position = new Vector3(sx, 0.136, sz);
        capGem.rotation.y = ang;
        capGem.isPickable = false;
        capGem.material = goldHaloMat;
        this.vc1PropMeshes.push(capGem);

        const pA = new Vector3(0, 0.095, 0);
        const pB = new Vector3(sx, 0.095, sz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        const spoke = MeshBuilder.CreateCylinder(
          `vc1-bond-${idx}`,
          { height: len, diameter: 0.012, tessellation: 8 },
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
      return this.getVc1PropState();
    }

    if ('entries' in summary) {
      // 3D 4×4 Multi-Plinth Tabletop Diorama:
      // 16-bay obsidian/brass 4×4 stage board with glowing SK6812 square pads + rotated miniature towers/vials/codex/turntable on each occupied a1..d4 bay
      const chassisMat = new StandardMaterial('dm1-vr-chassis-mat', this.scene);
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
      this.vc1PropMaterials.push(chassisMat);

      const frame = MeshBuilder.CreateBox(
        'dm1-board-brass-frame',
        { width: 0.68, height: 0.028, depth: 0.68 },
        this.scene,
      );
      frame.parent = turntable;
      frame.position = new Vector3(0, 0.014, 0);
      frame.isPickable = false;
      frame.material = brassMat;
      this.vc1PropMeshes.push(frame);

      const board = MeshBuilder.CreateBox(
        'dm1-board-chassis',
        { width: 0.64, height: 0.036, depth: 0.64 },
        this.scene,
      );
      board.parent = turntable;
      board.position = new Vector3(0, 0.032, 0);
      board.isPickable = false;
      board.material = chassisMat;
      this.vc1PropMeshes.push(board);

      const dimBayMat = new StandardMaterial('dm1-vr-bay-dim', this.scene);
      dimBayMat.diffuseColor = new Color3(0.14, 0.17, 0.22);
      dimBayMat.emissiveColor = new Color3(0.02, 0.03, 0.045);
      this.vc1PropMaterials.push(dimBayMat);

      const parchmentMat = new StandardMaterial('dm1-vr-parchment', this.scene);
      parchmentMat.diffuseColor = new Color3(0.95, 0.91, 0.8);
      parchmentMat.emissiveColor = new Color3(0.18, 0.16, 0.11);
      this.vc1PropMaterials.push(parchmentMat);

      const bySq = new Map(summary.entries.map((e) => [e.sqIdx, e]));
      const step = 0.142;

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
          { width: 0.118, height: 0.012, depth: 0.118 },
          this.scene,
        );
        pad.parent = turntable;
        pad.position = new Vector3(bx, 0.054, bz);
        pad.isPickable = false;

        if (entry) {
          const [r, g, b] = parseHex01(entry.accentHex);
          const litMat = new StandardMaterial(`dm1-vr-bay-${sq}`, this.scene);
          litMat.diffuseColor = new Color3(r, g, b);
          litMat.emissiveColor = new Color3(r * 0.62, g * 0.62, b * 0.62);
          this.vc1PropMaterials.push(litMat);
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
        const accentMat = new StandardMaterial(`dm1-vr-accent-${entry.sq}`, this.scene);
        accentMat.diffuseColor = new Color3(r, g, b);
        accentMat.emissiveColor = new Color3(r * 0.55, g * 0.55, b * 0.55);
        this.vc1PropMaterials.push(accentMat);

        const miniDisc = MeshBuilder.CreateCylinder(
          `dm1-mini-${entry.sq}`,
          { height: 0.014, diameter: 0.092, tessellation: 18 },
          this.scene,
        );
        miniDisc.parent = turntable;
        miniDisc.position = new Vector3(bx, 0.067, bz);
        miniDisc.rotation.y = (entry.rotIdx * Math.PI) / 2;
        miniDisc.isPickable = false;
        miniDisc.material = brassMat;
        this.vc1PropMeshes.push(miniDisc);

        if (entry.childProtocol === 'VC1') {
          const tower = MeshBuilder.CreateBox(
            `dm1-tower-${entry.sq}`,
            { width: 0.048, height: 0.096, depth: 0.048 },
            this.scene,
          );
          tower.parent = miniDisc;
          tower.position = new Vector3(0, 0.055, 0);
          tower.isPickable = false;
          tower.material = accentMat;
          this.vc1PropMeshes.push(tower);
        } else if (entry.childProtocol === 'WB1') {
          const core = MeshBuilder.CreateSphere(
            `dm1-workbench-${entry.sq}`,
            { diameter: 0.054, segments: 12 },
            this.scene,
          );
          core.parent = miniDisc;
          core.position = new Vector3(0, 0.046, 0);
          core.isPickable = false;
          core.material = accentMat;
          this.vc1PropMeshes.push(core);
        } else if (entry.childProtocol === 'WS1') {
          const platter = MeshBuilder.CreateCylinder(
            `dm1-turntable-${entry.sq}`,
            { height: 0.012, diameter: 0.078, tessellation: 20 },
            this.scene,
          );
          platter.parent = miniDisc;
          platter.position = new Vector3(0, 0.018, 0);
          platter.isPickable = false;
          platter.material = accentMat;
          this.vc1PropMeshes.push(platter);
        } else if (entry.childProtocol === 'SP1') {
          const vial = MeshBuilder.CreateCylinder(
            `dm1-vial-${entry.sq}`,
            { height: 0.088, diameter: 0.04, tessellation: 14 },
            this.scene,
          );
          vial.parent = miniDisc;
          vial.position = new Vector3(0, 0.051, 0);
          vial.isPickable = false;
          vial.material = accentMat;
          this.vc1PropMeshes.push(vial);
        } else if (entry.childProtocol === 'MP1') {
          const codex = MeshBuilder.CreateBox(
            `dm1-codex-${entry.sq}`,
            { width: 0.068, height: 0.016, depth: 0.054 },
            this.scene,
          );
          codex.parent = miniDisc;
          codex.position = new Vector3(0, 0.026, 0);
          codex.rotation.x = -0.22;
          codex.isPickable = false;
          codex.material = parchmentMat;
          this.vc1PropMeshes.push(codex);
        } else {
          const piece = MeshBuilder.CreateCylinder(
            `dm1-piece-${entry.sq}`,
            { height: 0.076, diameterTop: 0.024, diameterBottom: 0.048, tessellation: 14 },
            this.scene,
          );
          piece.parent = miniDisc;
          piece.position = new Vector3(0, 0.045, 0);
          piece.isPickable = false;
          piece.material = accentMat;
          this.vc1PropMeshes.push(piece);
        }

        const beacon = MeshBuilder.CreateSphere(
          `vc1-voxel-${idx}`,
          { diameter: 0.028, segments: 10 },
          this.scene,
        );
        beacon.parent = miniDisc;
        beacon.position = new Vector3(0, 0.112, 0);
        beacon.isPickable = false;
        beacon.material = accentMat;
        this.vc1PropMeshes.push(beacon);

        const pA = new Vector3(0, 0.058, 0);
        const pB = new Vector3(bx, 0.058, bz);
        const delta = pB.subtract(pA);
        const len = delta.length();
        if (len > 1e-4) {
          const trace = MeshBuilder.CreateCylinder(
            `vc1-bond-${idx}`,
            { height: len, diameter: 0.011, tessellation: 8 },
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
      return this.getVc1PropState();
    }

    if ('actuatorU8' in summary) {
      // 3D Archival Manuscript Codex & Optical Breadboard Stage Prop:
      // obsidian breadboard + open parchment/obsidian codex folio on brass spine + 3 calibrated optical actuator columns + stepped OLS regression bars + SYN-01..04 corner beacons
      const catSpec = getMp1CategorySpec(summary.categoryIdx);

      const boardMat = new StandardMaterial('mp1-vr-board-mat', this.scene);
      boardMat.diffuseColor = new Color3(0.09, 0.12, 0.17);
      boardMat.emissiveColor = new Color3(0.02, 0.05, 0.09);
      boardMat.specularColor = new Color3(0.32, 0.38, 0.46);
      this.vc1PropMaterials.push(boardMat);

      const breadboard = MeshBuilder.CreateBox(
        'mp1-breadboard',
        { width: 0.62, height: 0.044, depth: 0.56 },
        this.scene,
      );
      breadboard.parent = turntable;
      breadboard.position = new Vector3(0, 0.022, 0);
      breadboard.isPickable = false;
      breadboard.material = boardMat;
      this.vc1PropMeshes.push(breadboard);

      const parchmentMat = new StandardMaterial('mp1-vr-parchment-mat', this.scene);
      parchmentMat.diffuseColor = new Color3(0.95, 0.91, 0.8);
      parchmentMat.emissiveColor = new Color3(0.18, 0.16, 0.11);
      parchmentMat.specularColor = new Color3(0.16, 0.14, 0.1);
      this.vc1PropMaterials.push(parchmentMat);

      const catMat = new StandardMaterial(`mp1-vr-cat-${catSpec.id}`, this.scene);
      catMat.diffuseColor = new Color3(catSpec.diffuseRgb[0], catSpec.diffuseRgb[1], catSpec.diffuseRgb[2]);
      catMat.emissiveColor = new Color3(
        Math.min(1, catSpec.emissiveRgb[0] * 1.25),
        Math.min(1, catSpec.emissiveRgb[1] * 1.25),
        Math.min(1, catSpec.emissiveRgb[2] * 1.25),
      );
      this.vc1PropMaterials.push(catMat);

      // Brass codex spine & open parchment folios in foreground (+z)
      const codexZ = 0.115;
      const spine = MeshBuilder.CreateCylinder(
        'mp1-codex-spine',
        { height: 0.22, diameter: 0.036, tessellation: 16 },
        this.scene,
      );
      spine.parent = turntable;
      spine.position = new Vector3(0, 0.068, codexZ);
      spine.rotation.x = Math.PI / 2 - 0.18;
      spine.isPickable = false;
      spine.material = brassMat;
      this.vc1PropMeshes.push(spine);

      const folioLeft = MeshBuilder.CreateBox(
        'mp1-codex-folio-left',
        { width: 0.165, height: 0.018, depth: 0.21 },
        this.scene,
      );
      folioLeft.parent = turntable;
      folioLeft.position = new Vector3(-0.088, 0.086, codexZ);
      folioLeft.rotation.z = -0.24;
      folioLeft.rotation.x = -0.18;
      folioLeft.isPickable = false;
      folioLeft.material = parchmentMat;
      this.vc1PropMeshes.push(folioLeft);

      const folioRight = MeshBuilder.CreateBox(
        'mp1-codex-folio-right',
        { width: 0.165, height: 0.018, depth: 0.21 },
        this.scene,
      );
      folioRight.parent = turntable;
      folioRight.position = new Vector3(0.088, 0.086, codexZ);
      folioRight.rotation.z = 0.24;
      folioRight.rotation.x = -0.18;
      folioRight.isPickable = false;
      folioRight.material = parchmentMat;
      this.vc1PropMeshes.push(folioRight);

      const seal = MeshBuilder.CreateCylinder(
        'mp1-codex-seal',
        { height: 0.016, diameter: 0.052, tessellation: 18 },
        this.scene,
      );
      seal.parent = turntable;
      seal.position = new Vector3(0, 0.094, codexZ + 0.045);
      seal.rotation.x = -0.18;
      seal.isPickable = false;
      seal.material = catMat;
      this.vc1PropMeshes.push(seal);

      // 3 calibrated optical actuator columns along rear optical rail (-z)
      let voxelIdx = 0;
      const actZ = -0.135;
      for (let a = 0; a < 3; a++) {
        const ax = (a - 1) * 0.15;
        const normAct = summary.actuatorU8[a] / 255;
        const colH = 0.11 + normAct * 0.18;
        const col = MeshBuilder.CreateCylinder(
          `mp1-actuator-col-${a}`,
          { height: colH, diameter: 0.054, tessellation: 16 },
          this.scene,
        );
        col.parent = turntable;
        col.position = new Vector3(ax, 0.044 + colH * 0.5, actZ);
        col.isPickable = false;
        col.material = brassMat;
        this.vc1PropMeshes.push(col);

        const lens = MeshBuilder.CreateSphere(
          `vc1-voxel-${voxelIdx++}`,
          { diameter: 0.062, segments: 14 },
          this.scene,
        );
        lens.parent = turntable;
        lens.position = new Vector3(ax, 0.044 + colH + 0.014, actZ);
        lens.isPickable = false;
        lens.material = catMat;
        this.vc1PropMeshes.push(lens);

        const pA = new Vector3(ax, 0.056, actZ);
        const pB = new Vector3(0, 0.068, codexZ);
        const delta = pB.subtract(pA);
        const len = delta.length();
        const rail = MeshBuilder.CreateCylinder(
          `vc1-bond-${a}`,
          { height: len, diameter: 0.013, tessellation: 10 },
          this.scene,
        );
        rail.parent = turntable;
        rail.position = pA.add(pB).scale(0.5);
        rail.rotationQuaternion = orientYAxisToDir(delta.scale(1 / len));
        rail.isPickable = false;
        rail.material = catMat;
        this.vc1PropMeshes.push(rail);
      }

      // 4 stepped OLS regression bars along mid-rail + fitted trendline strut
      const r2Gain = Math.max(0.35, summary.rSquaredBp / 10000);
      const slopeSign = summary.slopeMilli >= 0 ? 1 : -1;
      const barPositions: Vector3[] = [];
      for (let k = 0; k < 4; k++) {
        const bx = -0.135 + k * 0.09;
        const stepT = slopeSign >= 0 ? k / 3 : (3 - k) / 3;
        const barH = (0.055 + stepT * 0.115) * (0.75 + 0.25 * r2Gain);
        const bar = MeshBuilder.CreateBox(
          `mp1-ols-bar-${k}`,
          { width: 0.046, height: barH, depth: 0.046 },
          this.scene,
        );
        bar.parent = turntable;
        bar.position = new Vector3(bx, 0.044 + barH * 0.5, -0.012);
        bar.isPickable = false;
        bar.material = catMat;
        this.vc1PropMeshes.push(bar);

        const capNode = MeshBuilder.CreateBox(
          `vc1-voxel-${voxelIdx++}`,
          { width: 0.05, height: 0.012, depth: 0.05 },
          this.scene,
        );
        capNode.parent = turntable;
        const topPos = new Vector3(bx, 0.044 + barH + 0.006, -0.012);
        capNode.position = topPos;
        capNode.isPickable = false;
        capNode.material = brassMat;
        this.vc1PropMeshes.push(capNode);
        barPositions.push(topPos);
      }

      const fitStart = barPositions[0];
      const fitEnd = barPositions[3];
      const fitDelta = fitEnd.subtract(fitStart);
      const fitLen = fitDelta.length();
      const fitLine = MeshBuilder.CreateCylinder(
        'vc1-bond-3',
        { height: fitLen, diameter: 0.014, tessellation: 10 },
        this.scene,
      );
      fitLine.parent = turntable;
      fitLine.position = fitStart.add(fitEnd).scale(0.5);
      fitLine.rotationQuaternion = orientYAxisToDir(fitDelta.scale(1 / fitLen));
      fitLine.isPickable = false;
      fitLine.material = brassMat;
      this.vc1PropMeshes.push(fitLine);

      // SYN-01..04 corner synthesis beacons
      const synLitMat = new StandardMaterial('mp1-vr-syn-lit', this.scene);
      synLitMat.diffuseColor = new Color3(0.22, 0.98, 0.72);
      synLitMat.emissiveColor = new Color3(0.14, 0.78, 0.54);
      this.vc1PropMaterials.push(synLitMat);

      const synDimMat = new StandardMaterial('mp1-vr-syn-dim', this.scene);
      synDimMat.diffuseColor = new Color3(0.18, 0.22, 0.28);
      synDimMat.emissiveColor = new Color3(0.02, 0.03, 0.05);
      this.vc1PropMaterials.push(synDimMat);

      const corners: ReadonlyArray<readonly [number, number]> = [
        [-0.255, -0.225],
        [0.255, -0.225],
        [0.255, 0.225],
        [-0.255, 0.225],
      ];
      for (let b = 0; b < 4; b++) {
        const [cx, cz] = corners[b];
        const isLit = (summary.synthesizedMask & (1 << b)) !== 0;

        const post = MeshBuilder.CreateCylinder(
          `mp1-syn-post-${b}`,
          { height: 0.09, diameter: 0.02, tessellation: 8 },
          this.scene,
        );
        post.parent = turntable;
        post.position = new Vector3(cx, 0.088, cz);
        post.isPickable = false;
        post.material = boardMat;
        this.vc1PropMeshes.push(post);

        const beacon = MeshBuilder.CreateSphere(
          `mp1-syn-beacon-${b}`,
          { diameter: isLit ? 0.048 : 0.034, segments: 12 },
          this.scene,
        );
        beacon.parent = turntable;
        beacon.position = new Vector3(cx, 0.142, cz);
        beacon.isPickable = false;
        beacon.material = isLit ? synLitMat : synDimMat;
        this.vc1PropMeshes.push(beacon);
      }

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'MP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = 3 + 4 + summary.synthesizedCount;
      this.vc1PropBondCount = 4;
      return this.getVc1PropState();
    }

    if ('slots' in summary) {
      // 3D Cryo-Specimen Caddy: hexagonal manifold + central mounted ampoule + 6-slot cryo-vial ring + SYN-01..04 corner beacons
      const chassisMat = new StandardMaterial('sp1-vr-chassis-mat', this.scene);
      chassisMat.diffuseColor = new Color3(0.11, 0.16, 0.24);
      chassisMat.emissiveColor = new Color3(0.03, 0.08, 0.14);
      chassisMat.specularColor = new Color3(0.36, 0.44, 0.54);
      this.vc1PropMaterials.push(chassisMat);

      const cryoRing = MeshBuilder.CreateCylinder(
        'sp1-cryo-ring',
        { height: 0.055, diameter: 0.62, tessellation: 6 },
        this.scene,
      );
      cryoRing.parent = turntable;
      cryoRing.position = new Vector3(0, 0.028, 0);
      cryoRing.isPickable = false;
      cryoRing.material = chassisMat;
      this.vc1PropMeshes.push(cryoRing);

      const glassMat = new StandardMaterial('sp1-vr-glass-mat', this.scene);
      glassMat.diffuseColor = new Color3(0.55, 0.85, 0.98);
      glassMat.emissiveColor = new Color3(0.08, 0.24, 0.34);
      glassMat.alpha = 0.38;
      this.vc1PropMaterials.push(glassMat);

      const conduitMat = new StandardMaterial('sp1-vr-conduit-mat', this.scene);
      conduitMat.diffuseColor = new Color3(0.28, 0.82, 0.98);
      conduitMat.emissiveColor = new Color3(0.12, 0.52, 0.72);
      this.vc1PropMaterials.push(conduitMat);

      let voxelIdx = 0;
      if (summary.hasMounted && summary.mounted) {
        const mSpec = getSp1SpecimenSpec(summary.mounted.specimenId);
        const coreMat = new StandardMaterial(`sp1-vr-mounted-${mSpec.id}`, this.scene);
        coreMat.diffuseColor = new Color3(mSpec.diffuseRgb[0], mSpec.diffuseRgb[1], mSpec.diffuseRgb[2]);
        coreMat.emissiveColor = new Color3(
          Math.min(1, mSpec.emissiveRgb[0] * 1.35),
          Math.min(1, mSpec.emissiveRgb[1] * 1.35),
          Math.min(1, mSpec.emissiveRgb[2] * 1.35),
        );
        this.vc1PropMaterials.push(coreMat);

        const purityScale = 0.7 + (summary.mounted.purityPct / 100) * 0.3;
        const ampouleH = 0.28 * purityScale;
        const sleeve = MeshBuilder.CreateCylinder(
          'sp1-mounted-ampoule',
          { height: ampouleH + 0.04, diameter: 0.13, tessellation: 20 },
          this.scene,
        );
        sleeve.parent = turntable;
        sleeve.position = new Vector3(0, 0.055 + (ampouleH + 0.04) * 0.5, 0);
        sleeve.isPickable = false;
        sleeve.material = glassMat;
        this.vc1PropMeshes.push(sleeve);

        const core = MeshBuilder.CreateCylinder(
          `vc1-voxel-${voxelIdx++}`,
          { height: ampouleH, diameter: 0.092, tessellation: 18 },
          this.scene,
        );
        core.parent = turntable;
        core.position = new Vector3(0, 0.065 + ampouleH * 0.5, 0);
        core.isPickable = false;
        core.material = coreMat;
        this.vc1PropMeshes.push(core);

        const orb = MeshBuilder.CreateSphere(
          'sp1-mounted-core',
          { diameter: 0.094, segments: 14 },
          this.scene,
        );
        orb.parent = turntable;
        orb.position = new Vector3(0, 0.065 + ampouleH, 0);
        orb.isPickable = false;
        orb.material = coreMat;
        this.vc1PropMeshes.push(orb);
      }

      const ringR = 0.21;
      for (let slotIdx = 0; slotIdx < 6; slotIdx++) {
        const ang = (slotIdx * Math.PI) / 3;
        const sx = Math.cos(ang) * ringR;
        const sz = Math.sin(ang) * ringR;

        const socket = MeshBuilder.CreateCylinder(
          `sp1-hex-socket-${slotIdx}`,
          { height: 0.025, diameter: 0.088, tessellation: 6 },
          this.scene,
        );
        socket.parent = turntable;
        socket.position = new Vector3(sx, 0.062, sz);
        socket.isPickable = false;
        socket.material = brassMat;
        this.vc1PropMeshes.push(socket);

        const slot = summary.slots[slotIdx];
        if (slot) {
          const vSpec = getSp1SpecimenSpec(slot.specimenId);
          const vMat = new StandardMaterial(`sp1-vr-slot-${slotIdx}-${vSpec.id}`, this.scene);
          vMat.diffuseColor = new Color3(vSpec.diffuseRgb[0], vSpec.diffuseRgb[1], vSpec.diffuseRgb[2]);
          vMat.emissiveColor = new Color3(vSpec.emissiveRgb[0], vSpec.emissiveRgb[1], vSpec.emissiveRgb[2]);
          this.vc1PropMaterials.push(vMat);

          const vialH = 0.11 + (slot.purityPct / 100) * 0.06 + slot.quantity * 0.012;
          const vial = MeshBuilder.CreateCylinder(
            `sp1-slot-vial-${slotIdx}`,
            { height: vialH, diameter: 0.056, tessellation: 14 },
            this.scene,
          );
          vial.parent = turntable;
          vial.position = new Vector3(sx, 0.072 + vialH * 0.5, sz);
          vial.isPickable = false;
          vial.material = vMat;
          this.vc1PropMeshes.push(vial);

          const capSphere = MeshBuilder.CreateSphere(
            `vc1-voxel-${voxelIdx++}`,
            { diameter: 0.056, segments: 12 },
            this.scene,
          );
          capSphere.parent = turntable;
          capSphere.position = new Vector3(sx, 0.072 + vialH, sz);
          capSphere.isPickable = false;
          capSphere.material = vMat;
          this.vc1PropMeshes.push(capSphere);

          const pA = new Vector3(0, 0.09, 0);
          const pB = new Vector3(sx, 0.09, sz);
          const delta = pB.subtract(pA);
          const len = delta.length();
          const conduit = MeshBuilder.CreateCylinder(
            `vc1-bond-${slotIdx}`,
            { height: len, diameter: 0.014, tessellation: 10 },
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

      const synLitMat = new StandardMaterial('sp1-vr-syn-lit', this.scene);
      synLitMat.diffuseColor = new Color3(0.22, 0.98, 0.72);
      synLitMat.emissiveColor = new Color3(0.14, 0.78, 0.54);
      this.vc1PropMaterials.push(synLitMat);

      const synDimMat = new StandardMaterial('sp1-vr-syn-dim', this.scene);
      synDimMat.diffuseColor = new Color3(0.18, 0.22, 0.28);
      synDimMat.emissiveColor = new Color3(0.02, 0.03, 0.05);
      this.vc1PropMaterials.push(synDimMat);

      const beaconR = 0.29;
      for (let b = 0; b < 4; b++) {
        const ang = Math.PI / 4 + (b * Math.PI) / 2;
        const bx = Math.cos(ang) * beaconR;
        const bz = Math.sin(ang) * beaconR;
        const isLit = (summary.synthesizedMask & (1 << b)) !== 0;

        const post = MeshBuilder.CreateCylinder(
          `sp1-syn-post-${b}`,
          { height: 0.1, diameter: 0.02, tessellation: 8 },
          this.scene,
        );
        post.parent = turntable;
        post.position = new Vector3(bx, 0.08, bz);
        post.isPickable = false;
        post.material = chassisMat;
        this.vc1PropMeshes.push(post);

        const beacon = MeshBuilder.CreateSphere(
          `sp1-syn-beacon-${b}`,
          { diameter: isLit ? 0.048 : 0.034, segments: 12 },
          this.scene,
        );
        beacon.parent = turntable;
        beacon.position = new Vector3(bx, 0.138, bz);
        beacon.isPickable = false;
        beacon.material = isLit ? synLitMat : synDimMat;
        this.vc1PropMeshes.push(beacon);
      }

      this.vc1PropTokenKey = summary.token;
      this.vc1PropProtocol = 'SP1';
      this.vc1PropCatalogId = summary.catalogId;
      this.vc1PropRenderedBlocks = (summary.hasMounted ? 1 : 0) + summary.slotCount + summary.synthesizedCount;
      this.vc1PropBondCount = summary.slotCount;
      return this.getVc1PropState();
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
        const pitch = 0.076;
        const matByKind = new Map<number, StandardMaterial>();

        cells.forEach((cell, idx) => {
          const spec = getWb1ElementSpec(cell.kind);
          let mat = matByKind.get(spec.kind);
          if (!mat) {
            mat = new StandardMaterial(`wb1-vr-kind-${spec.kind}`, this.scene);
            mat.diffuseColor = new Color3(spec.diffuseRgb[0], spec.diffuseRgb[1], spec.diffuseRgb[2]);
            mat.emissiveColor = new Color3(spec.emissiveRgb[0], spec.emissiveRgb[1], spec.emissiveRgb[2]);
            mat.specularColor = new Color3(
              0.18 + spec.metalness * 0.45,
              0.18 + spec.metalness * 0.45,
              0.18 + spec.metalness * 0.45,
            );
            matByKind.set(spec.kind, mat);
            this.vc1PropMaterials.push(mat);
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
          const m = new StandardMaterial(`wb1-vr-bond-${bKind}`, this.scene);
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
          this.vc1PropMaterials.push(m);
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
            { height: len, diameter: 0.015, tessellation: 10 },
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
      return this.getVc1PropState();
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
      const pitch = 0.062;
      const boxSize = 0.056;
      const matByKind = new Map<number, StandardMaterial>();

      ops.forEach((op, idx) => {
        let mat = matByKind.get(op.kind);
        if (!mat) {
          const spec = getVc1MaterialSpec(op.kind);
          mat = new StandardMaterial(`vc1-vr-kind-${spec.kind}`, this.scene);
          mat.diffuseColor = new Color3(spec.diffuseRgb[0], spec.diffuseRgb[1], spec.diffuseRgb[2]);
          mat.emissiveColor = new Color3(spec.emissiveRgb[0], spec.emissiveRgb[1], spec.emissiveRgb[2]);
          mat.specularColor = new Color3(
            0.15 + spec.metalness * 0.45,
            0.15 + spec.metalness * 0.45,
            0.15 + spec.metalness * 0.45,
          );
          matByKind.set(op.kind, mat);
          this.vc1PropMaterials.push(mat);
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
    return this.getVc1PropState();
  }

  getVc1PropState(): Vc1StagePropState {
    return {
      active: Boolean(this.vc1PropRoot && this.vc1PropProtocol !== null),
      protocol: this.vc1PropProtocol,
      catalogId: this.vc1PropCatalogId,
      renderedBlocks: this.vc1PropRenderedBlocks,
      bondCount: this.vc1PropBondCount,
      ...(this.vc1PropDisplayName ? { displayName: this.vc1PropDisplayName } : {}),
    };
  }

  /** Click/gaze interaction on cards */
  private setupInteraction(): void {
    this.scene.onPointerObservable.add((info) => {
      if (info.type === PointerEventTypes.POINTERPICK && info.pickInfo?.hit) {
        const mesh = info.pickInfo.pickedMesh;
        if (mesh?.metadata?.cardId) {
          this.options.onStatusChange?.(
            msg('vr.status.selected', { card: mesh.metadata.cardName, id: mesh.metadata.cardId })
          );
        }
      }
    });
  }

  /** Try to enable WebXR immersive-vr mode */
  async enableVR(): Promise<boolean> {
    try {
      // Without this check Babylon's WebXR helper throws from inside its own
      // async set-up on browsers with no WebXR, where no catch here can see it.
      const xr = (navigator as any).xr;
      if (!xr || !(await xr.isSessionSupported('immersive-vr'))) {
        this.options.onStatusChange?.(msg('vr.status.noHeadset'));
        return false;
      }
      this.xrExperience = await WebXRDefaultExperience.CreateAsync(this.scene, {
        uiOptions: {
          sessionMode: 'immersive-vr',
        },
        disableTeleportation: false,
        // Same switches as the Theatre (src/lib/xr/theatre.ts). Babylon's defaults download
        // hand models and a material from assets.babylonjs.com and controller models from
        // controllers.babylonjs.com when a headset session starts. Nothing here may fetch
        // from a third party at play time. Aiming and teleporting use the pointer ray,
        // which is drawn locally; a pinch still selects.
        disableHandTracking: true,
        disableNearInteraction: true,
        inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true },
      });

      this.options.onStatusChange?.(msg('vr.status.ready'));
      return true;
    } catch (e: any) {
      console.error('[vr-engine] WebXR could not start', e);
      this.options.onError?.(msg('vr.error.webxr'));
      return false;
    }
  }

  /** Start the render loop */
  start(): void {
    this.engine.runRenderLoop(() => {
      if (this.vc1PropTurntable) {
        this.vc1PropTurntable.rotation.y += 0.008;
      }
      this.scene.render();
    });

    // Handle window resize
    this.resizeHandler = () => {
      this.applyPixelRatioClamp();
      this.engine.resize();
    };
    window.addEventListener('resize', this.resizeHandler);

    this.options.onStatusChange?.(msg('vr.status.gallery'));
  }

  /** Stop and dispose */
  dispose(): void {
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    this.disposeVc1StageProp();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
