// Scene orchestration: owns the renderer, every visual layer, and per-frame updates.
import { describeArchitecture, type Material } from './gfx/architecture';
import {
  AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Quaternion, RingGeometry, Scene, TorusGeometry, Vector3,
  WebGPURenderer, type Vector4,
} from 'three/webgpu';
import { dot, exp, float, length, mx_fractal_noise_float, normalWorld, normalize, positionLocal, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Grid } from '../sim/world';
import { nearestCell } from '../sim/world';
import type { CellSnapshot, NationInfo, WorldStats, SettlementInfo } from '../shared/protocol';
import { hashSeed } from '../sim/rng';
import { PlanetMesh } from './planet';
import { loadFirst } from './gfx/models';
import { PLANT_MODELS, PROP_MODELS } from './gfx/assetroles';
import { Props, type Prop } from './gfx/props';
import type { Form } from './gfx/plantmesh';

const tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3();
/** How far out the comet hangs: beyond the moon, inside the far edge of what is drawn. */
const COMET_AT = 8;
export interface SkyThing { id: string; at: Vector3; r: number; how?: 'far' | 'flat' | 'card' }
/** How far under the surface a diving camera's footing is, at most (km). */
const DIVE_KM = 0.55;
import { OceanSurface } from './gfx/ocean';
import { faceDirection } from './gfx/cubebake';
import { setCloudShadow } from './clouds';
import { VolumetricClouds } from './gfx/volclouds';
import { createAtmosphere, createMoon, createSky } from './atmosphere';
import { createDustDisc, ParticleSystem } from './effects';
import { OrbitCamera } from './camera';
import { PostFX } from './postfx';
import { Flora } from './gfx/flora';
import { CreatureLayer, type Individual } from './creatures';
import { Rivers } from './rivers';
import { AuroraVolume, uAurora, uMagneticPole } from './gfx/aurora';
import { PG } from '../sim/genetics';
import { CLOUD_TOP } from './gfx/volclouds';
import { applyLook, uLook, worldLook, type WorldLook } from './gfx/look';
import { PlanetData } from './gfx/planetdata';
import { ErosionBake } from './gfx/erosion';
import { dumpUniforms, guardUniforms, summariseCells } from './diagnose';
import { MoonBreak } from './gfx/moonbreak';
import { TerrainSurface } from './gfx/terrain';
import { GroundSampler } from './gfx/ground';
import { RiverMap } from './gfx/rivermap';
import { Precipitation } from './gfx/weather';
import { orbitAt, Satellites } from './gfx/satellites';
import { ERAS } from '../sim/history/eras';
import { MachineCities } from './gfx/machinecities';
import { Traffic } from './gfx/traffic';
import { Visitors, type VisitKind } from './gfx/visitors';
import { SKY_AT, SkyWorks, type SkyBody } from './gfx/skyworks';
import { FarSky, WORLDS_AT } from './gfx/farsky';
import type { FarWorks } from '../sim/future';
import { Towns } from './gfx/buildings';
import { Tornadoes, type Twister } from './gfx/tornado';
import { Caves, buildRibcage } from './gfx/landmarks';
import { uMoonBody, uMoonBody2 } from './gfx/eclipse';
import { MOON_RADIUS, wildScale } from './common';
import { CivMap, uNightMap } from './gfx/civmap';
import { ArmyMarches, TradeRoutes, type Route } from './gfx/routes';
import type { Nation } from './gfx/nations';
import { hashSeed as seedHash } from '../sim/rng';
import type { HerdSnapshot, PlantInfo, SpeciesInfo } from '../shared/protocol';
import { EXAG, MOON_DISTANCE, uWaterFog, uYouth, uBolts, uFlash, uRing, uSun2, uSun2Dir, uUnderwater, uGradeTint, uHazeAmount, uHazeTint, uMoonDir, uMoonLight, uTideKm, uSeaKm, uSkyAngle, uSunDir, uTime, uOceanFill, uOverlay, uAtmo, uImpact, uMark, uMarkBloom, uWave, uPlumes, uPlumeWind, uFog, uRainbow, uShimmer, uHatch, uFungal, uFossil } from './common';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

const GRADE_NEUTRAL = new Vector3(1, 1, 1);
const GRADE_WARM = new Vector3(1.08, 0.99, 0.86);
const GRADE_COLD = new Vector3(0.88, 0.97, 1.1);
const GRADE_SICK = new Vector3(1.0, 0.95, 0.7);
const HAZE_BLUE = new Vector3(0.42, 0.62, 1.0);
const HAZE_SICK = new Vector3(0.75, 0.62, 0.38);

export type Preset = 'low' | 'medium' | 'high' | 'ultra';

/** What each quality preset turns on. Ultra may need a strong desktop GPU; Low is for phones. */
// Costs set from a real GPU (docs/GPU_REVIEW.md, Apple M3 Pro at 1600x913 on a 2x display). As first written,
// only Low held its settings: High ran at about 20 fps at a pixel ratio of 2 with 22 cloud steps (the cloud march
// alone was over half the frame, and the rest alone missed 50 fps at that resolution), and Ultra at 12. High now
// asks for 1.5 and 18 steps, Medium 1.25 and 12, Ultra 2 and 32; the step-downs in main.ts take it from there.
export const PRESETS: Record<Preset, {
  ratio: number; dataSize: number; erosionSize: number; erosionIterations: number; oceanResolution: number; fftEvery: number;
  cloudSteps: number; cloudLight: number; cloudDetail: number; cloudNoise: number;
  /** Share of the screen resolution the clouds are marched at. */
  cloudScale: number; imposter: number; lod: number; auroraSteps: number; shadowSteps: number; maxLevel: number; lineSize: number;
  plants: number; models: number; grass: number; creatures: number; rain: number; taa: boolean; ao: boolean; bloom: boolean; fringe: boolean;
}> = {
  low: { ratio: 1, cloudScale: 0.4, imposter: 160, lod: 0.02, dataSize: 128, erosionSize: 256, erosionIterations: 160, oceanResolution: 64, fftEvery: 2, cloudSteps: 8, cloudLight: 2, cloudDetail: 0, cloudNoise: 32, auroraSteps: 12, shadowSteps: 3, maxLevel: 9, lineSize: 256, plants: 4000, models: 200, grass: 0, creatures: 600, rain: 1500, taa: false, ao: false, bloom: false, fringe: false },
  medium: { ratio: 1.25, cloudScale: 0.5, imposter: 224, lod: 0.028, dataSize: 192, erosionSize: 384, erosionIterations: 240, oceanResolution: 128, fftEvery: 1, cloudSteps: 12, cloudLight: 3, cloudDetail: 1, cloudNoise: 48, auroraSteps: 18, shadowSteps: 6, maxLevel: 10, lineSize: 512, plants: 15000, models: 600, grass: 2000, creatures: 3000, rain: 3000, taa: false, ao: false, bloom: true, fringe: false },
  high: { ratio: 1.25, cloudScale: 0.5, imposter: 352, lod: 0.042, dataSize: 256, erosionSize: 512, erosionIterations: 320, oceanResolution: 256, fftEvery: 1, cloudSteps: 14, cloudLight: 4, cloudDetail: 1, cloudNoise: 64, auroraSteps: 28, shadowSteps: 8, maxLevel: 11, lineSize: 512, plants: 40000, models: 1600, grass: 6000, creatures: 5000, rain: 6000, taa: true, ao: true, bloom: true, fringe: true },
  ultra: { ratio: 1.5, cloudScale: 0.75, imposter: 480, lod: 0.055, dataSize: 384, erosionSize: 768, erosionIterations: 400, oceanResolution: 512, fftEvery: 1, cloudSteps: 32, cloudLight: 5, cloudDetail: 1, cloudNoise: 64, auroraSteps: 40, shadowSteps: 12, maxLevel: 12, lineSize: 1024, plants: 60000, models: 2600, grass: 10000, creatures: 5000, rain: 10000, taa: true, ao: true, bloom: true, fringe: true },
};

export class GenesisScene {
  readonly renderer: WebGPURenderer;
  readonly scene = new Scene();
  readonly cam: OrbitCamera;
  readonly post: PostFX;
  readonly sky: Mesh;
  readonly atmosphere: Mesh;
  readonly moon: Mesh;
  readonly disc: Mesh;
  planet?: PlanetMesh;
  ocean?: OceanSurface;
  oceanResolution = 256;
  clouds?: VolumetricClouds;
  cloudNoiseSize = 64;
  cloudLightSteps = 4;
  vegetation?: Flora;
  /** Camps, fields, boats at anchor, rocks: made models standing about the world (the asset pass). */
  props?: Props;
  private propsAsked = false;
  creatures?: CreatureLayer;
  rivers?: Rivers;
  data?: PlanetData;
  erosion?: ErosionBake;
  terrain?: TerrainSurface;
  ground?: GroundSampler;
  riverMap?: RiverMap;
  civ?: CivMap;
  aurora?: AuroraVolume;
  weather?: Precipitation;
  satellites?: Satellites;
  /** The other worlds of the system, the dark world passing, the collectors round the star, the wreckage in orbit. */
  skyworks?: SkyWorks;
  readonly farSky = new FarSky();
  towns?: Towns;
  tornadoes?: Tornadoes;
  caves?: Caves;
  buildingBudget = 4000;
  riverSize = 512;
  shadowSteps = 8;
  /** Most real plant models and grass tufts drawn near the camera. */
  plantModels = 1600;
  imposterTile = 192;
  grassBudget = 6000;
  rainDrops = 6000;
  /** Resolution of the baked planet maps per cube face, and of the erosion bake. Set before setGrid. */
  dataSize = 256;
  erosionSize = 512;
  erosionIterations = 320;
  private plantsForBake = new Map<number, PlantInfo>();
  particles?: ParticleSystem;
  private moon2?: Mesh;
  /** Third and fourth moons, for worlds born with them or given them (src/sim/moons.ts). */
  private moon3?: Mesh;
  private moon4?: Mesh;
  /** Which of the sim's moons (by id) each drawn moon is: the first, at the far path, then moon2, moon3, moon4. */
  private moonSlots: (number | null)[] = [null, null, null, null];
  private moonBreak?: MoonBreak;
  /** The start year of the last breakup seen, so each is played once; and whether any stats have come yet. */
  private breakSeen = Number.NaN;
  private skySeen = false;
  private skyRing = 0;
  private ringDraw = 0;
  private readonly uRingAmt = uniform(0);
  private ringMesh?: Mesh;
  private monolithMesh?: InstancedMesh;
  /** A comet in the sky (expansion E47): shown for a while after the chronicle reports one. */
  private cometMesh?: Mesh;
  private readonly uComet = uniform(0);
  private cometFrom = -1e9;
  private cometFor = 0;
  private readonly cometDir = new Vector3(0.35, 0.45, 0.82).normalize();
  private boneMesh?: InstancedMesh;
  private oldTree?: Mesh;
  private boneCells: number[] = [];
  showFossils = false;
  /** Postcard mode: slow cinematic camera with depth of field. */
  cinematic = false;
  /** Let the camera dive below the sea surface. */
  underwater = false;
  /** Look out through the eyes of the followed creature. */
  firstPerson = false;
  moons = 1;
  erosionPerFrame = 6;
  /** Cells under storms, where lightning may flash. */
  stormCells: number[] = [];
  private solar = 1;
  private boltTimer = 0;
  private boltEcho = -1;
  creatureBudget = 5000;
  /** Key of the individual the camera follows, or null. */
  following: number | null = null;
  /** Instance budget for plants (lower on mobile). */
  plantBudget = 60000;
  grid?: Grid;
  backend = 'webgl2';
  time = 0;
  /** Visual day angle; one cosmetic day lasts DAY_SECONDS at any sim speed. */
  dayAngle = 0.8;
  moonAngle = 2.2;
  /** Sun declination (radians) for seasons. */
  declination = 0;
  private seasonSun = 0;
  tilt = 0.4;
  daySpeed = 1;
  /** Era grade targets: -1 ice age .. +1 greenhouse, plus impact-winter haze 0..1. */
  eraWarmth = 0;
  eraHaze = 0;
  eraHazeTarget = 0;
  /** Seconds left of a veil of dust in the high air. */
  veil = 0;
  private lastCell = 0;
  private tmpFocus = new Vector3();
  private lastElevation?: Float32Array;
  moonDistance = MOON_DISTANCE;
  fpsAvg = 60;
  private tether?: Mesh;
  private orbitalRing?: Mesh;
  private starSwell = 1;
  private starBase?: { size: number; color: Vector3 };
  private starTmp = new Vector3();
  flashLevel = 0;
  private flashHold = 0;
  private flashFade = 2.2;
  /** When false the opening sequence owns the flash uniform. */
  ownsFlash = false;

  constructor(readonly canvas: HTMLCanvasElement, forceWebGL = false) {
    this.renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL, powerPreference: 'high-performance' });
    this.cam = new OrbitCamera(canvas.clientWidth / Math.max(1, canvas.clientHeight));
    this.sky = createSky();
    this.atmosphere = createAtmosphere();
    this.moon = createMoon(1234);
    this.disc = createDustDisc();
    this.disc.visible = false;
    this.scene.add(this.sky, this.atmosphere, this.moon, this.disc);
    this.post = new PostFX(this.renderer, this.scene, this.cam.camera);
    this.cam.groundRadius = (x, y, z) => this.surfaceRadius(x, y, z);
  }

  /** Milliseconds spent this frame on things drawn for the first time. */
  private newWork = 0;

  async init(): Promise<void> {
    await this.renderer.init();
    const backend = (this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend;
    this.backend = backend ? 'webgpu' : 'webgl2';
    // What stands in the world is drawn once its shader is ready, and the page does not wait for it: built while the page
    // waited, they froze a first visit for eighteen seconds. (Pictures made once, for later use, still wait for theirs.)
    if (backend) {
      const b = this.renderer.backend as unknown as { createRenderPipeline(o: { scene: unknown }, promises: Promise<unknown>[] | null): void };
      const make = b.createRenderPipeline.bind(b);
      b.createRenderPipeline = (o, promises) => make(o, promises ?? (o.scene === this.scene ? [] : null));
    }
    // A thing drawn for the first time has its shader written first, which takes milliseconds: a few of them a frame, and
    // the rest the frame after. (The whole world in one frame was a freeze of three seconds.)
    const met = new WeakMap<object, WeakSet<object>>();
    // (set on the renderer itself: `setRenderObjectFunction` is put aside while a pass draws the scene)
    const drawObject = this.renderer.renderObject.bind(this.renderer);
    this.renderer.renderObject = (object, scene, camera, geometry, material, group, lights, clipping, passId) => {
      // (nothing to draw: the towns, herds and forests that are not here yet were prepared all the same, every one of them)
      if ((object as { count?: number }).count === 0) return;
      const draw = (): void => drawObject(object, scene, camera, geometry, material, group, lights, clipping, passId);
      if (scene !== this.scene || met.get(object)?.has(material)) return draw();
      if (this.newWork > 10) return;
      const t = performance.now();
      draw();
      this.newWork += performance.now() - t;
      if (!met.has(object)) met.set(object, new WeakSet());
      met.get(object)!.add(material);
    };
    this.resize();
  }

  /** Set false (`&noassets` in the address) to draw everything from the game's own generated shapes, as before the asset pass. */
  useAssets = true;
  /** For checks: draw a form of plant from a given file (`&plantmodel=broadleaf:path/to.glb`). */
  plantModelOverride: Record<string, string> = {};

  /** Fetch the made models for plants and hand each to the plant layer as it arrives. A form with no file keeps its generated shape. */
  private async loadPlantModels(): Promise<void> {
    if (!this.useAssets || !this.vegetation) return;
    const forms = new Set<string>([...Object.keys(PLANT_MODELS), ...Object.keys(this.plantModelOverride)]);
    for (const form of forms) {
      const over = this.plantModelOverride[form];
      // the first candidate that is there, with what it says about its own colours
      for (const spec of over ? [{ file: over }] : PLANT_MODELS[form as Form] ?? []) {
        const model = await loadFirst([spec.file], !!over);
        if (model) { this.vegetation.useModel(form as Form, model, spec); break; }
      }
    }
  }

  /** Fetch the made models for the things that stand about (camps, fields, boats, rocks); each is drawn once its model is here. */
  private async loadPropModels(): Promise<void> {
    if (!this.useAssets || !this.props) return;
    // all at once: each is small, and one after another they took many seconds to appear
    await Promise.all((Object.keys(PROP_MODELS) as Prop[]).map(async (kind) => {
      const model = await loadFirst(PROP_MODELS[kind]);
      if (model) this.props?.add(kind, model);
    }));
  }

  /**
   * The eye height of a visitor standing on the ground (0 when not): things right at the eye are left out of the
   * picture only within a part of that height, not within the reach used from the air.
   */
  setAfoot(eye: number): void { this.afootEye = eye; }
  private afootEye = 0;

  /** What the worker reports of the star system and of what a late people has put in the sky. */
  setSkyWorks(homeAu: number, bodies: (SkyBody & { guest?: boolean; broken?: boolean })[], linked: boolean, shade: number, debris: number, closed: boolean, far?: FarWorks): void {
    this.skyBodies = bodies;
    // (worlds that came from elsewhere, and what is left of a broken one, are near enough to be drawn as themselves)
    this.skyworks?.setSystem(homeAu, bodies.filter((b) => !b.guest && !b.broken), linked);
    if (far) this.farSky.set(far, bodies.filter((b) => b.guest), bodies.some((b) => b.broken));
    this.skyworks?.setWorks(shade, debris, closed);
  }

  /** A dark world crosses the sky over the place being looked at. */
  /** A ship from another world over the town at this cell, for so many seconds. */
  showVisitors(cell: number, kind: VisitKind, seconds = 80): void {
    const g = this.grid?.pos;
    if (!g || cell < 0) return;
    const d = new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!);
    this.visitors?.show(kind, d, this.surfaceRadius(d.x, d.y, d.z), seconds, this.time);
  }
  private traffic?: Traffic;
  machineCities?: MachineCities;
  private townCells: number[] = [];

  /** Whether the view is under the surface of the sea. */
  get submerged(): boolean { return uUnderwater.value > 0; }

  /** The kinds of animal within this far of what is being looked at (radians), up to eight. */
  kindsNear(reach: number): number[] {
    const f = this.cam.focusDir(this.tmpFocus), c = Math.cos(reach), kinds = new Set<number>();
    for (const i of this.creatures?.individuals ?? []) if (kinds.size < 8 && i.pos.dot(f) > c * i.pos.length()) kinds.add(i.species);
    return [...kinds];
  }

  /** How many cities the machines have built for themselves. */
  setMachineCities(count: number): void { this.machineCities?.set(count, this.lastCells, this.townCells); }
  private visitors?: Visitors;

  /** A battle between fleets, or a world being broken, is played out in seconds whatever the speed of the years. */
  showFar(what: 'battle' | 'break'): void {
    const c = this.cam.camera, e = c.matrixWorld.elements, right = new Vector3(e[0]!, e[1]!, e[2]!), up = new Vector3(e[4]!, e[5]!, e[6]!);
    if (what === 'battle') this.farSky.fight(50, c.position, right, up, this.time);
    else this.farSky.breakWorld(c.position, new Vector3(-e[8]!, -e[9]!, -e[10]!), right, up, this.time);
  }

  showRogue(seconds: number): void {
    const e = this.cam.camera.matrixWorld.elements;
    this.skyworks?.showRogue(seconds, new Vector3(-e[8]!, -e[9]!, -e[10]!), new Vector3(e[0]!, e[1]!, e[2]!), new Vector3(e[4]!, e[5]!, e[6]!), this.time);
  }

  private skyBodies: (SkyBody & { guest?: boolean; broken?: boolean })[] = [];
  /** What the camera is turned to in the sky ('' for the planet), and where it was before. */
  private skyLook = '';
  private skyFrom: [number, number, number] = [0, 0, 1.6];

  /**
   * Everything that hangs in the sky now: what it is (src/ui/skycard.tsx tells its story), where, and how large.
   * `how`: 'far' is seen from home only, 'flat' is drawn facing home, 'card' has nothing more to see from near.
   */
  skyThings(): SkyThing[] {
    const out: SkyThing[] = [], far = this.farSky, works = this.skyworks, add = (id: string, at: Vector3, r: number, how?: SkyThing['how']) => out.push({ id, at: at.clone(), r, how });
    add('star', tmpA.copy(uSunDir.value as Vector3).multiplyScalar(60), 1.8, 'far');
    if (uSun2.value > 0) add('sun2', tmpA.copy(uSun2Dir.value as Vector3).multiplyScalar(60), 1.5, 'far');
    [this.moon, this.moon2, this.moon3, this.moon4].forEach((m, k) => { if (m?.visible) add(`moon:${this.moonSlots[k] ?? k}`, m.position, MOON_RADIUS * m.scale.x); });
    let points = 0, guests = 0;
    this.skyBodies.forEach((b, i) => {
      if (b.broken) add(`body:${i}`, tmpA.copy(far.ruinAt).multiplyScalar(WORLDS_AT), 0.6);
      else if (b.guest) { const w = far.worlds[guests++]; if (w?.visible) add(`body:${i}`, w.position, w.scale.x); }
      else if (works && points < works.shown) add(`body:${i}`, works.place(points++), 0.3);
    });
    if (this.cometMesh?.visible) add('comet', tmpA.copy(this.cometDir).multiplyScalar(COMET_AT), 0.5, 'flat');
    if (works?.roguePassing) add('rogue', works.darkWorld.position, works.darkWorld.scale.x);
    far.moons.forEach((m, i) => { if (m.visible) add(`made:${i}`, m.position, 0.11 + 0.03 * i); });
    if (far.war?.visible) add('war', far.war.position, 0.26);
    if (far.gate?.visible) add('gate', far.gate.position, 0.36);
    if (far.fleet?.visible) for (let s = 0; s < far.fleet.count; s += 9) add(`fleet:${s}`, orbitAt(far.fleet, s, this.time), 0.08);
    if (far.battle?.visible) add('battle', far.battle.position, 0.3, 'card');
    if (this.visitors?.group.visible) add('visitors', this.visitors.group.position, this.visitors.group.scale.x, 'card');
    if (this.satellites?.mesh.visible) for (let i = 0; i < this.satellites.mesh.count; i++) if (this.satellites.mesh.geometry.getAttribute('iPhase').getZ(i) < this.satellites.amount.value) add('satellites', orbitAt(this.satellites.mesh, i, this.time), 0.002, 'card');
    // (a ring is taken hold of anywhere along it)
    const hoop = (id: string, r: number, wide: number, n: number): void => { for (let i = 0; i < n; i++) add(id, tmpA.set(Math.cos((i / n) * Math.PI * 2) * r, 0, Math.sin((i / n) * Math.PI * 2) * r), wide, 'card'); };
    if (this.ringMesh?.visible) hoop('ring', 1.85, 0.4, 32);
    if (this.tether?.visible) add('works', this.tether.position, 0.03, 'card');
    if (this.orbitalRing?.visible) hoop('works', 1.22, 0.02, 200);
    return out;
  }

  /** The thing in the sky under a screen point, if any: the nearest of those it falls on. */
  pickSky(clientX: number, clientY: number): string {
    const rect = this.canvas.getBoundingClientRect(), cam = this.cam.camera, eye = cam.position, sun = uSunDir.value as Vector3;
    cam.updateMatrixWorld();
    const scale = rect.height / 2 / Math.tan((cam.fov * Math.PI) / 360), day = eye.length() < 1.04 && eye.dot(sun) > 0;
    let best = '', least = Infinity;
    for (const t of this.skyThings()) {
      const [x, y, seen] = this.projectSky(t.at.x, t.at.y, t.at.z), d = t.at.distanceTo(eye), px = (t.r / d) * scale;
      // (by day, from the ground, the small lights cannot be seen)
      if (!seen || d >= least || (day && px < 6)) continue;
      if (Math.hypot(x - clientX + rect.left, y - clientY + rect.top) < Math.max(px, 11)) { best = t.id; least = d; }
    }
    return best;
  }

  /** Go and look at something in the sky from near ('' comes home). Turning and zooming then go round it. */
  lookAtSky(id: string): void {
    const thing = id ? this.skyThings().find((t) => t.id === id) : undefined, to = thing && thing.how !== 'card' ? id : '';
    if (to === this.skyLook) return;
    const c = this.cam;
    if (!this.skyLook) { const d = c.focusDir(tmpA); this.skyFrom = [Math.atan2(d.z, d.x), Math.asin(Math.max(-1, Math.min(1, d.y))), c.dist]; }
    this.skyLook = to;
    this.farSky.nearPlanet(null);
    if (to) c.setImmediate(this.dayAngle + 0.75, 0.25, 1.6);
    else { c.setImmediate(...this.skyFrom); c.camera.fov = 42; c.camera.updateProjectionMatrix(); }
  }

  /** Put the camera beside what is being looked at, on the side the ordinary camera is on. */
  private aimAtSky(): void {
    const t = this.skyThings().find((x) => x.id === this.skyLook), cam = this.cam.camera;
    if (!t) { this.lookAtSky(''); return; }
    const body = t.id.startsWith('body:') ? this.skyBodies[+t.id.slice(5)] : undefined;
    if (body && !body.guest && !body.broken) this.farSky.nearPlanet(t.at, t.r, body.kind as 'rock', body.hue, body.life);
    if (t.how === 'far') { cam.position.copy(t.at).setLength(3); this.farSky.nearPlanet(tmpB.copy(t.at).setLength(9), 0.85, t.id === 'star' ? 'star' : 'star2'); }
    else {
      const side = t.how === 'flat' ? tmpA.copy(t.at).normalize().negate() : tmpA.copy(cam.position).normalize();
      cam.position.copy(t.at).addScaledVector(side, t.r * 8);
      if (cam.position.length() < 1.25) cam.position.setLength(1.25);
    }
    cam.up.set(0, 1, 0);
    cam.lookAt(t.at);
    cam.fov = (Math.atan(0.275 * Math.max(0.35, Math.min(3, this.cam.dist / 1.6))) * 360) / Math.PI;
    cam.near = 0.02;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Put a comet in the sky for so many seconds. Where it hangs is fixed by the number given (the event that reported it). */
  showComet(seconds: number, seed: number): void {
    const a = ((seed * 0.6180339887) % 1) * Math.PI * 2, b = (((seed * 0.7548776662) % 1) - 0.5) * 0.9;
    this.cometDir.set(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)).normalize();
    this.cometFrom = this.time;
    this.cometFor = seconds;
  }

  /** Hang the comet beside the world as it is seen now: one the player sent was as often as not behind them. */
  cometInView(): void {
    const c = this.cam.camera;
    c.getWorldDirection(this.cometDir).multiplyScalar(0.9).addScaledVector(tmpA.setFromMatrixColumn(c.matrixWorld, 0), 0.5).addScaledVector(tmpB.setFromMatrixColumn(c.matrixWorld, 1), 0.2).normalize();
  }

  /** If a comet is in the sky, hang it over this place, high in the north: a comet's path is not worked out, only that it is there. */
  cometOver(lon: number, lat: number): void {
    const cl = Math.cos(lat);
    const up = tmpA.set(cl * Math.cos(lon), Math.sin(lat), cl * Math.sin(lon));
    const north = tmpB.set(0, 1, 0).addScaledVector(up, -up.y).normalize();
    this.cometDir.copy(up).multiplyScalar(0.9).addScaledVector(north, 0.44).normalize();
  }

  /** What is in the sky just now, for the labels of the night-sky view: where the moon and any comet are, and how much of the moon is lit. */
  skyFacts(): { moon: [number, number, number] | null; moonLit: number; comet: [number, number, number] | null; ring: boolean; sun: [number, number, number] } {
    const sun = uSunDir.value as Vector3, m = this.moon.position;
    const md = tmpA.copy(m).normalize();
    // seen from the planet, the moon is full when it is opposite the sun
    const lit = (1 - md.dot(sun)) / 2;
    const comet = this.cometMesh?.visible ? ([this.cometDir.x * COMET_AT, this.cometDir.y * COMET_AT, this.cometDir.z * COMET_AT] as [number, number, number]) : null;
    return { moon: this.moon.visible ? [m.x, m.y, m.z] : null, moonLit: lit, comet, ring: !!this.ringMesh?.visible, sun: [sun.x, sun.y, sun.z] };
  }

  setPixelRatio(max: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, max));
    this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.cam.camera.aspect = w / Math.max(1, h);
    this.cam.camera.updateProjectionMatrix();
  }

  /** The preset the planet was built with: texture sizes and buffer sizes are fixed from then on. */
  builtWith: Preset = 'high';

  /** Sizes that are fixed when the planet is built. Call before setGrid. */
  presetForBuild(name: Preset): void {
    const p = PRESETS[name];
    this.builtWith = name;
    this.dataSize = p.dataSize; this.erosionSize = p.erosionSize; this.erosionIterations = p.erosionIterations;
    this.oceanResolution = p.oceanResolution; this.cloudNoiseSize = p.cloudNoise; this.cloudLightSteps = p.cloudLight;
    this.shadowSteps = p.shadowSteps; this.riverSize = p.lineSize;
    this.imposterTile = p.imposter;
    this.plantBudget = p.plants; this.plantModels = p.models; this.grassBudget = p.grass; this.creatureBudget = p.creatures; this.rainDrops = p.rain;
  }

  /**
   * Everything that can change while running: march steps, level of detail, how many plants and animals, post effects.
   * cut 0..1 scales the counts down further when the frame rate sags; march 0..1 does the same for the cloud and
   * aurora ray-march steps (never below what still reads as cloud).
   */
  presetLive(name: Preset, cut = 1, post = true, march = 1): void {
    const p = PRESETS[name];
    if (this.clouds) { this.clouds.steps.value = Math.max(Math.min(p.cloudSteps, 8), Math.round(p.cloudSteps * march)); this.clouds.detail.value = p.cloudDetail; this.clouds.scale = p.cloudScale; }
    if (this.aurora) this.aurora.steps.value = Math.max(Math.min(p.auroraSteps, 10), Math.round(p.auroraSteps * march));
    if (this.terrain) this.terrain.maxLevel = p.maxLevel;
    if (this.ocean) { this.ocean.maxLevel = p.maxLevel; this.ocean.fftEvery = p.fftEvery; }
    // Far trees are flat pictures; real models take over inside this distance. On a sharp display the pictures were
    // magnified several times at mid distance and read as pixel art, so better presets bake them larger and hand
    // over to models from further out.
    if (this.vegetation) this.vegetation.lod = p.lod;
    if (this.vegetation) { this.vegetation.maxInstances = Math.round(p.plants * cut); this.vegetation.modelBudget = Math.round(p.models * cut); this.vegetation.grassBudget = Math.round(p.grass * cut); }
    if (this.creatures) this.creatures.budget = Math.round(p.creatures * cut);
    if (post) this.post.set({ taa: p.taa, ao: p.ao, bloom: p.bloom, fringe: p.fringe });
  }

  /** The seed-derived look of this world: star, sky, seas, rocks, pigments, moon. */
  look?: WorldLook;

  setGrid(grid: Grid, seed: string): void {
    this.grid = grid;
    this.look = worldLook(seed);
    applyLook(this.look);
    HAZE_BLUE.set(this.look.skyColor[0], this.look.skyColor[1], this.look.skyColor[2]);
    (uHazeTint.value as Vector3).copy(HAZE_BLUE);
    this.planet = new PlanetMesh(grid);
    // the new surface: baked planet data, GPU-eroded detail, quadtree cube-sphere
    this.data = new PlanetData(grid, this.dataSize);
    this.levelled = '';
    this.erosion = new ErosionBake(this.erosionSize, this.erosionIterations, seedHash(`erosion:${seed}`));
    this.ground = new GroundSampler(grid);
    { const d = this.data; this.ground.maps = { height: (x, y, z) => d.bake.at(d.height, 0, x, y, z), level: (x, y, z) => d.bake.at(d.level, 0, x, y, z) }; }
    this.civ = new CivMap(grid, this.data.bake, this.riverSize);
    this.clouds = new VolumetricClouds(this.data.life, seedHash(`clouds:${seed}`), this.cloudNoiseSize, this.cloudLightSteps, this.civ.a);
    setCloudShadow(this.clouds.shadow);
    this.riverMap = new RiverMap(grid, this.riverSize);
    this.ocean = new OceanSurface(this.data, this.clouds.shadow, this.erosion.texture, this.oceanResolution, seedHash(`ocean:${seed}`), this.civ);
    this.terrain = new TerrainSurface(this.data, this.erosion, this.riverMap, 32, 1200, this.shadowSteps, { node: this.ocean.causticNode, tile: this.ocean.causticTile }, this.civ);
    this.scene.add(this.terrain.sphere.mesh);
    this.planet.mesh.visible = false;
    this.scene.add(this.planet.mesh, this.ocean.sphere.mesh, this.clouds.mesh);
    this.vegetation = new Flora(grid, this.data, this.erosion.texture, this.clouds.shadow, this.plantBudget, this.plantModels, this.grassBudget, this.imposterTile, hashSeed(seed) % 100000);
    const rivers = this.riverMap;
    this.vegetation.wet = (x, y, z) => rivers.wet(x, y, z);
    this.vegetation.pigmentA = this.look.pigmentA;
    this.vegetation.pigmentB = this.look.pigmentB;
    for (const m of this.vegetation.meshes) this.scene.add(m);
    // (a form's shadow is made again when its model arrives: the old one leaves the scene and the new one joins it)
    this.vegetation.onShadow = (added, removed) => { if (removed) this.scene.remove(removed); this.scene.add(added); };
    void this.loadPlantModels();
    this.props = new Props(grid, this.data, this.erosion.texture, this.clouds.shadow);
    this.props.onMesh = (m) => this.scene.add(m);
    this.traffic = new Traffic(grid, this.data, this.erosion.texture);
    this.machineCities = new MachineCities(grid, this.data, this.erosion.texture);
    this.scene.add(this.machineCities.mesh);
    this.visitors = new Visitors();
    this.scene.add(this.traffic.mesh, this.visitors.group);
    this.particles = new ParticleSystem(grid);
    this.scene.add(this.particles.sprite);
    // a captured second moon, hidden until the sim says it exists
    this.moon2 = createMoon(777);
    this.moon2.scale.setScalar(this.look.moon2Size);
    this.moon.scale.setScalar(this.look.moonSize);
    this.moonAngle = this.look.moonStart;
    this.moon2.visible = false;
    this.moon3 = createMoon(4242);
    this.moon4 = createMoon(9191);
    this.moon3.visible = this.moon4.visible = false;
    this.moonBreak = new MoonBreak(this.scene);
    this.moonBreak.onBreak = () => this.flash(0.35, 0.1, 1.6);
    // ring system (after the moon is shattered)
    const ringMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
    const rr = length(positionLocal.xy);
    const bands = mx_fractal_noise_float(vec3(rr.mul(38), 0.3, 0.7), 4, 2.3, 0.6).mul(0.5).add(0.5);
    const lit = dot(normalize(positionWorld), uSunDir).mul(0.25).add(0.85);
    ringMat.colorNode = vec3(0.86, 0.8, 0.7).mul(bands.mul(0.6).add(0.5)).mul(lit);
    ringMat.opacityNode = smoothstep(1.42, 1.5, rr).mul(smoothstep(2.3, 2.15, rr)).mul(bands.mul(0.8).add(0.15)).mul(this.uRingAmt.mul(0.75));
    this.ringMesh = new Mesh(new RingGeometry(1.4, 2.3, 160, 6), ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.visible = false;
    this.ringMesh.renderOrder = 4;
    // a comet: a small bright head and a long faint tail, far out, lit only by itself
    {
      const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
      const u = uv().x, v = uv().y.sub(0.5);
      const dx = u.sub(0.08).mul(5);
      const head = exp(dx.mul(dx).add(v.mul(v)).mul(-260));
      const along = u.sub(0.08).div(0.92).max(0);
      const wide = along.mul(0.3).add(0.035);
      const tail = exp(v.div(wide).mul(v.div(wide)).negate()).mul(float(1).sub(along).pow(2)).mul(0.5).mul(smoothstep(0.06, 0.1, u));
      mat.colorNode = vec3(0.78, 0.92, 1.0).mul(head.mul(6).add(tail).mul(this.uComet));
      mat.opacityNode = head.add(tail).min(1).mul(this.uComet);
      // (it hangs just beyond the moon: the far edge of what is drawn is set a little past the moon's path)
      this.cometMesh = new Mesh(new PlaneGeometry(1.9, 0.38).translate(0.95 - 0.152, 0, 0), mat);
      this.cometMesh.visible = false;
      this.cometMesh.frustumCulled = false;
      this.cometMesh.renderOrder = 3;
      this.cometMesh.matrixAutoUpdate = false;
      this.scene.add(this.cometMesh);
    }
    // monoliths, and bones of the dead
    const dark = new MeshBasicNodeMaterial();
    dark.colorNode = vec3(0.012, 0.012, 0.016);
    this.monolithMesh = new InstancedMesh(new BoxGeometry(0.004, 0.011, 0.0013).translate(0, 0.0055, 0), dark, 16);
    this.monolithMesh.count = 0;
    const boneMat = new MeshBasicNodeMaterial();
    // bones: lit like anything else on the ground, but in the fossil view they shine through the darkened rock
    boneMat.colorNode = vec3(0.86, 0.82, 0.7).mul(dot(normalize(positionWorld), uSunDir).mul(0.5).add(0.6).max(float(0.12))).add(vec3(1.3, 1.15, 0.8).mul(uFossil));
    const rib = buildRibcage();
    this.boneMesh = new InstancedMesh(rib, boneMat, 256);
    this.boneMesh.count = 0;
    // the oldest tree on the planet stands apart: taller, with a pale gold crown
    const treeMat = new MeshBasicNodeMaterial();
    treeMat.colorNode = vec3(0.62, 0.5, 0.17).mul(dot(normalWorld, uSunDir).mul(0.5).add(0.5).mul(dot(normalize(positionWorld), uSunDir).mul(2).add(0.4).clamp(0.08, 1)));
    // (a crown of several clumps: one smooth ball was a yellow disc from above)
    const clump = (r: number, x: number, y: number, z: number): IcosahedronGeometry => { const g = new IcosahedronGeometry(r, 1).scale(1, 0.7, 1).translate(x, y, z); g.computeVertexNormals(); return g as IcosahedronGeometry; };
    this.oldTree = new Mesh(clump(0.42, 0, 1.45, 0), treeMat);
    for (const [r, x, y, z] of [[0.36, 0.42, 1.15, 0.1], [0.33, -0.36, 1.2, 0.24], [0.34, -0.08, 1.1, -0.42], [0.28, 0.2, 1.05, 0.45]] as const) this.oldTree.add(new Mesh(clump(r, x, y, z), treeMat));
    this.oldTree.add(new Mesh(new ConeGeometry(0.16, 1.1, 6).translate(0, 0.5, 0), dark));
    this.oldTree.visible = false;
    for (const m of [this.moon2, this.moon3, this.moon4, this.ringMesh, this.monolithMesh, this.boneMesh, this.oldTree]) { m.frustumCulled = false; this.scene.add(m); }
    this.rivers = new Rivers(grid);
    this.scene.add(this.rivers.mesh);
    // the old ribbons sit on the old faceted ground; rivers return as part of the new surface
    this.rivers.mesh.visible = false;
    this.satellites = new Satellites(40, seedHash(`sats:${seed}`));
    this.scene.add(this.satellites.mesh);
    this.skyworks = new SkyWorks(seedHash(`skyworks:${seed}`));
    for (const m of this.skyworks.meshes) this.scene.add(m);
    this.scene.add(this.farSky.group);
    this.towns = new Towns(grid, this.data, this.erosion.texture, this.clouds.shadow, this.buildingBudget);
    this.towns.ground = this.ground;
    const at = new Vector3();
    if (this.props) this.props.inTown = (x, y, z) => (this.towns?.townAt(at.set(x, y, z).normalize()) ?? -1) >= 0;
    this.towns.species = this.speciesMap;
    for (const m of this.towns.meshes) this.scene.add(m);
    this.tornadoes = new Tornadoes(this.data, this.erosion.texture);
    this.scene.add(this.tornadoes.mesh);
    this.caves = new Caves(grid, this.data, this.erosion.texture);
    this.scene.add(this.caves.mesh);
    this.weather = new Precipitation(this.rainDrops);
    this.scene.add(this.weather.mesh);
    this.aurora = new AuroraVolume(this.clouds.noise);
    this.scene.add(this.aurora.mesh);
    this.creatures = new CreatureLayer(grid, this.creatureBudget, this.ground!, this.data, this.erosion.texture, this.clouds.shadow);
    this.creatures.onMesh = (m) => this.scene.add(m);
    this.creatures.onStep = (pos, kind, size) => this.particles?.puff(pos, kind, size);
    this.creatures.onArc = (pos, size) => this.particles?.arc(pos, size);
    void hashSeed(seed);
  }

  applyCells(cells: CellSnapshot, first = false): void {
    if (!this.planet || !this.ocean || !this.clouds) return;
    this.lastCells = cells;
    this.data?.update(cells, this.plantsForBake, first);
    this.ground?.setCells(cells.elevation, cells.seaLevel);
    if (this.riverMap) { this.riverMap.towns = this.townCells; this.riverMap.update(cells, performance.now(), first); }
    this.towns?.setCells(cells);
    this.caves?.setCells(cells);
    this.lastCells = cells;
    this.planet.update(cells, first);
    if (this.overlayOn) this.data?.setOverlay(this.planet.cellColors);
    this.vegetation?.setCells(cells);
    this.props?.setCells(cells);
    this.creatures?.setCells(cells);
    this.rivers?.update(cells, performance.now(), first || cells.terrainChanged);
    this.lastElevation = cells.elevation;
    uSeaKm.value = cells.seaLevel;
  }

  private seaProbe: [number, number, number] = [0, 0, 0];
  private seaCell = 0;
  /** Sea patches that lie wholly on dry land are not drawn. Only small patches are tested, densely enough not to miss an inlet. */
  private keepSeaPatch = (face: number, x0: number, y0: number, size: number): boolean => {
    const g = this.ground, el = this.lastElevation;
    if (!g || !el || size > 0.032 || uOceanFill.value < 1) return true;
    const limit = uSeaKm.value + 0.4;
    const d = this.seaProbe;
    const nb = this.grid?.neighbors, nc = this.grid?.ncount;
    for (let j = 0; j <= 4; j++) {
      for (let i = 0; i <= 4; i++) {
        faceDirection(face, (x0 + (size * i) / 4) * 2 - 1, (y0 + (size * j) / 4) * 2 - 1, d);
        this.seaCell = g.cellAt(d[0], d[1], d[2], this.seaCell);
        if (el[this.seaCell]! < limit) return true;
        // The drawn ground is blended between cells, so inside a high cell it can still dip under the sea toward a
        // low neighbour. A patch is dropped only where the neighbours are high too: without this, the sea was missing
        // in square pieces beside small islands, showing the bare sea bed with straight edges.
        if (nb && nc) for (let k = 0; k < nc[this.seaCell]!; k++) if (el[nb[this.seaCell * 6 + k]!]! < limit) return true;
      }
    }
    return false;
  };

  private speciesMap = new Map<number, SpeciesInfo>();
  /** Called when the list of nations was rebuilt. */
  onNations?: (nations: Nation[]) => void;
  /** Species whose nests copy the ruins they live among (E87). */
  setMimics(ids: number[]): void { if (this.creatures) this.creatures.mimics = ids; }
  /** How far the magnetic field is through turning over, as its weakness: 0 steady, 1 at the height of a pole flip. */
  private fieldTurning = 0;
  /** Trade routes drawn on the globe while the map's trade view is being looked at (system E31); `null` hides them. */
  private tradeRoutes?: TradeRoutes;
  setTradeRoutes(routes: readonly Route[] | null): void {
    if (!this.tradeRoutes) { if (!routes || !routes.length) return; this.tradeRoutes = new TradeRoutes(); this.scene.add(this.tradeRoutes.mesh); }
    this.tradeRoutes.set(routes);
  }
  /** Armies on the march (system E33): a streak of light from where an army was camped to where it camps next. */
  private marches?: ArmyMarches;
  marchArmy(from: readonly [number, number, number], to: readonly [number, number, number], size: number): void {
    if (!this.marches) { this.marches = new ArmyMarches(); this.scene.add(this.marches.mesh); }
    this.marches.add(from, to, size, performance.now() / 1000);
  }
  /** How many marches are being drawn now (for checks). */
  get marchesShown(): number { return this.marches?.count ?? 0; }
  /** How many trade routes are drawn on the globe now (for checks). */
  get tradeRoutesShown(): number { const m = this.tradeRoutes?.mesh; return m && m.visible ? (m.geometry.index?.count ?? 0) / 6 / 24 : 0; }
  setSettlements(list: SettlementInfo[], known?: NationInfo[]): void {
    this.civ?.setSettlements(list, known);
    this.townCells = list.filter((t) => t.ruined < 0).map((t) => t.cell);
    this.vegetation?.setTowns(list);
    this.props?.setTowns(list);
    this.traffic?.setTowns(list);
    if (this.creatures) this.creatures.peoples = new Set(list.map((t) => t.species));
    this.levelGround(list);
  }
  private levelled = '';
  /** Level the ground under every living town and the cells round it (redone when a town comes or goes). */
  private levelGround(list: SettlementInfo[]): void {
    const g = this.grid, cells = list.filter((st) => st.ruined < 0 && st.tech >= 0.3).map((st) => st.cell), key = cells.join();
    if (!g || !this.data || key === this.levelled) return;
    this.levelled = key;
    const level = new Float32Array(g.count);
    for (const c of cells) { level[c] = 1; for (let j = 0; j < g.ncount[c]!; j++) level[g.neighbors[c * 6 + j]!] = 1; }
    this.data.setLevel(level);
    this.ground?.setLevel(level);
  }
  /** Replay one town's growth from its first huts to what it is now (system E11). */
  timelapse(id: number, seconds = 16): void {
    this.towns?.timelapse(id, seconds);
  }
  /** A fire in the town at this cell (system E20): its burnt quarter is drawn in flames for a few seconds. */
  townFire(cell: number): void { this.towns?.burn(cell); }
  /** A war or plague event at a settlement's cell. */
  civUnrest(cell: number, kind: 'war' | 'plague'): void {
    this.civ?.disturb(cell, kind);
  }
  private projTmp = new Vector3();
  /** Where a direction on the globe falls on screen (CSS pixels), and how visible it is (0 behind the planet). */
  projectDir(x: number, y: number, z: number): [number, number, number] {
    const cam = this.cam.camera;
    const camR = cam.position.length();
    const facing = (x * cam.position.x + y * cam.position.y + z * cam.position.z) / camR;
    const p = this.projTmp.set(x, y, z).project(cam);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    // a label appears only once its place is well clear of the limb: right at the edge of the disc the ground is seen
    // edge-on and names hung over the rim of the planet for places that could not be made out
    const vis = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 ? Math.max(0, Math.min(1, (facing - 1 / camR - 0.1) * 6)) : 0;
    return [(p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h, vis];
  }
  /** Where a point far out in the sky falls on screen, and whether it can be seen (in view, and not behind the planet). */
  projectSky(x: number, y: number, z: number): [number, number, number] {
    const cam = this.cam.camera, c = cam.position;
    const p = this.projTmp.set(x, y, z).project(cam);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    // behind the planet if the straight line to it passes through the globe
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const t = Math.max(0, Math.min(1, -(c.x * dx + c.y * dy + c.z * dz) / (dx * dx + dy * dy + dz * dz)));
    const near = Math.hypot(c.x + dx * t, c.y + dy * t, c.z + dz * t);
    // (standing on the ground the line starts at the surface itself: only a line that dips well into the globe is blocked)
    // (in front of the eye is asked of the camera itself: the far edge of the picture is nearer than the stars are)
    const ahead = dx * -cam.matrixWorld.elements[8]! + dy * -cam.matrixWorld.elements[9]! + dz * -cam.matrixWorld.elements[10]! > 0;
    const vis = ahead && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && (t <= 0 || near > 0.985) ? 1 : 0;
    return [(p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h, vis];
  }
  /** The planet's disc on screen: centre x, y and radius in pixels (larger than the screen from close in). */
  discOnScreen(): [number, number, number] {
    const cam = this.cam.camera;
    const camR = cam.position.length();
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const c = this.projTmp.set(0, 0, 0).project(cam);
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const r = camR > 1.0001 ? ((h / 2) * (1 / Math.sqrt(camR * camR - 1))) / half : 1e9;
    return [(c.x * 0.5 + 0.5) * w, (-c.y * 0.5 + 0.5) * h, r];
  }
  /** The country map: 1 (or true) at full strength, a fraction for a faint one, 0 off. */
  setNightMap(on: boolean | number): void {
    uNightMap.value = typeof on === 'number' ? on : on ? 1 : 0;
  }

  setSpecies(species: Map<number, SpeciesInfo>): void {
    this.speciesMap = species;
    if (this.towns) this.towns.species = species;
    if (!this.creatures) return;
    this.creatures.setSpecies(species);
    for (const m of this.creatures.prune()) this.scene.remove(m);
  }

  setHerds(h: HerdSnapshot): void {
    this.creatures?.setHerds(h);
  }

  /** The creature under a screen point, if any. */
  pickCreature(clientX: number, clientY: number): Individual | null {
    if (!this.creatures) return null;
    const rect = this.canvas.getBoundingClientRect();
    this.cam.camera.updateMatrixWorld();
    return this.creatures.pick(this.cam.camera, clientX - rect.left, clientY - rect.top, rect.width, rect.height);
  }

  follow(key: number | null): void {
    this.following = key;
    if (key !== null && this.cam.dist > 0.06) this.cam.zoomTo(0.035);
  }

  setPlants(plants: Map<number, PlantInfo>): void {
    this.plantsForBake = plants;
    this.vegetation?.setPlants(plants);
  }

  /** Radius of the visible surface (terrain or sea) along a unit direction. */
  surfaceRadius(x: number, y: number, z: number): number {
    if (!this.grid || !this.lastElevation) return 1;
    this.lastCell = nearestCell(this.grid, x, y, z, this.lastCell);
    const h = this.ground ? this.ground.heightAt(x, y, z, this.lastCell) : this.lastElevation[this.lastCell]!;
    // A diving camera goes down to the sea bed where the sea is shallow, and no further than a few hundred metres
    // where it is deep: it used to sink to the bottom of the deepest ocean, into the dark, with every swimmer two
    // kilometres overhead.
    const e = this.underwater ? Math.max(h, uSeaKm.value - DIVE_KM) : Math.max(h, uSeaKm.value);
    return 1 + e * EXAG;
  }

  /** Is the ground at this unit direction above the sea? (To the drawn shoreline, not to the map cell.) */
  isDry(x: number, y: number, z: number): boolean {
    return this.surfaceRadius(x, y, z) > 1 + uSeaKm.value * EXAG;
  }

  private lastCells?: CellSnapshot;

  /** The latest per-cell snapshot from the simulation. */
  vegetationCells(): CellSnapshot | undefined {
    return this.lastCells;
  }

  setOverlay(mode: 'none' | 'temp' | 'rain' | 'life' | 'people', colorblind: boolean): void {
    if (!this.planet) return;
    this.planet.overlay = mode;
    this.planet.colorblind = colorblind;
    if (this.lastCells) this.planet.update(this.lastCells, false);
    this.overlayOn = mode !== 'none';
    uOverlay.value = this.overlayOn || this.layerOn ? 1 : 0;
    if (this.overlayOn) this.data?.setOverlay(this.planet.cellColors);
  }
  private overlayOn = false;

  /** Unit direction on the planet under a screen point, or null if the point misses it. */
  pick(clientX: number, clientY: number): Vector3 | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new Vector3(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1, 0.5);
    const cam = this.cam.camera;
    cam.updateMatrixWorld();
    const dir = ndc.unproject(cam).sub(cam.position).normalize();
    const o = cam.position;
    let radius = 1;
    for (let k = 0; k < 3; k++) {
      const b = o.dot(dir);
      const disc = b * b - (o.lengthSq() - radius * radius);
      if (disc < 0) return null;
      const t = -b - Math.sqrt(disc);
      if (t < 0) return null;
      const hit = o.clone().addScaledVector(dir, t).normalize();
      radius = this.surfaceRadius(hit.x, hit.y, hit.z);
      if (k === 2) return hit;
    }
    return null;
  }

  private placeOnSurface(m: Matrix4, cell: number, scale: number, jitter = 0): void {
    const g = this.grid!.pos;
    const up = new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!);
    if (jitter) up.add(new Vector3(Math.sin(cell * 3.1) * jitter, Math.sin(cell * 7.7) * jitter, Math.sin(cell * 1.3) * jitter)).normalize();
    const r = this.surfaceRadius(up.x, up.y, up.z);
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up);
    m.compose(up.clone().multiplyScalar(r), q, new Vector3(scale, scale, scale));
  }

  /** Bones where extinct species made their last stand. */
  setFossils(cells: number[], show: boolean): void {
    this.boneCells = cells.slice(-256);
    this.showFossils = show;
    uFossil.value = show ? 1 : 0;
    this.layoutMarkers();
  }

  private layoutMarkers(): void {
    if (!this.boneMesh || !this.grid) return;
    const m = new Matrix4();
    // bones lie small on the ground; the fossil view makes them large enough to find from orbit
    const size = this.showFossils ? 0.012 + Math.min(0.03, this.cam.dist * 0.02) : 0.0006;
    this.boneCells.forEach((c, i) => { this.placeOnSurface(m, c, size, 0.004); this.boneMesh!.setMatrixAt(i, m); });
    this.boneMesh.count = this.boneCells.length;
    this.boneMesh.instanceMatrix.needsUpdate = true;
  }

  /** Meteor debris and fireball at a cell. */
  impactAt(cell: number): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    this.particles?.impact(new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!));
    (uImpact.value as Vector4).set(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!, 0);
  }

  private shake = 0;
  /** Seconds of strong aurora left after a flare of the star. */
  flareGlow = 0;
  /** An earthquake at a cell: dust along the fault, and the view shakes if it is near. */
  quakeAt(cell: number, shake: boolean): void {
    if (!this.grid || this.shake > 0) return;
    const g = this.grid.pos, at = new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!);
    this.particles?.quake(at);
    if (shake && this.cam.dist < 0.6 && at.dot(this.cam.focusDir(this.tmpFocus)) > 0.97) this.shake = 2.5;
  }

  /** A drought or a bloom, seen on the ground for two minutes. */
  markAt(cell: number, bloom: boolean): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    (uMark.value as Vector4).set(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!, 0);
    uMarkBloom.value = bloom ? 1 : 0;
  }

  sicknessAt(cell: number): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    this.particles?.sickness(new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!));
  }

  tsunamiAt(cell: number): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    (uWave.value as Vector4).set(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!, 0);
  }

  /** Funnels under storm cells that sit over land near the camera. */
  private updateTornadoes(): void {
    const t = this.tornadoes, cells = this.lastCells, grid = this.grid;
    if (!t || !cells || !grid) return;
    const list: Twister[] = [];
    if (this.cam.dist < 0.5) {
      const f = this.cam.focusDir(this.tmpFocus);
      for (const s of this.stormCells) {
        if (list.length >= 6 || cells.elevation[s]! <= cells.seaLevel + 0.02 || cells.elevation[s]! > cells.seaLevel + 2.5) continue;
        const x = grid.pos[s * 3]!, y = grid.pos[s * 3 + 1]!, z = grid.pos[s * 3 + 2]!;
        if (x * f.x + y * f.y + z * f.z < 0.93) continue;
        // not every storm spins one up, and they come and go
        const phase = Math.sin(this.time * 0.05 + s * 1.7);
        if (((s * 2654435761) >>> 0) % 3 !== 0 || phase < -0.2) continue;
        list.push({ dir: [x, y, z], fire: cells.lava[s]! > 0.3, seed: (s % 97) / 97 });
      }
    }
    t.set(list);
  }

  /**
   * What can be heard around the camera and from which side: the nearest sea, the heaviest cloud and any molten rock,
   * each as a loudness 0..1 and a place from -1 (left of the view) to 1 (right).
   */
  /** Which way the star lies, from the planet's centre. */
  sunDirection(): Vector3 { return uSunDir.value as Vector3; }

  soundscape(): { surf: number; surfPan: number; rain: number; rainPan: number; lava: number; lavaPan: number } {
    const out = { surf: 0, surfPan: 0, rain: 0, rainPan: 0, lava: 0, lavaPan: 0 };
    const cells = this.lastCells, grid = this.grid;
    if (!cells || !grid || this.cam.dist > 0.6) return out;
    const f = this.cam.focusDir(this.tmpFocus);
    const cam = this.cam.camera;
    cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    const rx = e[0]!, ry = e[1]!, rz = e[2]!;
    const reach = Math.min(0.25, 0.03 + this.cam.dist * 0.6);
    const cosR = Math.cos(reach);
    let seaL = 0, seaR = 0, rainL = 0, rainR = 0, lavaL = 0, lavaR = 0, n = 0;
    const { pos, count } = grid;
    // a sparse sample of the cells around the view is plenty for sound
    for (let i = (this.soundPhase++ % 5); i < count; i += 5) {
      const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
      const d = x * f.x + y * f.y + z * f.z;
      if (d < cosR) continue;
      n++;
      const side = (x - f.x) * rx + (y - f.y) * ry + (z - f.z) * rz;
      const near = (d - cosR) / (1 - cosR);
      const right = side > 0 ? near : 0, left = side > 0 ? 0 : near;
      if (cells.elevation[i]! <= cells.seaLevel) { seaL += left; seaR += right; }
      const wet = Math.max(0, cells.cloud[i]! - 0.75) * 4;
      rainL += left * wet; rainR += right * wet;
      const hot = cells.lava[i]!;
      if (hot > 0.2) { lavaL += left * hot; lavaR += right * hot; }
    }
    if (!n) return out;
    const closeness = Math.max(0, 1 - this.cam.dist / 0.5);
    const pan = (l: number, r: number) => (l + r > 1e-6 ? (r - l) / (l + r) : 0);
    out.surf = Math.min(1, ((seaL + seaR) / n) * 2.2) * closeness; out.surfPan = pan(seaL, seaR);
    out.rain = Math.min(1, ((rainL + rainR) / n) * 2.5) * closeness; out.rainPan = pan(rainL, rainR);
    out.lava = Math.min(1, (lavaL + lavaR) * 0.6) * closeness; out.lavaPan = pan(lavaL, lavaR);
    return out;
  }
  private soundPhase = 0;

  /** Paint a per-cell layer (0..1) over the planet with a dark-to-bright ramp: used for the diversity and oxygen overlays. */
  setLayerOverlay(values: Float32Array | null, tint: [number, number, number] = [0.2, 1, 0.6]): void {
    this.layerOn = !!values;
    if (!values || !this.data) { if (!this.overlayOn) uOverlay.value = 0; return; }
    const n = values.length;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, Math.min(1, values[i]!));
      // deep blue through the tint to pale yellow: readable without relying on red against green
      const a = Math.min(1, v * 2), b = Math.max(0, v * 2 - 1);
      colors[i * 3] = (0.02 + (tint[0] - 0.02) * a) * (1 - b) + 1.0 * b;
      colors[i * 3 + 1] = (0.04 + (tint[1] - 0.04) * a) * (1 - b) + 0.95 * b;
      colors[i * 3 + 2] = (0.18 + (tint[2] - 0.18) * a) * (1 - b) + 0.55 * b;
    }
    this.data.setOverlay(colors);
    uOverlay.value = 1;
  }
  private layerOn = false;

  /** A ship leaves the planet from this cell: a light that climbs away and does not come back. */
  launchAt(cell: number): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    this.particles?.launch(new Vector3(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!));
  }

  /** A mass hatching lights the sea around this cell. */
  hatchAt(cell: number): void {
    if (!this.grid) return;
    const g = this.grid.pos;
    (uHatch.value as Vector4).set(g[cell * 3]!, g[cell * 3 + 1]!, g[cell * 3 + 2]!, 0);
  }

  /** The fungal network view: the ground darkens and the threads between the great fungi glow. */
  setFungalView(on: boolean, plants: Map<number, PlantInfo>): void {
    uFungal.value = on ? 1 : 0;
    this.fungalOn = on;
    const cells = this.lastCells;
    if (!on || !cells || !this.data) return;
    const n = cells.elevation.length;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const g = plants.get(cells.flora[i]!)?.genes;
      // glowing, water-loving plants are the fungi; their threads run wherever they grow
      const f = g && g[PG.Glow]! > 0.5 ? Math.min(1, cells.vegetation[i]! * (0.5 + g[PG.WaterNeed]!)) : cells.vegetation[i]! * 0.12;
      colors[i * 3 + 1] = f * f;
    }
    this.data.setOverlay(colors);
  }
  private fungalOn = false;

  private plumeTimer = 0;
  /** Find the hottest eruptions and fires and feed them to the cloud volume as ash and smoke columns. */
  private updatePlumes(): void {
    const cells = this.lastCells, grid = this.grid;
    if (!cells || !grid) return;
    const { lava, vegetation, windE, windN } = cells;
    const best: number[] = [];
    for (let i = 0; i < grid.count; i++) {
      if (lava[i]! < 0.45) continue;
      // keep sources apart so one eruption does not use every slot
      let near = false;
      for (const b of best) if (grid.pos[b * 3]! * grid.pos[i * 3]! + grid.pos[b * 3 + 1]! * grid.pos[i * 3 + 1]! + grid.pos[b * 3 + 2]! * grid.pos[i * 3 + 2]! > 0.995) { near = true; if (lava[i]! > lava[b]!) best[best.indexOf(b)] = i; break; }
      if (near) continue;
      if (best.length < uPlumes.length) best.push(i);
      else { let weakest = 0; for (let k = 1; k < best.length; k++) if (lava[best[k]!]! < lava[best[weakest]!]!) weakest = k; if (lava[i]! > lava[best[weakest]!]!) best[weakest] = i; }
    }
    // a meteor strike throws up a column of its own, which stands over the crater for a minute
    const hit = uImpact.value as Vector4, struck = hit.w >= 0 && hit.w < 60;
    for (let k = 0; k < uPlumes.length; k++) {
      const u = uPlumes[k]!.value as Vector4, w = uPlumeWind[k]!.value as Vector4;
      if (k === 0 && struck) { u.set(hit.x, hit.y, hit.z, 0.4 * Math.min(1, hit.w / 4) * (1 - hit.w / 60)); w.set(0, 0, 0, 1); continue; }
      // a column stays with its own fire, and thins out when that is over; a new fire waits for a free place
      const at = (b: number, v: Vector4): boolean => v.w > 0 && grid.pos[b * 3]! * v.x + grid.pos[b * 3 + 1]! * v.y + grid.pos[b * 3 + 2]! * v.z > 0.995;
      const own = best.findIndex((b) => (u.w > 0 ? at(b, u) : !uPlumes.some((o) => at(b, o.value as Vector4))));
      if (own < 0) { u.w = u.w > 0.05 ? u.w * 0.8 : 0; continue; }
      const c = best.splice(own, 1)[0]!;
      const x = grid.pos[c * 3]!, y = grid.pos[c * 3 + 1]!, z = grid.pos[c * 3 + 2]!;
      // (a volcano's lava lies over many cells; one burning cell is a fire, however bare it has left the ground)
      let molten = 0;
      for (let j = 0; j < grid.ncount[c]!; j++) if (lava[grid.neighbors[c * 6 + j]!]! > 0.45) molten++;
      const ash = vegetation[c]! < 0.25 && molten >= 2 ? 1 : 0;
      u.set(x, y, z, Math.min(1, lava[c]! * (ash ? 1.2 : 0.7)));
      // east and north at the source, to turn the sim's wind into a world direction
      const el = Math.hypot(x, z) || 1;
      const ex = -z / el, ez = x / el;
      const nx = -y * x / el, ny = el, nz = -y * z / el;
      const lean = 0.07;
      w.set((ex * windE[c]! + nx * windN[c]!) * lean, ny * windN[c]! * lean, (ez * windE[c]! + nz * windN[c]!) * lean, ash);
    }
  }

  /** Rain or snow at the camera, from the cloud and storms overhead. */
  private updateWeather(): void {
    const cells = this.lastCells, grid = this.grid, wx = this.weather;
    if (!wx) return;
    if (!cells || !grid || this.cam.dist > 0.09 || uUnderwater.value > 0.5) { wx.set(0, false, 0, 0, 0); uFog.value *= 0.95; uRainbow.value *= 0.95; uShimmer.value *= 0.9; return; }
    const p = this.cam.camera.position;
    const l = p.length();
    const c = (this.weatherCell = nearestCell(grid, p.x / l, p.y / l, p.z / l, this.weatherCell));
    let storm = 0;
    for (const s of this.stormCells) { const d = grid.pos[s * 3]! * p.x / l + grid.pos[s * 3 + 1]! * p.y / l + grid.pos[s * 3 + 2]! * p.z / l; if (d > 0.9985) storm = 1; }
    const wet = Math.max(storm, Math.max(0, (cells.cloud[c]! - 0.72) / 0.25) * Math.min(1, cells.moisture[c]! * 2));
    const x = grid.pos[c * 3]!, y = grid.pos[c * 3 + 1]!, z = grid.pos[c * 3 + 2]!;
    const el = Math.hypot(x, z) || 1;
    const k = 0.0009;
    wx.set(Math.min(1, wet), cells.temperature[c]! < 0.5, (-z / el * cells.windE[c]! + (-y * x / el) * cells.windN[c]!) * k, el * cells.windN[c]! * k, (x / el * cells.windE[c]! + (-y * z / el) * cells.windN[c]!) * k);
    // what the air is doing here: mist on damp ground when the star is low, a rainbow when rain falls in sunshine, shimmer over hot ground
    const sun = uSunDir.value as Vector3;
    const sunUp = x * sun.x + y * sun.y + z * sun.z;
    const low = Math.max(0, 1 - Math.max(0, cells.elevation[c]! - cells.seaLevel) / 1.2);
    const mist = Math.max(0, cells.moisture[c]! - 0.45) * 2 * low * Math.max(0, 1 - Math.abs(sunUp - 0.08) / 0.3) * (cells.temperature[c]! < 22 ? 1 : 0.4);
    uFog.value += (Math.min(1, mist) - uFog.value) * 0.02;
    const bow = wx.amount.value > 0.08 && sunUp > 0.03 && sunUp < 0.68 ? Math.min(1, wx.amount.value * 1.6) * (1 - Math.max(0, cells.cloud[c]! - 0.85) * 5) : 0;
    uRainbow.value += (Math.max(0, bow) - uRainbow.value) * 0.03;
    const hot = this.cam.dist < 0.05 && sunUp > 0.2 ? Math.max(0, Math.min(1, (cells.temperature[c]! - 31) / 10)) : 0;
    uShimmer.value += (hot - uShimmer.value) * 0.05;
  }
  private weatherCell = 0;

  /** Brief white flash (impacts). */
  flash(amount: number, hold = 0, fade = 2.2): void {
    this.flashLevel = Math.max(this.flashLevel, amount);
    // (a burst from a dying star holds the sky white for a moment and takes seconds to go: at the rate of a meteor's
    // flash it was over before it was seen)
    this.flashHold = Math.max(this.flashHold, hold);
    this.flashFade = fade;
  }

  /** Everything the picture is drawn from, for a bug report (Shift+D in the page saves it as a file). */
  diagnose(): Record<string, unknown> {
    const r = this.renderer as unknown as { backend: { isWebGPUBackend?: boolean }; info: { render: object; memory: object }; getPixelRatio(): number };
    const c = this.cam;
    return {
      when: new Date().toISOString(),
      backend: r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2',
      preset: this.builtWith,
      pixelRatio: r.getPixelRatio(),
      canvas: [this.canvas.width, this.canvas.height],
      fps: this.fpsAvg,
      render: r.info.render,
      memory: r.info.memory,
      camera: { lon: c.lon, lat: c.lat, dist: c.dist, position: c.camera.position.toArray() },
      scene: { time: this.time, dayAngle: this.dayAngle, declination: this.declination, moons: this.moons, solar: this.solar, underwater: this.underwater, following: this.following, overlayOn: this.overlayOn, layerOn: this.layerOn, fungalOn: this.fungalOn, showFossils: this.showFossils },
      exposure: { value: this.post.autoExposure, measured: this.post.measured },
      uniforms: dumpUniforms(),
      cells: summariseCells(this.lastCells),
    };
  }

  cellAt(x: number, y: number, z: number): number {
    if (!this.grid) return 0;
    this.lastCell = nearestCell(this.grid, x, y, z, this.lastCell);
    return this.lastCell;
  }

  private simYearSeen = 0;
  private simYearShown = 0;
  private skyYear = 0;
  private yearsPerSecond = 0;

  /** How a town's builders build and of what, in a sentence (system E13). */
  architecture(st: SettlementInfo): string {
    const a = this.towns?.architecture(st);
    return a ? describeArchitecture(a.arch, a.material as Material) : '';
  }

  /** What is being built in a town just now, if it has been drawn from close by lately (system E12). */
  construction(id: number): { what: string; progress: number; years: number; stage: string }[] {
    return this.towns?.sites.get(id) ?? [];
  }

  applyStats(stats: WorldStats): void {
    this.tilt = stats.tilt;
    this.simYearSeen = stats.simYear; this.yearsPerSecond = stats.yearsPerSecond;
    // seasons are only shown when a year lasts long enough to see them: at 10x a year is a second, and the sun used to
    // leap up to 25 degrees between two frames. At every faster speed it stands over the equator
    if (stats.yearsPerSecond > 0) this.seasonSun = stats.yearsPerSecond < 0.5 ? stats.tilt * Math.sin(stats.yearFrac * Math.PI * 2) : 0;
    this.eraWarmth = Math.max(-1, Math.min(1, (stats.meanTemp - 14.5) / 7));
    this.eraHazeTarget = stats.era === 'winter' ? 1 : 0;
    this.stormCells = stats.storms;
    this.solar = stats.solar ?? 1;
    // the magnetic pole: steady at one end of the world, and wandering across it while the field turns over (E82)
    {
      const sign = stats.poleSign ?? 1, t = stats.poleFlip ?? 0;
      this.fieldTurning = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
      const a = t * Math.PI, w = this.time * 0.05;
      (uMagneticPole.value as Vector3).set(0.14 * sign * Math.cos(a) + Math.sin(a) * Math.cos(w), 0.985 * sign * Math.cos(a), 0.1 * sign * Math.cos(a) + Math.sin(a) * Math.sin(w)).normalize();
    }
    // the star in old age: larger in the sky and redder, and its light with it
    const swell = stats.starSwell ?? 1;
    if (swell !== this.starSwell) {
      if (!this.starBase) this.starBase = { size: uLook.starSize.value as number, color: (uLook.star.value as Vector3).clone() };
      this.starSwell = swell;
      const old = Math.min(1, (swell - 1) / 6);
      uLook.starSize.value = this.starBase.size * Math.min(9, swell);
      (uLook.star.value as Vector3).copy(this.starBase.color).lerp(this.starTmp.set(1.0, 0.36, 0.14).multiplyScalar(Math.max(this.starBase.color.x, this.starBase.color.y, this.starBase.color.z)), old * 0.8);
    }
    // (the age the leading country has reached, which is ahead of what any one town knows)
    if (this.towns) this.towns.worldTech = Math.min(Math.max(stats.maxTech, stats.history ? ERAS[Math.max(0, Math.min(ERAS.length - 1, stats.topEra ?? 0))]!.from + 0.05 : 0), 1.3);
    this.satellites?.set(stats.maxTech >= 0.9 && stats.settlements > 0 ? Math.min(1, (stats.maxTech - 0.9) * 12 + 0.3) : 0);
    if (this.data) this.data.storms = stats.storms;
    if (this.clouds && this.grid) {
      // four can be drawn: those nearest the view, and not two in one place
      const g = this.grid, f = this.cam.focusDir(this.tmpFocus), drawn: [number, number, number][] = [];
      const near = (stats.cyclones ?? []).map((c): [number, number, number] => [g.pos[c * 3]!, g.pos[c * 3 + 1]!, g.pos[c * 3 + 2]!]);
      near.sort((a, b) => b[0] * f.x + b[1] * f.y + b[2] * f.z - a[0] * f.x - a[1] * f.y - a[2] * f.z);
      for (const d of near) if (drawn.length < 4 && !drawn.some((o) => o[0] * d[0] + o[1] * d[1] + o[2] * d[2] > 0.985)) drawn.push(d);
      this.clouds.setCyclones(drawn);
    }
    this.moons = stats.moons;
    if (stats.sky) this.applySky(stats.sky);
    else {
      this.moon.visible = stats.moons >= 1 && this.moon.visible;
      if (stats.moons === 0) this.moon.visible = false;
      if (this.moon2) this.moon2.visible = stats.moons >= 2;
      this.skyRing = stats.ring ? 1 : 0;
    }
    // a people's works in orbit (E71): a tether standing on the equator, then a ring round the world
    {
      const level = stats.orbitalRing ?? 0;
      if (level > 0 && !this.tether) {
        const glow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
        glow.colorNode = vec3(0.9, 0.95, 1.0).mul(0.9);
        this.tether = new Mesh(new CylinderGeometry(0.0011, 0.0011, 0.22, 6), glow);
        this.orbitalRing = new Mesh(new TorusGeometry(1.22, 0.0016, 6, 320), glow);
        this.orbitalRing.rotation.x = Math.PI / 2;
        this.tether.renderOrder = 5; this.orbitalRing.renderOrder = 5;
        this.scene.add(this.tether, this.orbitalRing);
      }
      if (this.tether && this.orbitalRing) {
        const lon = stats.tetherLon ?? 0;
        this.tether.visible = level > 0;
        this.tether.position.set(Math.cos(lon) * 1.11, 0, Math.sin(lon) * 1.11);
        this.tether.quaternion.setFromUnitVectors(this.starTmp.set(0, 1, 0), new Vector3(Math.cos(lon), 0, Math.sin(lon)));
        this.orbitalRing.visible = level > 1;
      }
    }
    uSun2.value = stats.binary ? 1 : 0;
    if (this.monolithMesh && this.grid && this.monolithMesh.count !== stats.monoliths.length) {
      const m = new Matrix4();
      stats.monoliths.slice(0, 16).forEach((c, i) => { this.placeOnSurface(m, c, 0.4 * (1 + Math.min(4, this.cam.dist * 8))); this.monolithMesh!.setMatrixAt(i, m); });
      this.monolithMesh.count = Math.min(16, stats.monoliths.length);
      this.monolithMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.oldTree && this.grid) {
      this.oldTree.visible = stats.oldestTreeCell >= 0 && this.cam.dist < 1.2;
      if (stats.oldestTreeCell >= 0) {
        const m = new Matrix4();
        this.placeOnSurface(m, stats.oldestTreeCell, 0.0065 * (1 + Math.min(1.6, this.cam.dist * 3.2)) * wildScale(this.cam.dist));
        m.decompose(this.oldTree.position, this.oldTree.quaternion, this.oldTree.scale);
      }
    }
  }

  /** The moons as the sim has them: each drawn moon keeps the same sim moon for as long as it lasts, so that when one
   *  breaks the others stay where they were; and a breakup the sim has just begun is played out (src/render/gfx/moonbreak.ts). */
  private applySky(sky: NonNullable<WorldStats['sky']>): void {
    const meshes = [this.moon, this.moon2, this.moon3, this.moon4];
    const ids = new Set(sky.moons.map((m) => m.id));
    const b = sky.breakup;
    const fresh = b && b.start !== this.breakSeen && this.skySeen && b.since < 5e6;
    if (b) this.breakSeen = b.start;
    if (fresh && this.moonBreak) {
      const slot = this.moonSlots.indexOf(b.moon);
      const mesh = meshes[slot] ?? this.moon;
      const ang = slot <= 0 ? this.moonAngle : Math.atan2(mesh.position.z, mesh.position.x);
      if (mesh.visible) this.moonBreak.start(b.outcome, mesh, ang, slot <= 0 ? (this.look?.moonTilt ?? 0.09) : (this.look?.moon2Tilt ?? 0.4), hashSeed(`break:${b.start}`));
    }
    for (let k = 0; k < 4; k++) { const id = this.moonSlots[k]; if (id != null && !ids.has(id)) this.moonSlots[k] = null; }
    for (const m of sky.moons) if (!this.moonSlots.includes(m.id)) { const free = this.moonSlots.indexOf(null); if (free >= 0) this.moonSlots[free] = m.id; }
    for (let k = 0; k < 4; k++) {
      const mesh = meshes[k];
      if (!mesh) continue;
      const m = sky.moons.find((x) => x.id === this.moonSlots[k]);
      // (the breaking moon is kept in view while it shakes; MoonBreak hides it when it goes)
      if (this.moonBreak?.holdsMoon && mesh.visible && !m) continue;
      mesh.visible = !!m;
      if (m) mesh.scale.setScalar(k === 0 ? m.size : Math.min(0.9, m.size));
    }
    this.skySeen = true;
    this.skyRing = sky.ring;
    // tides follow the moons (a moon like ours and the sun make about 1.46), and the nights' light their sizes
    uTideKm.value = 0.035 * Math.max(0.3, Math.min(3, sky.tide / 1.46));
    let light = 0;
    for (const m of sky.moons) light += m.size * m.size * Math.min(4, Math.pow(60 / m.dist, 2));
    uMoonLight.value = Math.max(0.06 + 0.4 * sky.ring, Math.min(1.6, light));
  }

  frame(dt: number): void {
    this.newWork = 0;
    this.time += dt;
    uTime.value = this.time;
    // (the sun and the moons all but stand still while one of them is looked at from near)
    const pace = this.daySpeed * (this.skyLook ? 0.06 : 1);
    this.dayAngle += dt * ((Math.PI * 2) / 80) * pace;
    this.moonAngle += dt * ((Math.PI * 2) / 140) * pace * (this.look?.moonPace ?? 1);
    this.declination += (this.seasonSun - this.declination) * Math.min(1, dt * 2);
    const cd = Math.cos(this.declination);
    (uSunDir.value as Vector3).set(cd * Math.cos(this.dayAngle), Math.sin(this.declination), cd * Math.sin(this.dayAngle)).normalize();
    uSkyAngle.value = -this.dayAngle;
    // the comet: far out in one part of the sky, its tail streaming away from the sun
    // (at the fast speeds the other worlds would leap about the sky every frame: they keep the places they had)
    if (this.yearsPerSecond < 0.5) this.skyYear = this.simYearShown;
    this.skyworks?.update(this.time, this.skyYear, uSunDir.value as Vector3);
    this.farSky.update(this.time, dt, this.cam.camera.position);
    if (this.cometMesh) {
      const age = this.time - this.cometFrom;
      const on = age >= 0 && age < this.cometFor;
      this.cometMesh.visible = on;
      if (on) {
        this.uComet.value = Math.min(1, age / 3, (this.cometFor - age) / 8);
        const d = this.cometDir, sun = uSunDir.value as Vector3;
        const tail = tmpA.copy(d).sub(sun).addScaledVector(d, -tmpA.copy(d).sub(sun).dot(d));
        if (tail.lengthSq() < 1e-6) tail.set(0, 1, 0).addScaledVector(d, -d.y);
        tail.normalize();
        const side = tmpB.crossVectors(d, tail).normalize();
        this.cometMesh.matrix.makeBasis(tail, side, tmpC.copy(d).negate());
        this.cometMesh.matrix.setPosition(d.x * COMET_AT, d.y * COMET_AT, d.z * COMET_AT);
        this.cometMesh.matrixWorldNeedsUpdate = true;
      }
    }
    const mi = this.look?.moonTilt ?? 0.09;
    const md = (uMoonDir.value as Vector3).set(Math.cos(this.moonAngle), Math.sin(mi) * Math.sin(this.moonAngle), Math.sin(this.moonAngle)).normalize();
    this.moon.position.copy(md).multiplyScalar(this.moonDistance);
    (uMoonBody.value as Vector4).set(this.moon.position.x, this.moon.position.y, this.moon.position.z, this.moon.visible ? MOON_RADIUS * this.moon.scale.x : 0);
    if (this.creatures) { const mb = this.creatures.moonBody; mb.x = this.moon.position.x; mb.y = this.moon.position.y; mb.z = this.moon.position.z; mb.w = this.moon.visible ? MOON_RADIUS * this.moon.scale.x : 0; }
    (uMoonBody2.value as Vector4).w = 0;
    this.moon.rotation.y = -this.moonAngle;
    if (this.moon2?.visible) {
      const a2 = this.moonAngle * (this.look?.moon2Pace ?? 2.3) + 1, t2 = this.look?.moon2Tilt ?? 0.4;
      this.moon2.position.set(Math.cos(a2) * 3.4, Math.sin(t2) * Math.sin(a2) * 3.4, Math.sin(a2) * 3.4 * Math.cos(t2));
      (uMoonBody2.value as Vector4).set(this.moon2.position.x, this.moon2.position.y, this.moon2.position.z, MOON_RADIUS * this.moon2.scale.x);
    }
    if (this.moon3?.visible) { const a = this.moonAngle * 1.6 + 2.4; this.moon3.position.set(Math.cos(a) * 4.4, Math.sin(0.25) * Math.sin(a) * 4.4, Math.sin(a) * 4.4); }
    if (this.moon4?.visible) { const a = this.moonAngle * 3.1 + 4; this.moon4.position.set(Math.cos(a) * 2.75, Math.sin(0.15) * Math.sin(a) * 2.75, Math.sin(a) * 2.75); }
    // the tides and the night's light follow whichever moon pulls hardest (with the far moon gone, a nearer one)
    if (!this.moon.visible) {
      let best: Mesh | null = null, pull = 0;
      for (const m of [this.moon2, this.moon3, this.moon4]) if (m?.visible) { const p = Math.pow(m.scale.x, 3) / Math.pow(m.position.length(), 3); if (p > pull) { pull = p; best = m; } }
      if (best) (uMoonDir.value as Vector3).copy(best.position).normalize();
    }
    // a breakup being played out, and the ring drawn in with it
    const drawn = this.moonBreak ? this.moonBreak.frame(dt, this.moonAngle) : 0;
    const ringShow = this.moonBreak?.running && this.moonBreak.makesRing ? drawn * Math.max(0.3, this.skyRing) : this.skyRing;
    this.uRingAmt.value = Math.min(1, ringShow * 1.1);
    if (this.ringMesh) this.ringMesh.visible = ringShow > 0.02;
    uRing.value = Math.min(1, ringShow);
    // the companion sun trails the main one by a wide angle
    const s2 = this.dayAngle + (this.look?.star2Angle ?? 0.9);
    (uSun2Dir.value as Vector3).set(cd * Math.cos(s2), Math.sin(this.declination) + (this.look?.star2Lift ?? 0.15), cd * Math.sin(s2)).normalize();

    // era colour grade
    const w = this.eraWarmth;
    const target = w >= 0 ? GRADE_NEUTRAL.clone().lerp(GRADE_WARM, w) : GRADE_NEUTRAL.clone().lerp(GRADE_COLD, -w);
    target.lerp(GRADE_SICK, this.eraHaze);
    (uGradeTint.value as Vector3).lerp(target, Math.min(1, dt * 0.8));
    (uHazeTint.value as Vector3).lerp(HAZE_BLUE.clone().lerp(HAZE_SICK, this.eraHaze), Math.min(1, dt * 0.8));
    uHazeAmount.value += (this.eraHaze * 0.35 - uHazeAmount.value) * Math.min(1, dt * 0.8);

    // lightning: storms flicker, often with a quick second flash
    for (const b of uBolts) (b.value as Vector4).w *= Math.exp(-dt * 16);
    this.boltTimer -= dt;
    if (this.grid && this.stormCells.length && (this.boltTimer <= 0 || this.boltEcho >= 0)) {
      const slot = Math.floor(Math.random() * uBolts.length);
      const echo = this.boltEcho >= 0;
      const c = echo ? this.boltEcho : this.stormCells[Math.floor(Math.random() * this.stormCells.length)]!;
      const g = this.grid.pos;
      (uBolts[slot]!.value as Vector4).set(g[c * 3]! + (Math.random() - 0.5) * 0.02, g[c * 3 + 1]! + (Math.random() - 0.5) * 0.02, g[c * 3 + 2]! + (Math.random() - 0.5) * 0.02, 2 + Math.random() * 3);
      const v = uBolts[slot]!.value as Vector4;
      const l = Math.hypot(v.x, v.y, v.z);
      v.x /= l; v.y /= l; v.z /= l;
      this.boltEcho = !echo && Math.random() < 0.45 ? c : -1;
      if (!echo) this.boltTimer = 0.15 + Math.random() * (5 / this.stormCells.length);
    }
    if (this.ownsFlash) {
      if (this.flashHold > 0) this.flashHold -= dt; else this.flashLevel *= Math.exp(-dt * this.flashFade);
      if (this.flashLevel < 0.004) this.flashFade = 2.2;
      uFlash.value = this.flashLevel;
    }
    this.veil = Math.max(0, this.veil - dt);
    this.eraHaze += (Math.max(this.eraHazeTarget, this.veil > 0 ? 0.4 : 0) - this.eraHaze) * Math.min(1, dt * 0.5);
    this.cam.update(dt);
    if (this.shake > 0) {
      this.shake -= dt;
      const a = Math.max(0, this.shake) * 0.0012 * this.cam.dist, p = this.cam.camera.position;
      p.set(p.x + Math.sin(this.time * 61) * a, p.y + Math.sin(this.time * 73) * a, p.z + Math.sin(this.time * 67) * a);
    }
    if (this.skyLook) this.aimAtSky();
    if (this.creatures) {
      this.creatures.season = this.tilt > 0 ? this.declination / this.tilt : 0;
      this.creatures.update(this.time, this.cam.dist, uSunDir.value as Vector3, this.cam.focusDir(this.tmpFocus), this.cam.camera);
      // echolocation shown as ripples of sound
      // (only from close by: from further off these were big bright hoops hanging in the sky)
      if (this.particles && this.cam.dist < 0.03 && Math.random() < dt * 1.5) for (const e of this.creatures.echoers(1)) this.particles.ripple(e.pos, e.size * 3 * wildScale(this.cam.dist));
      // depth of field while following a creature
      this.post.setFocus(this.following !== null || this.cinematic, this.cam.dist);
      if (this.following !== null) {
        const ind = this.creatures.byKey(this.following);
        if (ind) {
          const d = ind.pos.clone().normalize();
          this.cam.track(Math.atan2(d.z, d.x), Math.asin(Math.max(-1, Math.min(1, d.y))));
        }
      }
    }
    this.particles?.update(dt, this.time, this.lastCells, this.cam.focusDir(this.tmpFocus), this.cam.dist, this.stormCells);
    // first-person: ride on the followed creature's head
    if (this.firstPerson && this.following !== null && this.creatures) {
      const ind = this.creatures.byKey(this.following);
      if (ind) {
        const up = ind.pos.clone().normalize();
        const eye = ind.pos.clone().addScaledVector(up, ind.size * 2.2).addScaledVector(ind.fwd, ind.size * 0.8);
        const cam1 = this.cam.camera;
        cam1.position.copy(eye);
        cam1.up.copy(up);
        cam1.lookAt(eye.clone().addScaledVector(ind.fwd, 0.01).addScaledVector(up, -0.0008));
        cam1.near = 0.00008;
      }
    }
    const camR = this.cam.camera.position.length();
    uUnderwater.value = this.underwater && camR < 1 + uSeaKm.value * EXAG ? 1 : 0;
    this.cam.lookUp = uUnderwater.value;
    if (this.creatures) this.creatures.underwater = uUnderwater.value > 0;
    if (uUnderwater.value > 0 && this.look) {
      // the water's colour: bright and green-blue just under a sunlit surface, dark and blue further down and at night
      const down = 0.3 + 0.7 * Math.max(0, Math.min(1, (1 + uSeaKm.value * EXAG - camR) / 0.004));
      const up = this.cam.camera.position.clone().normalize();
      const day = Math.max(0, Math.min(1, (up.dot(uSunDir.value as Vector3) + 0.1) / 0.4));
      const a = this.look.oceanShallow, b = this.look.oceanDeep, light = (0.06 + 0.94 * day) * (1 - 0.6 * down) * 0.42;
      (uWaterFog.value as Vector4).set((a[0] + (b[0] - a[0]) * down) * light, (a[1] + (b[1] - a[1]) * down) * light, (a[2] + (b[2] - a[2]) * down) * light, 120);
    }
    if (this.vegetation) this.vegetation.autumn = this.tilt > 0 ? this.declination / this.tilt : 0;
    // the erosion bake runs a few iterations a frame until it is done, then the terrain keeps its result
    if (this.erosion && !this.erosion.finished) this.erosion.step(this.renderer, this.erosionPerFrame);
    else if (this.erosion && this.ground) void this.ground.readDetail(this.renderer, this.erosion);
    if (this.civ?.update(this.lastCells, this.speciesMap, performance.now(), dt)) { this.onNations?.(this.civ.nations); this.towns?.setTowns(this.civ.towns, this.civ.nations, this.civ.lanes); }
    // the date, carried forward between the simulation's reports so that work on a building site advances smoothly
    // (never more than a fraction of a second of sim time ahead of or behind the last report, however slow the frames)
    this.simYearShown = Math.max(this.simYearSeen - this.yearsPerSecond * 0.3, Math.min(this.simYearSeen + this.yearsPerSecond * 0.2, this.simYearShown + this.yearsPerSecond * dt));
    if (this.towns) this.towns.afoot = this.cam.afoot;
    this.riverMap?.step();
    this.towns?.update(this.cam.focusDir(this.tmpFocus), this.cam.dist, this.time, this.simYearShown, this.yearsPerSecond);
    this.marches?.update(performance.now() / 1000);
    this.updateTornadoes();
    this.caves?.update(this.cam.focusDir(this.tmpFocus), this.cam.dist);
    // bones are too small to matter from orbit, except in the fossil view
    if (this.boneMesh) this.boneMesh.visible = this.showFossils || this.cam.dist < 0.25;
    const hatch = uHatch.value as Vector4;
    if (hatch.w >= 0) { hatch.w += dt; if (hatch.w > 90) hatch.w = -1; }
    const mark = uMark.value as Vector4;
    if (mark.w >= 0) { mark.w += dt; if (mark.w > 120) mark.w = -1; }
    const wave = uWave.value as Vector4;
    if (wave.w >= 0) { wave.w += dt; if (wave.w > 40) wave.w = -1; }
    const imp = uImpact.value as Vector4;
    if (imp.w >= 0) { imp.w += dt; if (imp.w > 240) imp.w = -1; }
    if ((this.plumeTimer -= dt) <= 0) { this.plumeTimer = 1.5; this.updatePlumes(); }
    this.updateWeather();
    this.aurora?.setCameraRadius(this.cam.camera.position.length(), CLOUD_TOP);
    // the aurora breathes with the star's activity, and needs air to glow in
    // mostly quiet, now and then a strong display; storms on the star make it much stronger
    // (and while the magnetic field is turning over it is weak, and lets far more of the star's wind in: the lights
    // are brightest at the height of a pole flip, as well as wandering with the pole)
    this.flareGlow = Math.max(0, this.flareGlow - dt);
    uAurora.value = (1 + Math.min(1, this.flareGlow / 15) * 2) * Math.max(0.08, 0.38 + 0.3 * Math.sin(this.time * 0.037) + 0.22 * Math.sin(this.time * 0.011 + 1.3)) * this.solar * uAtmo.value * auroraBoost(this.fieldTurning);
    // The aurora shows only on the night side. Seen from well out over the day side there is none in view, and it
    // cost 2.3 ms a frame there for nothing (measured on a real GPU): it is not drawn at all then, nor when there is
    // no air for it to glow in.
    if (this.aurora) {
      const cam = this.cam.camera.position;
      const overDay = cam.dot(uSunDir.value as Vector3) / Math.max(1e-6, cam.length());
      this.aurora.mesh.visible = uAurora.value > 0.001 && !(overDay > 0.5 && this.cam.dist > 0.5);
    }
    this.data?.work();
    // (gone altogether by fifty-six million years: a trace of them too faint to see went on costing a sixth of the frame)
    uYouth.value = Math.max(0, Math.exp(-this.simYearShown / 20e6) - 0.06) / 0.94;
    if (this.ground) this.ground.youth = uYouth.value;
    if (this.towns && this.vegetation) { const a = this.vegetation.pigmentA, b = this.vegetation.pigmentB; (this.towns.uLeaf.value as Vector3).set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
    this.traffic?.update(this.cam.focusDir(this.tmpFocus), this.cam.dist);
    this.machineCities?.update(this.cam.dist);
    this.visitors?.update(this.time, this.cam.dist);
    const port = this.traffic?.launch(this.time) ?? -1;
    if (port >= 0) this.launchAt(port);
    this.terrain?.update(this.cam.camera);
    this.ocean?.update(this.renderer, this.cam.camera, this.time, this.keepSeaPatch);
    this.vegetation?.update(this.cam.focusDir(this.tmpFocus), this.cam.dist, this.cam.camera.position, this.renderer);
    // (their models are not fetched until the camera first comes close enough to see any of them)
    if (this.props && !this.propsAsked && this.cam.dist < this.props.uShow.value) { this.propsAsked = true; void this.loadPropModels(); }
    this.props?.update(this.cam.focusDir(this.tmpFocus), this.cam.dist);
    if (this.afootEye > 0 && this.cam.afoot > 0.5) {
      if (this.vegetation) this.vegetation.uNear.value = this.afootEye * 0.7;
      if (this.towns) this.towns.uNear.value = Math.min(this.towns.uNear.value, this.afootEye * 0.5);
    }
    const c = this.cam.camera;
    const far = c.position.length() + this.moonDistance + 4;
    c.far = far;
    c.updateProjectionMatrix();
    this.sky.position.copy(c.position);
    this.sky.scale.setScalar((far * 0.9) / 400);
    guardUniforms();
    // (Raised a little from orbit after a GPU check found the night side so dark that land could hardly be told
    // from sea. The cap only matters in dark scenes: a daylit view never asks for this much.)
    this.post.maxExposure = 2.1 + 1.5 * Math.max(0, Math.min(1, (1.2 - this.cam.dist) / 1.0));
    if (this.clouds) this.clouds.jitter.value = this.post.temporal ? 1 : 0.3;
    this.clouds?.render(this.renderer, this.cam.camera);
    this.post.render(dt);
    if (dt > 0) this.fpsAvg += (1 / dt - this.fpsAvg) * 0.05;
  }
}

/** How much brighter the auroras burn for a weak magnetic field: as usual while it is steady, two and a half times at the height of a pole flip. */
export function auroraBoost(fieldTurning: number): number {
  return 1 + 1.5 * Math.max(0, Math.min(1, fieldTurning));
}
