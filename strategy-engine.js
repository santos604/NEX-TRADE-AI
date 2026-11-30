/* AIMS Multi-Strategy Engine. Analysis only; never places orders. */
(function (root) {
  'use strict';

  const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];
  const STRATEGIES = 7;
  const MIN_CANDLES = 60;

  const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

  function normalizeCandles(input) {
    if (!Array.isArray(input)) return [];
    return input
      .filter(c => c && ['open', 'high', 'low', 'close'].every(k => Number.isFinite(Number(c[k]))))
      .map(c => ({
        time: c.datetime || c.time || c.date || null,
        open: +c.open,
        high: +c.high,
        low: +c.low,
        close: +c.close,
        volume: Number.isFinite(+c.volume) ? +c.volume : null
      }))
      .filter(c => c.high >= Math.max(c.open, c.close) && c.low <= Math.min(c.open, c.close))
      .sort((a, b) => (a.time && b.time ? new Date(a.time) - new Date(b.time) : 0));
  }

  function ema(v, p) {
    if (!Array.isArray(v) || v.length < p) return null;
    const k = 2 / (p + 1);
    let x = mean(v.slice(0, p));
    for (let i = p; i < v.length; i++) {
      x = v[i] * k + x * (1 - k);
    }
    return x;
  }

  function rsi(v, p = 14) {
    if (!Array.isArray(v) || v.length <= p) return null;
    let g = 0;
    let l = 0;
    for (let i = 1; i <= p; i++) {
      const d = v[i] - v[i - 1];
      g += Math.max(d, 0);
      l += Math.max(-d, 0);
    }
    let ag = g / p;
    let al = l / p;
    for (let i = p + 1; i < v.length; i++) {
      const d = v[i] - v[i - 1];
      ag = (ag * (p - 1) + Math.max(d, 0)) / p;
      al = (al * (p - 1) + Math.max(-d, 0)) / p;
    }
    return al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }

  function atr(c, p = 14) {
    if (!Array.isArray(c) || c.length <= p) return null;
    const tr = [];
    for (let i = 1; i < c.length; i++) {
      const x = c[i];
      const q = c[i - 1];
      tr.push(
        Math.max(
          x.high - x.low,
          Math.abs(x.high - q.close),
          Math.abs(x.low - q.close)
        )
      );
    }
    return mean(tr.slice(-p));
  }

  function macdHist(v) {
    if (!Array.isArray(v) || v.length < 35) return null;
    const k12 = 2 / 13;
    const k26 = 2 / 27;
    let e12 = mean(v.slice(0, 12));
    for (let i = 12; i < 26; i++) {
      e12 = v[i] * k12 + e12 * (1 - k12);
    }
    let e26 = mean(v.slice(0, 26));
    const line = [e12 - e26];
    for (let i = 26; i < v.length; i++) {
      e12 = v[i
