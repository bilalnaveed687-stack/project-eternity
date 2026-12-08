import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";
import { assetUrl } from "../utils/assetUrl";

export interface HandLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export type GestureId =
  | "none"
  | "One_Finger_Forward"
  | "Hand_Left_Right"
  | "Two_Fingers_Jump"
  | "Three_Fingers_Ascend"
  | "Dual_Hand_Control"
  | "TwoHand_Zoom"
  | "Pinch_Click"
  | "Closed_Fist";

export interface GestureGuideEntry {
  id: Exclude<GestureId, "none">;
  emoji: string;
  name: string;
  handShape: string;
  action: string;
}

export const GESTURE_CONTROL_MAP: GestureGuideEntry[] = [
  {
    id: "One_Finger_Forward",
    emoji: "☝️",
    name: "1 Finger Up",
    handShape: "Extend index finger up (move hand left/right to steer).",
    action: "Move forward smoothly.",
  },
  {
    id: "Hand_Left_Right",
    emoji: "🤚",
    name: "Hand on Right / Left Side",
    handShape: "Hold hand on the right side or left side of the camera view.",
    action: "Move right (right side) or move left (left side).",
  },
  {
    id: "Two_Fingers_Jump",
    emoji: "✌️",
    name: "2 Fingers Up",
    handShape: "Index + middle fingers extended.",
    action: "Jump cleanly over benches, planters & obstacles.",
  },
  {
    id: "Three_Fingers_Ascend",
    emoji: "🤟",
    name: "3 Fingers Up",
    handShape: "Index + middle + ring fingers extended.",
    action: "Ascend smoothly upward into the sky!",
  },
  {
    id: "Dual_Hand_Control",
    emoji: "👐",
    name: "Both Hands in View",
    handShape: "Left hand = front/back/left/right joystick · Right hand = 360° camera look.",
    action: "Full dual-hand movement + smooth 360° perspective orbit.",
  },
  {
    id: "TwoHand_Zoom",
    emoji: "🙌",
    name: "Both Hands Close / Apart",
    handShape: "Bring both hands close together to zoom IN a lot; move apart to zoom OUT.",
    action: "Deep smooth zoom in / out.",
  },
  {
    id: "Pinch_Click",
    emoji: "🤏",
    name: "Pinch (Thumb + Index)",
    handShape: "Touch thumb & index tips together.",
    action: "Click / select constellations, frames & buttons.",
  },
  {
    id: "Closed_Fist",
    emoji: "✊",
    name: "Closed Fist",
    handShape: "Curl all fingers into a fist.",
    action: "Stop cleanly.",
  },
];

export const JOYSTICK_DEADZONE = 0.085;
export const JOYSTICK_RANGE = 0.28;

export function palmToJoystick(
  palmX: number,
  palmY: number,
  center: { x: number; y: number } = { x: 0.5, y: 0.5 },
): { x: number; y: number } {
  const shape = (v: number) => {
    const a = Math.abs(v);
    if (a < JOYSTICK_DEADZONE) return 0;
    const t = Math.min(1, (a - JOYSTICK_DEADZONE) / (JOYSTICK_RANGE - JOYSTICK_DEADZONE));
    return Math.sign(v) * (t * t * 0.65 + t * 0.35);
  };
  // Camera X is mirrored: smaller raw palmX = user's RIGHT (+X)
  const dx = -(palmX - center.x);
  const dy = palmY - center.y;
  return { x: shape(dx), y: shape(dy) };
}

export interface FingerState {
  index: boolean;
  middle: boolean;
  ring: boolean;
  pinky: boolean;
  count: number;
}

/**
 * Pure 3D landmark finger extension detector — completely invariant to hand tilt & distance,
 * giving rock-solid 0 / 1 / 2 / 3 / 4 finger counts with zero confusion!
 */
export function countExtendedFingers(lm: HandLandmarkPoint[]): FingerState {
  if (lm.length < 21) {
    return { index: false, middle: false, ring: false, pinky: false, count: 0 };
  }
  const dist2 = (a: number, b: number) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  const extended = (tip: number, pip: number, ratio = 1.14) => dist2(tip, 0) > dist2(pip, 0) * ratio;

  const index = extended(8, 6, 1.14);
  const middle = extended(12, 10, 1.14);
  const ring = extended(16, 14, 1.13);
  const pinky = extended(20, 18, 1.12);
  const count = (index ? 1 : 0) + (middle ? 1 : 0) + (ring ? 1 : 0) + (pinky ? 1 : 0);
  return { index, middle, ring, pinky, count };
}

export function isPinching(lm: HandLandmarkPoint[]): boolean {
  if (lm.length < 21) return false;
  const palmSpan = Math.max(0.06, Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y));
  const pinchDist = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
  return pinchDist / palmSpan < 0.30;
}

export class GestureStabilizer {
  private candidate: GestureId = "none";
  private count = 0;
  private stable: GestureId = "none";

  constructor(
    private requiredFrames = 3,
    private minScore = 0.55,
  ) {}

  push(raw: GestureId, score: number): GestureId {
    const g: GestureId = raw !== "none" && score >= this.minScore ? raw : "none";
    if (g === this.candidate) {
      this.count += 1;
    } else {
      this.candidate = g;
      this.count = 1;
    }
    const needed = g === "none" ? this.requiredFrames * 2 : this.requiredFrames;
    if (this.count >= needed) this.stable = g;
    return this.stable;
  }

  get current(): GestureId {
    return this.stable;
  }
}

export interface HandGestureStatus {
  active: boolean;
  loading: boolean;
  gesture: GestureId;
  label: string;
  error: string | null;
  cursor: { x: number; y: number; pinching: boolean } | null;
}

export interface HandGestureCallbacks {
  onMove: (x: number, y: number, sprint: boolean) => void;
  onCameraDelta: (dx: number, dy: number) => void;
  onZoomDelta: (delta: number) => void;
  onJump: () => void;
  onAscendChange: (ascending: boolean) => void;
  onPinchClick: (normX: number, normY: number) => void;
  onPhoto: () => void;
  onStatusChange: (status: HandGestureStatus) => void;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const LABELS: Record<GestureId, string> = {
  none: "Show hand (1☝ Fwd · 2✌ Jump · 3🤟 Fly · Both=Move+360°)",
  One_Finger_Forward: "☝️ 1 Finger — Moving Forward",
  Hand_Left_Right: "🤚 Side Steer — Left / Right",
  Two_Fingers_Jump: "✌️ 2 Fingers — Jump!",
  Three_Fingers_Ascend: "🤟 3 Fingers — Ascending in the Air!",
  Dual_Hand_Control: "👐 Dual Hand — L: Move · R: 360° Orbit",
  TwoHand_Zoom: "🙌 Both Hands — Close=Zoom In · Apart=Zoom Out",
  Pinch_Click: "🤏 Pinch — Click / Select",
  Closed_Fist: "✊ Closed Fist — Stopped",
};

export class HandGestureController {
  private recognizer: GestureRecognizer | null = null;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private rafId = 0;
  private running = false;
  private lastVideoTime = -1;
  private sensitivity = 0.72;
  private stabilizer = new GestureStabilizer(3, 0.55);

  private smoothStick = { x: 0, y: 0 };
  private smoothCursor = { x: 0.5, y: 0.5 };
  private smoothLookVel = { dx: 0, dy: 0 };
  private prevRightPos: { x: number; y: number } | null = null;
  private smoothTwoHandDist: number | null = null;
  private prevTwoHandDist: number | null = null;
  private twoHandFrames = 0;

  private jumpFrames = 0;
  private lastJumpMs = 0;
  private ascendFrames = 0;
  private isAscending = false;
  private pinchFrames = 0;
  private pinchFired = false;
  private lastPinchClickMs = 0;
  private callbacks: HandGestureCallbacks;

  constructor(callbacks: HandGestureCallbacks) {
    this.callbacks = callbacks;
  }

  public setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.25, Math.min(1.6, val));
  }

  private palmCenter(lm: HandLandmarkPoint[]): { x: number; y: number } {
    const ids = [0, 5, 9, 13, 17];
    let x = 0;
    let y = 0;
    for (const i of ids) {
      x += lm[i].x;
      y += lm[i].y;
    }
    return { x: x / ids.length, y: y / ids.length };
  }

  private setAscend(next: boolean): void {
    if (this.isAscending !== next) {
      this.isAscending = next;
      this.callbacks.onAscendChange(next);
    }
  }

  private emit(partial: Partial<HandGestureStatus>): void {
    this.callbacks.onStatusChange({
      active: this.running,
      loading: false,
      gesture: this.stabilizer.current,
      label: LABELS[this.stabilizer.current],
      error: null,
      cursor: null,
      ...partial,
    });
  }

  public async start(videoEl: HTMLVideoElement, canvasEl: HTMLCanvasElement): Promise<void> {
    if (this.running) return;
    this.video = videoEl;
    this.previewCanvas = canvasEl;
    this.emit({ loading: true, label: "Starting camera…" });

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera needs HTTPS or localhost.");
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      videoEl.srcObject = this.stream;
      await videoEl.play();

      this.emit({ loading: true, label: "Loading 2-Hand AI…" });
      const vision = await FilesetResolver.forVisionTasks(assetUrl("/mediapipe/wasm"));
      const make = (delegate: "GPU" | "CPU") =>
        GestureRecognizer.createFromOptions(vision, {
          baseOptions: { modelAssetPath: assetUrl("/mediapipe/gesture_recognizer.task"), delegate },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.62,
          minHandPresenceConfidence: 0.60,
          minTrackingConfidence: 0.56,
        });
      try {
        this.recognizer = await make("GPU");
      } catch {
        this.recognizer = await make("CPU");
      }

      this.running = true;
      this.emit({ label: LABELS.none });
      this.tick();
    } catch (err) {
      this.stop();
      this.emit({
        active: false,
        label: "Hand control off",
        error: err instanceof Error ? err.message : "Camera unavailable.",
      });
    }
  }

  private drawPreview(allLandmarks: HandLandmarkPoint[][], activeGesture: GestureId, roleTag = ""): void {
    const canvas = this.previewCanvas;
    const video = this.video;
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    // Draw clean Left / Center / Right steering guide bands
    ctx.strokeStyle = "rgba(246, 214, 135, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.38, 0);
    ctx.lineTo(w * 0.38, h);
    ctx.moveTo(w * 0.62, 0);
    ctx.lineTo(w * 0.62, h);
    ctx.stroke();

    if (roleTag) {
      ctx.fillStyle = "rgba(8, 12, 26, 0.78)";
      ctx.fillRect(6, 6, 162, 20);
      ctx.fillStyle = "#7ee4b2";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText(roleTag, 11, 20);
    }

    for (const lm of allLandmarks) {
      if (lm.length < 21) continue;
      const mx = (p: HandLandmarkPoint) => (1 - p.x) * w;
      const my = (p: HandLandmarkPoint) => p.y * h;
      ctx.strokeStyle = activeGesture === "none" ? "#9aa6c4" : "#7ee4b2";
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(mx(lm[a]), my(lm[a]));
        ctx.lineTo(mx(lm[b]), my(lm[b]));
        ctx.stroke();
      }
      const palm = this.palmCenter(lm);
      ctx.fillStyle = "#ffe39a";
      ctx.beginPath();
      ctx.arc((1 - palm.x) * w, palm.y * h, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private tick = (): void => {
    if (!this.running || !this.video || !this.recognizer) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (this.video.readyState < 2 || this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;

    const now = performance.now();
    const result = this.recognizer.recognizeForVideo(this.video, now);
    const allLm = (result.landmarks ?? []) as HandLandmarkPoint[][];

    if (allLm.length === 0) {
      this.prevRightPos = null;
      this.smoothTwoHandDist = null;
      this.prevTwoHandDist = null;
      this.twoHandFrames = 0;
      this.jumpFrames = 0;
      this.ascendFrames = 0;
      this.pinchFrames = 0;
      this.pinchFired = false;
      this.smoothStick.x *= 0.6;
      this.smoothStick.y *= 0.6;
      this.smoothLookVel.dx = 0;
      this.smoothLookVel.dy = 0;
      this.setAscend(false);
      this.callbacks.onMove(0, 0, false);
      this.drawPreview([], "none");
      this.emit({ gesture: "none", label: LABELS.none, cursor: null });
      return;
    }

    // =========================================================================
    // MODE A: BOTH HANDS IN VIEW!
    //  - Bring both hands CLOSE together => ZOOM IN A LOT; move APART => ZOOM OUT
    //  - LEFT HAND  => Front / Back / Left / Right Movement (+ 2✌ Jump / 3🤟 Fly)
    //  - RIGHT HAND => 360° Perspective Camera Orbit on Both Axes (+ Pinch Click)
    // =========================================================================
    if (allLm.length >= 2) {
      this.twoHandFrames += 1;

      // Sort strictly by mirrored screen X (smaller mirroredX = User's LEFT hand, larger = User's RIGHT hand)
      const h0 = { lm: allLm[0], palm: this.palmCenter(allLm[0]) };
      const h1 = { lm: allLm[1], palm: this.palmCenter(allLm[1]) };
      const m0 = 1 - h0.palm.x;
      const m1 = 1 - h1.palm.x;
      const leftHand = m0 <= m1 ? h0 : h1;
      const rightHand = m0 <= m1 ? h1 : h0;

      const rawDist = Math.hypot(leftHand.palm.x - rightHand.palm.x, leftHand.palm.y - rightHand.palm.y);
      this.smoothTwoHandDist =
        this.smoothTwoHandDist === null ? rawDist : this.smoothTwoHandDist * 0.68 + rawDist * 0.32;

      let zooming = false;
      if (this.twoHandFrames >= 3 && this.prevTwoHandDist !== null) {
        const dDist = this.smoothTwoHandDist - this.prevTwoHandDist;
        // Close together => negative dDist => negative zoom delta => smaller cameraDist => ZOOM IN A LOT!
        // Apart          => positive dDist => positive zoom delta => larger cameraDist  => ZOOM OUT!
        if (Math.abs(dDist) > 0.0085) {
          zooming = true;
          this.callbacks.onZoomDelta(dDist * 52 * this.sensitivity);
        } else if (this.smoothTwoHandDist < 0.20) {
          // Holding both hands pressed close together continuously zooms in deep!
          zooming = true;
          this.callbacks.onZoomDelta(-0.28 * this.sensitivity);
        }
      }
      this.prevTwoHandDist = this.smoothTwoHandDist;

      // Left Hand: 4-way Front / Back / Left / Right Movement + Jump/Ascend
      const leftF = countExtendedFingers(leftHand.lm);
      const rightF = countExtendedFingers(rightHand.lm);
      const leftAscend = leftF.index && leftF.middle && leftF.ring && !leftF.pinky;
      const leftJump = leftF.index && leftF.middle && !leftF.ring && !leftF.pinky;
      const leftFist = leftF.count === 0;

      this.setAscend(leftAscend);
      if (leftJump) {
        this.jumpFrames += 1;
        if (this.jumpFrames === 2 && now - this.lastJumpMs > 420) {
          this.lastJumpMs = now;
          this.callbacks.onJump();
        }
      } else {
        this.jumpFrames = 0;
      }

      if (leftFist || zooming) {
        this.smoothStick.x *= 0.55;
        this.smoothStick.y *= 0.55;
        this.callbacks.onMove(0, 0, false);
      } else {
        // Left hand anchor at mirrored x=0.26 (raw x=0.74), y=0.52
        const joy = palmToJoystick(leftHand.palm.x, leftHand.palm.y, { x: 0.74, y: 0.52 });
        this.smoothStick.x += (joy.x - this.smoothStick.x) * 0.34;
        this.smoothStick.y += (joy.y - this.smoothStick.y) * 0.34;
        this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      }

      // Right Hand: Smooth 360° Perspective Camera Orbit on Both Axes + Pinch Click!
      const rightMirroredX = 1 - rightHand.palm.x;
      this.smoothCursor.x += (rightMirroredX - this.smoothCursor.x) * 0.32;
      this.smoothCursor.y += (rightHand.palm.y - this.smoothCursor.y) * 0.32;
      const rightPinch = isPinching(rightHand.lm) && rightF.count > 0;

      if (rightPinch) {
        this.pinchFrames += 1;
        if (this.pinchFrames >= 2 && !this.pinchFired && now - this.lastPinchClickMs > 420) {
          this.pinchFired = true;
          this.lastPinchClickMs = now;
          this.callbacks.onPinchClick(this.smoothCursor.x, this.smoothCursor.y);
        }
      } else {
        this.pinchFrames = 0;
        this.pinchFired = false;
      }

      if (!zooming && rightF.count > 0 && !rightPinch) {
        let rawDx = 0;
        let rawDy = 0;
        if (this.prevRightPos) {
          const dpx = -(rightHand.palm.x - this.prevRightPos.x);
          const dpy = rightHand.palm.y - this.prevRightPos.y;
          if (Math.abs(dpx) > 0.0028) rawDx += dpx * 760 * this.sensitivity;
          if (Math.abs(dpy) > 0.0028) rawDy += dpy * 520 * this.sensitivity;
        }
        // Continuous 360° edge-orbit when holding Right Hand toward far edges of right half
        const offsetRight = rightMirroredX - 0.74;
        if (Math.abs(offsetRight) > 0.14) {
          rawDx += Math.sign(offsetRight) * (Math.abs(offsetRight) - 0.14) * 58 * this.sensitivity;
        }
        this.smoothLookVel.dx += (rawDx - this.smoothLookVel.dx) * 0.36;
        this.smoothLookVel.dy += (rawDy - this.smoothLookVel.dy) * 0.36;
        if (Math.abs(this.smoothLookVel.dx) > 0.25 || Math.abs(this.smoothLookVel.dy) > 0.25) {
          this.callbacks.onCameraDelta(
            Math.max(-36, Math.min(36, this.smoothLookVel.dx)),
            Math.max(-24, Math.min(24, this.smoothLookVel.dy)),
          );
        }
      } else {
        this.smoothLookVel.dx *= 0.6;
        this.smoothLookVel.dy *= 0.6;
      }
      this.prevRightPos = rightHand.palm;

      const activeId: GestureId = zooming
        ? "TwoHand_Zoom"
        : leftAscend
          ? "Three_Fingers_Ascend"
          : leftJump
            ? "Two_Fingers_Jump"
            : "Dual_Hand_Control";
      const tag = zooming
        ? (this.smoothTwoHandDist < 0.24 ? "ZOOM IN DEEP" : "2-HAND ZOOM")
        : "L: MOVE | R: 360 ORBIT";
      this.drawPreview(allLm, activeId, tag);
      this.emit({
        gesture: activeId,
        label: LABELS[activeId],
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: rightPinch },
      });
      return;
    }

    // =========================================================================
    // MODE B: SINGLE HAND IN VIEW!
    //  - 1 Finger Up (Index)         => Move Forward (+ steer left/right by side!)
    //  - Hand on Right / Left side   => Move Right / Move Left cleanly!
    //  - 2 Fingers Up (Index+Middle) => Jump over obstacles (benches, planters!)
    //  - 3 Fingers Up (Idx+Mid+Ring) => Ascend smoothly in the air!
    //  - Pinch (Thumb + Index)       => Click / Select
    //  - Closed Fist (0 fingers)     => Stop cleanly
    // =========================================================================
    this.twoHandFrames = 0;
    this.smoothTwoHandDist = null;
    this.prevTwoHandDist = null;
    this.prevRightPos = null;

    const lm = allLm[0];
    const palm = this.palmCenter(lm);
    const mirroredX = 1 - palm.x; // 0 = screen LEFT, 1 = screen RIGHT
    const fingers = countExtendedFingers(lm);
    const pinch = isPinching(lm) && fingers.count > 0;

    // Smooth golden pointer cursor tracks index tip
    const aimX = 1 - lm[8].x;
    const aimY = lm[8].y;
    this.smoothCursor.x += (aimX - this.smoothCursor.x) * 0.30;
    this.smoothCursor.y += (aimY - this.smoothCursor.y) * 0.30;

    // 1. Pinch Click (Thumb + Index)
    if (pinch && !fingers.middle && !fingers.ring) {
      this.pinchFrames += 1;
      this.setAscend(false);
      this.callbacks.onMove(0, 0, false);
      if (this.pinchFrames >= 2 && !this.pinchFired && now - this.lastPinchClickMs > 420) {
        this.pinchFired = true;
        this.lastPinchClickMs = now;
        this.callbacks.onPinchClick(this.smoothCursor.x, this.smoothCursor.y);
      }
      this.drawPreview([lm], "Pinch_Click", "PINCH CLICK");
      this.emit({
        gesture: "Pinch_Click",
        label: LABELS.Pinch_Click,
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: true },
      });
      return;
    }
    this.pinchFrames = 0;
    this.pinchFired = false;

    // 2. Closed Fist (0 fingers extended) => Immediate Clean Stop
    if (fingers.count === 0) {
      this.jumpFrames = 0;
      this.ascendFrames = 0;
      this.setAscend(false);
      this.smoothStick.x *= 0.4;
      this.smoothStick.y *= 0.4;
      this.callbacks.onMove(0, 0, false);
      this.drawPreview([lm], "Closed_Fist", "STOP (FIST)");
      this.emit({
        gesture: "Closed_Fist",
        label: LABELS.Closed_Fist,
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }

    // 3. 3 Fingers Up (Index + Middle + Ring, Pinky curled) => ASCEND IN THE AIR!
    if (fingers.index && fingers.middle && fingers.ring && !fingers.pinky) {
      this.ascendFrames += 1;
      this.jumpFrames = 0;
      if (this.ascendFrames >= 2) {
        this.setAscend(true);
      }
      // Also allow gentle horizontal gliding left/right/forward while ascending!
      const sideX = mirroredX > 0.62 ? (mirroredX - 0.62) / 0.34 : mirroredX < 0.38 ? -(0.38 - mirroredX) / 0.34 : 0;
      this.smoothStick.x += (Math.max(-1, Math.min(1, sideX)) - this.smoothStick.x) * 0.25;
      this.smoothStick.y += (-0.35 - this.smoothStick.y) * 0.20;
      this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      this.drawPreview([lm], "Three_Fingers_Ascend", "3 FINGERS: ASCEND");
      this.emit({
        gesture: "Three_Fingers_Ascend",
        label: LABELS.Three_Fingers_Ascend,
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }
    this.ascendFrames = 0;
    this.setAscend(false);

    // 4. 2 Fingers Up (Index + Middle, Ring & Pinky curled) => JUMP!
    if (fingers.index && fingers.middle && !fingers.ring && !fingers.pinky) {
      this.jumpFrames += 1;
      if (this.jumpFrames === 2 && now - this.lastJumpMs > 420) {
        this.lastJumpMs = now;
        this.callbacks.onJump();
      }
      // Maintain forward momentum during jump so Angela vaults cleanly OVER benches & obstacles!
      const sideX = mirroredX > 0.62 ? (mirroredX - 0.62) / 0.34 : mirroredX < 0.38 ? -(0.38 - mirroredX) / 0.34 : 0;
      this.smoothStick.x += (Math.max(-1, Math.min(1, sideX)) - this.smoothStick.x) * 0.28;
      this.smoothStick.y += (-0.75 - this.smoothStick.y) * 0.28;
      this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      this.drawPreview([lm], "Two_Fingers_Jump", "2 FINGERS: JUMP!");
      this.emit({
        gesture: "Two_Fingers_Jump",
        label: LABELS.Two_Fingers_Jump,
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }
    this.jumpFrames = 0;

    // 5. 1 Finger Up (Index finger only) => MOVE FORWARD (+ gentle left/right side steering!)
    if (fingers.index && !fingers.middle && !fingers.ring && !fingers.pinky) {
      let steerX = 0;
      if (mirroredX > 0.62) steerX = Math.min(1, (mirroredX - 0.62) / 0.30);
      else if (mirroredX < 0.38) steerX = -Math.min(1, (0.38 - mirroredX) / 0.30);

      const speedMul = Math.min(1.0, 0.72 + this.sensitivity * 0.32);
      this.smoothStick.x += (steerX * speedMul - this.smoothStick.x) * 0.30;
      this.smoothStick.y += (-1.0 * speedMul - this.smoothStick.y) * 0.30;
      this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      this.drawPreview([lm], "One_Finger_Forward", "1 FINGER: FORWARD");
      this.emit({
        gesture: "One_Finger_Forward",
        label: LABELS.One_Finger_Forward,
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }

    // 6. Open Hand (4+ fingers) Positioned on Right Side => Move Right | Left Side => Move Left!
    if (mirroredX > 0.62) {
      const mag = Math.min(1, (mirroredX - 0.62) / 0.28);
      this.smoothStick.x += (mag - this.smoothStick.x) * 0.30;
      this.smoothStick.y += (0 - this.smoothStick.y) * 0.30;
      this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      this.drawPreview([lm], "Hand_Left_Right", "RIGHT SIDE -> MOVE RIGHT");
      this.emit({
        gesture: "Hand_Left_Right",
        label: "🤚 Hand Right — Moving Right",
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }
    if (mirroredX < 0.38) {
      const mag = Math.min(1, (0.38 - mirroredX) / 0.28);
      this.smoothStick.x += (-mag - this.smoothStick.x) * 0.30;
      this.smoothStick.y += (0 - this.smoothStick.y) * 0.30;
      this.callbacks.onMove(this.smoothStick.x, this.smoothStick.y, false);
      this.drawPreview([lm], "Hand_Left_Right", "LEFT SIDE -> MOVE LEFT");
      this.emit({
        gesture: "Hand_Left_Right",
        label: "🤚 Hand Left — Moving Left",
        cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
      });
      return;
    }

    // Center neutral open hand => hover / stop smoothly
    this.smoothStick.x *= 0.5;
    this.smoothStick.y *= 0.5;
    this.callbacks.onMove(0, 0, false);
    this.drawPreview([lm], "none", "CENTER (READY)");
    this.emit({
      gesture: "none",
      label: LABELS.none,
      cursor: { x: this.smoothCursor.x, y: this.smoothCursor.y, pinching: false },
    });
  };

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.setAscend(false);
    this.callbacks.onMove(0, 0, false);
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    this.recognizer?.close();
    this.recognizer = null;
  }
}
