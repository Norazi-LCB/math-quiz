function createSolutionView({ document, workingPadInputEl, escapeHtml, simplifyFrac, gcd, now }) {
  function smFrac(n, d, color) {
    return `<span class="sm-fr" style="color:${color}"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;
  }

  function smPieSVGStr(num, den, r, fillColor, emptyColor, strokeColor) {
    let paths = '';
    const cx = r, cy = r;
    for (let i = 0; i < den; i++) {
      const a1 = (i / den) * 2 * Math.PI - Math.PI / 2;
      const a2 = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2;
      const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
      const large = (1 / den) > 0.5 ? 1 : 0;
      paths += `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${i < num ? fillColor : emptyColor}" stroke="${strokeColor}" stroke-width="1.5"/>`;
    }
    paths += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="1.5"/>`;
    return `<svg width="${2*r}" height="${2*r}" viewBox="0 0 ${2*r} ${2*r}" style="display:block">${paths}</svg>`;
  }

  function buildConvertArrowSVG(n, d, factor, newN, lcd, color, uid) {
    const W = 180, H = 65;
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible">
          <defs>
            <marker id="ca-${uid}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="${color}"/>
            </marker>
          </defs>
          <text x="28" y="18" text-anchor="middle" fill="${color}" font-size="17" font-weight="800">${n}</text>
          <line x1="8" y1="26" x2="48" y2="26" stroke="${color}" stroke-width="2.5"/>
          <text x="28" y="44" text-anchor="middle" fill="${color}" font-size="17" font-weight="800">${d}</text>
          <text x="152" y="18" text-anchor="middle" fill="${color}" font-size="17" font-weight="800">${newN}</text>
          <line x1="130" y1="26" x2="172" y2="26" stroke="${color}" stroke-width="2.5"/>
          <text x="152" y="44" text-anchor="middle" fill="${color}" font-size="17" font-weight="800">${lcd}</text>
          <line x1="52" y1="14" x2="124" y2="14" stroke="${color}" stroke-width="1.8" stroke-dasharray="4,3" marker-end="url(#ca-${uid})"/>
          <line x1="52" y1="47" x2="124" y2="47" stroke="${color}" stroke-width="1.8" stroke-dasharray="4,3" marker-end="url(#ca-${uid})"/>
          <rect x="74" y="19" width="32" height="14" rx="4" fill="${color}22" stroke="${color}" stroke-width="1"/>
          <text x="90" y="30" text-anchor="middle" fill="${color}" font-size="11" font-weight="800">×${factor}</text>
        </svg>`;
  }

  function buildSimplifyArrowSVG(resN, lcd, sN, sD, g) {
    return `<svg width="160" height="65" viewBox="0 0 160 65" style="display:block;overflow:visible;margin:0 auto">
          <defs>
            <marker id="sa1" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <path d="M0,0 L0,6 L8,3 z" fill="#facc15"/>
            </marker>
          </defs>
          <text x="28" y="18" text-anchor="middle" fill="#facc15" font-size="17" font-weight="800">${resN}</text>
          <line x1="8" y1="26" x2="48" y2="26" stroke="#facc15" stroke-width="2.5"/>
          <text x="28" y="44" text-anchor="middle" fill="#facc15" font-size="17" font-weight="800">${lcd}</text>
          <text x="134" y="18" text-anchor="middle" fill="#4ade80" font-size="17" font-weight="800">${sN}</text>
          <line x1="114" y1="26" x2="154" y2="26" stroke="#4ade80" stroke-width="2.5"/>
          <text x="134" y="44" text-anchor="middle" fill="#4ade80" font-size="17" font-weight="800">${sD}</text>
          <line x1="48" y1="14" x2="108" y2="14" stroke="#facc15" stroke-width="1.8" stroke-dasharray="4,3" marker-end="url(#sa1)"/>
          <line x1="48" y1="47" x2="108" y2="47" stroke="#facc15" stroke-width="1.8" stroke-dasharray="4,3" marker-end="url(#sa1)"/>
          <circle cx="80" cy="30" r="13" fill="#facc1522" stroke="#facc15" stroke-width="1.5"/>
          <text x="80" y="35" text-anchor="middle" fill="#facc15" font-size="11" font-weight="800">÷${g}</text>
        </svg>`;
  }

  function buildSmLcdLadder(d1, d2, lcd, color1, color2) {
    const mults1 = [], mults2 = [];
    for (let i = 1; i * d1 <= lcd; i++) mults1.push(i * d1);
    for (let i = 1; i * d2 <= lcd; i++) mults2.push(i * d2);
    const row1 = mults1.map(m => m === lcd
      ? `<span class="sm-lcd-mult hit">${m}</span>`
      : `<span class="sm-lcd-mult">${m},</span>`).join('');
    const row2 = mults2.map(m => m === lcd
      ? `<span class="sm-lcd-mult hit">${m}</span>`
      : `<span class="sm-lcd-mult">${m},</span>`).join('');
    return `
          <div class="sm-lcd-ladder">
            <div class="sm-lcd-row">
              <span class="sm-lcd-label" style="color:${color1}">${d1} ×</span>
              ${row1}
              <span class="sm-lcd-arrow">← match</span>
            </div>
            <div class="sm-lcd-row">
              <span class="sm-lcd-label" style="color:${color2}">${d2} ×</span>
              ${row2}
              <span class="sm-lcd-arrow">← match</span>
            </div>
          </div>`;
  }

  function showChalkboardModal(q, onNext, reduction) {
    // The modal follows the main script in the page, so resolve it when opened.
    const modal   = document.getElementById('solutionModal');
    const content = document.getElementById('solModalContent');
    const nextBtn = document.getElementById('solModalNextBtn');
    const sd = q.solutionData;
    // A previous solution may have been scrolled down to the Next button.
    document.querySelector('.sol-modal-board').scrollTop = 0;

    // Advanced engine provides `solutionSteps` (array of strings). Render those first when present.
    if (Array.isArray(q.solutionSteps) && q.solutionSteps.length) {
      const stepsHtml = q.solutionSteps.map((step, idx) => `
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step ${idx + 1}</div>
              <div class="sol-modal-step-math">${step}</div>
            </div>
            ${idx < q.solutionSteps.length - 1 ? '<div class="sol-modal-divider"></div>' : ''}
          `).join('');
      content.innerHTML = `
            <div class="sol-modal-problem">${q.questionText || ''}</div>
            <div class="sol-modal-divider"></div>
            ${stepsHtml}
          `;
      modal.classList.remove('hidden');
      const typedWork = workingPadInputEl?.value.trim();
      if (typedWork) {
        content.innerHTML += `
              <div class="sol-modal-divider"></div>
              <div class="sol-modal-step">
                <div class="sol-modal-step-lbl">Your working</div>
                <div class="sol-modal-step-math" style="white-space:pre-wrap;font-family:ui-monospace,Menlo,Consolas,monospace;line-height:1.5;color:#d1d5db;">${escapeHtml(typedWork)}</div>
              </div>
            `;
      }
      nextBtn.onclick = () => { modal.classList.add('hidden'); onNext(); };
      return;
    }

    if (sd.type === 'mixedToImproper') {
      const { whole, num, den, newNum } = sd;
      const c1 = '#60a5fa';
      const r = 22;

      // Mixed-number pies: whole full pies + 1 partial pie
      let mixedPies = '';
      for (let i = 0; i < whole; i++) {
        mixedPies += `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">${smPieSVGStr(den,den,r,'#60a5fa','#1a3a28','#2a5040')}<span style="font-size:10px;color:#9ca3af;font-weight:700">1</span></div>`;
      }
      mixedPies += `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">${smPieSVGStr(num,den,r,'#60a5fa','#1a3a28','#2a5040')}<span style="font-size:10px;color:#60a5fa;font-weight:700">${num}/${den}</span></div>`;

      // Counting pies: same structure, label cumulative slice ranges
      let countPies = '';
      let cnt = 0;
      for (let p = 0; p <= whole; p++) {
        const filled = p < whole ? den : num;
        const pS = cnt + 1, pE = cnt + filled;
        cnt += filled;
        countPies += `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">${smPieSVGStr(filled,den,r,'#4ade80','#1a3a28','#2a5040')}<span style="font-size:10px;color:#4ade80;font-weight:700">${filled===1?pS:pS+'–'+pE}</span></div>`;
      }

      const html = `
            <div class="sol-modal-problem">
              <span style="display:inline-flex;align-items:center;gap:2px;font-size:26px;font-weight:900;color:#fff">${whole}${smFrac(num,den,c1)}</span>
              <span style="color:#aaa;font-size:20px">&nbsp;=&nbsp;?</span>
            </div>
            <div style="margin:8px 0;padding:10px;background:#0d2018;border-radius:10px">
              <div style="display:flex;align-items:flex-end;justify-content:center;gap:6px;flex-wrap:wrap">${mixedPies}</div>
              <div style="text-align:center;color:#6b7280;font-size:10px;margin-top:4px">${whole} whole pie${whole>1?'s':''} + <span style="color:#60a5fa">${num}/${den}</span> of a pie</div>
            </div>
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step 1 — Multiply whole × denominator</div>
              <svg width="230" height="88" viewBox="0 0 230 88" style="display:block;overflow:visible;margin:6px auto">
                <defs>
                  <marker id="mxa" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L8,3 z" fill="#facc15"/>
                  </marker>
                </defs>
                <text x="32" y="50" text-anchor="middle" fill="#fff" font-size="26" font-weight="900">${whole}</text>
                <text x="82" y="26" text-anchor="middle" fill="${c1}" font-size="20" font-weight="800">${num}</text>
                <line x1="62" y1="36" x2="102" y2="36" stroke="${c1}" stroke-width="2.5"/>
                <text x="82" y="60" text-anchor="middle" fill="${c1}" font-size="20" font-weight="800">${den}</text>
                <path d="M 75,64 C 60,84 44,84 36,56" stroke="#facc15" stroke-width="2" stroke-dasharray="5,3" fill="none" marker-end="url(#mxa)"/>
                <circle cx="55" cy="80" r="12" fill="#facc1522" stroke="#facc15" stroke-width="1.5"/>
                <text x="55" y="85" text-anchor="middle" fill="#facc15" font-size="13" font-weight="900">×</text>
                <text x="128" y="50" text-anchor="middle" fill="#aaa" font-size="18">=</text>
                <text x="168" y="54" text-anchor="middle" fill="#facc15" font-size="28" font-weight="900">${whole * den}</text>
                <text x="168" y="72" text-anchor="middle" fill="#6b7280" font-size="11">${whole} × ${den}</text>
              </svg>
            </div>
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step 2 — Add the numerator</div>
              <svg width="260" height="72" viewBox="0 0 260 72" style="display:block;overflow:visible;margin:6px auto">
                <defs>
                  <marker id="adda" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L8,3 z" fill="#4ade80"/>
                  </marker>
                </defs>
                <text x="30" y="44" text-anchor="middle" fill="#facc15" font-size="28" font-weight="900">${whole * den}</text>
                <line x1="54" y1="36" x2="142" y2="20" stroke="#4ade80" stroke-width="2.5" marker-end="url(#adda)"/>
                <text x="97" y="24" text-anchor="middle" fill="#4ade80" font-size="15" font-weight="900">+</text>
                <text x="165" y="22" text-anchor="middle" fill="${c1}" font-size="19" font-weight="800">${num}</text>
                <line x1="148" y1="30" x2="182" y2="30" stroke="${c1}" stroke-width="2.5"/>
                <text x="165" y="48" text-anchor="middle" fill="${c1}" font-size="19" font-weight="800">${den}</text>
                <text x="210" y="42" text-anchor="middle" fill="#aaa" font-size="18">=</text>
                <text x="245" y="44" text-anchor="middle" fill="#4ade80" font-size="28" font-weight="900">${newNum}</text>
              </svg>
            </div>
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step 3 — Write over the same denominator</div>
              <div class="sol-modal-step-math" style="justify-content:center">
                ${smFrac(newNum,den,'#4ade80')}
                <span style="color:#4ade80;font-size:20px">✓</span>
              </div>
              <div style="margin-top:10px;padding:10px;background:#0d2018;border-radius:10px">
                <div style="display:flex;align-items:flex-end;justify-content:center;gap:6px;flex-wrap:wrap">${countPies}</div>
                <div style="text-align:center;color:#6b7280;font-size:10px;margin-top:4px">count all shaded slices = <span style="color:#4ade80">${newNum}</span>, each pie has ${den} → <span style="color:#4ade80">${newNum}/${den}</span></div>
              </div>
            </div>`;
      content.innerHTML = html;
      modal.classList.remove('hidden');
      nextBtn.onclick = () => { modal.classList.add('hidden'); onNext(); };
      return;
    }

    if (sd.type === 'compare') {
      const { n1, d1, n2, d2 } = sd;
      // Both denominators are positive. Scaling by their product keeps the
      // inequality direction and compares the two cross-products exactly.
      const cross1 = n1 * d2, cross2 = n2 * d1;
      const c1 = '#60a5fa', c2 = '#fb923c';
      const biggerIsLeft = cross1 > cross2;
      const bigN = biggerIsLeft ? n1 : n2;
      const bigD = biggerIsLeft ? d1 : d2;
      const rel   = biggerIsLeft ? '>' : '<';
      const uid   = now();
      const html  = `
            <div class="sol-modal-problem">
              ${smFrac(n1, d1, c1)}
              <span style="color:#aaa;font-size:18px">vs</span>
              ${smFrac(n2, d2, c2)}
            </div>
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step 1 — Cross-multiply</div>
              <svg width="220" height="90" viewBox="0 0 220 90" style="display:block;margin:10px auto">
                <defs>
                  <marker id="ah1-${uid}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L8,3 z" fill="${c1}"/>
                  </marker>
                  <marker id="ah2-${uid}" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L8,3 z" fill="${c2}"/>
                  </marker>
                </defs>
                <!-- left fraction -->
                <text x="45" y="24" text-anchor="middle" fill="${c1}" font-size="18" font-weight="800">${n1}</text>
                <line x1="22" y1="30" x2="68" y2="30" stroke="${c1}" stroke-width="2.5"/>
                <text x="45" y="52" text-anchor="middle" fill="${c1}" font-size="18" font-weight="800">${d1}</text>
                <!-- right fraction -->
                <text x="175" y="24" text-anchor="middle" fill="${c2}" font-size="18" font-weight="800">${n2}</text>
                <line x1="152" y1="30" x2="198" y2="30" stroke="${c2}" stroke-width="2.5"/>
                <text x="175" y="52" text-anchor="middle" fill="${c2}" font-size="18" font-weight="800">${d2}</text>
                <!-- blue arrow: n1 (top-left) → d2 (bottom-right) -->
                <line x1="62" y1="22" x2="148" y2="50" stroke="${c1}" stroke-width="2" stroke-dasharray="5,3" marker-end="url(#ah1-${uid})"/>
                <!-- orange arrow: n2 (top-right) → d1 (bottom-left) -->
                <line x1="158" y1="22" x2="72" y2="50" stroke="${c2}" stroke-width="2" stroke-dasharray="5,3" marker-end="url(#ah2-${uid})"/>
                <!-- product labels -->
                <text x="30" y="80" text-anchor="middle" fill="${c1}" font-size="13" font-weight="800">${n1}×${d2}=${cross1}</text>
                <text x="190" y="80" text-anchor="middle" fill="${c2}" font-size="13" font-weight="800">${n2}×${d1}=${cross2}</text>
              </svg>
              <div style="text-align:center;color:#6b7280;font-size:11px;margin-top:2px">
                numerator × the <em>other</em> denominator
              </div>
            </div>
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Step 2 — Compare &amp; conclude</div>
              <div class="sol-modal-step-math" style="justify-content:center;gap:10px">
                <strong style="color:${biggerIsLeft ? '#4ade80' : c1};font-size:24px">${cross1}</strong>
                <span style="color:#aaa;font-size:22px">${rel}</span>
                <strong style="color:${biggerIsLeft ? c2 : '#4ade80'};font-size:24px">${cross2}</strong>
              </div>
              <div style="text-align:center;margin-top:12px">
                <span style="color:#9ca3af;font-size:13px">∴ the bigger fraction is</span><br>
                <span style="display:inline-flex;align-items:center;gap:8px;margin-top:6px">
                  ${smFrac(bigN, bigD, '#4ade80')}
                  <span style="color:#4ade80;font-size:26px">✓</span>
                </span>
              </div>
            </div>`;
      content.innerHTML = html;
      modal.classList.remove('hidden');
      nextBtn.onclick = () => { modal.classList.add('hidden'); onNext(); };
      return;
    }

    const { n1, d1, n2, d2, lcd, resN, op } = sd;
    const c1 = '#60a5fa', c2 = '#fb923c';
    const sym  = op === 'add' ? '+' : '−';
    const word = op === 'add' ? 'add' : 'subtract';
    // Scaling numerator and denominator by the same integer preserves the
    // value. Keep the unreduced LCD result visible until the simplification step.
    const f1 = lcd / d1, f2 = lcd / d2;
    const conv1 = n1 * f1, conv2 = n2 * f2;
    const [sN, sD] = simplifyFrac(resN, lcd);
    const needSimplify = sN !== resN || sD !== lcd;

    let html = `
          <div class="sol-modal-problem">
            ${smFrac(n1,d1,c1)}
            <span style="color:#aaa">${sym}</span>
            ${smFrac(n2,d2,c2)}
            <span style="color:#aaa">=&nbsp;?</span>
          </div>
          <div class="sol-modal-divider"></div>
          <div class="sol-modal-step">
            <div class="sol-modal-step-lbl">Step 1 — LCD</div>
            <div class="sol-modal-step-math">
              LCD of <span style="color:${c1}">${d1}</span> &amp; <span style="color:${c2}">${d2}</span>
              &nbsp;=&nbsp;<span style="color:#4ade80;font-size:22px">${lcd}</span>
            </div>
            ${buildSmLcdLadder(d1, d2, lcd, c1, c2)}
          </div>
          <div class="sol-modal-divider"></div>
          <div class="sol-modal-step">
            <div class="sol-modal-step-lbl">Step 2 — convert both fractions</div>
            <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:6px">
              ${buildConvertArrowSVG(n1,d1,f1,conv1,lcd,c1,'ca1')}
              <span style="color:#fff;font-size:20px;font-weight:800">${sym}</span>
              ${buildConvertArrowSVG(n2,d2,f2,conv2,lcd,c2,'ca2')}
            </div>
          </div>
          <div class="sol-modal-divider"></div>
          <div class="sol-modal-step">
            <div class="sol-modal-step-lbl">Step 3 — ${word}</div>
            <div class="sol-modal-step-math">
              ${smFrac(conv1,lcd,c1)}
              <span style="color:#aaa">${sym}</span>
              ${smFrac(conv2,lcd,c2)}
              <span style="color:#aaa">=</span>
              ${smFrac(resN,lcd,needSimplify?'#facc15':'#4ade80')}
              ${needSimplify?'':'<span style="color:#4ade80;font-size:20px">✓</span>'}
            </div>
          </div>`;

    if (reduction) {
      const factor = gcd(...String(reduction).split('/').map(Number));
      html = `<p class="sol-modal-step-math">Your answer ${escapeHtml(reduction)} is equivalent to ${sN}/${sD}.
        For simplest form, divide both the numerator and denominator by ${factor}.</p>` + html;
    }

    if (needSimplify) {
      html += `
          <div class="sol-modal-divider"></div>
          <div class="sol-modal-step">
            <div class="sol-modal-step-lbl">Step 4 — simplify</div>
            <div style="display:flex;justify-content:center;align-items:center;margin-top:6px">
              ${buildSimplifyArrowSVG(resN,lcd,sN,sD,gcd(resN,lcd))}
            </div>
            <div style="display:flex;justify-content:center;margin-top:4px">
              ${smFrac(sN,sD,'#4ade80')}
              <span style="color:#4ade80;font-size:20px;margin-left:6px">✓</span>
            </div>
          </div>`;
    }

    const typedWork = workingPadInputEl?.value.trim();
    if (typedWork) {
      html += `
            <div class="sol-modal-divider"></div>
            <div class="sol-modal-step">
              <div class="sol-modal-step-lbl">Your working</div>
              <div class="sol-modal-step-math" style="white-space:pre-wrap;font-family:ui-monospace,Menlo,Consolas,monospace;line-height:1.5;color:#d1d5db;">${escapeHtml(typedWork)}</div>
            </div>`;
    }
    content.innerHTML = html;
    modal.classList.remove('hidden');
    nextBtn.onclick = () => { modal.classList.add('hidden'); onNext(); };
  }

  return {
    smFrac, smPieSVGStr, buildConvertArrowSVG, buildSimplifyArrowSVG,
    buildSmLcdLadder, showChalkboardModal
  };
}
