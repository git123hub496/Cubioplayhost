import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  MousePointer,
  Square,
  Circle,
  Triangle,
  Star,
  Minus,
  PenTool,
  Type,
  Undo2,
  Trash2,
  Download,
  Check,
  Copy,
  ArrowUp,
  ArrowDown,
  Grid,
} from 'lucide-react';
import { sounds } from '../services/sound';

export type SvgTool = 'select' | 'rect' | 'circle' | 'triangle' | 'star' | 'line' | 'pen' | 'text';

interface SvgShapeBase {
  id: string;
  kind: Exclude<SvgTool, 'select'>;
  fill: string;
  fillNone?: boolean;
  stroke: string;
  strokeWidth: number;
  opacity: number;
}

interface RectShape extends SvgShapeBase {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
}

interface CircleShape extends SvgShapeBase {
  kind: 'circle';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

interface PolyShape extends SvgShapeBase {
  kind: 'triangle' | 'star';
  cx: number;
  cy: number;
  r: number;
}

interface LineShape extends SvgShapeBase {
  kind: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PenShape extends SvgShapeBase {
  kind: 'pen';
  points: Array<{ x: number; y: number }>;
}

interface TextShape extends SvgShapeBase {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
}

type SvgShape = RectShape | CircleShape | PolyShape | LineShape | PenShape | TextShape;

interface SvgMakerModalProps {
  targetLabel: string;
  onApplySvgDataUrl: (dataUrl: string) => void;
  onClose: () => void;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function computeStarPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
}

function computeTrianglePoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 3; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    pts.push(`${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildPenPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} l 0.1 0.1`;
  }
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

function shapeToSvgMarkup(s: SvgShape): string {
  const fillAttr = s.fillNone || s.kind === 'pen' || s.kind === 'line' ? 'none' : s.fill;
  const strokeAttr = s.strokeWidth > 0 || s.kind === 'pen' || s.kind === 'line' ? s.stroke : 'none';
  const sw = s.kind === 'pen' || s.kind === 'line' ? Math.max(1, s.strokeWidth) : s.strokeWidth;
  const opAttr = s.opacity < 1 ? ` opacity="${s.opacity.toFixed(2)}"` : '';

  switch (s.kind) {
    case 'rect':
      return `<rect x="${s.x.toFixed(1)}" y="${s.y.toFixed(1)}" width="${Math.max(1, s.w).toFixed(1)}" height="${Math.max(1, s.h).toFixed(1)}" rx="${s.rx.toFixed(1)}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}"${opAttr} />`;
    case 'circle':
      return `<ellipse cx="${s.cx.toFixed(1)}" cy="${s.cy.toFixed(1)}" rx="${Math.max(1, s.rx).toFixed(1)}" ry="${Math.max(1, s.ry).toFixed(1)}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}"${opAttr} />`;
    case 'triangle':
      return `<polygon points="${computeTrianglePoints(s.cx, s.cy, Math.max(2, s.r))}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linejoin="round"${opAttr} />`;
    case 'star':
      return `<polygon points="${computeStarPoints(s.cx, s.cy, Math.max(2, s.r))}" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linejoin="round"${opAttr} />`;
    case 'line':
      return `<line x1="${s.x1.toFixed(1)}" y1="${s.y1.toFixed(1)}" x2="${s.x2.toFixed(1)}" y2="${s.y2.toFixed(1)}" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linecap="round"${opAttr} />`;
    case 'pen':
      return `<path d="${buildPenPath(s.points)}" fill="none" stroke="${strokeAttr}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${opAttr} />`;
    case 'text':
      return `<text x="${s.x.toFixed(1)}" y="${s.y.toFixed(1)}" font-family="sans-serif" font-weight="800" font-size="${s.fontSize}" text-anchor="middle" dominant-baseline="central" fill="${fillAttr}" stroke="${strokeAttr}" stroke-width="${sw}"${opAttr}>${escapeXml(s.text)}</text>`;
  }
}

export const SvgMakerModal: React.FC<SvgMakerModalProps> = ({
  targetLabel,
  onApplySvgDataUrl,
  onClose,
}) => {
  const [tool, setTool] = useState<SvgTool>('rect');
  const [shapes, setShapes] = useState<SvgShape[]>([]);
  const [history, setHistory] = useState<SvgShape[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [fillColor, setFillColor] = useState('#38bdf8');
  const [fillTransparent, setFillTransparent] = useState(false);
  const [strokeColor, setStrokeColor] = useState('#ffffff');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [opacity, setOpacity] = useState(1);
  const [cornerRadius, setCornerRadius] = useState(8);
  const [textValue, setTextValue] = useState('NEW');
  const [fontSize, setFontSize] = useState(24);
  const [snapGrid, setSnapGrid] = useState(true);

  const [draftShape, setDraftShape] = useState<SvgShape | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'draw' | 'move';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    targetId?: string;
    moved?: boolean;
  } | null>(null);

  const pushHistory = (prevShapes: SvgShape[]) => {
    setHistory((h) => [...h.slice(-24), prevShapes]);
  };

  const toCanvasCoords = (e: React.PointerEvent<SVGSVGElement>): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 64, y: 64 };
    const rect = svg.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 128;
    let y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 128;
    if (snapGrid && tool !== 'pen') {
      x = Math.round(x / 8) * 8;
      y = Math.round(y / 8) * 8;
    }
    return {
      x: Math.max(0, Math.min(128, x)),
      y: Math.max(0, Math.min(128, y)),
    };
  };

  const hitTestShape = (x: number, y: number): SvgShape | null => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i];
      if (s.kind === 'rect') {
        if (x >= s.x - 4 && x <= s.x + s.w + 4 && y >= s.y - 4 && y <= s.y + s.h + 4) return s;
      } else if (s.kind === 'circle') {
        if (Math.abs(x - s.cx) <= s.rx + 5 && Math.abs(y - s.cy) <= s.ry + 5) return s;
      } else if (s.kind === 'triangle' || s.kind === 'star') {
        if (Math.hypot(x - s.cx, y - s.cy) <= s.r + 5) return s;
      } else if (s.kind === 'line') {
        const minX = Math.min(s.x1, s.x2) - 6;
        const maxX = Math.max(s.x1, s.x2) + 6;
        const minY = Math.min(s.y1, s.y2) - 6;
        const maxY = Math.max(s.y1, s.y2) + 6;
        if (x >= minX && x <= maxX && y >= minY && y <= maxY) return s;
      } else if (s.kind === 'text') {
        if (Math.abs(x - s.x) <= 28 && Math.abs(y - s.y) <= s.fontSize * 0.7) return s;
      } else if (s.kind === 'pen') {
        if (s.points.some((pt) => Math.hypot(x - pt.x, y - pt.y) <= 8)) return s;
      }
    }
    return null;
  };

  const shiftShape = (s: SvgShape, dx: number, dy: number): SvgShape => {
    switch (s.kind) {
      case 'rect':
        return { ...s, x: s.x + dx, y: s.y + dy };
      case 'circle':
        return { ...s, cx: s.cx + dx, cy: s.cy + dy };
      case 'triangle':
      case 'star':
        return { ...s, cx: s.cx + dx, cy: s.cy + dy };
      case 'line':
        return { ...s, x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy };
      case 'pen':
        return { ...s, points: s.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
      case 'text':
        return { ...s, x: s.x + dx, y: s.y + dy };
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toCanvasCoords(e);

    if (tool === 'select') {
      const hit = hitTestShape(x, y);
      setSelectedId(hit ? hit.id : null);
      if (hit) {
        dragStateRef.current = {
          mode: 'move',
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          targetId: hit.id,
          moved: false,
        };
      }
      return;
    }

    if (tool === 'text') {
      pushHistory(shapes);
      const id = `sh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const txt: TextShape = {
        id,
        kind: 'text',
        x,
        y,
        text: textValue.trim() || 'CUBIO',
        fontSize,
        fill: fillColor,
        fillNone: fillTransparent,
        stroke: strokeColor,
        strokeWidth: 0,
        opacity,
      };
      setShapes((prev) => [...prev, txt]);
      setSelectedId(id);
      sounds.playClick();
      return;
    }

    const id = `sh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    dragStateRef.current = { mode: 'draw', startX: x, startY: y, lastX: x, lastY: y, targetId: id };

    const common: SvgShapeBase = {
      id,
      kind: tool,
      fill: fillColor,
      fillNone: fillTransparent,
      stroke: strokeColor,
      strokeWidth,
      opacity,
    };

    if (tool === 'rect') {
      setDraftShape({ ...common, kind: 'rect', x, y, w: 8, h: 8, rx: cornerRadius });
    } else if (tool === 'circle') {
      setDraftShape({ ...common, kind: 'circle', cx: x, cy: y, rx: 6, ry: 6 });
    } else if (tool === 'triangle' || tool === 'star') {
      setDraftShape({ ...common, kind: tool, cx: x, cy: y, r: 8 });
    } else if (tool === 'line') {
      setDraftShape({ ...common, kind: 'line', x1: x, y1: y, x2: x, y2: y });
    } else if (tool === 'pen') {
      setDraftShape({ ...common, kind: 'pen', points: [{ x, y }] });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const { x, y } = toCanvasCoords(e);

    if (drag.mode === 'move' && drag.targetId) {
      const dx = x - drag.lastX;
      const dy = y - drag.lastY;
      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
        if (!drag.moved) {
          pushHistory(shapes);
          drag.moved = true;
        }
        setShapes((prev) => prev.map((s) => (s.id === drag.targetId ? shiftShape(s, dx, dy) : s)));
        drag.lastX = x;
        drag.lastY = y;
      }
      return;
    }

    if (drag.mode === 'draw' && draftShape) {
      const sx = drag.startX;
      const sy = drag.startY;
      if (draftShape.kind === 'rect') {
        setDraftShape({
          ...draftShape,
          x: Math.min(sx, x),
          y: Math.min(sy, y),
          w: Math.max(4, Math.abs(x - sx)),
          h: Math.max(4, Math.abs(y - sy)),
        });
      } else if (draftShape.kind === 'circle') {
        setDraftShape({
          ...draftShape,
          cx: (sx + x) / 2,
          cy: (sy + y) / 2,
          rx: Math.max(3, Math.abs(x - sx) / 2),
          ry: Math.max(3, Math.abs(y - sy) / 2),
        });
      } else if (draftShape.kind === 'triangle' || draftShape.kind === 'star') {
        setDraftShape({
          ...draftShape,
          r: Math.max(5, Math.hypot(x - sx, y - sy)),
        });
      } else if (draftShape.kind === 'line') {
        setDraftShape({
          ...draftShape,
          x2: x,
          y2: y,
        });
      } else if (draftShape.kind === 'pen') {
        const lastPt = draftShape.points[draftShape.points.length - 1];
        if (!lastPt || Math.hypot(x - lastPt.x, y - lastPt.y) >= 2.2) {
          setDraftShape({
            ...draftShape,
            points: [...draftShape.points, { x, y }],
          });
        }
      }
    }
  };

  const handlePointerUp = () => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (drag?.mode === 'draw' && draftShape) {
      pushHistory(shapes);
      setShapes((prev) => [...prev, draftShape]);
      setSelectedId(draftShape.id);
      setDraftShape(null);
      sounds.playClick();
    }
  };

  const handleUndo = () => {
    sounds.playClick();
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setShapes(previous);
      return h.slice(0, -1);
    });
  };

  const moveLayer = (id: string, dir: 1 | -1) => {
    const idx = shapes.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= shapes.length) return;
    pushHistory(shapes);
    const copy = [...shapes];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setShapes(copy);
  };

  const duplicateShape = (id: string) => {
    const found = shapes.find((s) => s.id === id);
    if (!found) return;
    pushHistory(shapes);
    const copy = shiftShape({ ...found, id: `sh_${Date.now()}` }, 6, 6);
    setShapes((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const deleteShape = (id: string) => {
    pushHistory(shapes);
    setShapes((prev) => prev.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const transparentSvgMarkup = useMemo(() => {
    const inner = shapes.map(shapeToSvgMarkup).join('\n  ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">\n  ${inner}\n</svg>`;
  }, [shapes]);

  const svgDataUrl = useMemo(() => {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(transparentSvgMarkup)}`;
  }, [transparentSvgMarkup]);

  const handleDownloadSvg = () => {
    sounds.playClick();
    const blob = new Blob([transparentSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `addon-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApply = () => {
    if (shapes.length === 0) return;
    sounds.playVictory();
    onApplySvgDataUrl(svgDataUrl);
    onClose();
  };

  const renderShapeJsx = (s: SvgShape, isDraft = false) => {
    const fillAttr = s.fillNone || s.kind === 'pen' || s.kind === 'line' ? 'none' : s.fill;
    const strokeAttr = s.strokeWidth > 0 || s.kind === 'pen' || s.kind === 'line' ? s.stroke : 'none';
    const sw = s.kind === 'pen' || s.kind === 'line' ? Math.max(1, s.strokeWidth) : s.strokeWidth;
    const isSel = !isDraft && s.id === selectedId;
    const outlineStyle = isSel ? { filter: 'drop-shadow(0 0 2px #38bdf8)' } : undefined;

    switch (s.kind) {
      case 'rect':
        return (
          <rect
            key={s.id}
            x={s.x}
            y={s.y}
            width={Math.max(1, s.w)}
            height={Math.max(1, s.h)}
            rx={s.rx}
            fill={fillAttr}
            stroke={strokeAttr}
            strokeWidth={sw}
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'circle':
        return (
          <ellipse
            key={s.id}
            cx={s.cx}
            cy={s.cy}
            rx={Math.max(1, s.rx)}
            ry={Math.max(1, s.ry)}
            fill={fillAttr}
            stroke={strokeAttr}
            strokeWidth={sw}
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'triangle':
        return (
          <polygon
            key={s.id}
            points={computeTrianglePoints(s.cx, s.cy, Math.max(2, s.r))}
            fill={fillAttr}
            stroke={strokeAttr}
            strokeWidth={sw}
            strokeLinejoin="round"
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'star':
        return (
          <polygon
            key={s.id}
            points={computeStarPoints(s.cx, s.cy, Math.max(2, s.r))}
            fill={fillAttr}
            stroke={strokeAttr}
            strokeWidth={sw}
            strokeLinejoin="round"
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'line':
        return (
          <line
            key={s.id}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={strokeAttr}
            strokeWidth={sw}
            strokeLinecap="round"
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'pen':
        return (
          <path
            key={s.id}
            d={buildPenPath(s.points)}
            fill="none"
            stroke={strokeAttr}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={s.opacity}
            style={outlineStyle}
          />
        );
      case 'text':
        return (
          <text
            key={s.id}
            x={s.x}
            y={s.y}
            fontFamily="sans-serif"
            fontWeight="800"
            fontSize={s.fontSize}
            textAnchor="middle"
            dominantBaseline="central"
            fill={fillAttr}
            stroke={strokeAttr}
            strokeWidth={sw}
            opacity={s.opacity}
            style={outlineStyle}
          >
            {s.text}
          </text>
        );
    }
  };

  const toolsList: Array<{ id: SvgTool; label: string; icon: React.ReactNode }> = [
    { id: 'select', label: 'Move', icon: <MousePointer className="w-3.5 h-3.5" /> },
    { id: 'rect', label: 'Rect', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'circle', label: 'Circle', icon: <Circle className="w-3.5 h-3.5" /> },
    { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-3.5 h-3.5" /> },
    { id: 'star', label: 'Star', icon: <Star className="w-3.5 h-3.5" /> },
    { id: 'line', label: 'Line', icon: <Minus className="w-3.5 h-3.5" /> },
    { id: 'pen', label: 'Draw', icon: <PenTool className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
  ];

  const modalNode = (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-md">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/75 border border-white/80 dark:border-white/20 shadow-2xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Transparent SVG Maker — {targetLabel}
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Exports crisp transparent SVG graphics (128x128 viewBox, no solid background)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-xl backdrop-blur-md bg-white/60 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-700 dark:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Canvas & Tools */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {toolsList.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setTool(t.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border backdrop-blur-md transition cursor-pointer ${
                    tool === t.id
                      ? 'bg-[#0284c7] border-[#7dd3fc] text-white shadow'
                      : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-white/20'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Checkerboard Transparent Workspace */}
            <div
              className="relative w-full aspect-square max-w-[360px] mx-auto rounded-2xl overflow-hidden border border-white/70 dark:border-white/20 shadow-inner"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.28) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.28) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.28) 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <svg
                ref={svgRef}
                viewBox="0 0 128 128"
                className="w-full h-full touch-none select-none cursor-crosshair"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              >
                {snapGrid && (
                  <g stroke="rgba(148,163,184,0.28)" strokeWidth="0.4" pointerEvents="none">
                    {Array.from({ length: 15 }, (_, idx) => {
                      const pos = (idx + 1) * 8;
                      return (
                        <React.Fragment key={pos}>
                          <line x1={pos} y1={0} x2={pos} y2={128} />
                          <line x1={0} y1={pos} x2={128} y2={pos} />
                        </React.Fragment>
                      );
                    })}
                  </g>
                )}
                {shapes.map((s) => renderShapeJsx(s))}
                {draftShape && renderShapeJsx(draftShape, true)}
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSnapGrid((g) => !g)}
                  className={`px-3 py-1.5 rounded-xl backdrop-blur-md border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    snapGrid
                      ? 'bg-[#0284c7]/25 border-[#38bdf8] text-slate-900 dark:text-white'
                      : 'bg-white/60 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Snap</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (shapes.length === 0) return;
                  pushHistory(shapes);
                  setShapes([]);
                  setSelectedId(null);
                }}
                disabled={shapes.length === 0}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-xs font-bold text-rose-700 dark:text-rose-200 disabled:opacity-40 cursor-pointer"
              >
                Clear Canvas
              </button>
            </div>
          </div>

          {/* Inspector & Layers */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Fill Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={fillColor}
                      onChange={(e) => setFillColor(e.target.value)}
                      disabled={fillTransparent}
                      className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer disabled:opacity-40"
                    />
                    <button
                      type="button"
                      onClick={() => setFillTransparent((v) => !v)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        fillTransparent
                          ? 'bg-orange-600 text-white border-orange-300/50'
                          : 'bg-white/70 dark:bg-white/10 text-slate-700 dark:text-slate-200 border-white/70 dark:border-white/15'
                      }`}
                    >
                      {fillTransparent ? 'None' : 'Solid'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Stroke Color
                  </label>
                  <input
                    type="color"
                    value={strokeColor}
                    onChange={(e) => setStrokeColor(e.target.value)}
                    className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  <span>Stroke Width</span>
                  <span>{strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                  <span>Opacity</span>
                  <span>{Math.round(opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              {tool === 'rect' && (
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                    <span>Corner Radius</span>
                    <span>{cornerRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    step={2}
                    value={cornerRadius}
                    onChange={(e) => setCornerRadius(Number(e.target.value))}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>
              )}

              {tool === 'text' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={textValue}
                    onChange={(e) => setTextValue(e.target.value)}
                    maxLength={16}
                    placeholder="Text label"
                    className="w-full px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-xs text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <span>Font Size: {fontSize}px</span>
                    <input
                      type="range"
                      min={10}
                      max={48}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="w-28 accent-indigo-500 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Layer List */}
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Vector Layers ({shapes.length})
                </span>
              </div>
              {shapes.length === 0 ? (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 py-3 text-center">
                  Pick a tool and drag on the checkerboard canvas.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {[...shapes].reverse().map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition ${
                        s.id === selectedId
                          ? 'bg-[#0284c7]/25 border-[#38bdf8] text-slate-900 dark:text-white'
                          : 'bg-white/60 dark:bg-white/5 border-white/60 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="font-bold capitalize truncate">{s.kind}</span>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => moveLayer(s.id, 1)}
                          title="Bring Forward"
                          className="p-1 rounded hover:bg-white/40 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(s.id, -1)}
                          title="Send Backward"
                          className="p-1 rounded hover:bg-white/40 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateShape(s.id)}
                          title="Duplicate"
                          className="p-1 rounded hover:bg-white/40 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteShape(s.id)}
                          title="Delete"
                          className="p-1 rounded hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={shapes.length === 0}
                className="px-3.5 py-2.5 rounded-2xl backdrop-blur-md bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save .SVG</span>
              </button>
              <button
                type="button"
                onClick={handleApply}
                disabled={shapes.length === 0}
                className="flex-1 py-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-lg disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Use Transparent SVG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
