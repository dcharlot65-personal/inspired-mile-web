/**
 * VR Engine — Babylon.js scene with WebXR for card gallery and battle spectator.
 *
 * Platform support:
 * - Quest 3: Full WebXR VR+AR
 * - Vision Pro: WebXR VR (gaze+pinch)
 * - Desktop / Laptop / Tablet / Phone: 3D viewer fallback (orbit & touch)
 */

import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, Color3, Color4, MeshBuilder, StandardMaterial, Texture, WebXRDefaultExperience, PointerEventTypes } from '@babylonjs/core';
import '@babylonjs/loaders';

import { CARD_CATALOG } from './cards';
import { msg, type Msg } from './verse/msg';
import {
  type CrossMileStageMotif,
  type CrossMileStagePalette,
  getCrossMileStagePalette,
} from './vr-crossmile';

export interface VREngineOptions {
  canvas: HTMLCanvasElement;
  /** Optional Cross-Mile stage motif ('lantern', 'crown', 'rose', 'dagger', 'tempest', 'lute', 'mask', 'banner', 'ws1', 'vc1', or keyword). */
  initialMotif?: string | null;
  /**
   * What the gallery is doing, as a message key and its variables (src/i18n/pages/viewer),
   * never a sentence: the page says it in the interface language.
   */
  onStatusChange?: (status: Msg) => void;
  /** What went wrong, likewise as a key. The technical detail goes to the console. */
  onError?: (error: Msg) => void;
}

export class VRCardEngine {
  private engine: Engine;
  private scene: Scene;
  private camera: ArcRotateCamera;
  private hemiLight: HemisphericLight;
  private rimLight: HemisphericLight;
  private xrExperience: WebXRDefaultExperience | null = null;
  private options: VREngineOptions;
  private cardMeshes: Map<string, any> = new Map();
  private pedestalMaterials: StandardMaterial[] = [];
  private stageRingMaterial: StandardMaterial | null = null;
  private stageMedallionMaterial: StandardMaterial | null = null;
  private floorMaterial: StandardMaterial | null = null;
  private activeMotif: CrossMileStageMotif = 'default';
  private resizeHandler: (() => void) | null = null;

  constructor(options: VREngineOptions) {
    this.options = options;

    // Create Babylon engine
    this.engine = new Engine(options.canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
    });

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

      // Material with card image
      const mat = new StandardMaterial(`mat-${card.id}`, this.scene);
      // Only cards that have artwork get a texture; asking for the rest was a 404 per card.
      if (card.image) mat.diffuseTexture = new Texture(card.image, this.scene);
      else mat.diffuseColor = new Color3(0.2, 0.17, 0.12);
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
      if (card.image) mat.diffuseTexture = new Texture(card.image, this.scene);
      else mat.diffuseColor = new Color3(0.2, 0.17, 0.12);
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
      this.scene.render();
    });

    // Handle window resize
    this.resizeHandler = () => {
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
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }
}
