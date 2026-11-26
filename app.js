
/* NEX-TRADE-AI live market scanner.
   Analysis only — never places orders. */
(()=>{'use strict';

const symbols=[
'EUR/USD','GBP/USD','USD/JPY','USD/CHF',
'AUD/USD','NZD/USD','USD/CAD','XAU/USD'
];

const frames=[
['M5','5min'],
['M15','15min'],
['H1','1h'],
['H4','4h']
];

const WORKER='https://nextrade-marke-data.machariajohnwork.workers.dev';

const status=document.getElementById('connection-status');
const button=document.getElementById('scan-button');
const message=document.getElementById('data-message');
const watchlist=document.getElementById('watchlist');
const signals=document.getElementById('signals');

if(!window.AIMSStrategyEngine){
 status.textContent='ENGINE ERROR';
 message.textContent='Strategy engine failed to load.';
 return;
}

status.textContent='ENGINE READY · FEED CONNECTED';
button.disabled=false;
message.textContent='Ready to scan 8 markets across M5, M15, H1 and H4.';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function getCandles(symbol,interval){
 const url=WORKER+'/candles?symbol='+
 encodeURIComponent(symbol)+
 '&interval='+encodeURIComponent(interval)+
 '&count=250';

 const response=await fetch(url,{
  method:'GET',
  cache:'no-store'
 });

 let data;

 try{
  data=await response.json();
 }catch{
  throw new Error('Unreadable response. HTTP '+response.status);
 }

 if(!response.ok){
  throw new Error(data.error||data.message||('HTTP '+response.status));
 }

 if(!Array.isArray(data.candles)||!data.candles.length){
  throw new Error(data.error||'No candles returned.');
 }

 return data.candles;
}

function safeNumber(n){
 return Number.isFinite(Number(n))
 ?Number(n).toString()
 :'—';
}

function render(results,failures){

 const rows=[];
 const marketRows=[];

 for(const r of results){

  const best=r.bestSignal;

  marketRows.push(
   '<div><b>'+r.symbol+'</b><span>'+
   (best
    ?best.direction+' · '+best.timeframe+' · '+best.confidenceScore+'%'
    :'No qualified signal')+
   '</span></div>'
  );

  if(best){

   rows.push(
    '<article class="signal-card">'+
    '<div class="section-head">'+
    '<b>'+r.symbol+'</b>'+
    '<strong>'+best.direction+' · '+best.timeframe+'</strong>'+
    '</div>'+
    '<div class="signal-levels">'+
    '<span>Entry <b>'+safeNumber(best.entry)+'</b></span>'+
    '<span>Stop loss <b>'+safeNumber(best.stopLoss)+'</b></span>'+
    '<span>TP1 <b>'+safeNumber(best.takeProfit1)+'</b></span>'+
    '<span>TP2 <b>'+safeNumber(best.takeProfit2)+'</b></span>'+
    '</div>'+
    '<small>Confidence '+best.confidenceScore+
    '% · '+best.votes.aligned.length+
    ' agreeing strategies</small>'+
    '</article>'
   );
  }
 }

 watchlist.innerHTML=marketRows.join('')+
 (failures.length
  ?'<div class="footnote">'+failures.length+
   ' market/timeframe requests failed.</div>'
  :'');

 signals.innerHTML=rows.length
 ?rows.join('')
 :'<div class="empty">No setups passed the strict filter. No trades are being invented.</div>';
}

window.AIMS_runScan=function(marketData){

 const out=[];

 for(const symbol of symbols){
  if(marketData&&marketData[symbol]){
   out.push(
    window.AIMSStrategyEngine.analyzeMarket(
     symbol,marketData[symbol]
    )
   );
  }
 }

 return out;
};

button.addEventListener('click',async()=>{

 button.disabled=true;
 button.textContent='Scanning…';

 status.textContent='FETCHING LIVE DATA';

 signals.textContent=
 'Loading candles and evaluating seven strategies…';

 watchlist.innerHTML=symbols.map(s=>
  '<div><b>'+s+'</b><span>Fetching candles…</span></div>'
 ).join('');

 const marketData={};
 const failures=[];
 let completed=0;

 try{

  for(const symbol of symbols){

   marketData[symbol]={};

   for(const [tf,interval] of frames){

    try{
     marketData[symbol][tf]=
      await getCandles(symbol,interval);
    }catch(error){
     failures.push(
      symbol+' '+tf+': '+error.message
     );
    }

    completed++;

    message.textContent=
     'Downloaded '+completed+' of 32 data sets. '+
     failures.length+' errors so far.';

    await wait(300);
   }
  }

  const results=window.AIMS_runScan(marketData);

  render(results,failures);

  const good=results.reduce((n,r)=>
   n+Object.values(r.timeframes).filter(
    x=>x.status!=='INSUFFICIENT_DATA'
   ).length
  ,0);

  status.textContent=failures.length
   ?'SCAN COMPLETE · SOME DATA ERRORS'
   :'SCAN COMPLETE';

  message.textContent=
   'Scan complete: '+good+
   ' timeframe analyses processed across '+
   results.length+' markets. '+
   failures.length+' data errors. '+
   'Always check candle freshness and risk before trading.';

 }catch(error){

  status.textContent='SCAN ERROR';
  message.textContent='Scan stopped: '+error.message;

 }finally{

  button.disabled=false;
  button.textContent='Scan markets';

 }

});

})();
  
