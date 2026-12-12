export type RGB = [number, number, number];

export interface Palette {
  top: RGB;
  bottom: RGB;
  foam: RGB;
}

export const DEFAULT_PALETTE: Palette = {
  top: [127, 227, 214],
  bottom: [14, 92, 115],
  foam: [220, 250, 245],
};

export function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el);
  const get = (name: string, fallback: RGB): RGB => {
    const parts = cs.getPropertyValue(name).trim().split(/\s+/).map(Number);
    return parts.length === 3 && parts.every((n) => Number.isFinite(n)) ? (parts as RGB) : fallback;
  };
  return {
    top: get("--water-top", DEFAULT_PALETTE.top),
    bottom: get("--water-bottom", DEFAULT_PALETTE.bottom),
    foam: get("--water-foam", DEFAULT_PALETTE.foam),
  };
}

const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  wob: number;
  ph: number;
}

/**
 * A column-spring surface under a critically-ish damped level spring.
 * The level overshoots when you let go, vertical acceleration shakes the surface,
 * and horizontal pointer velocity tilts it.
 */
export class WaterSim {
  readonly n = 72;
  h = new Float32Array(72);
  v = new Float32Array(72);
  level = 0.5;
  target = 0.5;
  levelV = 0;
  tilt = 0;
  tiltV = 0;
  private lastLevelV = 0;
  private acc = 0;
  private bubbles: Bubble[] = [];
  private ld = new Float32Array(72);
  private rd = new Float32Array(72);

  setTarget(t: number) {
    this.target = clamp(t, 0, 1);
  }

  snap(t: number) {
    this.level = this.target = clamp(t, 0, 1);
    this.levelV = 0;
    this.lastLevelV = 0;
  }

  kick(vx: number) {
    this.tiltV += clamp(vx, -1.2, 1.2);
  }

  splash(x: number, strength: number) {
    const i = clamp(Math.round(x * (this.n - 1)), 0, this.n - 1);
    this.v[i] += strength;
    if (i > 0) this.v[i - 1] += strength * 0.5;
    if (i < this.n - 1) this.v[i + 1] += strength * 0.5;
  }

  step(dt: number, reduced: boolean) {
    if (reduced) {
      this.level = this.target;
      this.levelV = 0;
      this.h.fill(0);
      this.v.fill(0);
      this.tilt = this.tiltV = 0;
      this.bubbles.length = 0;
      return;
    }
    this.acc += Math.min(dt, 0.05);
    const fixed = 1 / 60;
    let guard = 0;
    while (this.acc >= fixed && guard++ < 4) {
      this.acc -= fixed;
      this.sub(fixed);
    }
  }

  private sub(dt: number) {
    const n = this.n;
    const k = 120;
    const c = 12.5;
    this.levelV += ((this.target - this.level) * k - this.levelV * c) * dt;
    this.level += this.levelV * dt;

    // Vertical acceleration of the body shakes the surface.
    const a = (this.levelV - this.lastLevelV) / dt;
    this.lastLevelV = this.levelV;
    const shake = clamp(a * 0.012, -3, 3);
    if (Math.abs(shake) > 0.02) {
      for (let i = 0; i < n; i += 3) this.v[i] += shake * Math.sin(i * 0.5 + this.level * 40);
    }

    // Tilt spring (slosh)
    this.tiltV += (-this.tilt * 38 - this.tiltV * 3.2) * dt;
    this.tilt = clamp(this.tilt + this.tiltV * dt, -1.5, 1.5);

    const tension = 0.018;
    const damp = 0.022;
    const spread = 0.22;
    for (let i = 0; i < n; i++) {
      const x = -this.h[i];
      this.v[i] += tension * x - this.v[i] * damp;
      this.h[i] = clamp(this.h[i] + this.v[i], -26, 26);
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          this.ld[i] = spread * (this.h[i] - this.h[i - 1]);
          this.v[i - 1] += this.ld[i];
        }
        if (i < n - 1) {
          this.rd[i] = spread * (this.h[i] - this.h[i + 1]);
          this.v[i + 1] += this.rd[i];
        }
      }
      for (let i = 0; i < n; i++) {
        if (i > 0) this.h[i - 1] += this.ld[i];
        if (i < n - 1) this.h[i + 1] += this.rd[i];
      }
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    dpr: number,
    pal: Palette,
    time: number,
    reduced: boolean,
  ) {
    ctx.clearRect(0, 0, W, H);
    const unit = (H / 420) * dpr * 0.9 + 0.35;
    const base = H * (1 - this.level);
    const n = this.n;
    const idleAmp = reduced ? 0 : 3.2 * unit * (0.5 + this.level * 0.5);

    for (let layer = 0; layer < 2; layer++) {
      const front = layer === 1;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * W;
        const f = x / W;
        const idle =
          Math.sin(f * 7.5 + time * (front ? 1.15 : 0.8) + layer * 1.9) * idleAmp +
          Math.sin(f * 17 - time * 0.9 + layer) * idleAmp * 0.45;
        const y = base + this.h[i] * unit + this.tilt * (f - 0.5) * 22 * unit + idle + (front ? 0 : -5 * unit);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, base - 20, 0, H);
      const a0 = front ? 0.92 : 0.45;
      g.addColorStop(0, rgba(pal.top, a0));
      g.addColorStop(0.55, rgba(mix(pal.top, pal.bottom, 0.55), a0 * (front ? 0.96 : 0.8)));
      g.addColorStop(1, rgba(pal.bottom, front ? 0.98 : 0.7));
      ctx.fillStyle = g;
      ctx.fill();
      if (front) {
        ctx.lineWidth = 1.6 * dpr;
        ctx.strokeStyle = rgba(pal.foam, 0.55);
        ctx.stroke();
      }
    }

    if (reduced) return;

    // Slow light shafts under the surface.
    for (let s = 0; s < 3; s++) {
      const cx = W * (0.2 + s * 0.3) + Math.sin(time * 0.25 + s * 2.1) * W * 0.07;
      const wTop = W * 0.05;
      const wBot = W * 0.17;
      const gr = ctx.createLinearGradient(0, base, 0, H);
      gr.addColorStop(0, rgba(pal.foam, 0.1));
      gr.addColorStop(1, rgba(pal.foam, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(cx - wTop, base + 4);
      ctx.lineTo(cx + wTop, base + 4);
      ctx.lineTo(cx + wBot + 30 * (s - 1), H);
      ctx.lineTo(cx - wBot + 30 * (s - 1), H);
      ctx.closePath();
      ctx.fill();
    }

    // Bubbles.
    if (this.level > 0.08 && this.bubbles.length < 22 && Math.random() < 0.05 + this.level * 0.12) {
      this.bubbles.push({
        x: Math.random() * W,
        y: H + 6,
        r: (1.2 + Math.random() * 2.8) * dpr,
        vy: (18 + Math.random() * 34) * dpr,
        wob: 6 + Math.random() * 10,
        ph: Math.random() * 6.28,
      });
    }
    ctx.lineWidth = 1 * dpr;
    ctx.strokeStyle = rgba(pal.foam, 0.4);
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * (1 / 60);
      if (b.y < base + 6 * dpr) {
        this.bubbles.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(time * 1.6 + b.ph) * b.wob * 0.3, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}
