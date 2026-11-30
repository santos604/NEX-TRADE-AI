# AIMS — NEX-TRADE AI Market Scanner

Independent multi-strategy market scanner for **Forex and Gold (XAU/USD)**.  
*Analysis only — never places orders or executes live trades.*

## Overview
AIMS evaluates **8 markets** across **4 timeframes** (`M5`, `M15`, `H1`, `H4`) using **7 independent technical strategies** and a strict consensus filter:

1. **Trend Following** (EMA 20 / 50 / 200 alignment)
2. **Support / Resistance** (Recent range boundary rejections)
3. **Liquidity Sweep** (Stop-hunt sweeps and reversals)
4. **Momentum** (RSI + MACD histogram confirmation)
5. **Mean Reversion** (2-SD Bollinger-style volatility extremes + RSI)
6. **Breakout** (20-candle range expansion breakouts)
7. **Price Action** (Engulfing and high-wick rejection candles)

## Covered Markets
- `EUR/USD` · `GBP/USD` · `USD/JPY` · `USD/CHF`
- `AUD/USD` · `NZD/USD` · `USD/CAD` · `XAU/USD`

## Project Files
- `index.html` — Scanner UI and PWA shell
- `styles.css` — Dark-mode responsive layout and signal cards
- `strategy-engine.js` — Indicator calculations and 7-strategy consensus filter
- `app.js` — Live candle fetcher and UI renderer
- `sw.js` & `manifest.webmanifest` — Offline PWA service worker and app manifest

## Disclaimer
AIMS is strictly an analytical tool. Always verify broker spread, trading session, and high-impact economic news before making any trading decisions.
