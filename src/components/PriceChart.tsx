import { useEffect, useRef } from 'react';
import type { Candle } from '../lib/types';

export default function PriceChart({ candles, symbol }: { candles: Candle[]; symbol: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || candles.length === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padR = 64;
    const padT = 10;
    const padB = 18;
    const plotW = width - padR;
    const plotH = height - padT - padB;
    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      min = Math.min(min, c.low);
      max = Math.max(max, c.high);
    }
    const span = max - min || 1;
    min -= span * 0.06;
    max += span * 0.06;
    const y = (v: number) => padT + (1 - (v - min) / (max - min)) * plotH;
    const step = plotW / candles.length;
    const bodyW = Math.max(1, step * 0.62);

    // grid + price labels
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.fillStyle = '#7d8aa0';
    ctx.font = '10px ui-monospace, monospace';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4;
      const yy = y(v);
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(plotW, yy);
      ctx.stroke();
      ctx.fillText(v.toFixed(v >= 100 ? 0 : v >= 1 ? 2 : 4), plotW + 6, yy + 3);
    }

    candles.forEach((c, i) => {
      const x = i * step + step / 2;
      const up = c.close >= c.open;
      ctx.strokeStyle = up ? '#22c55e' : '#ef4444';
      ctx.fillStyle = up ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(x, y(c.high));
      ctx.lineTo(x, y(c.low));
      ctx.stroke();
      const top = y(Math.max(c.open, c.close));
      const h = Math.max(1, Math.abs(y(c.open) - y(c.close)));
      ctx.fillRect(x - bodyW / 2, top, bodyW, h);
    });

    // last price line
    const last = candles[candles.length - 1].close;
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y(last));
    ctx.lineTo(plotW, y(last));
    ctx.stroke();
    ctx.setLineDash([]);
  }, [candles]);

  return (
    <div className="chart-wrap">
      <div className="chart-title">{symbol} · 15m</div>
      <canvas ref={ref} className="chart-canvas" />
    </div>
  );
}
