import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { Camera, Hand, Minimize2, Maximize2, RefreshCw, X } from 'lucide-react';
import { setArModeEnabled } from '../services/experimentalService';

export type ArGestureMode = 'idle' | 'hold' | 'cube' | 'jump';

export interface ArHandInputState {
  active: boolean;
  moveX: number; // -1 (left) to +1 (right)
  jumpHeld: boolean;
  fingerCount: number;
  mode: ArGestureMode;
  handX: number; // mirrored 0..1
  handY: number; // 0..1
}

interface ArHandControllerProps {
  inputRef: React.MutableRefObject<ArHandInputState>;
  playerColor?: string;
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

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function classifyHand(landmarks: NormalizedLandmark[]): {
  fingerCount: number;
  indexUp: boolean;
  centerX: number;
  centerY: number;
} {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const ringMcp = landmarks[13];
  const pinkyMcp = landmarks[17];

  // Handedness-independent thumb check: tip farther from pinky MCP than IP joint
  const thumbExtended =
    dist2D(landmarks[4], pinkyMcp) > dist2D(landmarks[3], pinkyMcp) * 1.12;

  const isFingerExtended = (tipIdx: number, pipIdx: number, mcpIdx: number) => {
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    const mcp = landmarks[mcpIdx];
    return tip.y < pip.y - 0.015 && dist2D(tip, wrist) > dist2D(mcp, wrist) * 1.15;
  };

  const indexExt = isFingerExtended(8, 6, 5);
  const middleExt = isFingerExtended(12, 10, 9);
  const ringExt = isFingerExtended(16, 14, 13);
  const pinkyExt = isFingerExtended(20, 18, 17);

  const fingerCount =
    (thumbExtended ? 1 : 0) +
    (indexExt ? 1 : 0) +
    (middleExt ? 1 : 0) +
    (ringExt ? 1 : 0) +
    (pinkyExt ? 1 : 0);

  const indexUp = indexExt && !middleExt && !ringExt && !pinkyExt;

  // Mirror X so moving your real hand left moves the cube left
  const rawCenterX = (wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5;
  const rawCenterY = (wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5;

  return {
    fingerCount,
    indexUp,
    centerX: 1 - rawCenterX,
    centerY: rawCenterY,
  };
}

export const ArHandController: React.FC<ArHandControllerProps> = ({
  inputRef,
  playerColor = '#38bdf8',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const anchorXRef = useRef<number>(0.5);
  const hasAnchorRef = useRef<boolean>(false);
  const lastModeRef = useRef<ArGestureMode>('idle');
  const lastFingerRef = useRef<number>(0);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [hudMode, setHudMode] = useState<ArGestureMode>('idle');
  const [hudFingers, setHudFingers] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    let rafId: number | null = null;
    let lastVideoTime = -1;

    const resetInput = () => {
      inputRef.current.active = false;
      inputRef.current.moveX = 0;
      inputRef.current.jumpHeld = false;
      inputRef.current.fingerCount = 0;
      inputRef.current.mode = 'idle';
    };

    const start = async () => {
      setStatus('loading');
      setErrorMsg(null);
      resetInput();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Camera is not available on this device or browser.');
        }
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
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
          numHands: 1,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        // Fallback to CPU delegate if WebGL/GPU delegate is unsupported
        try {
          const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
          if (cancelled) return;
          landmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: 1,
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

            if (cvs && ctx) {
              const w = cvs.width;
              const h = cvs.height;
              ctx.clearRect(0, 0, w, h);

              // Draw mirrored camera frame
              ctx.save();
              ctx.scale(-1, 1);
              ctx.drawImage(vid, -w, 0, w, h);
              ctx.restore();
            }

            const hand = result?.landmarks?.[0];
            if (hand && hand.length >= 21) {
              const { fingerCount, indexUp, centerX, centerY } = classifyHand(hand);

              let mode: ArGestureMode = 'cube';
              let moveX = 0;
              let jumpHeld = false;

              if (fingerCount >= 5) {
                // All 5 fingers up: hold still and recalibrate center
                mode = 'hold';
                moveX = 0;
                jumpHeld = false;
                anchorXRef.current = centerX;
                hasAnchorRef.current = true;
              } else {
                if (!hasAnchorRef.current) {
                  anchorXRef.current = 0.5;
                  hasAnchorRef.current = true;
                }
                const deltaX = centerX - anchorXRef.current;
                const absDelta = Math.abs(deltaX);
                const deadzone = 0.065;
                if (absDelta > deadzone) {
                  const normalized = Math.min(1, (absDelta - deadzone) / 0.2);
                  moveX = deltaX > 0 ? normalized : -normalized;
                } else {
                  // Also allow direct left/right edge zone steering when holding 1 finger
                  const rawOffset = centerX - 0.5;
                  if (indexUp && Math.abs(rawOffset) > 0.1) {
                    const edgeNorm = Math.min(1, (Math.abs(rawOffset) - 0.1) / 0.26);
                    moveX = rawOffset > 0 ? edgeNorm : -edgeNorm;
                  }
                }

                if (indexUp || fingerCount === 1) {
                  mode = 'jump';
                  jumpHeld = true;
                } else {
                  mode = 'cube';
                  jumpHeld = false;
                }
              }

              inputRef.current.active = true;
              inputRef.current.moveX = moveX;
              inputRef.current.jumpHeld = jumpHeld;
              inputRef.current.fingerCount = fingerCount;
              inputRef.current.mode = mode;
              inputRef.current.handX = centerX;
              inputRef.current.handY = centerY;

              if (mode !== lastModeRef.current || fingerCount !== lastFingerRef.current) {
                lastModeRef.current = mode;
                lastFingerRef.current = fingerCount;
                setHudMode(mode);
                setHudFingers(fingerCount);
              }

              if (cvs && ctx) {
                const w = cvs.width;
                const h = cvs.height;

                // Subtle anchor center guide line
                ctx.save();
                ctx.strokeStyle = 'rgba(255,255,255,0.28)';
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 1;
                ctx.beginPath();
                const ax = anchorXRef.current * w;
                ctx.moveTo(ax, 8);
                ctx.lineTo(ax, h - 8);
                ctx.stroke();
                ctx.restore();

                // Hand skeleton
                ctx.save();
                ctx.strokeStyle =
                  mode === 'hold'
                    ? 'rgba(250,204,21,0.75)'
                    : mode === 'jump'
                    ? 'rgba(52,211,153,0.85)'
                    : 'rgba(56,189,248,0.8)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (const [a, b] of HAND_CONNECTIONS) {
                  const p1 = hand[a];
                  const p2 = hand[b];
                  ctx.moveTo((1 - p1.x) * w, p1.y * h);
                  ctx.lineTo((1 - p2.x) * w, p2.y * h);
                }
                ctx.stroke();
                ctx.restore();

                // Cube overlay centered on palm (hand acts as the player cube)
                const cx = centerX * w;
                const cy = centerY * h;
                const cubeSize = mode === 'hold' ? 28 : mode === 'jump' ? 24 : 26;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.fillStyle = mode === 'hold' ? 'rgba(250,204,21,0.35)' : playerColor;
                ctx.globalAlpha = mode === 'hold' ? 0.65 : 0.85;
                ctx.strokeStyle = mode === 'jump' ? '#34d399' : '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(-cubeSize / 2, -cubeSize / 2, cubeSize, cubeSize, 6);
                ctx.fill();
                ctx.stroke();

                // Tiny cube eyes so it feels like holding your Cubio character
                ctx.globalAlpha = 1;
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(-5, -3, 3, 4);
                ctx.fillRect(2, -3, 3, 4);
                ctx.restore();

                // Highlight index fingertip during 1-finger jump mode
                if (mode === 'jump') {
                  const tip = hand[8];
                  ctx.save();
                  ctx.fillStyle = '#34d399';
                  ctx.strokeStyle = '#ffffff';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.arc((1 - tip.x) * w, tip.y * h, 6, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                }
              }
            } else {
              hasAnchorRef.current = false;
              resetInput();
              if (lastModeRef.current !== 'idle' || lastFingerRef.current !== 0) {
                lastModeRef.current = 'idle';
                lastFingerRef.current = 0;
                setHudMode('idle');
                setHudFingers(0);
              }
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
      resetInput();
      if (rafId !== null) cancelAnimationFrame(rafId);
      try {
        landmarker?.close();
      } catch {}
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [inputRef, playerColor, retryCount]);

  const modeLabel =
    hudMode === 'hold'
      ? 'Hold (5 fingers)'
      : hudMode === 'jump'
      ? 'Jump + Steer (1 finger)'
      : hudMode === 'cube'
      ? `Cube Move (${hudFingers})`
      : 'Show hand';

  const modeDot =
    hudMode === 'hold'
      ? 'bg-amber-400'
      : hudMode === 'jump'
      ? 'bg-emerald-400'
      : hudMode === 'cube'
      ? 'bg-sky-400'
      : 'bg-slate-400';

  return (
    <div className="fixed bottom-16 right-3 sm:right-4 z-40 pointer-events-auto select-none">
      {/* Hidden video element powering MediaPipe detection */}
      <video ref={videoRef} playsInline muted className="hidden" />

      {minimized ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-2xl backdrop-blur-2xl bg-slate-950/75 border border-white/20 text-white shadow-xl text-xs font-bold">
          <span className={`w-2 h-2 rounded-full ${modeDot}`} />
          <span>AR: {modeLabel}</span>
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
        <div className="w-52 sm:w-60 rounded-2xl backdrop-blur-2xl bg-slate-950/80 border border-white/20 shadow-2xl overflow-hidden text-white">
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/12 bg-white/5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Hand className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="text-[11px] font-black truncate">AR Hand Mode</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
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

          <div className="relative w-full aspect-[4/3] bg-slate-900">
            <canvas ref={overlayRef} width={240} height={180} className="w-full h-full object-cover" />
            {status === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/75 text-center px-3">
                <Camera className="w-5 h-5 text-sky-300 animate-pulse" />
                <span className="text-[11px] font-bold text-slate-200">Starting hand tracker...</span>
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
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <span className={`w-2 h-2 rounded-full shrink-0 ${modeDot}`} />
              <span className="truncate">{modeLabel}</span>
            </div>
            <div className="text-[9px] text-slate-300 leading-tight">
              Hand = move cube · 1 finger = jump + steer · 5 fingers = hold still
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
