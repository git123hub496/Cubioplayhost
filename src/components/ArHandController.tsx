import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { Camera, Hand, Minimize2, Maximize2, RefreshCw, Users, X } from 'lucide-react';
import { setArModeEnabled } from '../services/experimentalService';

export type ArGestureMode = 'idle' | 'ready' | 'stop' | 'left' | 'right' | 'both' | 'jump';

export interface ArHandInputState {
  active: boolean;
  moveX: number; // -1 (left) to +1 (right)
  jumpSeq: number; // increments strictly ONCE per jump raise ("boom boom")
  leftActive: boolean;
  rightActive: boolean;
  leftUp: boolean;
  rightUp: boolean;
  leftStopped: boolean;
  rightStopped: boolean;
  jumpLatched: boolean;
  handCount: number;
  mode: ArGestureMode;
}

export interface ArPlayerSlotConfig {
  label: string;
  color: string;
  inputRef: React.MutableRefObject<ArHandInputState>;
}

export function createEmptyArHandInput(): ArHandInputState {
  return {
    active: false,
    moveX: 0,
    jumpSeq: 0,
    leftActive: false,
    rightActive: false,
    leftUp: false,
    rightUp: false,
    leftStopped: false,
    rightStopped: false,
    jumpLatched: false,
    handCount: 0,
    mode: 'idle',
  };
}

interface ArHandControllerProps {
  players: ArPlayerSlotConfig[];
  onPlayerCountChange?: (count: number) => void;
  maxSelectablePlayers?: number;
  positionClassName?: string;
}

interface SlotTrackerState {
  leftWasUp: boolean;
  rightWasUp: boolean;
  leftWasStopped: boolean;
  rightWasStopped: boolean;
  jumpLatched: boolean;
  loweredFrames: number;
  missingFrames: number;
  jumpFlashUntilMs: number;
  lastMode: ArGestureMode;
  lastHandCount: number;
}

interface DetectedHand {
  landmarks: NormalizedLandmark[];
  centerX: number; // mirrored 0..1 across full frame
  centerY: number; // 0..1 top to bottom
  zoneX: number;   // normalized 0..1 inside player's vertical zone
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// Normalized thresholds inside each player's vertical zone
const LEFT_ACTIVATE_X = 0.36;   // Left hand moves left of this to go LEFT (moving back to center gives 0, never RIGHT)
const RIGHT_ACTIVATE_X = 0.64;  // Right hand moves right of this to go RIGHT (moving back to center gives 0, never LEFT)
const STEER_FULL_SPAN = 0.24;

// Vertical jump line with hysteresis (0 = top of frame, 1 = bottom)
const JUMP_ENTER_Y = 0.42;
const JUMP_EXIT_Y = 0.50;

// Vertical stop line with hysteresis — lowering a hand down here OR making a fist stops movement
const STOP_ENTER_Y = 0.74;
const STOP_EXIT_Y = 0.67;

function resetSlotInput(slot: ArPlayerSlotConfig) {
  const ref = slot.inputRef.current;
  ref.active = false;
  ref.moveX = 0;
  ref.leftActive = false;
  ref.rightActive = false;
  ref.leftUp = false;
  ref.rightUp = false;
  ref.leftStopped = false;
  ref.rightStopped = false;
  ref.jumpLatched = false;
  ref.handCount = 0;
  ref.mode = 'idle';
}

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function isHandFist(landmarks: NormalizedLandmark[]): boolean {
  const wrist = landmarks[0];
  if (!wrist) return false;
  const fingerJoints: Array<[number, number, number]> = [
    [5, 6, 8],   // index: mcp, pip, tip
    [9, 10, 12], // middle
    [13, 14, 16], // ring
    [17, 18, 20], // pinky
  ];
  let curledCount = 0;
  for (const [mcpIdx, pipIdx, tipIdx] of fingerJoints) {
    const mcp = landmarks[mcpIdx];
    const pip = landmarks[pipIdx];
    const tip = landmarks[tipIdx];
    if (!mcp || !pip || !tip) continue;
    const tipToWrist = dist2D(tip, wrist);
    const pipToWrist = dist2D(pip, wrist);
    const mcpToWrist = dist2D(mcp, wrist);
    if (tipToWrist < pipToWrist * 1.06 || tipToWrist < mcpToWrist * 1.16) {
      curledCount += 1;
    }
  }
  return curledCount >= 3;
}

function getPalmCenter(landmarks: NormalizedLandmark[]): { centerX: number; centerY: number } {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const ringMcp = landmarks[13];
  const pinkyMcp = landmarks[17];
  const rawX = (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5;
  const rawY = (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5;
  // Mirror X so moving your real left hand shows on the left side
  return { centerX: 1 - rawX, centerY: rawY };
}

function createSlotTracker(): SlotTrackerState {
  return {
    leftWasUp: false,
    rightWasUp: false,
    leftWasStopped: false,
    rightWasStopped: false,
    jumpLatched: false,
    loweredFrames: 0,
    missingFrames: 0,
    jumpFlashUntilMs: 0,
    lastMode: 'idle',
    lastHandCount: 0,
  };
}

export const ArHandController: React.FC<ArHandControllerProps> = ({
  players,
  onPlayerCountChange,
  maxSelectablePlayers = 6,
  positionClassName,
}) => {
  const playerCount = Math.max(1, Math.min(6, players.length));
  const playersRef = useRef<ArPlayerSlotConfig[]>(players);
  playersRef.current = players;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const trackersRef = useRef<SlotTrackerState[]>([]);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [slotSummaries, setSlotSummaries] = useState<
    Array<{ mode: ArGestureMode; hands: number; latched: boolean }>
  >(() => players.map(() => ({ mode: 'idle', hands: 0, latched: false })));

  useEffect(() => {
    trackersRef.current = Array.from({ length: playerCount }, () => createSlotTracker());
    setSlotSummaries(
      Array.from({ length: playerCount }, () => ({ mode: 'idle', hands: 0, latched: false }))
    );
  }, [playerCount]);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    let rafId: number | null = null;
    let lastVideoTime = -1;

    const numHands = Math.min(12, Math.max(2, playerCount * 2));

    const resetAllSlots = () => {
      for (const slot of playersRef.current) {
        resetSlotInput(slot);
      }
    };

    const start = async () => {
      setStatus('loading');
      setErrorMsg(null);
      resetAllSlots();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Camera is not available on this device or browser.');
        }
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: playerCount >= 4 ? 960 : playerCount > 1 ? 640 : 480 },
            height: { ideal: playerCount >= 4 ? 360 : 360 },
          },
          audio: false,
        });
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Camera access was denied. Allow camera permission to use AR Mode.');
        }
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      video.srcObject = stream;
      try {
        await video.play();
      } catch {}

      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        if (cancelled) return;
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands,
          minHandDetectionConfidence: 0.42,
          minHandPresenceConfidence: 0.42,
          minTrackingConfidence: 0.42,
        });
      } catch {
        // Fallback to CPU delegate when GPU delegate is unsupported
        try {
          const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
          if (cancelled) return;
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands,
            minHandDetectionConfidence: 0.42,
            minHandPresenceConfidence: 0.42,
            minTrackingConfidence: 0.42,
          });
        } catch {
          if (!cancelled) {
            setStatus('error');
            setErrorMsg('Could not load hand tracker. Check your internet connection.');
          }
          return;
        }
      }

      if (cancelled) {
        try {
          landmarker?.close();
        } catch {}
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      setStatus('ready');

      const tick = () => {
        if (cancelled) return;
        const vid = videoRef.current;
        const cvs = overlayRef.current;
        const ctx = cvs ? cvs.getContext('2d') : null;
        const activePlayers = playersRef.current;
        const count = Math.max(1, activePlayers.length);

        while (trackersRef.current.length < count) {
          trackersRef.current.push(createSlotTracker());
        }

        if (vid && landmarker && vid.readyState >= 2) {
          const nowMs = performance.now();
          if (vid.currentTime !== lastVideoTime) {
            lastVideoTime = vid.currentTime;
            let result = null;
            try {
              result = landmarker.detectForVideo(vid, nowMs);
            } catch {
              result = null;
            }

            const w = cvs ? cvs.width : 320;
            const h = cvs ? cvs.height : 200;

            if (cvs && ctx) {
              ctx.clearRect(0, 0, w, h);
              ctx.save();
              ctx.scale(-1, 1);
              ctx.drawImage(vid, -w, 0, w, h);
              ctx.restore();
            }

            // Bucket detected hands into each player's vertical zone
            const buckets: DetectedHand[][] = Array.from({ length: count }, () => []);
            const allHands = result?.landmarks || [];
            for (const lm of allHands) {
              if (!lm || lm.length < 21) continue;
              const { centerX, centerY } = getPalmCenter(lm);
              const clampedX = Math.max(0, Math.min(0.9999, centerX));
              const slotIdx = Math.min(count - 1, Math.floor(clampedX * count));
              const zoneX = (clampedX - slotIdx / count) * count;
              buckets[slotIdx].push({
                landmarks: lm,
                centerX: clampedX,
                centerY,
                zoneX,
              });
            }

            let summariesDirty = false;
            const nextSummaries: Array<{ mode: ArGestureMode; hands: number; latched: boolean }> = [];

            // Draw global jump line and bottom stop line across preview
            if (cvs && ctx) {
              const jumpY = JUMP_ENTER_Y * h;
              const stopY = STOP_ENTER_Y * h;
              ctx.save();
              ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
              ctx.setLineDash([6, 4]);
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(0, jumpY);
              ctx.lineTo(w, jumpY);
              ctx.stroke();
              ctx.fillStyle = 'rgba(6, 78, 59, 0.78)';
              ctx.fillRect(4, Math.max(2, jumpY - 14), 56, 13);
              ctx.fillStyle = '#a7f3d0';
              ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillText('JUMP LINE', 8, Math.max(8, jumpY - 7));

              ctx.strokeStyle = 'rgba(251, 191, 36, 0.68)';
              ctx.beginPath();
              ctx.moveTo(0, stopY);
              ctx.lineTo(w, stopY);
              ctx.stroke();
              ctx.fillStyle = 'rgba(120, 53, 15, 0.8)';
              ctx.fillRect(4, Math.min(h - 15, stopY + 2), 62, 13);
              ctx.fillStyle = '#fde68a';
              ctx.fillText('STOP / FIST', 8, Math.min(h - 8, stopY + 8.5));
              ctx.restore();
            }

            for (let i = 0; i < count; i += 1) {
              const slot = activePlayers[i];
              const tracker = trackersRef.current[i];
              const zoneHands = buckets[i].sort((a, b) => a.zoneX - b.zoneX);
              const zoneLeftPx = (i / count) * w;
              const zoneWidthPx = w / count;

              let leftHand: DetectedHand | null = null;
              let rightHand: DetectedHand | null = null;
              if (zoneHands.length >= 2) {
                leftHand = zoneHands[0];
                rightHand = zoneHands[zoneHands.length - 1];
              } else if (zoneHands.length === 1) {
                if (zoneHands[0].zoneX < 0.5) {
                  leftHand = zoneHands[0];
                } else {
                  rightHand = zoneHands[0];
                }
              }

              // Fist / lowered-hand stop detection:
              // Closing a hand into a fist OR lowering it below the STOP line stops that hand immediately.
              const leftFist = Boolean(leftHand && isHandFist(leftHand.landmarks));
              const rightFist = Boolean(rightHand && isHandFist(rightHand.landmarks));
              const leftLowered = Boolean(
                leftHand &&
                  (tracker.leftWasStopped
                    ? leftHand.centerY >= STOP_EXIT_Y
                    : leftHand.centerY >= STOP_ENTER_Y)
              );
              const rightLowered = Boolean(
                rightHand &&
                  (tracker.rightWasStopped
                    ? rightHand.centerY >= STOP_EXIT_Y
                    : rightHand.centerY >= STOP_ENTER_Y)
              );
              const leftStopped = leftFist || leftLowered;
              const rightStopped = rightFist || rightLowered;
              tracker.leftWasStopped = leftLowered;
              tracker.rightWasStopped = rightLowered;

              // Strictly one-way left and right steering:
              // - Left hand moving left -> negative moveX; returning to center -> 0 (NEVER right)
              // - Right hand moving right -> positive moveX; returning to center -> 0 (NEVER left)
              // - Making a fist or lowering a hand stops that hand from moving or jumping
              let leftAmount = 0;
              let rightAmount = 0;
              if (leftHand && !leftStopped && leftHand.zoneX < LEFT_ACTIVATE_X) {
                const raw = Math.min(1, (LEFT_ACTIVATE_X - leftHand.zoneX) / STEER_FULL_SPAN);
                leftAmount = 0.35 + raw * 0.65;
              }
              if (rightHand && !rightStopped && rightHand.zoneX > RIGHT_ACTIVATE_X) {
                const raw = Math.min(1, (rightHand.zoneX - RIGHT_ACTIVATE_X) / STEER_FULL_SPAN);
                rightAmount = 0.35 + raw * 0.65;
              }
              const leftActive = leftAmount > 0;
              const rightActive = rightAmount > 0;
              const moveX = rightAmount - leftAmount;

              // Single-jump detection ("boom boom"):
              // Raising 1 open hand OR both open hands above the jump line triggers EXACTLY ONE jump.
              // All raised hands must drop back below the reset line before jumping again.
              const leftUp = Boolean(
                leftHand &&
                  !leftStopped &&
                  (tracker.leftWasUp
                    ? leftHand.centerY < JUMP_EXIT_Y
                    : leftHand.centerY < JUMP_ENTER_Y)
              );
              const rightUp = Boolean(
                rightHand &&
                  !rightStopped &&
                  (tracker.rightWasUp
                    ? rightHand.centerY < JUMP_EXIT_Y
                    : rightHand.centerY < JUMP_ENTER_Y)
              );
              tracker.leftWasUp = leftUp;
              tracker.rightWasUp = rightUp;

              const anyUp = leftUp || rightUp;
              if (zoneHands.length === 0) {
                tracker.missingFrames += 1;
                if (tracker.missingFrames >= 5) {
                  tracker.jumpLatched = false;
                  tracker.loweredFrames = 0;
                  tracker.leftWasStopped = false;
                  tracker.rightWasStopped = false;
                }
              } else {
                tracker.missingFrames = 0;
                if (anyUp) {
                  tracker.loweredFrames = 0;
                  if (!tracker.jumpLatched) {
                    tracker.jumpLatched = true;
                    slot.inputRef.current.jumpSeq += 1;
                    tracker.jumpFlashUntilMs = nowMs + 420;
                  }
                } else {
                  tracker.loweredFrames += 1;
                  if (tracker.loweredFrames >= 2) {
                    tracker.jumpLatched = false;
                  }
                }
              }

              const anyStopped = leftStopped || rightStopped;
              let mode: ArGestureMode = 'idle';
              if (zoneHands.length > 0) {
                if (nowMs < tracker.jumpFlashUntilMs || anyUp) {
                  mode = 'jump';
                } else if (leftActive && rightActive) {
                  mode = 'both';
                } else if (leftActive) {
                  mode = 'left';
                } else if (rightActive) {
                  mode = 'right';
                } else if (anyStopped) {
                  mode = 'stop';
                } else {
                  mode = 'ready';
                }
              }

              const ref = slot.inputRef.current;
              ref.active = zoneHands.length > 0;
              ref.moveX = moveX;
              ref.leftActive = leftActive;
              ref.rightActive = rightActive;
              ref.leftUp = leftUp;
              ref.rightUp = rightUp;
              ref.leftStopped = leftStopped;
              ref.rightStopped = rightStopped;
              ref.jumpLatched = tracker.jumpLatched;
              ref.handCount = zoneHands.length;
              ref.mode = mode;

              if (mode !== tracker.lastMode || zoneHands.length !== tracker.lastHandCount) {
                tracker.lastMode = mode;
                tracker.lastHandCount = zoneHands.length;
                summariesDirty = true;
              }
              nextSummaries.push({
                mode,
                hands: zoneHands.length,
                latched: tracker.jumpLatched,
              });

              // Draw player zone overlays
              if (cvs && ctx) {
                // Shaded one-way steering activation strips
                const leftStripW = LEFT_ACTIVATE_X * zoneWidthPx;
                const rightStripStart = zoneLeftPx + RIGHT_ACTIVATE_X * zoneWidthPx;
                const rightStripW = (1 - RIGHT_ACTIVATE_X) * zoneWidthPx;

                ctx.save();
                ctx.fillStyle = leftActive
                  ? 'rgba(56, 189, 248, 0.28)'
                  : 'rgba(15, 23, 42, 0.14)';
                ctx.fillRect(zoneLeftPx, 0, leftStripW, h);

                ctx.fillStyle = rightActive
                  ? 'rgba(56, 189, 248, 0.28)'
                  : 'rgba(15, 23, 42, 0.14)';
                ctx.fillRect(rightStripStart, 0, rightStripW, h);

                // Subtle L | R center divider inside player's zone
                const zoneMidPx = zoneLeftPx + zoneWidthPx * 0.5;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
                ctx.setLineDash([3, 3]);
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(zoneMidPx, 20);
                ctx.lineTo(zoneMidPx, h - 16);
                ctx.stroke();

                // Tiny L / R hints at bottom of zone
                ctx.setLineDash([]);
                ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                ctx.fillStyle = leftActive ? '#7dd3fc' : 'rgba(255,255,255,0.65)';
                ctx.fillText('L <-', zoneLeftPx + leftStripW * 0.5, h - 3);
                ctx.fillStyle = rightActive ? '#7dd3fc' : 'rgba(255,255,255,0.65)';
                ctx.fillText('-> R', rightStripStart + rightStripW * 0.5, h - 3);

                // Hard separator between multiple players
                if (i > 0) {
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.moveTo(zoneLeftPx, 0);
                  ctx.lineTo(zoneLeftPx, h);
                  ctx.stroke();
                }

                // Player assignment badge at top of zone
                ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
                ctx.beginPath();
                ctx.roundRect(zoneLeftPx + 4, 4, Math.max(40, zoneWidthPx - 8), 16, 5);
                ctx.fill();
                ctx.strokeStyle = slot.color;
                ctx.lineWidth = 1.5;
                ctx.stroke();

                ctx.fillStyle = slot.color;
                ctx.font =
                  count >= 5
                    ? '900 8px ui-sans-serif, system-ui, sans-serif'
                    : '900 9px ui-sans-serif, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const statusTag =
                  nowMs < tracker.jumpFlashUntilMs
                    ? 'JUMP!'
                    : anyUp
                    ? count >= 5
                      ? 'LOW'
                      : 'LOWER'
                    : leftActive && !rightActive
                    ? count >= 5
                      ? 'L'
                      : 'LEFT'
                    : rightActive && !leftActive
                    ? count >= 5
                      ? 'R'
                      : 'RIGHT'
                    : anyStopped
                    ? count >= 5
                      ? 'S'
                      : 'STOP'
                    : zoneHands.length > 0
                    ? count >= 5
                      ? 'OK'
                      : 'READY'
                    : count >= 5
                    ? '--'
                    : 'SHOW';
                ctx.fillText(`${slot.label} ${statusTag}`, zoneMidPx, 12);

                // Draw each assigned hand skeleton + colored cube
                const drawHand = (
                  hand: DetectedHand,
                  handSide: 'L' | 'R',
                  isUp: boolean,
                  isSteering: boolean,
                  isStopped: boolean
                ) => {
                  ctx.save();
                  ctx.strokeStyle = isStopped
                    ? 'rgba(251, 191, 36, 0.95)'
                    : isUp
                    ? 'rgba(52, 211, 153, 0.9)'
                    : isSteering
                    ? 'rgba(56, 189, 248, 0.9)'
                    : 'rgba(255, 255, 255, 0.65)';
                  ctx.lineWidth = 1.75;
                  ctx.beginPath();
                  for (const [a, b] of HAND_CONNECTIONS) {
                    const p1 = hand.landmarks[a];
                    const p2 = hand.landmarks[b];
                    ctx.moveTo((1 - p1.x) * w, p1.y * h);
                    ctx.lineTo((1 - p2.x) * w, p2.y * h);
                  }
                  ctx.stroke();

                  const cx = hand.centerX * w;
                  const cy = hand.centerY * h;
                  const size = isUp ? 22 : isSteering ? 20 : 18;
                  ctx.translate(cx, cy);
                  ctx.fillStyle = isStopped ? '#f59e0b' : isUp ? '#10b981' : slot.color;
                  ctx.globalAlpha = 0.9;
                  ctx.strokeStyle = '#ffffff';
                  ctx.lineWidth = 1.8;
                  ctx.beginPath();
                  ctx.roundRect(-size / 2, -size / 2, size, size, 5);
                  ctx.fill();
                  ctx.stroke();

                  ctx.globalAlpha = 1;
                  ctx.fillStyle = '#0f172a';
                  if (isStopped) {
                    ctx.fillRect(-3.5, -3.5, 7, 7);
                  } else {
                    ctx.font = '900 9px ui-sans-serif, system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(isUp ? '^' : handSide, 0, 0.5);
                  }
                  ctx.restore();
                };

                if (leftHand) drawHand(leftHand, 'L', leftUp, leftActive, leftStopped);
                if (rightHand) drawHand(rightHand, 'R', rightUp, rightActive, rightStopped);

                // Big crisp JUMP! flash inside this player's zone
                if (nowMs < tracker.jumpFlashUntilMs) {
                  const flashAlpha = Math.min(1, (tracker.jumpFlashUntilMs - nowMs) / 220);
                  ctx.globalAlpha = flashAlpha;
                  ctx.fillStyle = 'rgba(16, 185, 129, 0.92)';
                  ctx.beginPath();
                  ctx.roundRect(zoneMidPx - 28, h * 0.5 - 12, 56, 24, 8);
                  ctx.fill();
                  ctx.fillStyle = '#052e16';
                  ctx.font = '900 11px ui-sans-serif, system-ui, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillText('JUMP!', zoneMidPx, h * 0.5);
                }

                ctx.restore();
              }
            }

            if (summariesDirty) {
              setSlotSummaries(nextSummaries);
            }
          }
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    start();

    return () => {
      cancelled = true;
      resetAllSlots();
      if (rafId !== null) cancelAnimationFrame(rafId);
      try {
        landmarker?.close();
      } catch {}
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [playerCount, retryCount]);

  const panelWidthClass =
    playerCount === 1
      ? 'w-56 sm:w-64'
      : playerCount === 2
      ? 'w-[92vw] max-w-[420px]'
      : playerCount === 3
      ? 'w-[94vw] max-w-[520px]'
      : 'w-[95vw] max-w-[660px]';
  const canvasDims =
    playerCount === 1
      ? { w: 280, h: 185 }
      : playerCount === 2
      ? { w: 460, h: 185 }
      : playerCount === 3
      ? { w: 540, h: 185 }
      : { w: 660, h: 180 };

  const effectivePositionClass =
    positionClassName ||
    (playerCount > 1
      ? 'fixed bottom-12 left-1/2 -translate-x-1/2 z-40'
      : 'fixed bottom-16 right-3 sm:right-4 z-40');

  const formatMode = (m: ArGestureMode, latched: boolean) => {
    if (m === 'jump') return latched ? 'Lower' : 'Jump!';
    if (m === 'left') return 'Left';
    if (m === 'right') return 'Right';
    if (m === 'stop') return 'Stop';
    if (m === 'both') return 'Hold';
    if (m === 'ready') return 'Ready';
    return 'Idle';
  };

  return (
    <div className={`${effectivePositionClass} pointer-events-auto select-none`}>
      <video ref={videoRef} playsInline muted className="hidden" />

      {minimized ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-2xl backdrop-blur-2xl bg-slate-950/75 border border-white/20 text-white shadow-xl text-xs font-bold">
          <Hand className="w-3.5 h-3.5 text-sky-300" />
          <span>AR ({playerCount}P)</span>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Expand AR preview"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div
          className={`${panelWidthClass} rounded-2xl backdrop-blur-2xl bg-slate-950/85 border border-white/20 shadow-2xl overflow-hidden text-white`}
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/12 bg-white/5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Hand className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="text-[11px] font-black truncate">
                AR Mode · {playerCount}P
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onPlayerCountChange && (
                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/10 border border-white/15 mr-0.5">
                  <Users className="w-2.5 h-2.5 text-slate-300 mx-0.5" />
                  {Array.from({ length: Math.min(6, maxSelectablePlayers) }, (_, idx) => {
                    const n = idx + 1;
                    const active = playerCount === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onPlayerCountChange(n)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black transition cursor-pointer ${
                          active
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-200 hover:bg-white/15'
                        }`}
                        title={`${n} ${n === 1 ? 'player' : 'players'} on this device`}
                      >
                        {n}P
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="p-1 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer"
                title="Minimize AR preview"
              >
                <Minimize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setArModeEnabled(false)}
                className="p-1 rounded-lg hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 transition cursor-pointer"
                title="Turn off AR Mode"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="relative w-full bg-slate-900" style={{ aspectRatio: `${canvasDims.w} / ${canvasDims.h}` }}>
            <canvas
              ref={overlayRef}
              width={canvasDims.w}
              height={canvasDims.h}
              className="w-full h-full object-cover"
            />
            {status === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/75 text-center px-3">
                <Camera className="w-5 h-5 text-sky-300 animate-pulse" />
                <span className="text-[11px] font-bold text-slate-200">
                  Starting {playerCount}P hand tracker...
                </span>
              </div>
            )}
            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 text-center px-3">
                <Camera className="w-5 h-5 text-rose-300" />
                <span className="text-[10px] font-semibold text-rose-200 leading-snug">
                  {errorMsg || 'AR Mode unavailable'}
                </span>
                <button
                  type="button"
                  onClick={() => setRetryCount((n) => n + 1)}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              </div>
            )}
          </div>

          <div className="px-2.5 py-1.5 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-bold">
              {players.map((slot, idx) => {
                const s = slotSummaries[idx] || { mode: 'idle' as ArGestureMode, hands: 0, latched: false };
                return (
                  <div key={slot.label} className="flex items-center gap-1 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: slot.color }}
                    />
                    <span className="text-white">{slot.label}:</span>
                    <span className="text-slate-300 truncate">{formatMode(s.mode, s.latched)}</span>
                  </div>
                );
              })}
            </div>
            <div className="text-[9px] text-slate-300 leading-tight">
              Left = Left · Right = Right · Fist or lower hand = Stop · Hand up = Jump
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
