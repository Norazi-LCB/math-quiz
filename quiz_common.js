(function(window){
  const QuizCommon = {};

  // Shared storage keys
  QuizCommon.HISTORY_KEY = 'multQuizCompetitiveHistoryV1';
  QuizCommon.STATE_KEY = 'currentGame';

  // Web Audio may be unavailable until the first interaction. Both tones
  // share one context, created only when the browser provides a constructor.
  let audioContext = null;
  QuizCommon.ensureAudioContext = function() {
    if (!audioContext) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) audioContext = new Audio();
    }
    return audioContext;
  };

  function playTone(frequency, type, peak, duration) {
    try {
      scheduleTone(frequency, type, peak, duration);
    } catch (error) {
      // A browser can expose AudioContext yet reject construction or playback.
      console.warn('Quiz sound unavailable', error);
    }
  }

  function scheduleTone(frequency, type, peak, duration) {
    const context = QuizCommon.ensureAudioContext();
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.value = frequency;
    osc.type = type;
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(peak, context.currentTime + 0.01);
    gain.gain.linearRampToValueAtTime(0, context.currentTime + duration);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + duration + 0.02);
  }

  QuizCommon.playBeepCorrect = () => playTone(880, 'sine', 0.4, 0.18);
  QuizCommon.playBeepWrong = () => playTone(220, 'square', 0.5, 0.25);

  // HTML utils
  QuizCommon.escapeHtml = function(value){
    return String(value)
      .replaceAll('&','&amp;')
      .replaceAll('<','&lt;')
      .replaceAll('>','&gt;')
      .replaceAll('"','&quot;')
      .replaceAll("'","&#039;");
  };

  QuizCommon.renderMath = function(value){
    return QuizCommon.escapeHtml(value).replace(/(\d+)\/(\d+)/g, '<span class="frac"><span class="frac-num">$1</span><span class="frac-den">$2</span></span>');
  };

  // Fraction helpers
  // Iterative gcd to avoid deep recursion and handle non-integer input safely
  function gcd(a, b) {
    a = Math.abs(Number(a) || 0);
    b = Math.abs(Number(b) || 0);
    if (!a && !b) return 1;
    // Use integer values for Euclid's algorithm
    a = Math.floor(a);
    b = Math.floor(b);
    while (b) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a;
  }
  function lcm(a,b){
    a = Math.floor(Number(a) || 0);
    b = Math.floor(Number(b) || 0);
    if (!a || !b) return 0;
    return Math.abs((a * b) / gcd(a, b));
  }
  QuizCommon.gcd = gcd;
  QuizCommon.lcm = lcm;
  QuizCommon.simplifyFrac = function(n,d){ if(n===0) return [0,1]; const g=gcd(Math.abs(n),Math.abs(d)); return [n/g,d/g]; };

  QuizCommon.fmtFracHTML = function(n,d){ return `<span class="frac"><span class="frac-num">${n}</span><span class="frac-den">${d}</span></span>`; };

  // Simple plain string formatter
  QuizCommon.fmtFrac = function(n,d){ return `${n}/${d}`; };

  QuizCommon.fmtMixedHTML = function(whole, num, den){
    return `<span style="display:inline-flex;align-items:center;gap:1px;font-weight:800">${whole}${QuizCommon.fmtFracHTML(num, den)}</span>`;
  };

  QuizCommon.fracToHTML = function(text){
    return String(text).replace(/(\d+)\/(\d+)/g, (_, n, d) => QuizCommon.fmtFracHTML(n, d));
  };

  QuizCommon.renderPieDividers = function(denominator){
    let html = "";
    for (let i = 0; i < denominator; i++) {
      const deg = (i * 360) / denominator;
      html += `<div class="pie-divider" style="transform: translateX(-50%) rotate(${deg}deg)"></div>`;
    }
    return html;
  };

  QuizCommon.renderFractionPie = function(numerator, denominator, showLabel = true){
    const angle = (numerator / denominator) * 360;
    const gradient = `conic-gradient(var(--accent-color) 0deg ${angle}deg, #f1f5f9 ${angle}deg 360deg)`;
    return `\n          <div class="fraction-hint">\n            ${showLabel ? `<div class="fraction-label">${QuizCommon.fmtFrac(numerator, denominator)}</div>` : ''}\n            <div class="fraction-pie" style="background: ${gradient}">\n              ${QuizCommon.renderPieDividers(denominator)}\n            </div>\n          </div>\n        `;
  };

  QuizCommon.renderComparePies = function(aNum, aDen, bNum, bDen){
    const aAngle = (aNum / aDen) * 360;
    const bAngle = (bNum / bDen) * 360;
    const aGrad = `conic-gradient(var(--accent-color) 0deg ${aAngle}deg, #f1f5f9 ${aAngle}deg 360deg)`;
    const bGrad = `conic-gradient(var(--accent-color) 0deg ${bAngle}deg, #f1f5f9 ${bAngle}deg 360deg)`;
    return `\n          <div class="fraction-hint compare">\n            <div class="fraction-compare-item">\n              <div class="fraction-label">${QuizCommon.fmtFrac(aNum, aDen)}</div>\n              <div class="fraction-pie" style="background: ${aGrad}">\n                ${QuizCommon.renderPieDividers(aDen)}\n              </div>\n            </div>\n            <div class="fraction-compare-vs">vs</div>\n            <div class="fraction-compare-item">\n              <div class="fraction-label">${QuizCommon.fmtFrac(bNum, bDen)}</div>\n              <div class="fraction-pie" style="background: ${bGrad}">\n                ${QuizCommon.renderPieDividers(bDen)}\n              </div>\n            </div>\n          </div>\n        `;
  };

  QuizCommon.parseFracVal = function(s){
    if (typeof s === 'number') return s;
    const parts = String(s).split('/');
    if (parts.length === 2) return Number(parts[0]) / Number(parts[1]);
    return Number(s);
  };

  // Build 4 MCQ options around a correct fraction result
  QuizCommon.makeFracDistractors = function(correctN, correctD, extraCandidates, doSimplify = true){
    const [sN, sD] = doSimplify ? QuizCommon.simplifyFrac(correctN, correctD) : [correctN, correctD];
    const correct = QuizCommon.fmtFrac(sN, sD);
    const correctVal = sN / sD;
    const choices = new Set([correct]);
    const vals = new Set([correctVal]);

    function tryAdd(n, d){
      if (!n || !d || d <= 0 || n <= 0 || d > 12 || n > d) return;
      const [an, ad] = doSimplify ? QuizCommon.simplifyFrac(n, d) : [n, d];
      const v = an / ad;
      if ([...vals].some(x => Math.abs(x - v) < 1e-9)) return;
      choices.add(QuizCommon.fmtFrac(an, ad));
      vals.add(v);
    }

    for (const pair of (extraCandidates || [])) tryAdd(pair[0], pair[1]);

    let attempts = 0;
    while (choices.size < 4 && attempts++ < 80) {
      const d = doSimplify
        ? Math.max(2, Math.min(12, correctD + Math.floor(Math.random() * 5) - 2))
        : correctD;
      const n = Math.floor(Math.random() * (d - 1)) + 1;
      tryAdd(n, d);
    }
    return { correct, options: QuizCommon.shuffle([...choices]) };
  };

  QuizCommon.makeMediumDiffFracOptions = function(resN, lcd, n1, d1, n2, d2){
    const [sN, sD] = QuizCommon.simplifyFrac(resN, lcd);
    const correct = QuizCommon.fmtFrac(sN, sD);
    const correctVal = sN / sD;
    const alreadySimplified = (sN === resN && sD === lcd);

    const displaySet = new Set([correct]);
    const usedVals = new Set();

    if (!alreadySimplified) displaySet.add(QuizCommon.fmtFrac(resN, lcd));

    function tryFrac(n, d){
      if (displaySet.size >= 4) return;
      if (!n || !d || d <= 0 || n <= 0 || n >= d) return;
      const [an, ad] = QuizCommon.simplifyFrac(n, d);
      const v = an / ad;
      if (Math.abs(v - correctVal) < 1e-9) return;
      if ([...usedVals].some(x => Math.abs(x - v) < 1e-9)) return;
      displaySet.add(QuizCommon.fmtFrac(an, ad));
      usedVals.add(v);
    }

    tryFrac(resN + 1, lcd);
    tryFrac(resN - 1, lcd);
    tryFrac(n1 + n2, d1 + d2);
    tryFrac(resN + 2, lcd);
    tryFrac(resN - 2, lcd);
    tryFrac(n1 + n2, lcd);

    let attempts = 0;
    while (displaySet.size < 4 && attempts++ < 100) {
      const offset = (Math.floor(Math.random() * 9) - 4) || 5;
      tryFrac(resN + offset, lcd);
    }

    const options = QuizCommon.shuffle([...displaySet].slice(0, 4));
    return { correct, options };
  };

  function simplificationStep(step, n, d) {
    const factor = gcd(n, d);
    if (factor === 1) return '';
    return `<div class="step"><span class="step-num">${step}</span>Divide the numerator and denominator by ${factor}. ` +
      `${QuizCommon.fmtFracHTML(n,d)} = ${QuizCommon.fmtFracHTML(n / factor,d / factor)}</div>`;
  }

  QuizCommon.buildDiffDenomSolution = function(n1, d1, n2, d2, lcd, resN, op){
    const f1 = lcd / d1, f2 = lcd / d2;
    const conv1 = n1 * f1, conv2 = n2 * f2;
    const sym  = op === 'add' ? '+' : '−';
    const word = op === 'add' ? 'Add' : 'Subtract';
    return (
      `<div class="solution-box"><div class="solution-steps">` +
      `<div class="step"><span class="step-num">1</span>Find LCD of ${d1} and ${d2}: <strong>LCD\u00A0=\u00A0${lcd}</strong></div>` +
      `<div class="step"><span class="step-num">2</span>Convert:\u00A0${QuizCommon.fmtFracHTML(n1,d1)}\u00A0×\u00A0<sup>${f1}</sup>⁄<sub>${f1}</sub>\u00A0=\u00A0${QuizCommon.fmtFracHTML(conv1,lcd)}\u00A0\u00A0|\u00A0\u00A0${QuizCommon.fmtFracHTML(n2,d2)}\u00A0×\u00A0<sup>${f2}</sup>⁄<sub>${f2}</sub>\u00A0=\u00A0${QuizCommon.fmtFracHTML(conv2,lcd)}</div>` +
      `<div class="step"><span class="step-num">3</span>${word}:\u00A0${QuizCommon.fmtFracHTML(conv1,lcd)}\u00A0${sym}\u00A0${QuizCommon.fmtFracHTML(conv2,lcd)}\u00A0=\u00A0${QuizCommon.fmtFracHTML(resN,lcd)}</div>` +
      simplificationStep(4, resN, lcd) +
      `</div></div>`
    );
  };

  QuizCommon.buildSameDenomSolution = function(n1, n2, d, op){
    const resN = op === 'add' ? n1 + n2 : n1 - n2;
    const sym  = op === 'add' ? '+' : '−';
    const word = op === 'add' ? 'add' : 'subtract';
    return (
      `<div class="solution-box"><div class="solution-steps">` +
      `<div class="step"><span class="step-num">1</span>Same denominator — ${word} numerators:\u00A0${QuizCommon.fmtFracHTML(n1,d)}\u00A0${sym}\u00A0${QuizCommon.fmtFracHTML(n2,d)}\u00A0=\u00A0${QuizCommon.fmtFracHTML(resN,d)}</div>` +
      simplificationStep(2, resN, d) +
      `</div></div>`
    );
  };

  QuizCommon.buildCompareSolution = function(n1, d1, n2, d2){
    const cross1 = n1 * d2, cross2 = n2 * d1;
    const rel = cross1 > cross2 ? '>' : '<';
    const bigFrac = cross1 > cross2 ? QuizCommon.fmtFracHTML(n1,d1) : QuizCommon.fmtFracHTML(n2,d2);
    return (
      `<div class="solution-box"><div class="solution-steps">` +
      `<div class="step"><span class="step-num">1</span>` +
      `Cross-multiply — ${QuizCommon.fmtFracHTML(n1,d1)} gets ${n1}×${d2} = <strong>${cross1}</strong>` +
      `&emsp;${QuizCommon.fmtFracHTML(n2,d2)} gets ${n2}×${d1} = <strong>${cross2}</strong></div>` +
      `<div class="step"><span class="step-num">2</span>` +
      `${cross1} ${rel} ${cross2}, so the larger fraction is ${bigFrac}</div>` +
      `</div></div>`
    );
  };

  QuizCommon.buildMixedToImproperSolution = function(whole, num, den){
    const newNum = whole * den + num;
    return (
      `<div class="solution-box"><div class="solution-steps">` +
      `<div class="step"><span class="step-num">1</span>Multiply whole × denominator: ${whole} × ${den} = <strong>${whole * den}</strong></div>` +
      `<div class="step"><span class="step-num">2</span>Add the numerator: ${whole * den} + ${num} = <strong>${newNum}</strong></div>` +
      `<div class="step"><span class="step-num">3</span>Write over same denominator: ${QuizCommon.fmtFracHTML(newNum, den)}</div>` +
      `</div></div>`
    );
  };

  // A hand starts at twelve and rotates clockwise. The hour hand advances
  // half a degree per minute, while the minute hand advances six degrees.
  QuizCommon.renderAnalogueClock = function({hour, minute}) {
    if (!Number.isInteger(hour) || hour < 1 || hour > 12 ||
        !Number.isInteger(minute) || minute < 0 || minute > 59) return '';
    const hourAngle=(hour % 12)*30+minute/2;
    const minuteAngle=minute*6;
    const hourText=minute===0?'points to '+hour:'between '+hour+' and '+(hour%12+1);
    const marker=Math.floor(minute/5);
    const minuteText=minute%5===0?'points to '+(marker||12):'just past '+(marker||12);
    const numbers=Array.from({length:12},(_,i)=>{
      const n=i+1, radians=n*Math.PI/6;
      return '<span class="clock-number" style="left:'+(50+39*Math.sin(radians)).toFixed(3)+'%;top:'+
        (50-39*Math.cos(radians)).toFixed(3)+'%">'+n+'</span>';
    }).join('');
    return '<div class="analogue-clock" role="img" aria-label="Analogue clock. Hour hand '+hourText+
      '; minute hand '+minuteText+'."><div aria-hidden="true" class="clock-face">'+numbers+
      '<span class="clock-hand clock-hour" style="transform:rotate('+hourAngle+'deg)"></span>'+
      '<span class="clock-hand clock-minute" style="transform:rotate('+minuteAngle+'deg)"></span>'+
      '<span class="clock-pin"></span></div></div>';
  };

  // Utility: shuffle
  QuizCommon.shuffle = function(array, random = Math.random){
    // Each draw fixes one position and leaves the prefix available for later draws.
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };

  window.QuizCommon = QuizCommon;
})(window);
