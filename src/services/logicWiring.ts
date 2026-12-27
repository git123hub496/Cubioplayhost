import type { ElementType, LevelElement } from '../types';

export type LogicGateOp = 'AND' | 'OR' | 'NOT' | 'XOR';
export type LogicTimerMode = 'pulse' | 'delay' | 'countdown';
export type LogicWireColor = 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';

export const LOGIC_WIRE_COLORS: Record<LogicWireColor, { hex: string; glow: string; label: string }> = {
  amber: { hex: '#f59e0b', glow: 'rgba(245, 158, 11, 0.55)', label: 'Amber' },
  cyan: { hex: '#06b6d4', glow: 'rgba(6, 182, 212, 0.55)', label: 'Cyan' },
  emerald: { hex: '#10b981', glow: 'rgba(16, 185, 129, 0.55)', label: 'Green' },
  rose: { hex: '#f43f5e', glow: 'rgba(244, 63, 94, 0.55)', label: 'Rose' },
  violet: { hex: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.55)', label: 'Violet' },
};

export const LOGIC_SOURCE_TYPES: ReadonlySet<ElementType> = new Set([
  'pressureplate',
  'lever',
  'logictimer',
  'logicgate',
]);

export const LOGIC_TARGET_TYPES: ReadonlySet<ElementType> = new Set([
  'door',
  'movingplatform',
  'bridgeblock',
  'trapdoor',
  'laserbeam',
  'logictimer',
  'logicgate',
]);

export function isLogicSourceElement(elem: LevelElement): boolean {
  return LOGIC_SOURCE_TYPES.has(elem.type);
}

export function isLogicTargetElement(elem: LevelElement): boolean {
  return LOGIC_TARGET_TYPES.has(elem.type);
}

export function getLogicWireColor(elem: LevelElement): { hex: string; glow: string; label: string } {
  const key = (elem.wireColor || 'amber') as LogicWireColor;
  return LOGIC_WIRE_COLORS[key] || LOGIC_WIRE_COLORS.amber;
}

export interface LogicRuntimeNode {
  active: boolean;
  /** For pressureplate: visual depression 0..1 */
  pressAnim: number;
  /** For lever: visual toggle -1..1 */
  leverAnim: number;
  /** For pressureplate latch / lever toggle state */
  latched: boolean;
  /** For logictimer */
  timerAccSec: number;
  lastInputActive: boolean;
  countdownActive: boolean;
  delayPending: boolean;
  delayAccSec: number;
}

export interface LogicWiringRuntime {
  nodes: Map<string, LogicRuntimeNode>;
  /** Element IDs that are currently powered by at least one wire (before target invert). */
  poweredTargetIds: Set<string>;
  /** Target IDs that have at least one incoming wire in this level. */
  wiredTargetIds: Set<string>;
  /** Incoming source element IDs per target element ID. */
  incomingSources: Map<string, string[]>;
  /** Cached set of logic sources for fast lookup. */
  sourceIds: Set<string>;
}

export function createLogicWiringRuntime(elements: LevelElement[]): LogicWiringRuntime {
  const nodes = new Map<string, LogicRuntimeNode>();
  const wiredTargetIds = new Set<string>();
  const incomingSources = new Map<string, string[]>();
  const sourceIds = new Set<string>();

  for (const el of elements) {
    if (isLogicSourceElement(el)) {
      sourceIds.add(el.id);
      const startsOn = el.type === 'lever' ? Boolean(el.leverDefaultOn) : false;
      nodes.set(el.id, {
        active: startsOn,
        pressAnim: startsOn ? 1 : 0,
        leverAnim: startsOn ? 1 : -1,
        latched: startsOn,
        timerAccSec: 0,
        lastInputActive: false,
        countdownActive: false,
        delayPending: false,
        delayAccSec: 0,
      });

      const targets = Array.isArray(el.wireTargetIds) ? el.wireTargetIds : [];
      for (const tid of targets) {
        if (!tid || tid === el.id) continue;
        wiredTargetIds.add(tid);
        const list = incomingSources.get(tid) || [];
        if (!list.includes(el.id)) list.push(el.id);
        incomingSources.set(tid, list);
      }
    }
  }

  return {
    nodes,
    poweredTargetIds: new Set<string>(),
    wiredTargetIds,
    incomingSources,
    sourceIds,
  };
}

export function toggleLeverInRuntime(rt: LogicWiringRuntime, elemId: string): boolean {
  const node = rt.nodes.get(elemId);
  if (!node) return false;
  node.latched = !node.latched;
  node.active = node.latched;
  return node.active;
}

export function evaluateLogicTargetSignal(
  rt: LogicWiringRuntime,
  elem: LevelElement
): boolean {
  const raw = rt.poweredTargetIds.has(elem.id);
  return elem.invertSignal ? !raw : raw;
}

export interface LogicRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function stepLogicWiring(
  rt: LogicWiringRuntime,
  elements: LevelElement[],
  hiddenElementIds: Set<string>,
  pressureBoxes: LogicRect[],
  dt: number
): { newlyActivatedIds: string[]; newlyDeactivatedIds: string[] } {
  const clampedDt = Math.max(0, Math.min(0.1, dt));
  const newlyActivatedIds: string[] = [];
  const newlyDeactivatedIds: string[] = [];

  if (rt.sourceIds.size === 0) {
    return { newlyActivatedIds, newlyDeactivatedIds };
  }

  const byId = new Map<string, LevelElement>();
  for (const el of elements) {
    if (!hiddenElementIds.has(el.id)) byId.set(el.id, el);
  }

  const prevStates = new Map<string, boolean>();
  for (const [id, node] of rt.nodes.entries()) {
    prevStates.set(id, node.active);
  }

  // Pass 1: physical inputs (pressure plates & levers)
  for (const el of elements) {
    if (hiddenElementIds.has(el.id)) continue;
    const node = rt.nodes.get(el.id);
    if (!node) continue;

    if (el.type === 'pressureplate') {
      const padX = el.x + 2;
      const padW = Math.max(4, el.width - 4);
      const padY = el.y - 6;
      const padH = el.height + 8;
      let pressed = false;
      for (const box of pressureBoxes) {
        if (
          box.x < padX + padW &&
          box.x + box.width > padX &&
          box.y < padY + padH &&
          box.y + box.height > padY
        ) {
          pressed = true;
          break;
        }
      }
      if (el.plateLatch) {
        if (pressed && !node.lastInputActive) {
          node.latched = true;
        }
        node.active = node.latched;
      } else {
        node.active = pressed;
      }
      node.lastInputActive = pressed;
      const targetAnim = pressed || node.active ? 1 : 0;
      node.pressAnim += (targetAnim - node.pressAnim) * Math.min(1, clampedDt * 14);
    } else if (el.type === 'lever') {
      node.active = node.latched;
      const targetAnim = node.latched ? 1 : -1;
      node.leverAnim += (targetAnim - node.leverAnim) * Math.min(1, clampedDt * 16);
    }
  }

  // Pass 2: propagate logic gates & timers (3 iterations for chained puzzles)
  for (let pass = 0; pass < 3; pass++) {
    for (const el of elements) {
      if (hiddenElementIds.has(el.id)) continue;
      const node = rt.nodes.get(el.id);
      if (!node) continue;

      if (el.type === 'logicgate') {
        const sources = rt.incomingSources.get(el.id) || [];
        const inputs = sources
          .filter((sid) => byId.has(sid))
          .map((sid) => Boolean(rt.nodes.get(sid)?.active));
        const op: LogicGateOp = el.gateOp || 'AND';
        if (op === 'NOT') {
          node.active = inputs.length === 0 ? true : !inputs.some(Boolean);
        } else if (op === 'OR') {
          node.active = inputs.some(Boolean);
        } else if (op === 'XOR') {
          node.active = inputs.filter(Boolean).length % 2 === 1;
        } else {
          // AND
          node.active = inputs.length > 0 && inputs.every(Boolean);
        }
      } else if (el.type === 'logictimer' && pass === 2) {
        const dur = Math.max(0.5, Math.min(30, Number(el.timerDurationSec) || 3));
        const mode: LogicTimerMode = el.timerMode || 'pulse';
        const sources = rt.incomingSources.get(el.id) || [];
        const hasInputs = sources.some((sid) => byId.has(sid));
        const inputOn = hasInputs && sources.some((sid) => Boolean(rt.nodes.get(sid)?.active));

        if (mode === 'pulse') {
          node.timerAccSec = (node.timerAccSec + clampedDt) % (dur * 2);
          node.active = node.timerAccSec >= dur;
        } else if (mode === 'delay') {
          if (inputOn) {
            if (!node.lastInputActive) {
              node.delayPending = true;
              node.delayAccSec = 0;
            }
            if (node.delayPending) {
              node.delayAccSec += clampedDt;
              if (node.delayAccSec >= dur) {
                node.delayPending = false;
                node.active = true;
              }
            }
          } else {
            node.delayPending = false;
            node.delayAccSec = 0;
            node.active = false;
          }
          node.lastInputActive = inputOn;
        } else {
          // countdown: rising edge triggers ON for dur seconds
          if (inputOn && !node.lastInputActive) {
            node.countdownActive = true;
            node.timerAccSec = dur;
          }
          if (node.countdownActive) {
            node.timerAccSec -= clampedDt;
            if (node.timerAccSec <= 0) {
              node.timerAccSec = 0;
              node.countdownActive = false;
            }
          }
          node.active = node.countdownActive;
          node.lastInputActive = inputOn;
        }
      }
    }
  }

  // Pass 3: compute poweredTargetIds
  rt.poweredTargetIds.clear();
  for (const el of elements) {
    if (hiddenElementIds.has(el.id) || !isLogicSourceElement(el)) continue;
    const node = rt.nodes.get(el.id);
    if (!node) continue;
    const prev = prevStates.get(el.id) ?? false;
    if (node.active && !prev) newlyActivatedIds.push(el.id);
    if (!node.active && prev) newlyDeactivatedIds.push(el.id);

    if (node.active) {
      const targets = Array.isArray(el.wireTargetIds) ? el.wireTargetIds : [];
      for (const tid of targets) {
        rt.poweredTargetIds.add(tid);
      }
    }
  }

  return { newlyActivatedIds, newlyDeactivatedIds };
}

export function drawLogicWires(
  ctx: CanvasRenderingContext2D,
  elements: LevelElement[],
  options: {
    timeSec: number;
    runtime?: LogicWiringRuntime | null;
    selectedElemId?: string | null;
    isEditor?: boolean;
  }
): void {
  const { timeSec, runtime, selectedElemId, isEditor } = options;
  const byId = new Map<string, LevelElement>();
  for (const el of elements) byId.set(el.id, el);

  ctx.save();
  for (const el of elements) {
    if (!isLogicSourceElement(el)) continue;
    const targets = Array.isArray(el.wireTargetIds) ? el.wireTargetIds : [];
    if (targets.length === 0) continue;
    if (!isEditor && !el.showWiresInPlay) continue;

    const col = getLogicWireColor(el);
    const active = runtime ? Boolean(runtime.nodes.get(el.id)?.active) : false;
    const highlighted = isEditor && selectedElemId === el.id;

    const x1 = el.x + el.width / 2;
    const y1 = el.y + el.height / 2;

    for (const tid of targets) {
      const target = byId.get(tid);
      if (!target) continue;
      const x2 = target.x + target.width / 2;
      const y2 = target.y + target.height / 2;

      const midX = (x1 + x2) / 2;
      const curveLift = Math.max(24, Math.min(90, Math.abs(x2 - x1) * 0.18));
      const cpY = Math.min(y1, y2) - curveLift;

      // Subtle glow backdrop
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, cpY, x2, y2);
      ctx.strokeStyle = active ? col.glow : 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = highlighted ? 7 : active ? 6 : 4;
      ctx.setLineDash([]);
      ctx.stroke();

      // Animated dashed signal line
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, cpY, x2, y2);
      ctx.strokeStyle = active ? '#fef08a' : col.hex;
      ctx.lineWidth = highlighted ? 3 : active ? 2.8 : 2.1;
      ctx.globalAlpha = isEditor ? (highlighted ? 1 : 0.88) : active ? 0.85 : 0.38;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -(timeSec * (active ? 44 : 16));
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints + moving pulse dot
      const t = (timeSec * (active ? 1.15 : 0.45)) % 1;
      const inv = 1 - t;
      const dotX = inv * inv * x1 + 2 * inv * t * midX + t * t * x2;
      const dotY = inv * inv * y1 + 2 * inv * t * cpY + t * t * y2;
      ctx.fillStyle = active ? '#ffffff' : col.hex;
      ctx.beginPath();
      ctx.arc(dotX, dotY, active ? 4.2 : 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col.hex;
      ctx.beginPath();
      ctx.arc(x1, y1, 4, 0, Math.PI * 2);
      ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function drawLogicElement(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  options: {
    timeSec: number;
    node?: LogicRuntimeNode | null;
    isEditor?: boolean;
  }
): void {
  const { timeSec, node, isEditor } = options;
  const col = getLogicWireColor(elem);
  const active = Boolean(node?.active);
  const { x, y, width: w, height: h } = elem;

  ctx.save();
  if (elem.type === 'pressureplate') {
    const press = node ? node.pressAnim : 0;
    const baseH = Math.max(6, Math.round(h * 0.42));
    const plateH = Math.max(5, Math.round(h * 0.5));
    const drop = Math.round(press * (h - baseH - 2));

    // Steel base
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y + h - baseH, w, baseH, 3);
    ctx.fill();
    ctx.stroke();

    // Glowing top plate
    const plateY = y + drop;
    ctx.fillStyle = active ? '#fde047' : col.hex;
    ctx.strokeStyle = active ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x + 3, plateY, Math.max(8, w - 6), plateH, 4);
    ctx.fill();
    ctx.stroke();

    // Latch indicator dot
    if (elem.plateLatch) {
      ctx.fillStyle = active ? '#10b981' : '#0f172a';
      ctx.beginPath();
      ctx.arc(x + w / 2, plateY + plateH / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (elem.type === 'lever') {
    const leverPos = node ? node.leverAnim : elem.leverDefaultOn ? 1 : -1;
    const cx = x + w / 2;
    const cy = y + h * 0.72;
    // Wall/floor mount box
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = active ? col.hex : '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + w * 0.16, y + h * 0.58, w * 0.68, h * 0.42, 6);
    ctx.fill();
    ctx.stroke();

    // Pivot glow
    ctx.fillStyle = active ? '#fde047' : '#475569';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Handle arm
    const angle = leverPos * 0.58;
    const armLen = h * 0.56;
    const hx = cx + Math.sin(angle) * armLen;
    const hy = cy - Math.cos(angle) * armLen;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Handle knob
    ctx.fillStyle = active ? '#fde047' : col.hex;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (elem.type === 'logictimer') {
    const dur = Math.max(0.5, Math.min(30, Number(elem.timerDurationSec) || 3));
    const mode: LogicTimerMode = elem.timerMode || 'pulse';
    let ratio = 0;
    if (node) {
      if (mode === 'pulse') {
        ratio = (node.timerAccSec % dur) / dur;
      } else if (mode === 'delay') {
        ratio = node.delayPending ? Math.min(1, node.delayAccSec / dur) : node.active ? 1 : 0;
      } else {
        ratio = node.countdownActive ? Math.max(0, node.timerAccSec / dur) : 0;
      }
    } else {
      ratio = isEditor ? 0.65 : (timeSec % dur) / dur;
    }

    ctx.fillStyle = active ? '#1e293b' : '#0f172a';
    ctx.strokeStyle = active ? '#fde047' : col.hex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();

    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.max(8, Math.min(w, h) * 0.34);

    // Track ring
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Progress arc
    ctx.strokeStyle = active ? '#fde047' : col.hex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      node && mode === 'countdown' && node.countdownActive
        ? `${node.timerAccSec.toFixed(1)}`
        : `${dur}s`;
    ctx.fillText(label, cx, cy);
  } else if (elem.type === 'logicgate') {
    const op: LogicGateOp = elem.gateOp || 'AND';
    ctx.fillStyle = active ? '#064e3b' : '#0f172a';
    ctx.strokeStyle = active ? '#34d399' : col.hex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Input/output pins
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x - 3, y + h * 0.28, 4, 4);
    ctx.fillRect(x - 3, y + h * 0.65, 4, 4);
    ctx.fillStyle = active ? '#34d399' : col.hex;
    ctx.fillRect(x + w - 1, y + h * 0.46, 4, 4);

    ctx.fillStyle = active ? '#d1fae5' : '#f8fafc';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(op, x + w / 2, y + h / 2);
  }
  ctx.restore();
}
