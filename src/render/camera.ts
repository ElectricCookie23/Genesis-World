// One continuous camera from deep space down to the ground.
import { PerspectiveCamera, Vector3 } from 'three/webgpu';

const Y = new Vector3(0, 1, 0);
const tmpS = new Vector3();
const tmpN = new Vector3();
const tmpE = new Vector3();
const tmpF = new Vector3();
const tmpUp = new Vector3();
const tmpFocus = new Vector3();
const tmpEye = new Vector3();
const tmpGaze = new Vector3();
const tmpP = new Vector3();

export const MIN_DIST = 0.003;
export const MAX_DIST = 60;
/**
 * The height of the eye of someone standing in a street, in planet radii. A house is drawn about 0.0005 wide with
 * walls 0.00025 high (two rows of windows), so this is a little over half a storey: the eye of something the size
 * its doors are made for.
 */
export const EYE_HEIGHT = 0.000126;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class OrbitCamera {
  readonly camera: PerspectiveCamera;
  /** Focus point on the surface (radians). */
  lon = 0.6;
  lat = 0.35;
  /** Distance from the focus point. */
  dist = 2.5;
  heading = 0;
  /** User tilt offset in radians (negative = look more toward the horizon). */
  tiltOffset = 0;
  /** 1 lets a positive tilt raise the gaze above the focus point (used under water); 0 keeps it on the ground. */
  lookUp = 0;
  /** Raises the gaze off the ground by this many times the camera's distance: for looking at the sky from the surface. */
  sky = 0;
  private tLon = this.lon;
  private tLat = this.lat;
  private tDist = this.dist;
  private tHeading = 0;
  private tTilt = 0;
  /**
   * On foot. The ordinary camera looks at a point on the ground from a distance, and cannot come nearer than ten
   * houses' height; on foot the eye is at that point, a little above the ground, and looks along the way it faces.
   * `foot` goes smoothly from 0 (the ordinary camera) to 1 (standing); `eye` is the height stood at.
   */
  private tFoot = 0;
  private foot = 0;
  private eye = EYE_HEIGHT;
  /** The ground height the camera keeps itself over: smoothed in space and in time (see `update`). */
  private groundEase = 0;
  /** Set when the visitor tries to come nearer than the camera's nearest; whoever acts on it clears it. */
  askedDown = false;
  /** Seconds since the last user input. */
  idle = 0;
  autoOrbit = 0.012;
  enabled = true;
  /** Returns terrain radius at a unit direction. */
  groundRadius: (x: number, y: number, z: number) => number = () => 1;
  private pointers = new Map<number, { x: number; y: number; button: number }>();
  private pinch = 0;
  private lastTap = 0;
  onTap?: (x: number, y: number, double: boolean) => void;
  onLongPress?: (x: number, y: number) => void;
  onActivity?: () => void;
  private downAt = { x: 0, y: 0, t: 0 };
  private moved = false;
  private longPressTimer = 0;

  constructor(aspect: number) {
    this.camera = new PerspectiveCamera(42, aspect, 0.01, 1200);
  }

  attach(el: HTMLElement): void {
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      // (a locked mouse cannot be captured: asking throws)
      if (document.pointerLockElement !== el) el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
      this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.moved = false;
      this.pinch = 0;
      window.clearTimeout(this.longPressTimer);
      if (e.pointerType === 'touch' && this.pointers.size === 1) {
        // A finger held still for six tenths of a second. When the time is up the answer waits one more turn of
        // the page: after a long frame the timer can come due ahead of the finger's own movements, which are still
        // waiting to be handed over, and a quick swipe begun during that frame was then taken for a held finger
        // (seen under the software renderer: the Experiments opened in the middle of a swipe).
        this.longPressTimer = window.setTimeout(() => {
          this.longPressTimer = window.setTimeout(() => {
            if (!this.moved && this.pointers.size === 1) this.onLongPress?.(e.clientX, e.clientY);
          }, 60);
        }, 540);
      }
      this.touch();
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      this.onActivity?.();
      if (document.pointerLockElement === el) { if (this.enabled) { this.look(e.movementX, e.movementY); this.touch(); } return; }
      if (!p || !this.enabled) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 6) this.moved = true;
      if (this.pointers.size === 2) {
        const other = [...this.pointers.entries()].find(([id]) => id !== e.pointerId)![1];
        const d = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (this.pinch > 0) this.zoomBy(this.pinch / d);
        this.pinch = d;
        // two-finger drag: pan and tilt
        this.tHeading -= dx * 0.003;
        this.tTilt = this.tiltWithin(this.tTilt + dy * 0.003);
      } else if (p.button === 2 || this.tFoot > 0) {
        // (standing in a street, any drag turns the head: there is no ground far below to take hold of)
        this.tHeading -= dx * 0.005;
        this.tTilt = this.tiltWithin(this.tTilt + dy * 0.004);
      } else {
        this.orbitBy(dx, dy, el.clientHeight);
      }
      p.x = e.clientX;
      p.y = e.clientY;
      this.touch();
    });
    const up = (e: PointerEvent) => {
      const had = this.pointers.delete(e.pointerId);
      window.clearTimeout(this.longPressTimer);
      this.pinch = 0;
      if (had && !this.moved && e.button === 0 && performance.now() - this.downAt.t < 500) {
        const now = performance.now();
        const dbl = now - this.lastTap < 350;
        this.lastTap = dbl ? 0 : now;
        // (a locked mouse has no place of its own: it points at the middle of the view)
        const r = document.pointerLockElement === el ? el.getBoundingClientRect() : null;
        this.onTap?.(r ? r.left + r.width / 2 : e.clientX, r ? r.top + r.height / 2 : e.clientY, dbl);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!this.enabled) return;
      this.zoomBy(Math.exp(e.deltaY * 0.0012));
      this.touch();
    }, { passive: false });
  }

  private touch(): void {
    this.idle = 0;
    this.onActivity?.();
  }

  /** On foot the head can be raised to the sky; from above, the view stops at the horizon. */
  private tiltWithin(tilt: number): number {
    return Math.max(this.tFoot > 0 ? -2.5 : -1.2, Math.min(0.5, tilt));
  }

  /** Look around with a locked mouse, as in a first-person game: at once, without the easing a drag has. */
  look(dx: number, dy: number): void {
    const turn = dx * 0.0022, tilt = this.tiltWithin(this.tTilt + dy * 0.0022 / 0.8) - this.tTilt;
    this.heading += turn; this.tHeading += turn;
    this.tiltOffset += tilt; this.tTilt += tilt;
  }

  zoomBy(factor: number): void {
    // (on foot there is no nearer to come; drawing back leaves the street for the low view over the town)
    if (this.tFoot > 0) { if (factor > 1.02) this.stand(0); return; }
    // (asked to come nearer than the nearest: whoever listens may set the camera down on foot, if there is a street there)
    if (factor < 0.98 && this.tDist <= MIN_DIST * 1.001) this.askedDown = true;
    this.tDist = Math.max(MIN_DIST, Math.min(MAX_DIST, this.tDist * factor));
  }

  /**
   * Stand on the ground at the focus point with the eye this high (planet radii), or, with 0, go back to the
   * ordinary camera at its nearest. While standing, `walk` moves the eye itself, a drag turns the head, and the
   * distance the rest of the picture is drawn for is a few times the eye's height.
   */
  stand(eye: number): void {
    // (level on the way down only: coming to a town's edge on foot must not move the head)
    if (eye > 0) { if (this.tFoot === 0 && this.tTilt > -0.6) this.tTilt = -0.95; this.tFoot = 1; this.eye = eye; this.tDist = eye * 6; }
    else if (this.tFoot > 0) { this.tFoot = 0; this.tDist = MIN_DIST; this.tTilt = this.tiltWithin(this.tTilt); }
  }

  /** How far the camera is on foot: 0 the ordinary camera, 1 standing. */
  get afoot(): number {
    return this.foot;
  }

  /** Is the camera standing, or on its way down to stand? */
  get standing(): boolean {
    return this.tFoot > 0;
  }

  /**
   * Turn the planet from the keyboard, as a drag of the mouse does: `right` and `down` are steps of -1, 0 or 1,
   * each worth a sixtieth of the height of the view: about four degrees from far off, and less the closer the view
   * is. A held key repeats some thirty times a second, which turns the planet once round in three seconds; at a
   * twelfth, the first size tried, it spun.
   */
  nudge(right: number, down: number, viewH: number): void {
    if (!this.enabled) return;
    // (on foot the arrows turn the head)
    if (this.tFoot > 0) { this.tHeading += right * 0.06; this.tTilt = this.tiltWithin(this.tTilt + down * 0.05); this.touch(); return; }
    this.orbitBy(-right * viewH / 60, -down * viewH / 60, viewH);
    this.touch();
  }

  private orbitBy(dx: number, dy: number, viewH: number): void {
    // drag so the ground follows the cursor: angular speed scales with distance
    const k = (Math.min(this.tDist, 2.4) * 1.6) / viewH;
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    const east = -(dx * ch + dy * sh) * k;
    const north = (dy * ch - dx * sh) * k;
    this.tLat = Math.max(-1.5, Math.min(1.5, this.tLat + north));
    this.tLon += east / Math.max(0.2, Math.cos(this.tLat));
  }

  /** Where the view is going: the longitude, latitude and distance it is easing towards. */
  get aim(): readonly [number, number, number] { return [this.tLon, this.tLat, this.tDist]; }

  flyTo(lon: number, lat: number, dist?: number): void {
    // take the short way round
    let d = lon - this.tLon;
    d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.tLon += d;
    this.tLat = lat;
    if (dist !== undefined) this.tDist = dist;
  }

  /**
   * Walk: move the focus point over the ground, forward along the way the camera faces and to its right, by so much
   * arc (radians). The camera stays behind the point as it always does, so this is walking with a camera on your shoulder.
   */
  walk(forward: number, right: number): void {
    const S = this.stepTo(forward, right);
    this.flyTo(Math.atan2(S.z, S.x), Math.asin(Math.max(-1, Math.min(1, S.y))));
    this.touch();
  }

  /** Where a step of `walk` would lead (a unit vector, good until the next call). */
  private stepTo(forward: number, right: number): Vector3 {
    const cl = Math.cos(this.tLat);
    const S = tmpS.set(cl * Math.cos(this.tLon), Math.sin(this.tLat), cl * Math.sin(this.tLon));
    tmpN.copy(Y).addScaledVector(S, -S.dot(Y)).normalize();
    tmpE.crossVectors(tmpN, S).normalize();
    tmpF.copy(tmpN).multiplyScalar(Math.cos(this.tHeading)).addScaledVector(tmpE, Math.sin(this.tHeading));
    tmpUp.crossVectors(tmpF, S); // to the right of the way faced
    return S.addScaledVector(tmpF, forward).addScaledVector(tmpUp, right).normalize();
  }

  /**
   * Walk where the way is free: the step is taken if `free` says the place it leads to can be stood on; if not,
   * the part of it straight ahead is tried, then the part to the side, so that someone walking into a wall at a
   * slant slides along it. Returns whether any step was taken.
   */
  walkWhere(forward: number, right: number, free: (place: Vector3) => boolean): boolean {
    for (const [f, r] of [[forward, right], [forward, 0], [0, right]] as const) {
      if (f === 0 && r === 0) continue;
      if (!free(this.stepTo(f, r))) continue;
      this.walk(f, r);
      return true;
    }
    this.touch();
    return false;
  }

  /** Turn to face a point on the surface, and (if given) tilt: negative looks toward the horizon. */
  faceToward(lon: number, lat: number, tilt?: number): void {
    const cl = Math.cos(this.tLat);
    const S = tmpS.set(cl * Math.cos(this.tLon), Math.sin(this.tLat), cl * Math.sin(this.tLon));
    tmpN.copy(Y).addScaledVector(S, -S.dot(Y)).normalize();
    tmpE.crossVectors(tmpN, S).normalize();
    const ct = Math.cos(lat);
    tmpF.set(ct * Math.cos(lon), Math.sin(lat), ct * Math.sin(lon));
    let h = Math.atan2(tmpF.dot(tmpE), tmpF.dot(tmpN));
    // the short way round from where it faces now
    h = this.tHeading + ((((h - this.tHeading) + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.tHeading = h;
    if (tilt !== undefined) this.tTilt = Math.max(-1.2, Math.min(0.5, tilt));
  }

  /** Tilt the view: negative looks toward the horizon, positive more nearly straight down. */
  tiltTo(tilt: number): void {
    this.tTilt = Math.max(-1.2, Math.min(0.5, tilt));
  }

  zoomTo(dist: number): void {
    if (this.tFoot > 0) return;
    this.tDist = Math.max(MIN_DIST, Math.min(MAX_DIST, dist));
  }

  /** Keep the focus on a moving point (follow mode). */
  track(lon: number, lat: number): void {
    let d = lon - this.tLon;
    d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.tLon += d;
    this.tLat = lat;
    this.idle = 0;
  }

  setImmediate(lon: number, lat: number, dist: number): void {
    this.lon = this.tLon = lon;
    this.lat = this.tLat = lat;
    this.dist = this.tDist = dist;
  }

  /** Focus direction as a unit vector. */
  focusDir(out: Vector3): Vector3 {
    const cl = Math.cos(this.lat);
    return out.set(cl * Math.cos(this.lon), Math.sin(this.lat), cl * Math.sin(this.lon));
  }

  get altitude(): number {
    return this.dist;
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.enabled && this.idle > 6 && this.autoOrbit > 0) {
      this.tLon += this.autoOrbit * dt * Math.min(1, (this.idle - 6) / 3) * Math.min(1, this.dist);
    }
    const k = 1 - Math.exp(-dt * 7);
    this.lon += (this.tLon - this.lon) * k;
    this.lat += (this.tLat - this.lat) * k;
    this.dist *= Math.pow(this.tDist / this.dist, k);
    this.heading += (this.tHeading - this.heading) * k;
    this.tiltOffset += (this.tTilt - this.tiltOffset) * k;
    this.foot += (this.tFoot - this.foot) * k;
    if (this.tFoot === 0 && this.foot < 0.002) this.foot = 0;

    const S = this.focusDir(tmpS);
    // The ground the camera keeps its height over is smoothed, in space and in time. Read at the one point under the
    // camera each frame, every small bump of the land lifted and dropped the view, and walking was a ride over
    // cobbles. It is the average of the ground under the point and four points round it, a little way off, and it is
    // eased toward that rather than jumped to. A large change (a flight to elsewhere, a cliff) is taken at once.
    const raw = this.groundRadius(S.x, S.y, S.z);
    // (a patch about as wide as the eye is high: wide enough to smooth a bump, narrow enough that on a slope the
    // average is still the ground underfoot)
    const reach = Math.max(0.00006, Math.min(0.0012, this.foot > 0.5 ? this.eye * 1.2 : this.dist * 0.05));
    tmpN.copy(Y).addScaledVector(S, -S.dot(Y));
    if (tmpN.lengthSq() < 1e-10) tmpN.set(1, 0, 0).addScaledVector(S, -S.x);
    tmpN.normalize();
    tmpE.crossVectors(tmpN, S).normalize();
    let sum = raw;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      tmpP.copy(S).addScaledVector(tmpN, a * reach).addScaledVector(tmpE, b * reach).normalize();
      sum += this.groundRadius(tmpP.x, tmpP.y, tmpP.z);
    }
    const level = sum / 5;
    if (!(this.groundEase > 0) || Math.abs(level - this.groundEase) > Math.max(0.003, this.dist * 0.5)) this.groundEase = level;
    else this.groundEase += (level - this.groundEase) * (1 - Math.exp(-dt * 2.5));
    const ground = this.groundEase;
    tmpFocus.copy(S).multiplyScalar(ground);
    // straight down from far away, tilting toward the horizon near the ground
    const closeness = 1 - smooth(Math.log(0.03), Math.log(1.6), Math.log(this.dist));
    const tilt = Math.max(0.12, Math.min(Math.PI / 2, Math.PI / 2 - closeness * 1.15 + this.tiltOffset * closeness));
    tmpN.copy(Y).addScaledVector(S, -S.dot(Y)).normalize();
    tmpE.crossVectors(tmpN, S).normalize();
    tmpF.copy(tmpN).multiplyScalar(Math.cos(this.heading)).addScaledVector(tmpE, Math.sin(this.heading));
    const cam = this.camera;
    cam.position.copy(tmpFocus).addScaledVector(S, Math.sin(tilt) * this.dist).addScaledVector(tmpF, -Math.cos(tilt) * this.dist);
    // never go underground
    const cr = cam.position.length();
    const clear = Math.max(0.0015, this.dist * 0.06);
    const under = this.groundRadius(cam.position.x / cr, cam.position.y / cr, cam.position.z / cr) + clear;
    if (cr < under) cam.position.multiplyScalar(under / cr);
    tmpUp.copy(tmpF).multiplyScalar(Math.sin(tilt)).addScaledVector(S, Math.cos(tilt)).normalize();
    cam.up.copy(tmpUp);
    // under water a raised tilt lifts the gaze off the sea bed, toward the horizon and then up to the surface
    if (this.lookUp > 0 && this.tiltOffset > 0) tmpFocus.addScaledVector(S, this.lookUp * this.tiltOffset * this.dist * 3);
    if (this.sky > 0) tmpFocus.addScaledVector(S, this.sky * this.dist);
    // (never further than the ground just below: cut away, it let the eye look into the hill from underneath)
    let near = Math.max(0.0004, Math.min(this.dist * 0.05, (Math.max(cr, under) - under + clear) * 0.5));
    if (this.foot > 0) {
      // On foot: the eye stands over the focus point and looks along the way it faces; the tilt that looks toward
      // the horizon from above is level here, more of it looks up a little, less looks down at the street. The
      // two cameras are blended on the way down and up, so the view sinks into the street and rises out of it.
      const f = this.foot * this.foot * (3 - 2 * this.foot);
      const pitch = Math.max(-1.15, Math.min(1.25, -(this.tiltOffset + 0.95) * 0.8));
      // (smoothed, the eye may still not go into the ground actually under it: it keeps a sixth of its height clear)
      tmpEye.copy(S).multiplyScalar(Math.max(ground + this.eye, raw + this.eye * 0.16));
      tmpGaze.copy(tmpEye).addScaledVector(tmpF, Math.cos(pitch) * this.eye * 12).addScaledVector(S, Math.sin(pitch) * this.eye * 12);
      cam.position.lerp(tmpEye, f);
      tmpFocus.lerp(tmpGaze, f);
      cam.up.copy(tmpUp).lerp(S, f).normalize();
      near += (this.eye * 0.12 - near) * f;
    }
    cam.lookAt(tmpFocus);
    cam.near = near;
    cam.far = 1200;
    cam.updateProjectionMatrix();
  }
}
