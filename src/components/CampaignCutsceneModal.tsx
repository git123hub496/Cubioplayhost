import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Rocket, Sparkles, Swords, X } from 'lucide-react';
import { sounds } from '../services/sound';
import { NewWorldChapterInfo } from '../services/newWorldCampaign';

export type CampaignCutsceneMode =
  | 'paperwhite_intro'
  | 'newworld_intro'
  | 'newworld_chapter'
  | 'newworld_finale';

interface CampaignCutsceneModalProps {
  mode: CampaignCutsceneMode;
  chapterInfo?: NewWorldChapterInfo | null;
  onComplete: () => void;
  onClose: () => void;
}

interface CutsceneSlide {
  badge: string;
  title: string;
  caption: string;
}

const PAPERWHITE_SLIDES: CutsceneSlide[] = [
  {
    badge: 'Scene 1 of 3',
    title: 'Prepare the Sketchbook',
    caption: 'Ruled notebook sheets and fine graphite lines set up the monochrome PaperWhite canvas.',
  },
  {
    badge: 'Scene 2 of 3',
    title: 'Sketch Your Cube',
    caption: 'Every cube, pet, coin, and enemy comes alive in crisp white, grey, and charcoal pencil ink.',
  },
  {
    badge: 'Scene 3 of 3',
    title: 'PaperWhite Ready',
    caption: '100 hand-sketched stages and 10 pencil bosses await inside the sketchbook.',
  },
];

const NEWWORLD_INTRO_SLIDES: CutsceneSlide[] = [
  {
    badge: 'Scene 1 of 4',
    title: 'Cubio World Launchpad',
    caption: 'On Cubio World, your spaceship fuels up on the pad as a distant ringed planet gleams overhead.',
  },
  {
    badge: 'Scene 2 of 4',
    title: 'Spaceship Liftoff',
    caption: 'Main thrusters ignite, blasting through the clouds and up past the atmosphere.',
  },
  {
    badge: 'Scene 3 of 4',
    title: 'Into Deep Space',
    caption: 'Leaving Cubio World behind as the New Cubio World rises ahead through the starfield.',
  },
  {
    badge: 'Scene 4 of 4',
    title: 'Arrive at New Cubio World',
    caption: 'Touchdown on the New Cubio World, where 5 cosmic bosses guard 50 uncharted stages.',
  },
];

const NEWWORLD_FINALE_SLIDES: CutsceneSlide[] = [
  {
    badge: 'Finale',
    title: 'New Cubio World Conquered',
    caption: 'Every star over the New Cubio World shines bright after defeating all 5 bosses across 50 stages.',
  },
];

export const CampaignCutsceneModal: React.FC<CampaignCutsceneModalProps> = ({
  mode,
  chapterInfo,
  onComplete,
  onClose,
}) => {
  const slides: CutsceneSlide[] =
    mode === 'paperwhite_intro'
      ? PAPERWHITE_SLIDES
      : mode === 'newworld_intro'
      ? NEWWORLD_INTRO_SLIDES
      : mode === 'newworld_finale'
      ? NEWWORLD_FINALE_SLIDES
      : [
          {
            badge: `Chapter ${chapterInfo?.chapter ?? 2} Transmission`,
            title: chapterInfo?.cutsceneTitle || 'Next Space Sector',
            caption:
              chapterInfo?.cutsceneSubtitle ||
              'Flying deeper into the New Cubio World toward the next cosmic boss.',
          },
        ];

  const [slideIndex, setSlideIndex] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(performance.now());
  const sceneStartRef = useRef<number>(performance.now());

  useEffect(() => {
    setSlideIndex(0);
    const now = performance.now();
    startTimeRef.current = now;
    sceneStartRef.current = now;
  }, [mode, chapterInfo?.chapter]);

  useEffect(() => {
    sceneStartRef.current = performance.now();
  }, [slideIndex]);

  // Keyboard shortcuts: Escape skips/closes, Right Arrow advances
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        sounds.playClick();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (slideIndex < slides.length - 1) {
          sounds.playClick();
          setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
        } else {
          sounds.playVictory();
          onComplete();
        }
      } else if (e.key === 'ArrowLeft' && slideIndex > 0) {
        e.preventDefault();
        sounds.playClick();
        setSlideIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slideIndex, slides.length, onClose, onComplete]);

  // Auto-advance beats smoothly while allowing manual navigation anytime
  useEffect(() => {
    if (slides.length <= 1 || slideIndex >= slides.length - 1) return;
    const timer = window.setTimeout(() => {
      setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
    }, 4400);
    return () => window.clearTimeout(timer);
  }, [slideIndex, slides.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = Math.max(320, stage.clientWidth);
    let viewH = Math.max(200, stage.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncSize = () => {
      if (!stage || !canvas) return;
      const availW = Math.max(320, stage.clientWidth);
      const availH = Math.max(160, stage.clientHeight);
      const cinemaRatio = 2.15;
      if (availW / availH > cinemaRatio) {
        viewH = availH;
        viewW = Math.round(availH * cinemaRatio);
      } else {
        viewW = availW;
        viewH = Math.round(availW / cinemaRatio);
      }
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
    };
    syncSize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    if (ro) ro.observe(stage);
    window.addEventListener('resize', syncSize);

    let rafId = 0;

    const drawRocket = (
      x: number,
      y: number,
      scale: number,
      flame: number,
      tilt = 0
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(scale, scale);

      if (flame > 0) {
        const flicker = Math.sin(performance.now() * 0.045) * 6;
        // Engine bloom aura
        const glow = ctx.createRadialGradient(0, 42, 4, 0, 42, 64 * Math.min(1.6, flame));
        glow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        glow.addColorStop(0.35, 'rgba(244, 114, 182, 0.45)');
        glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 42, 64 * Math.min(1.6, flame), 0, Math.PI * 2);
        ctx.fill();

        const grad = ctx.createLinearGradient(0, 24, 0, 74 + flame * 34);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.38, '#f472b6');
        grad.addColorStop(0.75, '#a855f7');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-13, 25);
        ctx.lineTo(0, 68 + flame * 30 + flicker);
        ctx.lineTo(13, 25);
        ctx.closePath();
        ctx.fill();

        // Inner white-hot core flame
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-6, 25);
        ctx.lineTo(0, 48 + flame * 12 + flicker * 0.4);
        ctx.lineTo(6, 25);
        ctx.closePath();
        ctx.fill();
      }

      // Swept fins
      ctx.fillStyle = '#be185d';
      ctx.beginPath();
      ctx.moveTo(-16, 6);
      ctx.lineTo(-30, 28);
      ctx.lineTo(-14, 24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(16, 6);
      ctx.lineTo(30, 28);
      ctx.lineTo(14, 24);
      ctx.closePath();
      ctx.fill();

      // Main ship hull
      const hullGrad = ctx.createLinearGradient(-16, -42, 16, 26);
      hullGrad.addColorStop(0, '#ffffff');
      hullGrad.addColorStop(0.45, '#f9a8d4');
      hullGrad.addColorStop(0.85, '#c026d3');
      hullGrad.addColorStop(1, '#581c87');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.quadraticCurveTo(19, -18, 17, 24);
      ctx.lineTo(-17, 24);
      ctx.quadraticCurveTo(-19, -18, 0, -44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Specular highlight stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.moveTo(-3, -36);
      ctx.quadraticCurveTo(-10, -14, -9, 18);
      ctx.lineTo(-4, 18);
      ctx.quadraticCurveTo(-5, -14, -3, -36);
      ctx.closePath();
      ctx.fill();

      // Cockpit window
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, -8, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Cubio pilot inside cockpit
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.8, -11, 7.6, 7.6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2.2, -8.8, 1.5, 2.2);
      ctx.fillRect(0.8, -8.8, 1.5, 2.2);

      // Thruster bell
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(-11, 23, 22, 6.5);
      ctx.restore();
    };

    const drawCubioWorldSphere = (x: number, y: number, r: number, t: number) => {
      ctx.save();
      // Atmospheric limb halo
      const halo = ctx.createRadialGradient(x, y, r * 0.78, x, y, r * 1.48);
      halo.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
      halo.addColorStop(0.6, 'rgba(56, 189, 248, 0.14)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Sphere clip for crisp atmospheric shading
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();

      const bodyGrad = ctx.createRadialGradient(
        x - r * 0.35,
        y - r * 0.35,
        r * 0.1,
        x,
        y,
        r * 1.15
      );
      bodyGrad.addColorStop(0, '#7dd3fc');
      bodyGrad.addColorStop(0.55, '#0284c7');
      bodyGrad.addColorStop(1, '#0c192c');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      // Soft landmass contours & cloud bands
      ctx.fillStyle = 'rgba(74, 222, 128, 0.78)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.28, y - r * 0.18, r * 0.38, r * 0.24, -0.3, 0, Math.PI * 2);
      ctx.ellipse(x + r * 0.25, y + r * 0.22, r * 0.34, r * 0.2, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Cloud wisps slowly drifting across surface
      const drift = Math.sin(t * 0.5) * r * 0.1;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x + drift, y - r * 0.45, r * 0.42, r * 0.08, 0, 0, Math.PI * 2);
      ctx.ellipse(x - drift * 0.8, y + r * 0.06, r * 0.52, r * 0.09, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Terminator shadow edge
      const shadow = ctx.createLinearGradient(x - r, y - r * 0.4, x + r, y + r * 0.5);
      shadow.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      shadow.addColorStop(0.58, 'rgba(0, 0, 0, 0)');
      shadow.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
      ctx.fillStyle = shadow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    };

    const drawNewCubioWorldPlanet = (x: number, y: number, r: number, t: number) => {
      ctx.save();
      const aura = ctx.createRadialGradient(x, y, r * 0.75, x, y, r * 1.75);
      aura.addColorStop(0, 'rgba(244, 114, 182, 0.36)');
      aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.14)');
      aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Back arc of rings
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.24);
      ctx.strokeStyle = 'rgba(249, 168, 212, 0.45)';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.4, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();

      const grad = ctx.createRadialGradient(
        x - r * 0.35,
        y - r * 0.35,
        r * 0.12,
        x,
        y,
        r * 1.15
      );
      grad.addColorStop(0, '#fbcfe8');
      grad.addColorStop(0.32, '#ec4899');
      grad.addColorStop(0.72, '#7e22ce');
      grad.addColorStop(1, '#1e0538');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      // Subtle atmospheric bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t * 0.35) * r * 0.06, y - r * 0.2, r * 0.85, r * 0.1, -0.1, 0, Math.PI * 2);
      ctx.ellipse(x - Math.sin(t * 0.35) * r * 0.06, y + r * 0.22, r * 0.72, r * 0.08, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Front arc of rings wrapping across planet
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.24);
      ctx.strokeStyle = '#f9a8d4';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.4, 0, 0, Math.PI);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
      ctx.lineWidth = Math.max(1.4, r * 0.055);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.48, 0, -0.15, Math.PI + 0.15);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const drawPencilTool = (px: number, py: number, t: number, scale = 1) => {
      ctx.save();
      ctx.translate(px + Math.sin(t * 8) * 3.5, py + Math.cos(t * 6.5) * 2.5);
      ctx.scale(scale, scale);
      ctx.rotate(-0.62);
      ctx.fillStyle = '#e5e7eb';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.8;
      ctx.fillRect(0, -6, 64, 12);
      ctx.strokeRect(0, -6, 64, 12);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(52, -6, 12, 12);
      ctx.strokeRect(52, -6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-16, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-10, -2.4);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-10, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawVignetteAndFade = (w: number, h: number, sceneAge: number, isLight = false) => {
      // Subtle filmic radial vignette
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.28,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, isLight ? 'rgba(15, 23, 42, 0.26)' : 'rgba(0, 0, 0, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Smooth fade-in from black at start of each scene
      if (sceneAge < 0.45) {
        const alpha = 1 - sceneAge / 0.45;
        ctx.fillStyle = `rgba(0, 0, 0, ${(alpha * alpha).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
    };

    const renderFrame = () => {
      const w = viewW;
      const h = viewH;
      const now = performance.now();
      const t = (now - startTimeRef.current) * 0.001;
      const sceneAge = Math.max(0, (now - sceneStartRef.current) * 0.001);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (mode === 'paperwhite_intro') {
        // Warm drafting sheet
        const paperGrad = ctx.createRadialGradient(
          w * 0.5,
          h * 0.46,
          Math.min(w, h) * 0.1,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.8
        );
        paperGrad.addColorStop(0, '#fdfcf9');
        paperGrad.addColorStop(1, '#ece7dc');
        ctx.fillStyle = paperGrad;
        ctx.fillRect(0, 0, w, h);

        // Animated notebook grid sweep
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        const gridStep = Math.max(22, Math.round(Math.min(w, h) / 18));
        const maxLines = slideIndex === 0 ? Math.min(1, sceneAge / 1.3) : 1;
        ctx.beginPath();
        for (let gx = 0; gx <= w * maxLines; gx += gridStep) {
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
        }
        for (let gy = 0; gy <= h * maxLines; gy += gridStep) {
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
        }
        ctx.stroke();

        // Notebook margin line
        const marginX = Math.max(54, w * 0.09);
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(marginX, 0);
        ctx.lineTo(marginX, h * maxLines);
        ctx.stroke();

        const groundY = h * 0.78;
        const groundP = slideIndex === 0 ? Math.max(0, Math.min(1, (sceneAge - 0.3) / 1.1)) : 1;
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.04, groundY);
        ctx.lineTo(w * 0.04 + w * 0.92 * groundP, groundY);
        ctx.stroke();

        // Faint graphite motes
        ctx.fillStyle = 'rgba(31, 41, 55, 0.16)';
        for (let i = 0; i < 24; i++) {
          const mx = ((i * 131 + t * 14) % (w + 40)) - 20;
          const my = ((i * 79 + Math.sin(t + i) * 18) % (h * 0.85)) + h * 0.05;
          ctx.fillRect(mx, my, 2, 2);
        }

        if (slideIndex >= 1) {
          const hillP = slideIndex === 1 ? Math.min(1, sceneAge / 1.1) : 1;
          ctx.save();
          ctx.globalAlpha = hillP;
          ctx.strokeStyle = '#9ca3af';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(w * 0.28, groundY, Math.min(w, h) * 0.22, Math.PI, 0);
          ctx.arc(w * 0.64, groundY, Math.min(w, h) * 0.28, Math.PI, 0);
          ctx.stroke();

          // Pencil pine tree
          const treeX = w * 0.58;
          const treeH = Math.min(140, h * 0.26);
          ctx.fillStyle = '#e5e7eb';
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 2;
          ctx.fillRect(treeX - 8, groundY - treeH * 0.34, 16, treeH * 0.34);
          ctx.strokeRect(treeX - 8, groundY - treeH * 0.34, 16, treeH * 0.34);
          ctx.beginPath();
          ctx.moveTo(treeX - treeH * 0.34, groundY - treeH * 0.34);
          ctx.lineTo(treeX, groundY - treeH);
          ctx.lineTo(treeX + treeH * 0.34, groundY - treeH * 0.34);
          ctx.closePath();
          ctx.fillStyle = '#f3f4f6';
          ctx.fill();
          ctx.stroke();

          // Hero cube
          const cubeSize = Math.max(40, Math.min(60, h * 0.1));
          const cx = w * 0.22 + (slideIndex >= 1 ? Math.min(w * 0.06, sceneAge * 16) : 0);
          const hop = slideIndex === 2 ? Math.abs(Math.sin(t * 4.2)) * (cubeSize * 0.45) : 0;
          const cy = groundY - cubeSize - hop;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx, cy, cubeSize, cubeSize);
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 2.6;
          ctx.strokeRect(cx, cy, cubeSize, cubeSize);
          ctx.fillStyle = '#111827';
          ctx.fillRect(cx + cubeSize * 0.27, cy + cubeSize * 0.3, cubeSize * 0.1, cubeSize * 0.2);
          ctx.fillRect(cx + cubeSize * 0.63, cy + cubeSize * 0.3, cubeSize * 0.1, cubeSize * 0.2);
          ctx.beginPath();
          ctx.arc(cx + cubeSize * 0.5, cy + cubeSize * 0.62, cubeSize * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();

          ctx.fillStyle = '#334155';
          ctx.font = 'bold 13px monospace';
          ctx.fillText('your cube', cx - 2, cy - 12);
          ctx.restore();
        }

        if (slideIndex === 2) {
          const coinX = w * 0.43;
          const coinY = groundY - Math.min(72, h * 0.14) + Math.sin(t * 4) * 5;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(coinX, coinY, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(coinX - 1.5, coinY - 7, 3, 14);

          const flagX = w * 0.77;
          const poleH = Math.min(130, h * 0.25);
          ctx.fillStyle = '#e5e7eb';
          ctx.fillRect(flagX, groundY - poleH, 7, poleH);
          ctx.strokeRect(flagX, groundY - poleH, 7, poleH);
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 4; c++) {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#111827' : '#ffffff';
              ctx.fillRect(flagX + 7 + c * 10, groundY - poleH + 6 + r * 10, 10, 10);
            }
          }
          ctx.strokeRect(flagX + 7, groundY - poleH + 6, 40, 30);
          drawPencilTool(flagX + 36, groundY - poleH * 0.65, t, 1.15);
        } else {
          drawPencilTool(
            slideIndex === 0 ? w * 0.12 + groundP * (w * 0.78) : w * 0.34,
            slideIndex === 0 ? groundY - 8 : groundY - h * 0.18,
            t,
            1.15
          );
        }

        drawVignetteAndFade(w, h, sceneAge, true);
      } else if (mode === 'newworld_intro') {
        if (slideIndex === 0) {
          // Scene 1: Cubio World Launchpad — slow cinematic camera push-in
          const camZoom = 1 + Math.min(0.05, sceneAge * 0.012);
          ctx.save();
          ctx.translate(w * 0.5, h * 0.5);
          ctx.scale(camZoom, camZoom);
          ctx.translate(-w * 0.5, -h * 0.5);

          const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
          skyGrad.addColorStop(0, '#0284c7');
          skyGrad.addColorStop(0.55, '#38bdf8');
          skyGrad.addColorStop(1, '#e0f2fe');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, h);

          // Soft sun halo top-left
          const sunGlow = ctx.createRadialGradient(w * 0.16, h * 0.2, 8, w * 0.16, h * 0.2, h * 0.45);
          sunGlow.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
          sunGlow.addColorStop(0.3, 'rgba(254, 240, 138, 0.28)');
          sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = sunGlow;
          ctx.fillRect(0, 0, w, h);

          // Layered drifting clouds across wide horizon
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          for (let i = 0; i < 6; i++) {
            const cx = ((i * (w * 0.24) + t * 14) % (w + 180)) - 90;
            const cy = h * 0.16 + (i % 3) * (h * 0.08);
            ctx.beginPath();
            ctx.arc(cx, cy, 28, 0, Math.PI * 2);
            ctx.arc(cx + 28, cy - 10, 34, 0, Math.PI * 2);
            ctx.arc(cx + 58, cy, 24, 0, Math.PI * 2);
            ctx.fill();
          }

          // Faint New Cubio World in upper right sky
          ctx.save();
          ctx.globalAlpha = 0.85;
          drawNewCubioWorldPlanet(w * 0.82, h * 0.22, Math.max(22, Math.min(34, h * 0.065)), t);
          ctx.restore();

          // Distant rolling Cubio World hills
          const groundY = h * 0.78;
          ctx.fillStyle = 'rgba(21, 128, 61, 0.45)';
          ctx.beginPath();
          ctx.moveTo(0, groundY);
          ctx.quadraticCurveTo(w * 0.22, groundY - h * 0.16, w * 0.46, groundY);
          ctx.quadraticCurveTo(w * 0.72, groundY - h * 0.14, w, groundY);
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fill();

          // Grassland terrain
          ctx.fillStyle = '#573d2a';
          ctx.fillRect(0, groundY, w, h - groundY);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(0, groundY, w, 16);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(0, groundY, w, 5);

          // Launch gantry tower & pad
          const padX = w * 0.56;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(padX - 96, groundY - 12, 192, 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(padX - 82, groundY - 150, 12, 138);
          ctx.fillRect(padX - 70, groundY - 132, 40, 7);
          ctx.fillRect(padX - 70, groundY - 82, 34, 6);

          // Cryo mist puffs on pad
          for (let m = 0; m < 6; m++) {
            const age = (t * 0.8 + m * 0.35) % 1;
            const mx = padX + (m % 2 === 0 ? -24 : 24) + (m % 2 === 0 ? -1 : 1) * age * 46;
            const my = groundY - 16 - age * 14;
            ctx.fillStyle = `rgba(241, 245, 249, ${((1 - age) * 0.45).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my, 10 + age * 16, 0, Math.PI * 2);
            ctx.fill();
          }

          // Cubio walking toward rocket ramp
          const cubioSize = Math.max(30, Math.min(44, h * 0.08));
          const walkProgress = Math.min(1, sceneAge / 3.4);
          const cubioX = w * 0.24 + walkProgress * (padX - w * 0.24 - 44);
          const stepBounce = Math.abs(Math.sin(t * 7)) * 3 * (walkProgress < 1 ? 1 : 0);
          const cubioY = groundY - cubioSize - stepBounce;
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(cubioX, cubioY, cubioSize, cubioSize);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(cubioX, cubioY, cubioSize, cubioSize);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(cubioX + cubioSize * 0.26, cubioY + cubioSize * 0.28, cubioSize * 0.13, cubioSize * 0.22);
          ctx.fillRect(cubioX + cubioSize * 0.62, cubioY + cubioSize * 0.28, cubioSize * 0.13, cubioSize * 0.22);

          drawRocket(padX, groundY - 52, Math.max(1.15, h * 0.0028), 0.18, 0);
          ctx.restore();
        } else if (slideIndex === 1) {
          // Scene 2: Cinematic Liftoff with sky transition & exhaust clouds
          const climb = Math.min(1, sceneAge / 3.8);
          const shakeX = Math.sin(t * 58) * (3.2 * (1 - climb * 0.35));
          const shakeY = Math.cos(t * 49) * (2.5 * (1 - climb * 0.35));

          ctx.save();
          ctx.translate(shakeX, shakeY);

          const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
          skyGrad.addColorStop(0, '#090318');
          skyGrad.addColorStop(0.45, '#1e1b4b');
          skyGrad.addColorStop(0.8, '#0284c7');
          skyGrad.addColorStop(1, '#7dd3fc');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(-10, -10, w + 20, h + 20);

          // Upper stars appearing as ship climbs
          for (let i = 0; i < 45; i++) {
            const sx = (i * 137) % w;
            const sy = (i * 59) % (h * 0.55);
            ctx.fillStyle = `rgba(255,255,255,${(0.25 + climb * 0.55).toFixed(2)})`;
            ctx.fillRect(sx, sy, 2, 2);
          }

          // Rushing clouds passing downward past camera
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (let i = 0; i < 8; i++) {
            const cx = ((i * 193) % (w - 80)) + 20;
            const cy = ((i * 110 + sceneAge * 260) % (h + 140)) - 70;
            ctx.beginPath();
            ctx.arc(cx, cy, 32, 0, Math.PI * 2);
            ctx.arc(cx + 32, cy - 8, 38, 0, Math.PI * 2);
            ctx.arc(cx + 64, cy, 28, 0, Math.PI * 2);
            ctx.fill();
          }

          // Volumetric exhaust plumes near base
          const shipX = w * 0.5;
          const shipY = h * 0.72 - climb * (h * 0.34);
          for (let p = 0; p < 10; p++) {
            const age = (t * 1.9 + p * 0.21) % 1;
            const px = shipX + Math.sin(p * 2.7) * age * 95;
            const py = shipY + 55 + age * (h * 0.35);
            ctx.fillStyle = `rgba(255, 241, 242, ${(0.55 * (1 - age)).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, 16 + age * 40, 0, Math.PI * 2);
            ctx.fill();
          }

          drawRocket(shipX, shipY, Math.max(1.25, h * 0.003), 1.45, 0);
          ctx.restore();
        } else if (slideIndex === 2) {
          // Scene 3: Sweeping Deep Space Voyage between Cubio World & New Cubio World
          const spaceGrad = ctx.createLinearGradient(0, 0, w, h);
          spaceGrad.addColorStop(0, '#030010');
          spaceGrad.addColorStop(0.5, '#190633');
          spaceGrad.addColorStop(1, '#3b0c56');
          ctx.fillStyle = spaceGrad;
          ctx.fillRect(0, 0, w, h);

          // Glowing cosmic nebula clouds
          const neb1 = ctx.createRadialGradient(w * 0.65, h * 0.38, 20, w * 0.65, h * 0.38, w * 0.45);
          neb1.addColorStop(0, 'rgba(236, 72, 153, 0.24)');
          neb1.addColorStop(0.6, 'rgba(147, 51, 234, 0.12)');
          neb1.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = neb1;
          ctx.fillRect(0, 0, w, h);

          // Warp star streaks
          for (let i = 0; i < 85; i++) {
            const sx = (((i * 157 - t * 320) % w) + w) % w;
            const sy = (i * 67) % h;
            ctx.fillStyle = i % 3 === 0 ? '#f472b6' : i % 2 === 0 ? '#e9d5ff' : '#ffffff';
            ctx.fillRect(sx, sy, i % 4 === 0 ? 18 : 6, 1.8);
          }

          // Departing Cubio World behind bottom-left, New Cubio World gleaming top-right
          const cwR = Math.max(36, Math.min(64, h * 0.11));
          const nwR = Math.max(54, Math.min(92, h * 0.16));
          drawCubioWorldSphere(w * 0.13, h * 0.72, cwR, t);
          drawNewCubioWorldPlanet(w * 0.82, h * 0.3, nwR, t);

          const prog = Math.min(1, sceneAge / 4.2);
          const shipX = w * 0.22 + prog * (w * 0.48);
          const shipY = h * 0.68 - prog * (h * 0.3);

          // Luminous exhaust ribbon behind ship
          const trail = ctx.createLinearGradient(w * 0.16, h * 0.72, shipX, shipY);
          trail.addColorStop(0, 'rgba(168, 85, 247, 0)');
          trail.addColorStop(0.6, 'rgba(236, 72, 153, 0.35)');
          trail.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
          ctx.strokeStyle = trail;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(Math.max(w * 0.16, shipX - 240), Math.min(h * 0.76, shipY + 130));
          ctx.lineTo(shipX - 18, shipY + 10);
          ctx.stroke();

          drawRocket(shipX, shipY, Math.max(1.1, h * 0.0026), 1.2, 0.96);
        } else {
          // Scene 4: Wide Reveal over New Cubio World + Boss Silhouettes
          const nwGrad = ctx.createLinearGradient(0, 0, 0, h);
          nwGrad.addColorStop(0, '#050112');
          nwGrad.addColorStop(0.55, '#1d073a');
          nwGrad.addColorStop(1, '#4c116e');
          ctx.fillStyle = nwGrad;
          ctx.fillRect(0, 0, w, h);

          for (let i = 0; i < 65; i++) {
            const sx = (i * 127) % w;
            const sy = (i * 59) % (h * 0.75);
            const tw = 0.45 + 0.55 * Math.sin(t * 2.4 + i);
            ctx.fillStyle = i % 3 === 0 ? `rgba(244,114,182,${tw})` : `rgba(245,208,254,${tw})`;
            ctx.beginPath();
            ctx.arc(sx, sy, (i % 3) + 0.8, 0, Math.PI * 2);
            ctx.fill();
          }

          drawCubioWorldSphere(w * 0.11, h * 0.18, Math.max(18, h * 0.036), t);
          drawNewCubioWorldPlanet(w * 0.76, h * 0.27, Math.max(58, Math.min(96, h * 0.17)), t);

          const groundY = h * 0.79;
          // Crystalline spire ridge in silhouette
          ctx.fillStyle = 'rgba(34, 8, 56, 0.78)';
          ctx.beginPath();
          ctx.moveTo(0, groundY);
          ctx.lineTo(w * 0.16, groundY - h * 0.12);
          ctx.lineTo(w * 0.34, groundY - h * 0.04);
          ctx.lineTo(w * 0.52, groundY - h * 0.18);
          ctx.lineTo(w * 0.68, groundY - h * 0.06);
          ctx.lineTo(w * 0.86, groundY - h * 0.22);
          ctx.lineTo(w, groundY - h * 0.08);
          ctx.lineTo(w, groundY);
          ctx.closePath();
          ctx.fill();

          // Pink & Purple terrain
          ctx.fillStyle = '#1e0b36';
          ctx.fillRect(0, groundY, w, h - groundY);
          ctx.fillStyle = '#db2777';
          ctx.fillRect(0, groundY, w, 14);
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(0, groundY, w, 4);

          // Rocket settled on landing pad
          const padX = w * 0.22;
          ctx.fillStyle = '#31105f';
          ctx.fillRect(padX - 64, groundY - 8, 128, 8);
          drawRocket(padX, groundY - 46, Math.max(1.05, h * 0.0025), 0, 0);

          // Boss silhouettes lined up along right horizon
          const bScale = Math.max(46, Math.min(68, h * 0.115));
          for (let b = 0; b < 3; b++) {
            const bx = w * 0.54 + b * (bScale * 1.65);
            const by = groundY - bScale - (b === 1 ? 14 : 0) + Math.sin(t * 2.8 + b) * 4;
            ctx.fillStyle = b === 1 ? '#ec4899' : '#9333ea';
            ctx.fillRect(bx, by, bScale, bScale);
            ctx.strokeStyle = '#fdf2f8';
            ctx.lineWidth = 2;
            ctx.strokeRect(bx, by, bScale, bScale);

            ctx.fillStyle = '#fef08a';
            ctx.fillRect(bx + bScale * 0.22, by + bScale * 0.32, bScale * 0.17, bScale * 0.12);
            ctx.fillRect(bx + bScale * 0.61, by + bScale * 0.32, bScale * 0.17, bScale * 0.12);

            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(bx + bScale * 0.22, by);
            ctx.lineTo(bx + bScale * 0.5, by - bScale * 0.28);
            ctx.lineTo(bx + bScale * 0.78, by);
            ctx.closePath();
            ctx.fill();
          }
        }
        drawVignetteAndFade(w, h, sceneAge, false);
      } else {
        // Chapter transition / finale cutscene
        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, '#050112');
        bgGrad.addColorStop(0.55, '#1c0838');
        bgGrad.addColorStop(1, '#3a0e54');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 80; i++) {
          const sx = (((i * 123 - t * 180) % w) + w) % w;
          const sy = (i * 61) % h;
          ctx.fillStyle = i % 3 === 0 ? '#f472b6' : '#f5d0fe';
          ctx.fillRect(sx, sy, i % 4 === 0 ? 12 : 3, 1.8);
        }

        drawCubioWorldSphere(w * 0.12, h * 0.2, Math.max(18, h * 0.036), t);
        drawNewCubioWorldPlanet(w * 0.78, h * 0.34, Math.max(58, Math.min(96, h * 0.17)), t);

        if (mode === 'newworld_finale') {
          drawRocket(w * 0.42, h * 0.56 + Math.sin(t * 2.5) * 12, Math.max(1.2, h * 0.0028), 0.9, 0.45);
        } else {
          drawRocket(w * 0.28 + Math.sin(t * 1.4) * 32, h * 0.55, Math.max(1.1, h * 0.0026), 1.1, 0.92);
          const bx = w * 0.68;
          const bSize = Math.max(58, Math.min(82, h * 0.14));
          const by = h * 0.55 - bSize * 0.5;
          ctx.fillStyle = 'rgba(236, 72, 153, 0.35)';
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2.2;
          ctx.fillRect(bx, by, bSize, bSize);
          ctx.strokeRect(bx, by, bSize, bSize);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(bx + bSize * 0.22, by + bSize * 0.33, bSize * 0.17, bSize * 0.12);
          ctx.fillRect(bx + bSize * 0.61, by + bSize * 0.33, bSize * 0.17, bSize * 0.12);
        }

        drawVignetteAndFade(w, h, sceneAge, false);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [mode, slideIndex]);

  const currentSlide = slides[Math.min(slideIndex, slides.length - 1)];
  const isLastSlide = slideIndex >= slides.length - 1;
  const isPaper = mode === 'paperwhite_intro';

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden text-white select-none">
      {/* Top Cinema Letterbox Matte */}
      <div className="shrink-0 bg-black border-b border-white/10 px-4 sm:px-8 py-2.5 sm:py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`p-1.5 sm:p-2 rounded-xl backdrop-blur-xl border ${
              isPaper
                ? 'bg-white/15 border-white/25 text-white'
                : 'bg-pink-500/20 border-pink-300/35 text-pink-200'
            }`}
          >
            {isPaper ? (
              <Pencil className="w-4 h-4" />
            ) : mode === 'newworld_chapter' ? (
              <Swords className="w-4 h-4" />
            ) : (
              <Rocket className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/60">
              {isPaper ? 'Cubio PaperWhite' : 'Cubio New World'} · {currentSlide.badge}
            </div>
            <h2 className="text-sm sm:text-base font-black tracking-tight truncate">
              {currentSlide.title}
            </h2>
          </div>
        </div>

        {/* Center Scene Progress Bars */}
        {slides.length > 1 && (
          <div className="hidden sm:flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSlideIndex(idx);
                }}
                aria-label={s.title}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIndex
                    ? isPaper
                      ? 'w-9 bg-white'
                      : 'w-9 bg-pink-400'
                    : idx < slideIndex
                    ? isPaper
                      ? 'w-5 bg-white/55'
                      : 'w-5 bg-pink-400/50'
                    : 'w-5 bg-white/20 hover:bg-white/35'
                }`}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            onClose();
          }}
          className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          title="Close Cutscene"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Close</span>
        </button>
      </div>

      {/* Center Widescreen Cinema Frame */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden"
      >
        <canvas ref={canvasRef} className="block" />
      </div>

      {/* Bottom Cinema Letterbox Matte */}
      <div className="shrink-0 bg-black border-t border-white/10 px-4 sm:px-8 py-3 sm:py-4">
        <div
          className={`max-w-5xl mx-auto px-4 py-2.5 rounded-2xl backdrop-blur-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isPaper
              ? 'bg-white/[0.08] border-white/20 text-zinc-100'
              : 'bg-fuchsia-950/35 border-pink-400/25 text-pink-50'
          }`}
        >
          <p className="text-xs sm:text-sm font-medium leading-relaxed text-center sm:text-left">
            {currentSlide.caption}
          </p>

          <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
            {slideIndex > 0 && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSlideIndex((prev) => Math.max(0, prev - 1));
                }}
                className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {slides.length > 1 && !isLastSlide && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onComplete();
                }}
                className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold opacity-85 cursor-pointer"
              >
                Skip
              </button>
            )}

            {!isLastSlide ? (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer ${
                  isPaper
                    ? 'bg-white text-zinc-900 hover:bg-zinc-200'
                    : 'bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white'
                }`}
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sounds.playVictory();
                  onComplete();
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer ${
                  isPaper
                    ? 'bg-white text-zinc-900 hover:bg-zinc-200'
                    : 'bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {mode === 'paperwhite_intro'
                    ? 'Enter PaperWhite'
                    : mode === 'newworld_finale'
                    ? 'Finish Campaign'
                    : 'Enter New Cubio World'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
