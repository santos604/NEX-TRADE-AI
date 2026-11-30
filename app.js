/* NEX-TRADE-AI live market scanner.
   Analysis only — never places orders. */
(() => {
  'use strict';

  const symbols = [
    'EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CHF',
    'AUD/USD', 'NZD/USD', 'USD/CAD', 'XAU/USD'
  ];

  const frames = [
    ['M5', '5min'],
    ['M15', '15min'],
    ['H1', '1h'],
    ['H4', '4h']
  ];

  const WORKER = 'https://nextrade-marke-data.machariajohnwork.workers.dev';
  const REQUEST_TIMEOUT_MS = 12000;
  const REQUEST_DELAY_MS = 300;

  const status = document.getElementById('connection-status');
  const button = document.getElementById('scan-button');
  const message = document.getElementById('data-message');
  const watchlist = document.getElementById('watchlist');
  const signals = document.getElementById('signals');

  if (!status || !button || !message || !watchlist || !signals) {
    console.error('NEX-TRADE-AI: One or more required DOM elements are missing.');
    return;
  }

  if (!window.AIMSStrategyEngine || typeof window.AIMSStrategyEngine.analyzeMarket !== 'function') {
    status.textContent = 'ENGINE ERROR';
    message.textContent = 'Strategy engine failed to load.';
    button.disabled = true;
    return;
  }

  status.textContent = 'ENGINE READY · FEED CONNECTED';
  button.disabled = false;
  message.textContent = 'Ready to scan 8 markets across M5, M15, H1 and H4.';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeNumber(n) {
    const num = Number(n);
    return Number.isFinite(num) ? num.toString() : '—';
  }

  async function getCandles(symbol, interval) {
    const url =
      WORKER +
      '/candles?symbol=' + encodeURIComponent(symbol) +
      '&interval=' + encodeURIComponent(interval) +
      '&count=250';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Request timed out after ' + (REQUEST_TIMEOUT_MS / 1000) + 's');
      }
      throw new Error(err?.message || 'Network request failed');
    } finally {
      clearTimeout(timeoutId);
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Unreadable response. HTTP ' + response.status);
    }

    if (!response.ok) {
      throw new Error(data?.error || data?.message || ('HTTP ' + response.status));
    }

    if (!Array.isArray(data?.candles) || !data.candles.length) {
      throw new Error(data?.error || 'No candles returned.');
    }

    return data.candles;
  }

  function render(results, failures) {
    const rows = [];
    const marketRows = [];
    const safeResults = Array.isArray(results) ? results : [];

    for (const r of safeResults) {
      if (!r || typeof r !== 'object') continue;

      const symbolText = escapeHtml(r.symbol ?? 'UNKNOWN');
      const best = r.bestSignal;

      marketRows.push(
        '<div><b>' + symbolText + '</b><span>' +
        (best
          ? escapeHtml(best.direction) + ' · ' +
            escapeHtml(best.timeframe) + ' · ' +
            escapeHtml(safeNumber(best.confidenceScore)) + '%'
          : 'No qualified signal') +
        '</span></div>'
      );

      if (best) {
        const alignedCount = Array.isArray(best.votes?.aligned)
          ? best.votes.aligned.length
          : 0;

        rows.push(
          '<article class="signal-card">' +
          '<div class="section-head">' +
          '<b>' + symbolText + '</b>' +
          '<strong>' + escapeHtml(best.direction) + ' · ' + escapeHtml(best.timeframe) + '</strong>' +
          '</div>' +
          '<div class="signal-levels">' +
          '<span>Entry <b>' + escapeHtml(safeNumber(best.entry)) + '</b></span>' +
          '<span>Stop loss <b>' + escapeHtml(safeNumber(best.stopLoss)) + '</b></span>' +
          '<span>TP1 <b>' + escapeHtml(safeNumber(best.takeProfit1)) + '</b></span>' +
          '<span>TP2 <b>' + escapeHtml(safeNumber(best.takeProfit2)) + '</b></span>' +
          '</div>' +
          '<small>Confidence ' + escapeHtml(safeNumber(best.confidenceScore)) +
          '% · ' + alignedCount +
          ' agreeing strategies</small>' +
          '</article>'
        );
      }
    }

    watchlist.innerHTML =
      marketRows.join('') +
      (failures.length
        ? '<div class="footnote">' + failures.length +
          ' market/timeframe requests failed.</div>'
        : '');

    signals.innerHTML = rows.length
      ? rows.join('')
      : '<div class="empty">No setups passed the strict filter. No trades are being invented.</div>';
  }

  window.AIMS_runScan = function (marketData) {
    const out = [];

    for (const symbol of symbols) {
      if (marketData && marketData[symbol]) {
        const analysis = window.AIMSStrategyEngine.analyzeMarket(
          symbol,
          marketData[symbol]
        );
        if (analysis) {
          out.push(analysis);
        }
      }
    }

    return out;
  };

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Scanning…';

    status.textContent = 'FETCHING LIVE DATA';
    signals.textContent = 'Loading candles and evaluating seven strategies…';

    watchlist.innerHTML = symbols
      .map(s => '<div><b>' + escapeHtml(s) + '</b><span>Fetching candles…</span></div>')
      .join('');

    const marketData = {};
    const failures = [];
    const totalRequests = symbols.length * frames.length;
    let completed = 0;

    try {
      for (const symbol of symbols) {
        marketData[symbol] = {};

        for (const [tf, interval] of frames) {
          try {
            marketData[symbol][tf] = await getCandles(symbol, interval);
          } catch (error) {
            failures.push(symbol + ' ' + tf + ': ' + (error?.message || 'Unknown error'));
          }

          completed++;
          message.textContent =
            'Downloaded ' + completed + ' of ' + totalRequests + ' data sets. ' +
            failures.length + ' errors so far.';

          if (completed < totalRequests) {
            await wait(REQUEST_DELAY_MS);
          }
        }
      }

      if (failures.length === totalRequests) {
        watchlist.innerHTML =
          '<div class="footnote">All ' + totalRequests + ' market/timeframe requests failed.</div>';
        signals.innerHTML =
          '<div class="empty">Unable to retrieve market data. Check your network or worker status.</div>';
        status.textContent = 'SCAN FAILED · NO DATA RETRIEVED';
        message.textContent = 'First error: ' + failures[0];
        return;
      }

      const results = window.AIMS_runScan(marketData);
      render(results, failures);

      const good = results.reduce((n, r) => {
        const tfList = r && typeof r.timeframes === 'object' && r.timeframes !== null
          ? Object.values(r.timeframes)
          : [];
        return n + tfList.filter(x => x && x.status !== 'INSUFFICIENT_DATA').length;
      }, 0);

      status.textContent = failures.length
        ? 'SCAN COMPLETE · SOME DATA ERRORS'
        : 'SCAN COMPLETE';

      message.textContent =
        'Scan complete: ' + good +
        ' timeframe analyses processed across ' +
        results.length + ' markets. ' +
        failures.length + ' data errors. ' +
        'Always check candle freshness and risk before trading.';

    } catch (error) {
      status.textContent = 'SCAN ERROR';
      message.textContent = 'Scan stopped: ' + (error?.message || 'Unexpected error');
    } finally {
      button.disabled = false;
      button.textContent = 'Scan markets';
    }
  });
})();
