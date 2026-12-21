import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  PLATFORM_ID,
  untracked,
  viewChild,
} from '@angular/core';
import type {
  ParticleKind,
  ParticleLevel,
  SeasonLook,
} from '@ah/products/gabes/domain/site';

type Shape =
  'dot' | 'flake' | 'star4' | 'star5' | 'crescent' | 'paper' | 'jasmine';

interface Particle {
  x: number;
  y: number;
  /** Pixels per millisecond. */
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  phase: number;
  color: string;
  shape: Shape;
}

/** How each kind moves and looks; colours may come from the season. */
interface KindRule {
  readonly colors: (look: SeasonLook) => readonly string[];
  readonly make: (p: Particle, rnd: () => number) => void;
  /** Up (embers, stars) or down (snow, confetti, petals); 0 drifts. */
  readonly rises: -1 | 0 | 1;
}

const between = (r: () => number, a: number, b: number) => a + r() * (b - a);

const KINDS: Readonly<Record<ParticleKind, KindRule>> = {
  // Sunset light: warm dust in the air, barely there.
  motes: {
    colors: (l) => [l.glow, '#f1b768', '#e9a25a'],
    rises: 0,
    make: (p, r) => {
      p.shape = 'dot';
      p.size = between(r, 1, 2.6);
      p.vx = between(r, -0.006, 0.006);
      p.vy = between(r, -0.008, 0.004);
    },
  },
  // Christmas: snow, a few real flakes among the soft dots.
  snow: {
    colors: () => ['#a9bfda', '#c4d4e8', '#93add0'],
    rises: 1,
    make: (p, r) => {
      const flake = r() < 0.3;
      p.shape = flake ? 'flake' : 'dot';
      p.size = flake ? between(r, 4.5, 7.5) : between(r, 1.6, 3.6);
      p.vy = between(r, 0.018, 0.045) * (0.6 + p.size / 8);
      p.vx = between(r, -0.004, 0.006);
      p.vr = between(r, -0.0006, 0.0006);
    },
  },
  // New Year: gold sparkles that twinkle where they float.
  sparks: {
    colors: (l) => ['#d9a53a', '#f0c75e', l.glow],
    rises: 0,
    make: (p, r) => {
      p.shape = 'star4';
      p.size = between(r, 2.5, 6.5);
      p.vx = between(r, -0.008, 0.008);
      p.vy = between(r, -0.01, 0.006);
    },
  },
  // Ramadan and the night Eids: small stars and crescents rising slowly.
  stars: {
    colors: (l) => [l.glow, '#e2b24c', '#f3d48a'],
    rises: -1,
    make: (p, r) => {
      p.shape = r() < 0.15 ? 'crescent' : 'star5';
      p.size = p.shape === 'crescent' ? between(r, 4, 6) : between(r, 2.5, 5);
      p.vy = -between(r, 0.008, 0.02);
      p.vx = between(r, -0.004, 0.004);
      p.vr = between(r, -0.0004, 0.0004);
    },
  },
  // Eid al-Fitr, Independence Day: paper confetti, turning as it falls.
  confetti: {
    colors: (l) => [l.accent, l.glow, l.sky[1], l.sky[2]],
    rises: 1,
    make: (p, r) => {
      p.shape = 'paper';
      p.size = between(r, 3, 5.5);
      p.vy = between(r, 0.035, 0.07);
      p.vx = between(r, -0.012, 0.012);
      p.vr = between(r, -0.004, 0.004);
    },
  },
  // The Mouled: candle embers going up and fading.
  embers: {
    colors: (l) => ['#f0973a', '#ffc35e', l.glow],
    rises: -1,
    make: (p, r) => {
      p.shape = 'dot';
      p.size = between(r, 1.4, 3);
      p.vy = -between(r, 0.02, 0.045);
      p.vx = between(r, -0.006, 0.006);
    },
  },
  // Summer nights: jasmine flowers drifting on the sea wind.
  petals: {
    colors: () => ['#fffdf6'],
    rises: 1,
    make: (p, r) => {
      p.shape = 'jasmine';
      p.size = between(r, 4.5, 8);
      p.vy = between(r, 0.014, 0.03);
      p.vx = between(r, 0.008, 0.022);
      p.vr = between(r, -0.0015, 0.0015);
    },
  },
};

/** Particles per million square pixels, and the bounds, by level. */
const DENSITY: Readonly<
  Record<Exclude<ParticleLevel, 'off'>, [number, number, number]>
> = {
  light: [22, 8, 28],
  lively: [48, 18, 64],
};

/**
 * The season floating over the page (ADR-0041): snow at Christmas, gold
 * sparkles for the New Year, stars rising in Ramadan, jasmine in summer.
 * Small, few and faint, so the words stay easy to read; drawn on one
 * canvas that never takes a click. It starts after the page has shown,
 * stops while the tab is hidden, and never runs for a visitor who asked
 * for less motion.
 */
@Component({
  selector: 'gs-season-particles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<canvas #canvas></canvas>`,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 20;
      pointer-events: none;
    }
    canvas {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
  `,
})
export class SeasonParticles {
  readonly look = input.required<SeasonLook>();
  readonly level = input.required<ParticleLevel>();

  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly doc = inject(DOCUMENT);

  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private started = false;
  private calm: MediaQueryList | null = null;

  constructor() {
    afterNextRender(() => {
      const win = this.doc.defaultView;
      if (!win) return;
      this.calm = win.matchMedia('(prefers-reduced-motion: reduce)');
      const onCalm = () => this.restart();
      const onHide = () => (this.doc.hidden ? this.stop() : this.play());
      const onResize = () => this.resize();
      this.calm.addEventListener('change', onCalm);
      this.doc.addEventListener('visibilitychange', onHide);
      win.addEventListener('resize', onResize, { passive: true });
      // After the page has shown: never in the way of the first paint.
      const timer = win.setTimeout(() => {
        this.started = true;
        this.restart();
      }, 1200);
      this.destroy.onDestroy(() => {
        win.clearTimeout(timer);
        this.stop();
        this.calm?.removeEventListener('change', onCalm);
        this.doc.removeEventListener('visibilitychange', onHide);
        win.removeEventListener('resize', onResize);
      });
    });
    // A new season or level from the owner: start over.
    effect(() => {
      this.look();
      this.level();
      untracked(() => this.restart());
    });
  }

  private readonly destroy = inject(DestroyRef);

  private restart(): void {
    if (!this.browser || !this.started) return;
    this.stop();
    if (this.level() === 'off' || this.calm?.matches) {
      this.clear();
      this.particles = [];
      return;
    }
    this.ctx = this.canvas().nativeElement.getContext('2d');
    this.resize();
    this.particles = Array.from({ length: this.count() }, () =>
      this.spawn(true),
    );
    this.play();
  }

  private count(): number {
    const level = this.level();
    if (level === 'off') return 0;
    const [perMillion, min, max] = DENSITY[level];
    const n = Math.round(((this.width * this.height) / 1e6) * perMillion);
    return Math.max(min, Math.min(max, n));
  }

  private resize(): void {
    const el = this.canvas().nativeElement;
    const win = this.doc.defaultView;
    if (!win) return;
    const ratio = Math.min(win.devicePixelRatio || 1, 2);
    this.width = win.innerWidth;
    this.height = win.innerHeight;
    el.width = Math.round(this.width * ratio);
    el.height = Math.round(this.height * ratio);
    this.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private spawn(anywhere: boolean): Particle {
    const rule = KINDS[this.look().particles];
    const colors = rule.colors(this.look());
    const r = Math.random;
    const p: Particle = {
      x: r() * this.width,
      y: anywhere
        ? r() * this.height
        : rule.rises < 0
          ? this.height + 12
          : rule.rises > 0
            ? -12
            : r() * this.height,
      vx: 0,
      vy: 0,
      size: 2,
      rot: r() * Math.PI * 2,
      vr: 0,
      phase: r() * Math.PI * 2,
      color: colors[Math.floor(r() * colors.length)] ?? '#ffffff',
      shape: 'dot',
    };
    rule.make(p, r);
    return p;
  }

  private play(): void {
    if (this.frame || !this.particles.length || this.doc.hidden) return;
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(48, now - this.last);
      this.last = now;
      this.step(dt, now);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stop(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private clear(): void {
    const el = this.canvas().nativeElement;
    el.getContext('2d')?.clearRect(0, 0, el.width, el.height);
  }

  private step(dt: number, now: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const kind = this.look().particles;
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i] as Particle;
      const sway = Math.sin(now * 0.0007 + p.phase);
      p.x += (p.vx + sway * 0.006) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const out =
        p.y > this.height + 16 ||
        p.y < -16 ||
        p.x < -24 ||
        p.x > this.width + 24;
      if (out) {
        this.particles[i] = this.spawn(KINDS[kind].rises === 0);
        continue;
      }
      ctx.globalAlpha = this.alphaOf(p, kind, now);
      this.draw(ctx, p, now);
    }
    ctx.globalAlpha = 1;
  }

  private alphaOf(p: Particle, kind: ParticleKind, now: number): number {
    const wave = 0.5 + 0.5 * Math.sin(now * 0.0025 + p.phase);
    switch (kind) {
      case 'sparks':
      case 'stars':
        return 0.2 + 0.65 * wave * wave;
      case 'motes':
        return 0.12 + 0.3 * wave;
      case 'embers':
        // Brightest low down, gone near the top.
        return (
          Math.max(0, Math.min(0.8, p.y / this.height)) * (0.6 + 0.4 * wave)
        );
      default:
        return 0.75;
    }
  }

  private draw(ctx: CanvasRenderingContext2D, p: Particle, now: number): void {
    const s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    switch (p.shape) {
      case 'dot':
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'flake':
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
          ctx.lineTo(-Math.cos(a) * s, -Math.sin(a) * s);
        }
        ctx.stroke();
        break;
      case 'star4':
        star(ctx, 4, s, s * 0.28);
        ctx.fill();
        break;
      case 'star5':
        star(ctx, 5, s, s * 0.45);
        ctx.fill();
        break;
      case 'crescent':
        ctx.beginPath();
        ctx.arc(0, 0, s, 0.35 * Math.PI, 1.65 * Math.PI);
        ctx.arc(s * 0.45, 0, s * 0.78, 1.55 * Math.PI, 0.45 * Math.PI, true);
        ctx.fill();
        break;
      case 'paper':
        // A strip of paper turning over: its height swings through zero.
        ctx.scale(1, Math.cos(now * 0.004 + p.phase));
        ctx.fillRect(-s * 0.8, -s * 0.35, s * 1.6, s * 0.7);
        break;
      case 'jasmine':
        jasmine(ctx, s);
        break;
    }
    ctx.restore();
  }
}

function star(
  ctx: CanvasRenderingContext2D,
  points: number,
  outer: number,
  inner: number,
): void {
  ctx.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 ? inner : outer;
    const a = (k * Math.PI) / points - Math.PI / 2;
    if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Five white petals, a warm outline so they show on the sand, a gold heart. */
function jasmine(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(150, 118, 86, 0.45)';
  for (let k = 0; k < 5; k++) {
    ctx.save();
    ctx.rotate((k * 2 * Math.PI) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.52, s * 0.3, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#efc85f';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
}
