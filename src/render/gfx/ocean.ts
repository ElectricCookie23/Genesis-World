// The sea: a quadtree cube-sphere at sea level, moved and shaded by the FFT wave field.
// Wave strength follows the simulation's wind; colour comes from this world's water, its depth
// (measured through the water to the real sea bed behind it), plankton and ice.
import { DoubleSide, MeshBasicNodeMaterial, type PerspectiveCamera, type Texture, type WebGPURenderer } from 'three/webgpu';
import {
  abs, sqrt, step, cameraPosition, cameraViewMatrix, dot, exp, float, frontFacing, length, log2, max, min, mix, normalize, positionView, positionWorld, pow, reflect,
  screenUV, select, sin, smoothstep, texture, vec2, vec3, vec4, viewportDepthTexture, viewportSharedTexture, cameraNear, cameraFar, perspectiveDepthToViewZ,
} from 'three/tsl';
import { secondSun } from '../lighting';
import { EXAG, strikeLight, uHatch, uOverlay, uHazeAmount, uHazeTint, uMoonDir, uMoonLight, uOceanFill, uSeaGlow, uSeaKm, uSun2, uSun2Dir, uSunDir, uTideKm, uTime, uUnderwater, uWave } from '../common';
import { OceanFFT } from './fft';
import { uLook } from './look';
import { samplePlanet, type PlanetData } from './planetdata';
import { QuadSphere, patchNodes } from './quadsphere';
import type { CivMap } from './civmap';
import { eclipseLight } from './eclipse';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Planet radii per metre of open-sea wave tile. The world is a miniature, so waves are scaled to read well near the camera. */
export const WAVE_METRE = 2.2e-5;
/** Wave heights are stretched a little, like the terrain's relief. */
const WAVE_LIFT = 1.7;
/** Wind speed the wave spectrum is built for (m/s); local wind scales it up and down. */
const REFERENCE_WIND = 11;

export class OceanSurface {
  readonly sphere: QuadSphere;
  readonly fft: OceanFFT;
  maxLevel = 11;
  split = 5;
  private readonly dispNodes: N[] = [];
  private readonly detailNodes: N[] = [];
  private frame = 0;
  /** Run the wave simulation every n-th frame (1 = every frame). */
  fftEvery = 1;
  /** Texture node of the mid-scale wave detail (slopes, foam, Jacobian) and its tile size, for caustics on the sea bed. */
  readonly causticNode: N;
  readonly causticTile: number;

  constructor(data: PlanetData, cloudShadow: (p: N) => N, erosionTex: Texture, resolution = 256, seed = 1, civ?: CivMap, segments = 32, maxPatches = 1000) {
    this.fft = new OceanFFT(resolution, seed);
    this.fft.setWind(REFERENCE_WIND, 0.6);
    const outs = this.fft.outputs;
    for (const o of outs) {
      this.dispNodes.push(texture(o.displacement));
      this.detailNodes.push(texture(o.detail));
    }
    this.causticNode = this.detailNodes[1];
    this.causticTile = outs[1]!.length * WAVE_METRE;
    const tiles = outs.map((o) => o.length * WAVE_METRE);
    const material = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide });
    material.depthWrite = true;

    const weights = (dir: N): N => { const a = pow(abs(dir), vec3(8, 8, 8)); return a.div(a.x.add(a.y).add(a.z)); };
    /** How rough the sea is here: calm in still air, heavy under strong wind and storms. */
    const seaState = (X: N, C: N): N => mix(float(0.28), float(1.75), X.b).mul(smoothstep(0.7, 1.0, C.a).mul(0.5).add(1));
    /** Waves die down where the water gets shallow. */
    const shoaling = (elev: N, level: N): N => smoothstep(0.0, 0.12, level.sub(elev));

    // ---------------- vertex: sea level with tides, then the waves
    const pn = patchNodes();
    const vDir: N = pn.dir;
    const tide = dot(vDir, uMoonDir).pow2().sub(1 / 3).mul(uTideKm); // squared by multiplying: a power of a negative number is undefined on a GPU
    const fillKm = float(1).sub(uOceanFill).mul(-7.5);
    const levelKm: N = uSeaKm.add(tide).add(fillKm);
    const vA: N = (samplePlanet(data.height, vDir) as any).level(0);
    const vX: N = (samplePlanet(data.extra, vDir) as any).level(0);
    const vC: N = (samplePlanet(data.life, vDir) as any).level(0);
    const vState = seaState(vX, vC).mul(shoaling(vA.r, levelKm)).mul(float(1).sub(vX.a));
    const vw = weights(vDir);
    // spacing of this patch's vertices: waves shorter than that are left to the shading
    const spacing: N = pn.size.mul(2 / segments);
    let lift: N = float(0);
    let slide: N = vec3(0, 0, 0);
    for (let c = 0; c < 2; c++) {
      const T = tiles[c]!;
      const lod = log2(spacing.div(T / resolution)).add(1).clamp(0, 9);
      const fade = float(1).sub(smoothstep(T * 0.12, T * 0.45, spacing));
      const s = (uvn: N): N => (this.dispNodes[c].sample(uvn) as any).level(lod);
      const dx: N = s(vDir.zy.div(T)), dy: N = s(vDir.xz.div(T)), dz: N = s(vDir.xy.div(T));
      lift = lift.add(dx.g.mul(vw.x).add(dy.g.mul(vw.y)).add(dz.g.mul(vw.z)).mul(fade));
      slide = slide.add(vec3(0, dx.b, dx.r).mul(vw.x).add(vec3(dy.r, 0, dy.b).mul(vw.y)).add(vec3(dz.r, dz.b, 0).mul(vw.z)).mul(fade));
    }
    const tangentSlide: N = slide.sub(vDir.mul(dot(slide, vDir)));
    material.positionNode = vDir.mul(float(1).add(levelKm.mul(EXAG)).add(lift.mul(vState).mul(WAVE_METRE * WAVE_LIFT)).sub(pn.skirt.mul(pn.size).mul(0.02).mul(float(1).sub(uUnderwater))))
      .add(tangentSlide.mul(vState).mul(WAVE_METRE));

    // ---------------- fragment
    const P: N = positionWorld;
    const dir: N = normalize(P);
    const A: N = samplePlanet(data.height, dir);
    const C: N = samplePlanet(data.life, dir);
    const X: N = samplePlanet(data.extra, dir);
    const tideF = dot(dir, uMoonDir).pow2().sub(1 / 3).mul(uTideKm);
    const level: N = uSeaKm.add(tideF).add(float(1).sub(uOceanFill).mul(-7.5));
    const depthKm: N = level.sub(A.r);
    const iceRaw: N = X.a;
    const state: N = seaState(X, C).mul(shoaling(A.r, level));
    const w = weights(dir);
    const V: N = normalize(cameraPosition.sub(P));
    const camDist: N = cameraPosition.sub(P).length();
    const L: N = uSunDir, M: N = uMoonDir;

    // wave slopes, foam and folding from all three cascades
    let grad: N = vec3(0, 0, 0);
    let foamTex: N = float(0);
    let fold: N = float(0);
    for (let c = 0; c < 3; c++) {
      const T = tiles[c]!;
      const s = (uvn: N): N => this.detailNodes[c].sample(uvn);
      // the smallest waves are laid out along gently bent lines: in straight rows their repeats showed as a woven grid
      // in the glitter (the larger ones are not bent, as they also shape the water and the two must agree)
      const q: N = dir.div(T), at: N = c === 2 ? q.add(sin(q.yzx.mul(0.61)).mul(0.35)).add(sin(q.zxy.mul(0.23)).mul(0.8)) : q;
      const ex: N = s(at.zy), ey: N = s(at.xz), ez: N = s(at.xy);
      // A wave pattern repeats every tile. Seen from far enough that a tile is a few dozen pixels, the repeats line up
      // into a fine diamond grid over the whole sea (seen on a real GPU from mid height). Each set of waves is faded
      // out before its tile gets that small; the wide glitter further on stands for waves too small to see.
      const seen = float(1).sub(smoothstep(T * (c === 2 ? 22 : 7), T * (c === 2 ? 60 : 24), camDist));
      grad = grad.add(vec3(0, ex.g, ex.r).mul(w.x).add(vec3(ey.r, 0, ey.g).mul(w.y)).add(vec3(ez.r, ez.g, 0).mul(w.z)).mul(seen));
      const f = ex.b.mul(w.x).add(ey.b.mul(w.y)).add(ez.b.mul(w.z));
      const j = ex.a.mul(w.x).add(ey.a.mul(w.y)).add(ez.a.mul(w.z));
      foamTex = max(foamTex, f.mul(c === 2 ? 0.7 : 1).mul(seen));
      fold = fold.add(float(1).sub(j).max(0).mul(c === 0 ? 1 : 0.6).mul(seen));
    }
    grad = grad.mul(state).mul(WAVE_LIFT);
    const Nw: N = normalize(dir.sub(grad.sub(dir.mul(dot(grad, dir)))));
    // seen from below, the surface faces down
    const Nrm: N = select(frontFacing, Nw, Nw.negate());

    // ---- what lies behind the surface: distance through the water to the sea bed, and the bed itself, bent by the waves
    const viewDirZ = normalize(positionView).z;
    const tFrag = length(positionView);
    const solidAt = (uvn: N): N => perspectiveDepthToViewZ(viewportDepthTexture(uvn), cameraNear, cameraFar).div(viewDirZ);
    const pathStraight = max(solidAt(screenUV).sub(tFrag), 0);
    const bendView: N = cameraViewMatrix.mul(vec4(Nw.sub(dir), 0)).xy;
    const bendAmt = float(1).sub(exp(pathStraight.mul(-4000))).mul(0.035).div(camDist.mul(6).add(1));
    const uvBent = screenUV.add(bendView.mul(bendAmt));
    const pathBent = solidAt(uvBent).sub(tFrag);
    // never pull in something that is in front of the water
    const useBent = pathBent.greaterThan(0);
    const uvR = select(useBent, uvBent, screenUV);
    const path: N = select(useBent, pathBent, pathStraight);
    const behind: N = viewportSharedTexture(uvR).rgb;

    // ---- the colour of the water itself
    const shallow: N = vec3(uLook.oceanShallow), deep: N = vec3(uLook.oceanDeep);
    const strongest = max(max(shallow.x, shallow.y), shallow.z);
    const absorb: N = vec3(1.08, 1.08, 1.08).sub(shallow.div(strongest));
    // Water is never perfectly clear: besides taking colours one by one it clouds everything a little, so what stands
    // in it fades below the surface. (An animal wading shin-deep showed its legs to the toes as if it stood on glass,
    // seen on a real GPU: its own colour of light passed through metres of water untouched.)
    const transmit: N = exp(absorb.mul(path).mul(-3200)).mul(exp(path.mul(-1800)));
    const sunH = dot(dir, L);
    const day = smoothstep(-0.14, 0.24, sunH);
    const sunColor: N = mix(vec3(uLook.dusk), vec3(uLook.star), smoothstep(-0.05, 0.4, sunH));
    const shadow: N = cloudShadow(P);
    const eclipse: N = eclipseLight(P);
    const sunVis = smoothstep(-0.08, 0.1, sunH).mul(shadow).mul(eclipse);

    let body: N = mix(shallow.mul(0.6), deep, float(1).sub(exp(path.mul(-950))));
    // plankton blooms stain the water
    body = mix(body, mix(body, vec3(uLook.pigmentA), 0.45).mul(1.3), C.b.mul(0.55));
    const moonUp = smoothstep(-0.1, 0.25, dot(dir, M));
    const night = float(1).sub(day);
    const moonAmb: N = vec3(uLook.moon).mul(uMoonLight.mul(0.05)).mul(moonUp).mul(night);
    const ambient: N = mix(vec3(uHazeTint), vec3(0.6, 0.6, 0.6), 0.4).mul(0.3).mul(day).mul(eclipse.mul(0.75).add(0.25)).add(moonAmb.mul(0.6)).add(vec3(0.004, 0.007, 0.008));
    const bodyLit: N = body.mul(sunColor.mul(sunVis).mul(max(dot(Nw, L), 0).mul(0.6).add(0.4)).mul(0.95).add(secondSun(Nw, dir)).add(ambient));
    let water: N = behind.mul(transmit).add(bodyLit.mul(vec3(1, 1, 1).sub(transmit)));
    // light glowing through the thin tops of waves, looking toward the star
    const crest = smoothstep(0.05, 0.5, fold.mul(state));
    const through = pow(max(dot(V, L.sub(dir.mul(dot(L, dir))).normalize().negate()), 0), 3);
    water = water.add(shallow.mul(sunColor).mul(crest).mul(through).mul(sunVis).mul(0.55));

    // ---- reflection of the sky, the star and the moon
    const R: N = reflect(V.negate(), Nrm);
    const upness = max(dot(R, dir), 0);
    const overcast = smoothstep(0.35, 0.9, C.a);
    const zenith: N = vec3(uHazeTint).mul(0.62);
    const horizon: N = mix(vec3(uHazeTint), vec3(1, 1, 1), 0.45).mul(0.9);
    let sky: N = mix(horizon, zenith, pow(upness, 0.55)).mul(day.mul(0.95).add(0.012));
    sky = mix(sky, sky.add(vec3(uLook.dusk).mul(0.5).mul(pow(max(dot(R, L), 0), 6))), smoothstep(0.35, -0.05, sunH).mul(day));
    sky = mix(sky, vec3(0.55, 0.56, 0.6).mul(day.mul(0.8).add(0.01)), overcast.mul(0.75)).add(moonAmb.mul(0.5));
    // far away the waves are smaller than a pixel: their slopes widen the glitter instead (Cox and Munk)
    const far = smoothstep(0.015, 0.5, camDist);
    const windMs = state.mul(REFERENCE_WIND);
    const farPower = float(2).div(windMs.mul(0.00512).add(0.003)).sub(2);
    const power = mix(float(520), farPower.mul(1.6), far);
    const H: N = normalize(V.add(L));
    const nh = max(dot(Nrm, H), 0);
    const fresnel = float(0.02).add(pow(float(1).sub(dot(Nrm, V).clamp(0, 1)), 5).mul(0.98).mul(mix(float(1), float(0.55), far)));
    // From far off the glitter is a wide soft patch; at full strength it burned out to a white blob a quarter of the
    // planet wide on a real display, so it is held back and capped with distance.
    const glint = pow(nh, power).mul(power.add(8)).mul(0.0398).mul(sunVis).mul(smoothstep(0.0, 0.06, dot(Nrm, L))).mul(mix(float(1), float(0.4), far)).min(mix(float(60), float(1.6), far));
    // the second sun, where there is one, lays its own path on the water
    const glint2 = pow(max(dot(Nrm, normalize(V.add(uSun2Dir))), 0), power).mul(power.add(8)).mul(0.0398).mul(smoothstep(0, 0.06, dot(Nrm, uSun2Dir))).mul(smoothstep(-0.02, 0.1, dot(dir, uSun2Dir))).mul(mix(float(0.45), float(0.18), far)).min(mix(float(30), float(0.8), far)).mul(uSun2);
    const Hm: N = normalize(V.add(M));
    const moonGlint = pow(max(dot(Nrm, Hm), 0), power).mul(power.add(8)).mul(0.0398).mul(moonUp).mul(night).mul(0.012).mul(mix(float(1), float(0.04), far)).min(mix(float(0.35), float(0.06), far)); // (from orbit it was a soft brown disc on the night side, and from low down a white one as bright as the sun's)
    let color: N = mix(water, sky, fresnel).add(sunColor.mul(glint).add(vec3(uLook.star2).mul(glint2)).mul(fresnel.mul(4).add(0.25).min(1))).add(vec3(uLook.moon).mul(moonGlint).mul(uMoonLight));

    // ---- foam: where waves fold over, in storms, and along the shore
    // from far away single whitecaps cannot be seen: they become a faint paling of rough water
    const whitecaps = mix(foamTex.mul(smoothstep(0.75, 1.5, state)).add(smoothstep(1.45, 2.3, state).mul(fold).mul(0.6)), smoothstep(1.0, 2.2, state).mul(0.08), far);
    // (only where the bed rises to a shore: over a wide flat shelf, shallow from end to end, the foam was a white band with teeth)
    const aside: N = normalize(vec3(dir.z, 1e-4, dir.x.negate())), rise = (t: N): N => (samplePlanet(data.height, normalize(dir.add(t.mul(0.005)))) as N).r.sub(A.r);
    const sloping = smoothstep(0.04, 0.14, length(vec2(rise(aside), rise(dir.cross(aside)))));
    const shore = float(1).sub(smoothstep(0.0, 0.11, depthKm)).mul(sloping);
    const swash = sin(depthKm.mul(95).sub(uTime.mul(1.2)).add(grad.x.add(grad.z).mul(9))).mul(0.5).add(0.5);
    const edge = float(1).sub(smoothstep(0.0, 0.00009, path));
    // the line at the water's edge comes and goes with the swash and the wave foam: drawn solid it was a hard white
    // rim along every shore (seen on a real GPU from the ground)
    // (A second GPU check still found the rim solid, and a polygon with sharp corners round a small island: the swash
    // has the same phase all along a straight shore, so the line only pulsed as a whole. It is now broken along its
    // length as well, with real gaps, and is fainter.)
    const along = sin(dir.x.mul(5200).add(dir.z.mul(3100)).add(uTime.mul(0.35))).mul(sin(dir.y.mul(4700).sub(dir.x.mul(2900)).sub(uTime.mul(0.27))));
    const lace = smoothstep(0.25, 0.85, swash.mul(0.5).add(along.mul(0.38)).add(foamTex.mul(0.6)));
    const shoreFoam = shore.mul(smoothstep(0.55, 0.95, swash)).mul(0.6).add(edge.mul(lace).mul(0.55)).mul(smoothstep(-0.05, 0.02, depthKm));
    const foam = max(whitecaps, shoreFoam).clamp(0, 1);
    const whiteLit: N = sunColor.mul(sunVis).mul(max(dot(dir, L), 0).mul(0.8).add(0.2)).add(secondSun(dir, dir)).add(ambient.mul(1.6));
    color = mix(color, vec3(0.94, 0.96, 0.97).mul(whiteLit), foam.mul(0.92));
    // glowing plankton, stirred by breaking waves at night
    // seen close, the glow sits in the foam and the wave tops; from far away it is only a faint, even tint
    color = color.add(vec3(0.05, 0.75, 0.95).mul(C.b).mul(mix(foam.add(crest.mul(0.6)).add(0.03), float(0.012), far)).mul(night).mul(uSeaGlow).mul(1.5));

    // ---- sea ice: pale sheets split by blue leads
    const e1: N = texture(erosionTex, dir.zy.mul(9)).mul(w.x).add(texture(erosionTex, dir.xz.mul(9)).mul(w.y)).add(texture(erosionTex, dir.xy.mul(9)).mul(w.z));
    const e2: N = texture(erosionTex, dir.zy.mul(70)).mul(w.x).add(texture(erosionTex, dir.xz.mul(70)).mul(w.y)).add(texture(erosionTex, dir.xy.mul(70)).mul(w.z));
    const ice = smoothstep(0.35, 0.6, iceRaw.add(e1.r.sub(0.5).mul(0.5)));
    // (seen from high up, the fine cracks were one small picture laid side by side like tiles: they fade into an even tint
    // there, and long cracks that bend as they go, read from the same picture turned and bent, take their place)
    const high: N = smoothstep(0.03, 0.14, cameraPosition.sub(positionWorld).length());
    const bent: N = vec3(dir.y.mul(1.7).add(dir.x), dir.z.mul(1.3).sub(dir.y), dir.x.mul(1.1).add(dir.z.mul(0.8))).mul(4.3).add(e1.r.mul(0.22));
    const long: N = texture(erosionTex, bent.xy).r.mul(0.6).add(texture(erosionTex, bent.zx.mul(1.37)).r.mul(0.4));
    const leads = mix(pow(float(1).sub(abs(e2.r.mul(2).sub(1))), 10).mul(0.8), float(0.1), high).add(pow(float(1).sub(abs(long.mul(2).sub(1))), 22).mul(0.55).mul(high)).min(0.85);
    const iceColor: N = mix(vec3(0.9, 0.94, 0.98), vec3(0.25, 0.6, 0.9), leads).mul(whiteLit);
    color = mix(color, iceColor, ice);

    // ---- ships and platforms: dotted lines of lamps along the sea lanes, lone lights off advanced coasts
    if (civ) {
      const CA: N = samplePlanet(civ.a, dir);
      const CB: N = samplePlanet(civ.b, dir);
      const RD: N = samplePlanet(civ.roads.texture, dir);
      const strongest = max(max(CA.r, CA.g), CA.b);
      const hue: N = mix(vec3(1.0, 0.82, 0.55), CA.rgb.div(max(strongest, 0.04)), smoothstep(0.05, 0.3, strongest));
      const laneDist: N = RD.rgb.sub(0.5).mul(2 * civ.roads.range).length();
      const code = RD.a.mul(255);
      const isLane = smoothstep(127, 128, code);
      const px = camDist.mul(0.0011);
      const laneW = float(0.00016);
      const lane = smoothstep(laneW.add(px), laneW.mul(0.4), laneDist).mul(isLane).mul(laneW.div(laneW.add(px.mul(0.8))).clamp(0.3, 1));
      // ships are separate points of light moving slowly along the lane
      const along = dot(dir, vec3(0.37, 0.71, 0.59)).mul(2600).add(uTime.mul(0.05));
      const ships = smoothstep(0.72, 0.95, sin(along).mul(0.5).add(0.5));
      const platforms = smoothstep(0.985, 0.995, e2.g.mul(0.5).add(e2.r.mul(0.5)).add(e1.r.mul(0.12))).mul(smoothstep(0.82, 0.95, CB.g)).mul(smoothstep(0.2, 0.5, strongest)).mul(float(1).sub(smoothstep(0.25, 0.6, depthKm)));
      color = color.add(hue.mul(lane.mul(ships).mul(0.9).add(platforms.mul(1.6))).mul(night).mul(float(1).sub(ice)));
    }

    // a meteor strike sends a bright ring across the sea as well
    color = color.add(strikeLight(dir, e1.r));
    // a tsunami: a broken white front that runs out over the sea with foam behind it
    const waveAge: N = max(uWave.w, 0);
    const waveAhead = sqrt(max(float(2).sub(dot(dir, uWave.xyz).mul(2)), 0)).sub(waveAge.mul(0.016).add(0.006));
    const wave = select(waveAhead.greaterThan(0), exp(waveAhead.div(0.002).pow2().negate()), exp(waveAhead.div(0.012)));
    color = color.add(vec3(0.5, 0.56, 0.58).mul(wave).mul(smoothstep(0.35, 0.65, e1.r).mul(0.85).add(0.15)).mul(exp(waveAge.mul(-0.12))).mul(step(0, uWave.w)).mul(float(1).sub(night.mul(0.92))));

    // a mass hatching lights the sea from below: a glow that spreads from where it began, then fades
    const hatchAge: N = max(uHatch.w, 0);
    const hatchAng = sqrt(max(float(2).sub(dot(dir, uHatch.xyz).mul(2)), 0));
    const hatchGlow = exp(hatchAng.div(hatchAge.mul(0.006).add(0.03)).pow2().negate()).mul(exp(hatchAge.mul(-0.06))).mul(smoothstep(0, 2, hatchAge)).mul(step(0, uHatch.w));
    color = color.add(mix(vec3(0.1, 0.9, 0.8), vec3(uLook.pigmentB), 0.3).mul(hatchGlow).mul(e2.r.mul(0.9).add(0.5)).mul(night.mul(1.6).add(0.25)));

    // ---- from below: the bright window of sky overhead, darkness beyond it
    const cosUp = max(dot(V, Nw.negate()), 0);
    const windowAmt = smoothstep(0.62, 0.72, cosUp);
    const below: N = mix(deep.mul(0.6).add(shallow.mul(0.12)).mul(day.add(0.03)), sky.mul(1.4).add(sunColor.mul(pow(max(dot(V.negate(), L).negate(), 0), 40)).mul(4).mul(sunVis)), windowAmt);
    // shafts of light fan down from the surface around the star's image
    const sunBelow: N = L.sub(dir.mul(dot(L, dir)));
    const fan = sin(dot(dir.cross(V), normalize(sunBelow.add(vec3(1e-4, 0, 0)))).mul(55).add(grad.x.mul(14)).add(uTime.mul(0.6))).mul(0.5).add(0.5);
    const shafts = pow(fan, 5).mul(windowAmt.mul(0.7).add(0.3)).mul(pow(max(dot(V.negate(), L).negate(), 0), 2)).mul(sunVis).mul(0.55);
    color = select(frontFacing, color, below.add(mix(shallow, vec3(1, 1, 1), 0.4).mul(sunColor).mul(shafts)));

    const OV: N = samplePlanet(data.overlay, dir);
    color = mix(color, OV.rgb.mul(OV.rgb).mul(0.85), select(frontFacing, uOverlay, float(0)));
    // aerial perspective, as on land
    const rim = pow(float(1).sub(dot(dir, V).clamp(0, 1)), 3);
    const haze: N = vec3(uHazeTint).mul(day.mul(0.9).add(0.02));
    color = mix(color, haze, select(frontFacing, rim.mul(0.3).mul(smoothstep(0.03, 0.9, camDist)).add(uHazeAmount).clamp(0, 0.9), float(0)));
    material.colorNode = color;
    void min; void vec2;

    this.sphere = new QuadSphere(material, segments, maxPatches);
    this.sphere.mesh.renderOrder = 1;
  }

  /** Advance the waves and choose the patches to draw. */
  update(renderer: WebGPURenderer, camera: PerspectiveCamera, time: number, keep?: (face: number, x0: number, y0: number, size: number) => boolean): void {
    // (from high up the waves are too small to be seen moving: they cost four milliseconds a frame there)
    // (and where no sea is in view there are none to work out)
    const every = camera.position.length() > 1.2 ? this.fftEvery * 4 : this.fftEvery, first = this.frame === 0;
    if (this.frame++ % every === 0 && (first || this.sphere.patchCount > 0)) {
      const outs = this.fft.update(renderer, time * 0.75, 1.15, first ? -1 : Math.floor(this.frame / every));
      for (let c = 0; c < outs.length; c++) {
        this.dispNodes[c].value = outs[c]!.displacement;
        this.detailNodes[c].value = outs[c]!.detail;
      }
    }
    this.sphere.update(camera, this.split, this.maxLevel, keep);
  }
}
