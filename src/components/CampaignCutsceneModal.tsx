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
    badge: 'Setup 1 of 3',
    title: 'Prepare the Sketchbook',
    caption: 'Ruled notebook sheets and fine graphite lines set up the monochrome PaperWhite canvas.',
  },
  {
    badge: 'Setup 2 of 3',
    title: 'Sketch Your Cube',
    caption: 'Every cube, pet, coin, and enemy is drawn in crisp white, grey, and charcoal pencil ink.',
  },
  {
    badge: 'Setup 3 of 3',
    title: 'PaperWhite Ready',
    caption: '100 hand-sketched stages and 10 pencil bosses are ready to play.',
  },
];

const NEWWORLD_INTRO_SLIDES: CutsceneSlide[] = [
  {
    badge: 'Scene 1 of 4',
    title: 'Home World Launchpad',
    caption: 'On the Blue and Green Cubio world, your spaceship fuels up for a journey beyond the sky.',
  },
  {
    badge: 'Scene 2 of 4',
    title: 'Spaceship Liftoff',
    caption: 'Igniting thrusters to climb straight up through the clouds toward deep space.',
  },
  {
    badge: 'Scene 3 of 4',
    title: 'Into Deep Space',
    caption: 'Leaving the Blue and Green planet behind as a Pink and Purple ringed world appears ahead.',
  },
  {
    badge: 'Scene 4 of 4',
    title: 'Arrive at New World',
    caption: 'Touchdown in the Pink and Purple universe where 5 cosmic bosses await across 50 stages.',
  },
];

const NEWWORLD_FINALE_SLIDES: CutsceneSlide[] = [
  {
    badge: 'Finale',
    title: 'Galactic Overlord Defeated',
    caption: 'Every ring of the Pink and Purple New World shines bright after conquering all 50 stages.',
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
              'Flying deeper into the Pink and Purple rings toward the next New World boss.',
          },
        ];

  const [slideIndex, setSlideIndex] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    setSlideIndex(0);
    startTimeRef.current = performance.now();
  }, [mode, chapterInfo?.chapter]);

  // Auto-advance beats smoothly while still letting the player click Next or Complete anytime
  useEffect(() => {
    if (slides.length <= 1 || slideIndex >= slides.length - 1) return;
    const timer = window.setTimeout(() => {
      setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [slideIndex, slides.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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
        const flicker = Math.sin(performance.now() * 0.03) * 5;
        const grad = ctx.createLinearGradient(0, 26, 0, 68 + flame * 26);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, '#f472b6');
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-12, 26);
        ctx.lineTo(0, 62 + flame * 24 + flicker);
        ctx.lineTo(12, 26);
        ctx.closePath();
        ctx.fill();
      }

      // Fins
      ctx.fillStyle = '#db2777';
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-27, 26);
      ctx.lineTo(-14, 24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(16, 8);
      ctx.lineTo(27, 26);
      ctx.lineTo(14, 24);
      ctx.closePath();
      ctx.fill();

      // Main ship hull
      const hullGrad = ctx.createLinearGradient(-16, -34, 16, 26);
      hullGrad.addColorStop(0, '#fdf2f8');
      hullGrad.addColorStop(0.55, '#f472b6');
      hullGrad.addColorStop(1, '#9333ea');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(18, -16, 16, 24);
      ctx.lineTo(-16, 24);
      ctx.quadraticCurveTo(-18, -16, 0, -40);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Cockpit window
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Tiny Cubio pilot silhouette inside window
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -10.5, 7, 7);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2, -8.5, 1.4, 2);
      ctx.fillRect(0.8, -8.5, 1.4, 2);

      // Engine nozzle
      ctx.fillStyle = '#312e81';
      ctx.fillRect(-10, 23, 20, 6);
      ctx.restore();
    };

    const drawBlueGreenPlanet = (x: number, y: number, r: number) => {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.arc(x, y, r * 1.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.25, r * 0.36, 0, Math.PI * 2);
      ctx.arc(x + r * 0.28, y + r * 0.22, r * 0.32, 0, Math.PI * 2);
      ctx.arc(x + r * 0.15, y - r * 0.45, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawPinkPurplePlanet = (x: number, y: number, r: number) => {
      ctx.save();
      ctx.fillStyle = 'rgba(236, 72, 153, 0.24)';
      ctx.beginPath();
      ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      grad.addColorStop(0, '#f472b6');
      grad.addColorStop(0.5, '#c084fc');
      grad.addColorStop(1, '#6b21a8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Crater bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.22, y - r * 0.2, r * 0.26, r * 0.12, -0.3, 0, Math.PI * 2);
      ctx.fill();

      // Tilted ring
      ctx.strokeStyle = '#f9a8d4';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.72, r * 0.38, -0.24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(216, 180, 254, 0.75)';
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.02, r * 0.45, -0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawPencilTool = (px: number, py: number, t: number) => {
      ctx.save();
      ctx.translate(px + Math.sin(t * 9) * 3, py + Math.cos(t * 7) * 2);
      ctx.rotate(-0.62);
      ctx.fillStyle = '#e5e7eb';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -5, 56, 10);
      ctx.strokeRect(0, -5, 56, 10);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(46, -5, 10, 10);
      ctx.strokeRect(46, -5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-9, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const t = (performance.now() - startTimeRef.current) * 0.001;

      if (mode === 'paperwhite_intro') {
        // Notebook grid paper
        ctx.fillStyle = '#fbfaf6';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1;
        const gridStep = 24;
        const maxLines =
          slideIndex === 0 ? Math.min(1, t / 1.4) : 1;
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

        // Red/charcoal left notebook margin line
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(56, h * maxLines);
        ctx.stroke();

        // Sketch ground line
        const groundP = slideIndex === 0 ? Math.max(0, Math.min(1, (t - 0.5) / 1.2)) : 1;
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(24, h - 72);
        ctx.lineTo(24 + (w - 48) * groundP, h - 72);
        ctx.stroke();

        if (slideIndex >= 1) {
          // Sketched hills & pine trees
          const hillP = slideIndex === 1 ? Math.min(1, (t % 3.6) / 1.2) : 1;
          ctx.save();
          ctx.globalAlpha = hillP;
          ctx.strokeStyle = '#9ca3af';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(170, h - 72, 92, Math.PI, 0);
          ctx.arc(410, h - 72, 118, Math.PI, 0);
          ctx.stroke();

          // Pencil pine tree
          ctx.fillStyle = '#e5e7eb';
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 1.8;
          ctx.fillRect(364, h - 102, 12, 30);
          ctx.strokeRect(364, h - 102, 12, 30);
          ctx.beginPath();
          ctx.moveTo(342, h - 102);
          ctx.lineTo(370, h - 166);
          ctx.lineTo(398, h - 102);
          ctx.closePath();
          ctx.fillStyle = '#f3f4f6';
          ctx.fill();
          ctx.stroke();

          // Player cube on left ("your cube")
          const cx = 132;
          const cy = h - 114 - (slideIndex === 2 ? Math.abs(Math.sin(t * 4.2)) * 18 : 0);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx, cy, 40, 40);
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 2.4;
          ctx.strokeRect(cx, cy, 40, 40);
          // Pencil eyes + smile
          ctx.fillStyle = '#111827';
          ctx.fillRect(cx + 11, cy + 12, 4, 8);
          ctx.fillRect(cx + 25, cy + 12, 4, 8);
          ctx.beginPath();
          ctx.arc(cx + 20, cy + 25, 6, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();

          ctx.fillStyle = '#334155';
          ctx.font = 'bold 12px monospace';
          ctx.fillText('your cube', cx - 6, cy - 10);
          ctx.restore();
        }

        if (slideIndex === 2) {
          // Coin & goal stand
          const coinY = h - 122 + Math.sin(t * 4) * 4;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(268, coinY, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(267, coinY - 6, 2, 12);

          // Flagpole + checkered pencil flag
          ctx.fillStyle = '#e5e7eb';
          ctx.fillRect(512, h - 162, 6, 90);
          ctx.strokeRect(512, h - 162, 6, 90);
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 4; c++) {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#111827' : '#ffffff';
              ctx.fillRect(518 + c * 9, h - 156 + r * 9, 9, 9);
            }
          }
          ctx.strokeRect(518, h - 156, 36, 27);
          drawPencilTool(542, h - 124, t);
        } else {
          drawPencilTool(
            slideIndex === 0 ? 120 + ((t * 140) % 340) : 165,
            slideIndex === 0 ? h - 78 : h - 124,
            t
          );
        }
      } else if (mode === 'newworld_intro') {
        if (slideIndex === 0) {
          // Scene 1: Blue & Green home planet surface + parked rocket ship + Cubio
          const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
          skyGrad.addColorStop(0, '#0ea5e9');
          skyGrad.addColorStop(0.65, '#38bdf8');
          skyGrad.addColorStop(1, '#bae6fd');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, h);

          // White clouds
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          for (let i = 0; i < 4; i++) {
            const cx = ((i * 175 + t * 18) % (w + 120)) - 60;
            const cy = 54 + (i % 2) * 34;
            ctx.beginPath();
            ctx.arc(cx, cy, 22, 0, Math.PI * 2);
            ctx.arc(cx + 22, cy - 8, 26, 0, Math.PI * 2);
            ctx.arc(cx + 44, cy, 20, 0, Math.PI * 2);
            ctx.fill();
          }

          // Distant Pink & Purple moon hint in upper right sky
          drawPinkPurplePlanet(w - 92, 62, 20);

          // Green & Blue terrain
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(0, h - 68, w, 68);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(0, h - 78, w, 16);

          // Launchpad
          ctx.fillStyle = '#334155';
          ctx.fillRect(w * 0.5 - 64, h - 86, 128, 10);

          // Cubio walking toward rocket
          const cubioX = Math.min(w * 0.5 - 32, 120 + (t % 3.6) * 48);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(cubioX, h - 114, 34, 34);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(cubioX, h - 114, 34, 34);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(cubioX + 9, h - 104, 4, 8);
          ctx.fillRect(cubioX + 21, h - 104, 4, 8);

          drawRocket(w * 0.52, h - 116, 1.15, 0.15, 0);
        } else if (slideIndex === 1) {
          // Scene 2: Liftoff upward through sky & clouds into upper atmosphere
          const climb = Math.min(1, (t % 3.6) / 3.2);
          const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
          skyGrad.addColorStop(0, '#1e0b36');
          skyGrad.addColorStop(0.45, '#1d4ed8');
          skyGrad.addColorStop(1, '#38bdf8');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, h);

          // Scrolling clouds rushing downward
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (let i = 0; i < 6; i++) {
            const cx = 65 + i * 105;
            const cy = ((i * 70 + t * 140) % (h + 80)) - 40;
            ctx.beginPath();
            ctx.arc(cx, cy, 24, 0, Math.PI * 2);
            ctx.arc(cx + 24, cy - 6, 28, 0, Math.PI * 2);
            ctx.arc(cx + 46, cy, 20, 0, Math.PI * 2);
            ctx.fill();
          }

          drawRocket(w * 0.5, h * 0.72 - climb * 125, 1.15, 1.3, 0);
        } else if (slideIndex === 2) {
          // Scene 3: Deep space voyage between Blue/Green home planet & Pink/Purple New World
          const spaceGrad = ctx.createLinearGradient(0, 0, w, h);
          spaceGrad.addColorStop(0, '#040112');
          spaceGrad.addColorStop(0.5, '#1c0838');
          spaceGrad.addColorStop(1, '#3a0e54');
          ctx.fillStyle = spaceGrad;
          ctx.fillRect(0, 0, w, h);

          // Streaking stars
          for (let i = 0; i < 65; i++) {
            const sx = (((i * 113 - t * 240) % w) + w) % w;
            const sy = (i * 53) % h;
            ctx.fillStyle = i % 3 === 0 ? '#f472b6' : i % 2 === 0 ? '#e9d5ff' : '#ffffff';
            ctx.fillRect(sx, sy, i % 4 === 0 ? 12 : 5, 1.8);
          }

          drawBlueGreenPlanet(94, h - 78, 34);
          drawPinkPurplePlanet(w - 110, 92, 48);

          const prog = (t % 3.6) / 3.6;
          drawRocket(160 + prog * (w - 310), h - 98 - prog * 70, 1.05, 1.1, 0.92);
        } else {
          // Scene 4: Pink & Purple New World horizon + Boss silhouettes
          const nwGrad = ctx.createLinearGradient(0, 0, 0, h);
          nwGrad.addColorStop(0, '#070215');
          nwGrad.addColorStop(0.55, '#1c0838');
          nwGrad.addColorStop(1, '#4a1268');
          ctx.fillStyle = nwGrad;
          ctx.fillRect(0, 0, w, h);

          for (let i = 0; i < 48; i++) {
            const sx = (i * 97) % w;
            const sy = (i * 47) % (h * 0.72);
            ctx.fillStyle = i % 3 === 0 ? '#f472b6' : '#f5d0fe';
            ctx.beginPath();
            ctx.arc(sx, sy, (i % 3) + 0.8, 0, Math.PI * 2);
            ctx.fill();
          }

          drawBlueGreenPlanet(84, 64, 15);
          drawPinkPurplePlanet(w - 135, 96, 46);

          // Pink & Purple ground
          ctx.fillStyle = '#1e0b36';
          ctx.fillRect(0, h - 68, w, 68);
          ctx.fillStyle = '#db2777';
          ctx.fillRect(0, h - 74, w, 10);

          // Spaceship landed on left pad
          drawRocket(136, h - 104, 0.95, 0, 0);

          // Boss silhouettes lined up on right horizon
          for (let b = 0; b < 3; b++) {
            const bx = 340 + b * 74;
            const by = h - 122 - (b === 1 ? 10 : 0) + Math.sin(t * 3 + b) * 4;
            ctx.fillStyle = b === 1 ? '#ec4899' : '#a855f7';
            ctx.fillRect(bx, by, 44, 44);
            ctx.strokeStyle = '#fdf2f8';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(bx, by, 44, 44);
            // Glowing eyes
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(bx + 10, by + 14, 7, 5);
            ctx.fillRect(bx + 27, by + 14, 7, 5);
            // Crown spike
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(bx + 10, by);
            ctx.lineTo(bx + 22, by - 12);
            ctx.lineTo(bx + 34, by);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else {
        // Chapter transition / finale cutscene
        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, '#070215');
        bgGrad.addColorStop(0.55, '#1c0838');
        bgGrad.addColorStop(1, '#3a0e54');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 60; i++) {
          const sx = (((i * 89 - t * 130) % w) + w) % w;
          const sy = (i * 59) % h;
          ctx.fillStyle = i % 3 === 0 ? '#f472b6' : '#f5d0fe';
          ctx.beginPath();
          ctx.arc(sx, sy, i % 4 === 0 ? 2.1 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }

        drawBlueGreenPlanet(78, 66, 16);
        drawPinkPurplePlanet(w - 130, 118, 52);

        if (mode === 'newworld_finale') {
          drawRocket(w * 0.42, h * 0.56 + Math.sin(t * 2.5) * 10, 1.2, 0.85, 0.45);
        } else {
          drawRocket(190 + Math.sin(t * 1.4) * 35, h * 0.55, 1.05, 1.05, 0.9);
          // Next boss hologram ahead
          const bx = w - 210;
          const by = h * 0.55 - 26;
          ctx.fillStyle = 'rgba(236, 72, 153, 0.35)';
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2;
          ctx.fillRect(bx, by, 54, 54);
          ctx.strokeRect(bx, by, 54, 54);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(bx + 12, by + 18, 9, 6);
          ctx.fillRect(bx + 33, by + 18, 9, 6);
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [mode, slideIndex]);

  const currentSlide = slides[Math.min(slideIndex, slides.length - 1)];
  const isLastSlide = slideIndex >= slides.length - 1;
  const isPaper = mode === 'paperwhite_intro';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/60">
      <div
        className={`w-full max-w-2xl rounded-3xl backdrop-blur-3xl border shadow-2xl overflow-hidden ${
          isPaper
            ? 'bg-white/80 dark:bg-zinc-900/75 border-zinc-300/70 dark:border-zinc-600/60 text-zinc-900 dark:text-zinc-100'
            : 'bg-fuchsia-950/55 border-pink-400/35 text-white'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/15">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-xl backdrop-blur-xl border ${
                isPaper
                  ? 'bg-zinc-900/10 dark:bg-white/10 border-zinc-400/50'
                  : 'bg-pink-500/20 border-pink-300/40 text-pink-200'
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
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                {currentSlide.badge}
              </div>
              <h2 className="text-base font-black truncate">{currentSlide.title}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-xl backdrop-blur-md bg-white/15 hover:bg-white/25 border border-white/20 transition cursor-pointer"
            title="Skip Cutscene"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div
            className={`relative w-full aspect-[16/9] rounded-2xl overflow-hidden border shadow-inner ${
              isPaper ? 'border-zinc-400/60 bg-white' : 'border-pink-400/35 bg-[#070215]'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={640}
              height={360}
              className="w-full h-full block object-cover"
            />
          </div>

          <div
            className={`px-4 py-3 rounded-2xl backdrop-blur-xl border text-xs sm:text-sm font-medium leading-relaxed ${
              isPaper
                ? 'bg-white/60 dark:bg-zinc-800/60 border-zinc-300/60 dark:border-zinc-600/50'
                : 'bg-white/[0.07] border-pink-300/25 text-pink-50'
            }`}
          >
            {currentSlide.caption}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSlideIndex(idx);
                  }}
                  aria-label={s.title}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex
                      ? isPaper
                        ? 'w-7 bg-zinc-900 dark:bg-white'
                        : 'w-7 bg-pink-400'
                      : isPaper
                      ? 'w-2 bg-zinc-400/60'
                      : 'w-2 bg-white/30'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {slideIndex > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSlideIndex((prev) => Math.max(0, prev - 1));
                  }}
                  className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold flex items-center gap-1 cursor-pointer"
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
                  className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold opacity-85 cursor-pointer"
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
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer ${
                    isPaper
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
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
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer ${
                    isPaper
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'paperwhite_intro'
                      ? 'Enter PaperWhite'
                      : mode === 'newworld_finale'
                      ? 'Finish Campaign'
                      : 'Launch Into New World'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
