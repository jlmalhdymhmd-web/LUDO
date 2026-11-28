import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BoardThemeId,
  DiceSkinId,
  GraphicsQuality,
  PLAYER_PALETTE,
  ThemeMode,
  TokenStyleId,
} from '../shared/catalog';
import {
  BoardArms,
  BoardLayout,
  getBoardLayout,
  getTokenWorldCoord,
  LudoMatchState,
} from '../shared/ludoEngine';
import { CameraPreset } from '../types/client';

const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createStarTileTexture(bgHex: string, starHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle inner frame
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 112);

  // Crisp 8-point geometric star
  ctx.save();
  ctx.translate(64, 64);
  ctx.fillStyle = starHex;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 36 : 15;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodOrMarbleTexture(theme: BoardThemeId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<BoardThemeId, { base: string; vein: string; grain: string }> = {
    walnut_gold: { base: '#3d2215', vein: '#59331f', grain: '#2a160c' },
    obsidian_marble: { base: '#15171c', vein: '#d97706', grain: '#23262f' },
    jade_imperial: { base: '#064032', vein: '#34d399', grain: '#042a21' },
    midnight_neon: { base: '#0d1323', vein: '#38bdf8', grain: '#172038' },
  };
  const p = palette[theme];
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, 512, 512);

  // Procedural veins/grain
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = i % 5 === 0 ? p.vein : p.grain;
    ctx.globalAlpha = i % 5 === 0 ? 0.16 : 0.25;
    ctx.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
    ctx.beginPath();
    let y = (i / 65) * 512;
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      y += Math.sin(x * 0.02 + i) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDiceFaceRotation(value: number): THREE.Quaternion {
  // Orient die so face `value` points toward +Y
  // Face mapping: +Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4
  const e = new THREE.Euler(0, 0, 0);
  switch (value) {
    case 1:
      e.set(0, 0, 0);
      break;
    case 6:
      e.set(Math.PI, 0, 0);
      break;
    case 2:
      e.set(-Math.PI / 2, 0, 0);
      break;
    case 5:
      e.set(Math.PI / 2, 0, 0);
      break;
    case 3:
      e.set(0, 0, Math.PI / 2);
      break;
    case 4:
      e.set(0, 0, -Math.PI / 2);
      break;
  }
  return new THREE.Quaternion().setFromEuler(e);
}

interface TokenVisual {
  seat: number;
  armIndex: number;
  tokenId: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  proxy: THREE.Mesh;
  currentProgress: number;
  waypoints: THREE.Vector3[];
  segmentProgress: number;
  isAnimating: boolean;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LudoSceneCallbacks {
  onTokenClick?: (seat: number, tokenId: number) => void;
  onDiceClick?: () => void;
}

export class LudoBoard3DController {
  private container: HTMLElement;
  private callbacks: LudoSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private boardGroup = new THREE.Group();
  private tokensGroup = new THREE.Group();
  private diceGroup = new THREE.Group();
  private ambientDust!: THREE.Points;
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];

  private tokenVisuals = new Map<string, TokenVisual>();
  private clickableMeshes: THREE.Object3D[] = [];
  private diceProxy!: THREE.Mesh;

  private currentArms: BoardArms = 4;
  private currentBoardTheme: BoardThemeId = 'walnut_gold';
  private currentDiceSkin: DiceSkinId = 'ivory_classic';
  private currentTokenStyle: TokenStyleId = 'royal_pawn';
  private currentThemeMode: ThemeMode = 'dark';
  private currentGraphics: GraphicsQuality = 'high';
  private isIdleShowcase = true;

  // Camera transition state
  private cameraTargetPos = new THREE.Vector3(0, 12.5, 10.5);
  private cameraLookTarget = new THREE.Vector3(0, 0, 0);
  private cameraTransitioning = false;

  // Dice animation state
  private diceRolling = false;
  private diceRollElapsed = 0;
  private diceTargetQuat = createDiceFaceRotation(6);
  private diceStartQuat = new THREE.Quaternion();
  private diceBaseY = 0.62;

  // Latest match state for legal highlights
  private latestState: LudoMatchState | null = null;
  private lastProcessedEventTs = 0;

  private frameId = 0;
  private disposed = false;

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement, callbacks: LudoSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const bgHex = 0x0b0e14;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.022);

    // Mandatory studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 120);
    this.camera.position.copy(this.cameraTargetPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 26;
    this.controls.enablePan = false;
    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });

    // 3-point warm/cool studio lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xb8d4ff, 0x261d17, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
    this.keyLight.position.set(7, 15, 8);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 38;
    const d = 9.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    this.rimLight.position.set(-9, 8, -9);
    this.scene.add(this.rimLight);

    // Table pedestal underneath board
    this.buildEnvironmentTable();

    this.scene.add(this.boardGroup);
    this.scene.add(this.tokensGroup);
    this.scene.add(this.diceGroup);

    this.buildParticleSystem();
    this.buildAmbientDust();
    this.rebuildBoard(4, 'walnut_gold');
    this.rebuildDice('ivory_classic');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private buildEnvironmentTable(): void {
    const tableGeo = new THREE.CylinderGeometry(18, 19, 1.2, 64);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x11141b,
      roughness: 0.78,
      metalness: 0.15,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.y = -0.82;
    table.receiveShadow = true;
    this.scene.add(table);

    // Subtle brass floor inlay ring
    const ringGeo = new THREE.RingGeometry(8.2, 8.35, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.85,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.21;
    this.scene.add(ring);
  }

  private buildAmbientDust(): void {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = 0.5 + Math.random() * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.06,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.ambientDust = new THREE.Points(geo, mat);
    this.scene.add(this.ambientDust);
  }

  private buildParticleSystem(): void {
    const maxP = 120;
    const geo = new THREE.OctahedronGeometry(0.09, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.6,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, maxP);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < maxP; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0xfbbf24),
        life: 0,
        maxLife: 1,
        scale: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  public spawnBurst(x: number, y: number, z: number, hexColor: string, count = 24): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.pos.set(x, y + 0.2, z);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 3.2;
        p.vel.set(Math.cos(angle) * speed, 2.5 + Math.random() * 3.5, Math.sin(angle) * speed);
        p.color.set(hexColor);
        p.life = 0;
        p.maxLife = 0.65 + Math.random() * 0.45;
        p.scale = 0.7 + Math.random() * 0.8;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  public spawnVictoryConfetti(): void {
    const colors = ['#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#a855f7'];
    for (let i = 0; i < colors.length; i++) {
      this.spawnBurst(
        (Math.random() - 0.5) * 4,
        1.2,
        (Math.random() - 0.5) * 4,
        colors[i],
        20
      );
    }
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material?.dispose();
        }
      });
    }
  }

  public rebuildBoard(arms: BoardArms, theme: BoardThemeId): void {
    this.currentArms = arms;
    this.currentBoardTheme = theme;
    this.clearGroup(this.boardGroup);

    const layout: BoardLayout = getBoardLayout(arms);
    const tex = createWoodOrMarbleTexture(theme);
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.disposables.push(tex);

    const themeColors: Record<BoardThemeId, { frame: number; deck: number; tile: number; trim: number }> = {
      walnut_gold: { frame: 0x452719, deck: 0xf4ede2, tile: 0xfaf7f2, trim: 0xd97706 },
      obsidian_marble: { frame: 0x16181e, deck: 0x222631, tile: 0x2c313f, trim: 0xf59e0b },
      jade_imperial: { frame: 0x064032, deck: 0xe6f4ef, tile: 0xf2faf7, trim: 0x34d399 },
      midnight_neon: { frame: 0x0f172a, deck: 0x172036, tile: 0x1e293b, trim: 0x38bdf8 },
    };
    const tc = themeColors[theme];

    const R = layout.boardRadius + 0.65;
    const baseHeight = 0.32;

    // 1. Primary Board Plinth (Square for 4-arm, Polygonal for 6/8-arm)
    if (arms === 4) {
      const plinthGeo = new THREE.BoxGeometry(R * 2, baseHeight, R * 2);
      const plinthMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.42,
        metalness: 0.15,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -baseHeight / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      this.boardGroup.add(plinth);

      // Brass/Gold trim frame
      const trimGeo = new THREE.BoxGeometry(R * 2 + 0.14, 0.1, R * 2 + 0.14);
      const trimMat = new THREE.MeshPhysicalMaterial({
        color: tc.trim,
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.6,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = -0.14;
      this.boardGroup.add(trim);

      // Inner recessed play slab
      const slabGeo = new THREE.BoxGeometry(R * 1.9, 0.04, R * 1.9);
      const slabMat = new THREE.MeshStandardMaterial({
        color: tc.deck,
        roughness: 0.55,
        metalness: 0.08,
      });
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.y = 0.02;
      slab.receiveShadow = true;
      this.boardGroup.add(slab);
    } else {
      const sides = arms;
      const plinthGeo = new THREE.CylinderGeometry(R + 0.35, R + 0.55, baseHeight, sides);
      plinthGeo.rotateY(Math.PI / sides);
      const plinthMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.4,
        metalness: 0.18,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -baseHeight / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      this.boardGroup.add(plinth);

      const trimGeo = new THREE.CylinderGeometry(R + 0.44, R + 0.48, 0.1, sides);
      trimGeo.rotateY(Math.PI / sides);
      const trimMat = new THREE.MeshPhysicalMaterial({
        color: tc.trim,
        metalness: 0.92,
        roughness: 0.18,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = -0.14;
      this.boardGroup.add(trim);

      const slabGeo = new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.04, sides);
      slabGeo.rotateY(Math.PI / sides);
      const slabMat = new THREE.MeshStandardMaterial({
        color: tc.deck,
        roughness: 0.52,
        metalness: 0.08,
      });
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.y = 0.02;
      slab.receiveShadow = true;
      this.boardGroup.add(slab);
    }

    // Star Texture for Safe Tiles
    const starTex = createStarTileTexture(
      '#' + tc.tile.toString(16).padStart(6, '0'),
      '#' + tc.trim.toString(16).padStart(6, '0')
    );
    starTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.disposables.push(starTex);

    // 2. Outer Track Tiles
    const ts = layout.tileSize;
    const tileGeo = new THREE.BoxGeometry(ts, 0.06, ts);
    const neutralTileMat = new THREE.MeshStandardMaterial({
      color: tc.tile,
      roughness: 0.48,
      metalness: 0.06,
    });
    const safeTileMat = new THREE.MeshStandardMaterial({
      map: starTex,
      roughness: 0.35,
      metalness: 0.15,
    });

    layout.outerTrack.forEach((coord) => {
      let mat = neutralTileMat;
      if (coord.startForArm !== undefined) {
        const pal = PLAYER_PALETTE[coord.startForArm % PLAYER_PALETTE.length];
        mat = new THREE.MeshStandardMaterial({
          color: pal.hex,
          roughness: 0.35,
          metalness: 0.15,
        });
      } else if (coord.isSafe) {
        mat = safeTileMat;
      }
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(coord.x, 0.055, coord.z);
      tile.receiveShadow = true;
      this.boardGroup.add(tile);
    });

    // 3. Home Stretches & Yard Pads
    for (let arm = 0; arm < arms; arm++) {
      const pal = PLAYER_PALETTE[arm % PLAYER_PALETTE.length];
      const stretchMat = new THREE.MeshStandardMaterial({
        color: pal.hex,
        roughness: 0.32,
        metalness: 0.18,
      });

      layout.homeStretches[arm].forEach((coord) => {
        const tile = new THREE.Mesh(tileGeo, stretchMat);
        tile.position.set(coord.x, 0.06, coord.z);
        tile.receiveShadow = true;
        this.boardGroup.add(tile);
      });

      // Yard Base Pad
      const slots = layout.yardSlots[arm];
      const cx = slots.reduce((s, p) => s + p.x, 0) / 4;
      const cz = slots.reduce((s, p) => s + p.z, 0) / 4;
      const padRadius = arms === 4 ? 1.85 : arms === 6 ? 1.05 : 0.92;
      const padGeo =
        arms === 4
          ? new THREE.BoxGeometry(padRadius * 2, 0.07, padRadius * 2)
          : new THREE.CylinderGeometry(padRadius * 1.15, padRadius * 1.22, 0.07, 6);
      const padMat = new THREE.MeshStandardMaterial({
        color: pal.darkHex,
        roughness: 0.42,
        metalness: 0.2,
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(cx, 0.055, cz);
      pad.receiveShadow = true;
      this.boardGroup.add(pad);

      // 4 Recessed Token Sockets inside Yard
      const sockGeo = new THREE.CylinderGeometry(ts * 0.42, ts * 0.42, 0.025, 24);
      const sockMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.25,
        metalness: 0.1,
      });
      slots.forEach((sc) => {
        const sock = new THREE.Mesh(sockGeo, sockMat);
        sock.position.set(sc.x, 0.095, sc.z);
        sock.receiveShadow = true;
        this.boardGroup.add(sock);
      });

      // Colored Home Goal Wedge
      const gCoord = layout.homeGoals[arm];
      const wedgeGeo = new THREE.CylinderGeometry(ts * 0.55, ts * 0.65, 0.08, arms === 4 ? 4 : 6);
      const wedge = new THREE.Mesh(wedgeGeo, stretchMat);
      wedge.position.set(gCoord.x, 0.075, gCoord.z);
      wedge.receiveShadow = true;
      this.boardGroup.add(wedge);
    }

    // 4. Central Royal Crown Medallion
    const centerGeo = new THREE.CylinderGeometry(0.65, 0.78, 0.12, arms === 4 ? 4 : arms);
    if (arms === 4) centerGeo.rotateY(Math.PI / 4);
    const centerMat = new THREE.MeshPhysicalMaterial({
      color: tc.trim,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.8,
    });
    const centerMesh = new THREE.Mesh(centerGeo, centerMat);
    centerMesh.position.y = 0.09;
    centerMesh.receiveShadow = true;
    this.boardGroup.add(centerMesh);

    this.diceBaseY = 0.54;
    this.diceGroup.position.set(0, this.diceBaseY, 0);
  }

  public rebuildDice(skin: DiceSkinId): void {
    this.currentDiceSkin = skin;
    this.clearGroup(this.diceGroup);

    const skinCfg: Record<
      DiceSkinId,
      { body: number; pip: number; rough: number; metal: number; trans: number }
    > = {
      ivory_classic: { body: 0xf5efe6, pip: 0x18181b, rough: 0.22, metal: 0.05, trans: 0 },
      obsidian_gold: { body: 0x18181b, pip: 0xf59e0b, rough: 0.3, metal: 0.5, trans: 0 },
      ruby_crystal: { body: 0xbe123c, pip: 0xfef3c7, rough: 0.1, metal: 0.1, trans: 0.7 },
      emerald_neon: { body: 0x059669, pip: 0xa7f3d0, rough: 0.16, metal: 0.2, trans: 0.35 },
    };
    const cfg = skinCfg[skin];

    const size = 0.68;
    const bodyGeo = new THREE.BoxGeometry(size, size, size);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: cfg.body,
      roughness: cfg.rough,
      metalness: cfg.metal,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      transmission: this.isSoftwareGl ? 0 : cfg.trans,
      transparent: cfg.trans > 0,
      opacity: this.isSoftwareGl && cfg.trans > 0 ? 0.82 : 1,
      ior: 1.55,
      thickness: 0.8,
    });
    const dieBody = new THREE.Mesh(bodyGeo, bodyMat);
    dieBody.castShadow = true;
    dieBody.receiveShadow = true;
    this.diceGroup.add(dieBody);

    // Metallic bevel frame edges
    const edges = new THREE.EdgesGeometry(bodyGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: skin === 'obsidian_gold' ? 0xf59e0b : 0xffffff,
      transparent: true,
      opacity: 0.35,
    });
    this.diceGroup.add(new THREE.LineSegments(edges, edgeMat));

    // Pips on all 6 faces (+Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4)
    const pipGeo = new THREE.SphereGeometry(0.068, 16, 12);
    const pipMat = new THREE.MeshStandardMaterial({
      color: cfg.pip,
      roughness: 0.2,
      metalness: 0.7,
    });

    const d = size * 0.5 + 0.005;
    const o = 0.17;
    const addFacePips = (
      normal: [number, number, number],
      uVec: [number, number, number],
      vVec: [number, number, number],
      coords: Array<[number, number]>
    ) => {
      for (const [u, v] of coords) {
        const pip = new THREE.Mesh(pipGeo, pipMat);
        pip.position.set(
          normal[0] * d + uVec[0] * u * o + vVec[0] * v * o,
          normal[1] * d + uVec[1] * u * o + vVec[1] * v * o,
          normal[2] * d + uVec[2] * u * o + vVec[2] * v * o
        );
        pip.scale.set(
          normal[0] ? 0.45 : 1,
          normal[1] ? 0.45 : 1,
          normal[2] ? 0.45 : 1
        );
        this.diceGroup.add(pip);
      }
    };

    // 1 (+Y)
    addFacePips([0, 1, 0], [1, 0, 0], [0, 0, 1], [[0, 0]]);
    // 6 (-Y)
    addFacePips([0, -1, 0], [1, 0, 0], [0, 0, 1], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]);
    // 2 (+Z)
    addFacePips([0, 0, 1], [1, 0, 0], [0, 1, 0], [[-1, -1], [1, 1]]);
    // 5 (-Z)
    addFacePips([0, 0, -1], [1, 0, 0], [0, 1, 0], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]);
    // 3 (+X)
    addFacePips([1, 0, 0], [0, 0, 1], [0, 1, 0], [[-1, -1], [0, 0], [1, 1]]);
    // 4 (-X)
    addFacePips([-1, 0, 0], [0, 0, 1], [0, 1, 0], [[-1, -1], [1, -1], [-1, 1], [1, 1]]);

    // Clickable invisible proxy
    const proxyGeo = new THREE.BoxGeometry(1.15, 1.15, 1.15);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.diceProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.diceProxy.layers.set(1);
    this.diceProxy.userData = { kind: 'dice' };
    this.diceGroup.add(this.diceProxy);
  }

  private createTokenGroup(colorHex: string, style: TokenStyleId): { group: THREE.Group; ring: THREE.Mesh; proxy: THREE.Mesh } {
    const group = new THREE.Group();

    // 1. Contact Shadow Disc (grounded at y = 0.004)
    const shadowGeo = new THREE.CircleGeometry(0.24, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.004;
    group.add(shadow);

    // 2. Sculpted Body (LatheGeometry or Prism depending on style)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: style === 'crystal_crown' ? 0.12 : 0.28,
      metalness: style === 'cyber_prism' ? 0.65 : 0.15,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });

    if (style === 'cyber_prism') {
      const hexGeo = new THREE.CylinderGeometry(0.11, 0.21, 0.44, 6);
      const body = new THREE.Mesh(hexGeo, bodyMat);
      body.position.y = 0.22;
      body.castShadow = true;
      group.add(body);
    } else {
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.21, 0),
        new THREE.Vector2(0.22, 0.06),
        new THREE.Vector2(0.15, 0.13),
        new THREE.Vector2(0.1, 0.3),
        new THREE.Vector2(0.14, 0.36),
        new THREE.Vector2(0.08, 0.42),
        new THREE.Vector2(0, 0.44),
      ];
      const latheGeo = new THREE.LatheGeometry(pts, 28);
      const body = new THREE.Mesh(latheGeo, bodyMat);
      body.castShadow = true;
      group.add(body);
    }

    // 3. Anisotropic Brushed Metallic Collar
    const collarGeo = new THREE.TorusGeometry(0.145, 0.025, 12, 28);
    collarGeo.rotateX(Math.PI / 2);
    const collarMat = new THREE.MeshPhysicalMaterial({
      color: style === 'golden_knight' ? 0xfbbf24 : 0xf1f5f9,
      metalness: 0.94,
      roughness: 0.16,
      anisotropy: 0.75,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.y = 0.12;
    group.add(collar);

    // 4. Finial Crown / Gem
    const finialGeo =
      style === 'crystal_crown' || style === 'golden_knight'
        ? new THREE.OctahedronGeometry(0.11, 0)
        : new THREE.SphereGeometry(0.11, 20, 16);
    const finialMat = new THREE.MeshPhysicalMaterial({
      color: style === 'golden_knight' ? 0xfde047 : colorHex,
      roughness: 0.1,
      metalness: style === 'golden_knight' ? 0.9 : 0.2,
      clearcoat: 1,
    });
    const finial = new THREE.Mesh(finialGeo, finialMat);
    finial.position.y = 0.49;
    finial.castShadow = true;
    group.add(finial);

    // 5. Legal Move Highlight Aura Ring
    const ringGeo = new THREE.RingGeometry(0.24, 0.31, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.02;
    ring.visible = false;
    group.add(ring);

    // 6. Raycast Proxy
    const proxyGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.65, 12);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const proxy = new THREE.Mesh(proxyGeo, proxyMat);
    proxy.position.y = 0.32;
    proxy.layers.set(1);
    group.add(proxy);

    return { group, ring, proxy };
  }

  public syncMatchState(state: LudoMatchState | null, tokenStyle: TokenStyleId, boardTheme: BoardThemeId, diceSkin: DiceSkinId): void {
    this.isIdleShowcase = state === null;

    if (!state) {
      if (this.currentBoardTheme !== boardTheme || this.currentArms !== 4) {
        this.rebuildBoard(4, boardTheme);
      }
      if (this.currentDiceSkin !== diceSkin) {
        this.rebuildDice(diceSkin);
      }
      this.syncShowcaseTokens(tokenStyle);
      this.latestState = null;
      return;
    }

    const needBoardRebuild = state.arms !== this.currentArms || boardTheme !== this.currentBoardTheme;
    if (needBoardRebuild) {
      this.rebuildBoard(state.arms, boardTheme);
    }
    if (diceSkin !== this.currentDiceSkin) {
      this.rebuildDice(diceSkin);
    }

    const needTokensRebuild =
      tokenStyle !== this.currentTokenStyle ||
      this.tokenVisuals.size !== state.players.length * 4 ||
      needBoardRebuild ||
      this.latestState?.matchId !== state.matchId;

    const layout = getBoardLayout(state.arms);

    if (needTokensRebuild) {
      this.currentTokenStyle = tokenStyle;
      this.clearGroup(this.tokensGroup);
      this.tokenVisuals.clear();
      this.clickableMeshes = [this.diceProxy];

      for (const player of state.players) {
        for (const tok of player.tokens) {
          const key = `${player.seat}:${tok.id}`;
          const { group, ring, proxy } = this.createTokenGroup(player.colorHex, tokenStyle);
          proxy.userData = { kind: 'token', seat: player.seat, tokenId: tok.id };
          this.clickableMeshes.push(proxy);

          const coord = getTokenWorldCoord(layout, player.armIndex, tok.id, tok.progress);
          group.position.set(coord.x, 0.095, coord.z);
          this.tokensGroup.add(group);

          this.tokenVisuals.set(key, {
            seat: player.seat,
            armIndex: player.armIndex,
            tokenId: tok.id,
            group,
            ring,
            proxy,
            currentProgress: tok.progress,
            waypoints: [],
            segmentProgress: 0,
            isAnimating: false,
          });
        }
      }
    } else {
      // Animate changed token positions smoothly along path waypoints!
      for (const player of state.players) {
        for (const tok of player.tokens) {
          const key = `${player.seat}:${tok.id}`;
          const vis = this.tokenVisuals.get(key);
          if (!vis) continue;

          if (vis.currentProgress !== tok.progress) {
            const waypoints: THREE.Vector3[] = [];
            if (vis.currentProgress === -1 && tok.progress === 0) {
              const dest = getTokenWorldCoord(layout, player.armIndex, tok.id, 0);
              waypoints.push(vis.group.position.clone(), new THREE.Vector3(dest.x, 0.095, dest.z));
            } else if (tok.progress === -1) {
              // Captured back to yard
              const dest = getTokenWorldCoord(layout, player.armIndex, tok.id, -1);
              this.spawnBurst(vis.group.position.x, 0.25, vis.group.position.z, player.colorHex, 26);
              waypoints.push(vis.group.position.clone(), new THREE.Vector3(dest.x, 0.095, dest.z));
            } else {
              // Step-by-step hop along each tile!
              waypoints.push(vis.group.position.clone());
              for (let p = vis.currentProgress + 1; p <= tok.progress; p++) {
                const c = getTokenWorldCoord(layout, player.armIndex, tok.id, p);
                waypoints.push(new THREE.Vector3(c.x, 0.095, c.z));
              }
            }
            vis.waypoints = waypoints;
            vis.segmentProgress = 0;
            vis.isAnimating = true;
            vis.currentProgress = tok.progress;
          }
        }
      }
    }

    // Trigger dice animation or events
    if (state.lastEvent && state.lastEvent.ts !== this.lastProcessedEventTs) {
      this.lastProcessedEventTs = state.lastEvent.ts;
      if (state.lastEvent.diceValue && (state.lastEvent.type === 'roll' || state.lastEvent.type === 'skip')) {
        this.triggerDiceRollAnimation(state.lastEvent.diceValue);
      }
      if (state.lastEvent.type === 'home' && state.lastEvent.seat !== undefined) {
        const p = state.players[state.lastEvent.seat];
        const goal = layout.homeGoals[p.armIndex];
        this.spawnBurst(goal.x, 0.4, goal.z, p.colorHex, 28);
      }
      if (state.lastEvent.type === 'win') {
        this.spawnVictoryConfetti();
      }
    }

    // Update legal token highlight rings
    for (const vis of this.tokenVisuals.values()) {
      const isLegal =
        state.phase === 'await_move' &&
        vis.seat === state.currentTurnSeat &&
        state.legalTokenIds.includes(vis.tokenId);
      vis.ring.visible = isLegal;
    }

    this.latestState = state;
  }

  private syncShowcaseTokens(tokenStyle: TokenStyleId): void {
    const layout = getBoardLayout(4);
    if (this.tokenVisuals.size === 16 && this.currentTokenStyle === tokenStyle) return;

    this.currentTokenStyle = tokenStyle;
    this.clearGroup(this.tokensGroup);
    this.tokenVisuals.clear();
    this.clickableMeshes = [this.diceProxy];

    for (let arm = 0; arm < 4; arm++) {
      const pal = PLAYER_PALETTE[arm];
      for (let tid = 0; tid < 4; tid++) {
        const prog = tid === 0 ? arm * 3 + 2 : -1;
        const coord = getTokenWorldCoord(layout, arm, tid, prog);
        const { group, ring, proxy } = this.createTokenGroup(pal.hex, tokenStyle);
        group.position.set(coord.x, 0.095, coord.z);
        this.tokensGroup.add(group);
        this.tokenVisuals.set(`showcase:${arm}:${tid}`, {
          seat: arm,
          armIndex: arm,
          tokenId: tid,
          group,
          ring,
          proxy,
          currentProgress: prog,
          waypoints: [],
          segmentProgress: 0,
          isAnimating: false,
        });
      }
    }
  }

  public triggerDiceRollAnimation(resultValue: number): void {
    this.diceRolling = true;
    this.diceRollElapsed = 0;
    this.diceStartQuat.copy(this.diceGroup.quaternion);
    this.diceTargetQuat.copy(createDiceFaceRotation(resultValue));
  }

  public setCameraPreset(preset: CameraPreset): void {
    const scale = this.currentArms === 8 ? 1.2 : this.currentArms === 6 ? 1.1 : 1;
    if (preset === 'top') {
      this.cameraTargetPos.set(0, 15.5 * scale, 0.8);
    } else if (preset === 'hero') {
      this.cameraTargetPos.set(7.5 * scale, 7.2 * scale, 10.5 * scale);
    } else {
      this.cameraTargetPos.set(0, 12.2 * scale, 10.2 * scale);
    }
    this.cameraLookTarget.set(0, 0, 0);
    this.cameraTransitioning = true;
  }

  public applyVisualSettings(themeMode: ThemeMode, graphics: GraphicsQuality): void {
    this.currentThemeMode = themeMode;
    this.currentGraphics = graphics;

    const bgHex = themeMode === 'dark' ? 0x0b0e14 : 0xe9e4dc;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.02);

    this.hemiLight.intensity = themeMode === 'dark' ? 0.72 : 1.05;
    this.keyLight.intensity = themeMode === 'dark' ? 1.85 : 2.1;

    if (!this.isSoftwareGl) {
      const pr = graphics === 'high' ? 2 : graphics === 'medium' ? 1.5 : 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, pr));
      this.renderer.shadowMap.enabled = graphics !== 'low';
      this.keyLight.castShadow = graphics !== 'low';
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return; // Dragged camera

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.layers.set(1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);

      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data.kind === 'dice') {
          this.callbacks.onDiceClick?.();
        } else if (data.kind === 'token') {
          this.callbacks.onTokenClick?.(data.seat, data.tokenId);
        }
      }
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    this.disposables.push({
      dispose: () => {
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Gentle idle showcase rotation on Title Screen
    if (this.isIdleShowcase) {
      this.boardGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.12;
      this.tokensGroup.rotation.y = this.boardGroup.rotation.y;
    } else {
      this.boardGroup.rotation.y = THREE.MathUtils.damp(this.boardGroup.rotation.y, 0, 8, dt);
      this.tokensGroup.rotation.y = this.boardGroup.rotation.y;
    }

    // Smooth camera preset damping
    if (this.cameraTransitioning) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraTargetPos.x, 5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraTargetPos.y, 5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraTargetPos.z, 5, dt);
      this.controls.target.lerp(this.cameraLookTarget, 1 - Math.exp(-5 * dt));
      if (this.camera.position.distanceTo(this.cameraTargetPos) < 0.04) {
        this.cameraTransitioning = false;
      }
    }

    // Dice tumble animation
    if (this.diceRolling) {
      this.diceRollElapsed += dt;
      const dur = 0.58;
      const p = Math.min(1, this.diceRollElapsed / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      // Parabolic bounce
      this.diceGroup.position.y = this.diceBaseY + Math.sin(p * Math.PI) * 1.65;
      // Extra full spins + slerp to target face
      const spin = (1 - ease) * Math.PI * 4;
      _quat.setFromEuler(new THREE.Euler(spin, spin * 0.7, spin * 0.4));
      this.diceGroup.quaternion.copy(this.diceTargetQuat).multiply(_quat);
      if (p >= 1) {
        this.diceRolling = false;
        this.diceGroup.position.y = this.diceBaseY;
        this.diceGroup.quaternion.copy(this.diceTargetQuat);
      }
    } else {
      // Subtle hover float when awaiting player roll
      const awaitRoll = this.latestState?.phase === 'await_roll';
      const targetY = this.diceBaseY + (awaitRoll ? Math.sin(elapsed * 3.5) * 0.08 + 0.08 : 0);
      this.diceGroup.position.y = THREE.MathUtils.damp(this.diceGroup.position.y, targetY, 8, dt);
    }

    // Animate tokens along waypoints with parabolic hop
    for (const vis of this.tokenVisuals.values()) {
      if (vis.isAnimating && vis.waypoints.length >= 2) {
        const speed = vis.waypoints.length > 4 ? 7.5 : 5.2;
        vis.segmentProgress += dt * speed;
        if (vis.segmentProgress >= 1) {
          vis.waypoints.shift();
          vis.segmentProgress = 0;
          if (vis.waypoints.length < 2) {
            vis.isAnimating = false;
            vis.group.position.copy(vis.waypoints[0]);
            vis.group.scale.set(1, 1, 1);
            continue;
          }
        }
        const a = vis.waypoints[0];
        const b = vis.waypoints[1];
        const t = vis.segmentProgress;
        vis.group.position.lerpVectors(a, b, t);
        const hop = Math.sin(t * Math.PI) * 0.42;
        vis.group.position.y = 0.095 + hop;
        // Subtle squash & stretch
        const sy = 1 + Math.sin(t * Math.PI) * 0.16;
        const sxz = 1 / Math.sqrt(sy);
        vis.group.scale.set(sxz, sy, sxz);
      } else if (vis.ring.visible) {
        // Gentle pulse on selectable legal tokens
        vis.group.position.y = 0.095 + Math.abs(Math.sin(elapsed * 4.2)) * 0.14;
        vis.ring.rotation.z = elapsed * 1.5;
      } else {
        vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, 0.095, 10, dt);
      }
    }

    // Update particles
    let particleDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      particleDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= 9.8 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.scale * (1 - p.life / p.maxLife);
      _vec3.set(s, s, s);
      _vec3b.set(p.life * 6, p.life * 4, 0);
      _quat.setFromEuler(new THREE.Euler(_vec3b.x, _vec3b.y, 0));
      _mat4.compose(p.pos, _quat, _vec3);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (particleDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Drift ambient dust
    if (this.ambientDust) {
      this.ambientDust.rotation.y = elapsed * 0.03;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.disposables.forEach((d) => d.dispose());
    this.controls.dispose();
    this.clearGroup(this.boardGroup);
    this.clearGroup(this.tokensGroup);
    this.clearGroup(this.diceGroup);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
