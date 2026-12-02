// Pavadokšnės orai – PWA. Duomenys: data/*.json (renka GitHub Actions iš api.meteo.lt).
{
  const $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = v => typeof v === 'number' && isFinite(v);
  const f = v => ok(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',') : '–';
  const f1 = v => ok(v) ? v.toFixed(1).replace('.', ',') : '–';
  const DIRS = ['Š','ŠŠR','ŠR','RŠR','R','RPR','PR','PPR','P','PPV','PV','VPV','V','VŠV','ŠV','ŠŠV'];
  const DIRL = { Š:'šiaurės', ŠŠR:'šiaurės šiaurės rytų', ŠR:'šiaurės rytų', RŠR:'rytų šiaurės rytų', R:'rytų', RPR:'rytų pietryčių', PR:'pietryčių', PPR:'pietų pietryčių', P:'pietų', PPV:'pietų pietvakarių', PV:'pietvakarių', VPV:'vakarų pietvakarių', V:'vakarų', VŠV:'vakarų šiaurės vakarų', ŠV:'šiaurės vakarų', ŠŠV:'šiaurės šiaurės vakarų' };
  const sec = d => Math.round(((d % 360) + 360) % 360 / 22.5) % 16, dirName = d => ok(d) ? DIRS[sec(d)] : '–';
  const hm = t => { const m = Math.round(t * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const MONTHS = ['sausio','vasario','kovo','balandžio','gegužės','birželio','liepos','rugpjūčio','rugsėjo','spalio','lapkričio','gruodžio'];
  const ltDate = ymd => { const [y, m, d] = ymd.split('-').map(Number); return `${y} m. ${MONTHS[m - 1]} ${d} d.`; };

  let day = null, data = [], N = 0, FULL = { a: -0.5, b: 23.5 }, view = { ...FULL }, fs = -1;
  const MIN = 1.5;
  const isFull = () => view.a <= FULL.a + 1e-6 && view.b >= FULL.b - 1e-6;
  const stepFor = (span, narrow) => { const st = span > 16 ? 3 : span > 8 ? 2 : 1; return narrow ? st * 2 : st; };
  const xAxis = (X, H, B, narrow) => { let g = ''; const st = stepFor(view.b - view.a, narrow);
    for (let i = Math.max(0, Math.ceil(view.a)); i <= Math.min(N - 1, Math.floor(view.b)); i++) if (i % st === 0) g += `<text x="${X(i)}" y="${H - B + 22}" text-anchor="middle" font-size="13" fill="var(--mute)">${esc(data[i].t)}</text>`; return g; };
  const qAxis = (X, T, H, B, narrow, PW) => {
    const span = view.b - view.a, px = PW / (span * 4), need = narrow ? 46 : 52;
    const lab = [1, 2, 4, 8, 12].find(k => px * k >= need) || 12;
    let g = ''; const y0 = H - B;
    for (let q = Math.ceil(Math.max(0, view.a) * 4); q <= Math.floor(Math.min(N - 1, view.b) * 4); q++) {
      const t = q / 4, x = X(t), major = q % lab === 0, hour = q % 4 === 0;
      const base = parseInt(data[Math.floor(t)].t, 10) + (t % 1);
      g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${y0}" stroke="var(--line)" stroke-width="1" opacity="${hour ? 0.9 : 0.45}" ${hour ? '' : 'stroke-dasharray="2 4"'}/>`;
      g += `<line x1="${x}" x2="${x}" y1="${y0}" y2="${y0 + (major ? 7 : 4)}" stroke="var(--mute)" stroke-width="1"/>`;
      if (major) g += `<text x="${x}" y="${y0 + 22}" text-anchor="middle" font-size="13" font-weight="${hour ? 600 : 400}" fill="var(--mute)">${hm(base)}</text>`;
    }
    return g; };
  const fcBand = (X, T, H, B, L, R, W) => { if (fs < 0) return ''; const x0 = Math.max(L, X(fs - 0.5)); return x0 < W - R ? `<rect x="${x0}" y="${T}" width="${W - R - x0}" height="${H - T - B}" fill="var(--fc)"/><text x="${W - R - 6}" y="${T + 16}" text-anchor="end" font-size="13" fill="var(--mute)">prognozė</text>` : ''; };
  // Linijos iš eilės einančių reikšmių (null nutraukia liniją)
  const runs = (k, pick) => { const out = []; let cur = [];
    data.forEach((d, i) => { if (pick(d, i) && ok(d[k])) cur.push(i); else { if (cur.length) out.push(cur); cur = []; } });
    if (cur.length) out.push(cur); return out; };
  const polys = (k, X, y, col, sw, extra) => {
    const meas = runs(k, d => d.src === 'm'), fc = runs(k, (d, i) => d.src === 'f' || (i === fs - 1 && d.src === 'm'));
    const one = (r, dash) => `<polyline points="${r.map(i => `${X(i)},${y(data[i][k])}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${sw}" ${extra || ''} ${dash ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    return meas.map(r => one(r, 0)).join('') + fc.map(r => one(r, 1)).join(''); };

  // ---------- Temperatūra ----------
  const s = $('chart');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if (!W || !N) return; const narrow = W < 520;
    const L = narrow ? 40 : 52, R = narrow ? 14 : 26, T = 24, B = 40;
    const X = i => L + (i - view.a) / (view.b - view.a) * (W - L - R);
    let v = data.filter((d, i) => i >= Math.floor(view.a) && i <= Math.ceil(view.b)).flatMap(d => [d.temp, d.feels]).filter(ok);
    if (!v.length) v = [0];
    const lo = Math.floor(Math.min(...v) - 0.5), hi = Math.ceil(Math.max(...v) + 0.5), gs = hi - lo > 12 ? 4 : hi - lo > 6 ? 2 : hi - lo > 3 ? 1 : 0.5;
    const y = t => T + (hi - t) / (hi - lo) * (H - T - B);
    let g = `<defs><clipPath id="cpT"><rect x="${L}" y="${T - 14}" width="${W - L - R}" height="${H - T - B + 28}"/></clipPath></defs>`;
    g += fcBand(X, T, H, B, L, R, W);
    for (let t = Math.ceil(lo / gs) * gs; t <= hi; t += gs) {
      g += `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)" stroke-width="1"/>`;
      g += `<text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${gs < 1 ? f(t) : f(t).replace(',0', '')}°</text>`; }
    g += `<g clip-path="url(#cpT)">` + polys('feels', X, y, 'var(--blue)', 3) + polys('temp', X, y, 'var(--red)', 3);
    const mark = (i, k, c, dy) => `<circle cx="${X(i)}" cy="${y(data[i][k])}" r="${dy ? 5 : 3.5}" fill="var(--card)" stroke="${c}" stroke-width="2.5"><title>${esc(data[i].t)}: ${f(data[i][k])} °C</title></circle>` + (dy ? `<text x="${X(i)}" y="${y(data[i][k]) + dy}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${f(data[i][k])}</text>` : '');
    const all = view.b - view.a <= (narrow ? 6 : 10), ext = extremes();
    data.forEach((d, i) => { if (i < view.a || i > view.b) return;
      if (ok(d.temp)) g += mark(i, 'temp', 'var(--red)', all || i === ext.tmin || i === ext.tmax ? -12 : 0);
      if (ok(d.feels)) g += mark(i, 'feels', 'var(--blue)', all || i === ext.fmin ? 22 : 0); });
    g += `</g>` + (isFull() ? xAxis(X, H, B, narrow) : qAxis(X, T, H, B, narrow, W - L - R));
    s.innerHTML = g;
  };

  // ---------- Debesuotumas ir krituliai ----------
  const c = $('clouds');
  const drawC = () => {
    const W = c.clientWidth, H = c.clientHeight; if (!W || !N) return; const narrow = W < 520;
    const L = narrow ? 48 : 52, R = narrow ? 36 : 52, T = 24, B = 40;
    const X = i => L + (i - view.a) / (view.b - view.a) * (W - L - R), bw = (W - L - R) / (view.b - view.a);
    const pmax = Math.max(1, Math.ceil(Math.max(0, ...data.map(d => d.precip).filter(ok))));
    const y = v => T + (100 - v) / 100 * (H - T - B), yp = v => T + (1 - v / pmax) * (H - T - B);
    let g = `<defs><clipPath id="cpC"><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/></clipPath></defs>`;
    g += fcBand(X, T, H, B, L, R, W);
    for (let v = 0; v <= 100; v += 25) {
      g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/>`;
      if (!narrow || v % 50 === 0) {
        g += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${v}%</text>`;
        g += `<text x="${W - R + 8}" y="${y(v) + 4}" font-size="13" fill="var(--blue)">${(pmax * v / 100).toFixed(2).replace('.', ',').replace(/0$/, '')}</text>`; } }
    g += `<text x="${W - R + 8}" y="${T - 8}" font-size="13" fill="var(--blue)">mm</text><g clip-path="url(#cpC)">`;
    const big = bw > 34;
    data.forEach((d, i) => {
      const x0 = X(i) - bw / 2;
      if (ok(d.cloud)) {
        g += `<rect x="${x0 + bw * 0.15}" y="${y(d.cloud)}" width="${bw * 0.7}" height="${d.cloud / 100 * (H - T - B)}" rx="3" fill="var(--cloud)" opacity="${d.src === 'f' ? 0.6 : 1}"><title>${esc(d.t)}: ${d.cloud} %, ${f1(d.precip)} mm</title></rect>`;
        if (big || (!narrow && d.cloud === 0)) g += `<text x="${X(i)}" y="${y(d.cloud) - 6}" text-anchor="middle" font-size="12" fill="var(--mute)">${d.cloud}${big ? ' %' : ''}</text>`; }
      if (ok(d.precip)) {
        g += `<rect x="${x0 + bw * 0.3}" y="${yp(d.precip) - 2}" width="${bw * 0.4}" height="${Math.max(yp(0) - yp(d.precip), 2)}" fill="var(--blue)"/>`;
        if (d.precip > 0 && (big || !narrow)) g += `<text x="${X(i)}" y="${yp(d.precip) - 6}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--blue)">${f1(d.precip)}</text>`; }
    });
    g += `</g>` + xAxis(X, H, B, narrow);
    c.innerHTML = g;
  };

  // ---------- Vėjas ----------
  const w = $('wind');
  const arrow = (x, y, deg, sz, col) => `<g transform="translate(${x},${y}) rotate(${deg + 180})"><path d="M0 ${-sz} L${sz * 0.62} ${sz * 0.75} L0 ${sz * 0.38} L${-sz * 0.62} ${sz * 0.75} Z" fill="${col}"/></g>`;
  const drawW = () => {
    const W = w.clientWidth, H = w.clientHeight; if (!W || !N) return; const narrow = W < 520;
    const L = narrow ? 40 : 52, R = narrow ? 14 : 26, T = 44, B = 40;
    const X = i => L + (i - view.a) / (view.b - view.a) * (W - L - R), bw = (W - L - R) / (view.b - view.a);
    const hi = Math.max(8, Math.ceil(Math.max(0, ...data.flatMap(d => [d.ws, d.wg]).filter(ok)) / 2) * 2), y = v => T + (hi - v) / hi * (H - T - B);
    let g = `<defs><clipPath id="cpW"><rect x="${L}" y="0" width="${W - L - R}" height="${H}"/></clipPath></defs>`;
    g += fcBand(X, T, H, B, L, R, W);
    for (let v = 0; v <= hi; v += hi > 12 ? 4 : 2) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${v}</text>`;
    g += `<text x="${L - 8}" y="${T - 24}" text-anchor="end" font-size="13" fill="var(--mute)">m/s</text><g clip-path="url(#cpW)">`;
    g += polys('wg', X, y, 'var(--teal)', 2, 'opacity=".55" stroke-dasharray="5 5"').replace(/stroke-dasharray="6 5"/g, '') + polys('ws', X, y, 'var(--teal)', 3);
    const every = bw < 22 ? (bw < 12 ? 3 : 2) : 1, big = bw > 40;
    data.forEach((d, i) => {
      if (ok(d.ws)) g += `<circle cx="${X(i)}" cy="${y(d.ws)}" r="3.5" fill="var(--card)" stroke="var(--teal)" stroke-width="2"><title>${esc(d.t)}: ${f1(d.ws)} m/s, gūsiai ${f1(d.wg)} m/s, ${dirName(d.wd)}${ok(d.wd) ? ` (${d.wd}°)` : ''}</title></circle>`;
      if (i % every === 0 && ok(d.wd)) { g += arrow(X(i), T - 24, d.wd, big ? 11 : 8, d.src === 'f' ? 'var(--mute)' : 'var(--ink)');
        if (big) g += `<text x="${X(i)}" y="${T - 4}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--mute)">${dirName(d.wd)}</text>`; }
      if (big && ok(d.ws)) g += `<text x="${X(i)}" y="${y(d.ws) + 18}" text-anchor="middle" font-size="12" fill="var(--ink)">${f1(d.ws)}</text>`;
    });
    g += `</g>` + xAxis(X, H, B, narrow);
    w.innerHTML = g;
  };

  const drawRose = () => {
    const cnt = Array(16).fill(0), sp = Array(16).fill(0);
    data.forEach(d => { if (ok(d.wd)) { const k = sec(d.wd); cnt[k]++; sp[k] += ok(d.ws) ? d.ws : 0; } });
    const mx = Math.max(...cnt), top = cnt.indexOf(mx);
    let g = '';
    [0.25, 0.5, 0.75, 1].forEach(r => g += `<circle r="${r * 76}" fill="none" stroke="var(--line)"/>`);
    if (mx) cnt.forEach((n, k) => { if (!n) return; const a0 = (k * 22.5 - 10) * Math.PI / 180, a1 = (k * 22.5 + 10) * Math.PI / 180, r = n / mx * 76;
      g += `<path d="M0 0 L${Math.sin(a0) * r} ${-Math.cos(a0) * r} A${r} ${r} 0 0 1 ${Math.sin(a1) * r} ${-Math.cos(a1) * r} Z" fill="var(--teal)" opacity="${k === top ? 1 : .55}"><title>${DIRS[k]}: ${n} val., vid. ${f1(sp[k] / n)} m/s</title></path>`;
      const am = k * 22.5 * Math.PI / 180; g += `<text x="${Math.sin(am) * (r + 12)}" y="${-Math.cos(am) * (r + 12) + 4}" text-anchor="middle" font-size="11" fill="var(--mute)" style="paint-order:stroke;stroke:var(--card);stroke-width:3px">${n}</text>`; });
    g += `<circle r="3" fill="var(--ink)"/>`;
    ['Š', 'R', 'P', 'V'].forEach((t, k) => { const a = k * Math.PI / 2; g += `<text x="${Math.sin(a) * 106}" y="${-Math.cos(a) * 106 + 6}" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">${t}</text>`; });
    $('rose').innerHTML = g;
    return { cnt, mx, top };
  };

  // ---------- Santraukos ----------
  const idxOf = (k, cmp) => { let best = -1; data.forEach((d, i) => { if (ok(d[k]) && (best < 0 || cmp(d[k], data[best][k]))) best = i; }); return best; };
  const extremes = () => ({ tmin: idxOf('temp', (a, b) => a < b), tmax: idxOf('temp', (a, b) => a > b), fmin: idxOf('feels', (a, b) => a < b) });

  const renderText = () => {
    const ext = extremes(), m = data.filter(d => d.src === 'm'), fc = data.filter(d => d.src === 'f');
    const psum = data.map(d => d.precip).filter(ok).reduce((a, b) => a + b, 0);
    const clouds = data.map(d => d.cloud).filter(ok), cavg = clouds.length ? Math.round(clouds.reduce((a, b) => a + b, 0) / clouds.length) : null;
    const tmax = ext.tmax >= 0 ? data[ext.tmax].temp : null;
    const word = !ok(tmax) ? 'orai' : tmax < 0 ? 'šalta' : tmax < 10 ? 'vėsu' : tmax < 22 ? 'šilta' : 'karšta';
    const today = window.__idx && day.date === window.__idx.latest;
    const future = !m.length && fc.length && window.__idx && day.date > window.__idx.latest;
    $('title').textContent = !ok(tmax) ? 'Pavadokšnės orai' : future ? `Rytoj Pavadokšnėje bus ${word}${psum > 0 ? ', galimi nedideli krituliai' : ' ir sausa'}`.replace('nedideli', psum >= 5 ? 'gausūs' : 'nedideli') : `Pavadokšnėje ${word} ir ${psum > 0 ? 'su krituliais' : 'sausa'}`;
    const parts = [`${ltDate(day.date)}, Lietuvos laiku.`];
    if (m.length && fc.length) parts.push(`${m[0].t}–${m[m.length - 1].t} matavimai, ${fc[0].t}–${fc[fc.length - 1].t} prognozė.`);
    else if (m.length) parts.push('Visi duomenys – matavimai.');
    else if (fc.length) parts.push('Visi duomenys – prognozė.');
    parts.push(psum > 0 ? (future ? `Numatoma kritulių ${f1(psum)} mm.` : `Kritulių per parą ${f1(psum)} mm.`) : 'Kritulių nefiksuota' + (fc.length ? ' ir nenumatoma.' : '.'));
    $('lead').textContent = parts.join(' ');
    const k = (cls, val, lab) => `<div class="kpi ${cls}"><b>${val}</b><span>${esc(lab)}</span></div>`;
    $('kpis').innerHTML =
      (ext.tmin >= 0 ? k('b', `${f(data[ext.tmin].temp)} °C`, `${data[ext.tmin].t}, šalčiausia`) : '') +
      (ext.tmax >= 0 ? k('r', `${f(data[ext.tmax].temp)} °C`, `${data[ext.tmax].t}, šilčiausia`) : '') +
      (ext.fmin >= 0 ? k('b', `${f(data[ext.fmin].feels)} °C`, `${data[ext.fmin].t}, šalčiausia jutiminė`) : '') +
      k('', `${f1(psum)} mm`, 'kritulių suma') +
      (cavg !== null ? k('', `${cavg} %`, 'vidutinis debesuotumas per parą') : '');
    $('plead').textContent = psum > 0 ? `Kritulių per parą: ${f1(psum)} mm.` : 'Kritulių per parą nefiksuota' + (fc.length ? ' ir nenumatoma: kiekvieną valandą 0,0 mm.' : '.');

    const rose = drawRose();
    const ws = m.map(d => d.ws).filter(ok), wg = m.filter(d => ok(d.wg));
    if (rose.mx && !m.length) {
      const fws = fc.map(d => d.ws).filter(ok), fwg = fc.map(d => d.wg).filter(ok), avg = fws.reduce((a, b) => a + b, 0) / (fws.length || 1);
      const strength = avg < 3.5 ? 'silpnas' : avg < 8 ? 'vidutinio stiprumo' : 'stiprus';
      const md = arr => { const sx = arr.reduce((a, d) => a + Math.sin(d.wd * Math.PI / 180), 0), cx = arr.reduce((a, d) => a + Math.cos(d.wd * Math.PI / 180), 0); return DIRS[sec((Math.atan2(sx, cx) * 180 / Math.PI + 360) % 360)]; };
      const wd = fc.filter(d => ok(d.wd)), h1 = md(wd.slice(0, wd.length >> 1)), h2 = md(wd.slice(wd.length >> 1));
      const rng = fws.length ? (Math.min(...fws) === Math.max(...fws) ? f1(fws[0]) : `${f1(Math.min(...fws))}–${f1(Math.max(...fws))}`).replace(/,0/g, '') : '';
      $('wlead').textContent = `Prognozuojamas ${strength} vėjas, dažniausiai ${DIRL[DIRS[rose.top]]} (${DIRS[rose.top]}) – ${rose.mx} val. iš ${wd.length}. ` +
        (h1 !== h2 ? `Pirmoje paros pusėje pūs iš ${DIRL[h1]} (${h1}), antroje – iš ${DIRL[h2]} (${h2}). ` : '') +
        `Greitis ${rng} m/s${fwg.length ? `, gūsiai iki ${f1(Math.max(...fwg)).replace(',0', '')} m/s` : ''}.`;
    } else if (rose.mx) {
      const gm = wg.length ? Math.max(...wg.map(d => d.wg)) : null, gh = wg.filter(d => d.wg === gm).map(d => d.t).join(' ir ');
      const avg = ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : null;
      const strength = ok(avg) ? (avg < 3.5 ? 'silpnas' : avg < 8 ? 'vidutinio stiprumo' : 'stiprus') : '';
      const txt = [`Per parą vyravo ${strength} ${DIRL[DIRS[rose.top]]} (${DIRS[rose.top]}) vėjas: iš šios krypties pūtė ${rose.mx} val. iš ${data.filter(d => ok(d.wd)).length}.`];
      if (ok(avg)) txt.push(`Išmatuotas vidutinis greitis ${f1(avg)} m/s${ok(gm) ? `, stipriausi gūsiai ${f1(gm)} m/s (${gh})` : ''}.`);
      const fw = fc.filter(d => ok(d.wd));
      if (fw.length) { const sx = fw.reduce((a, d) => a + Math.sin(d.wd * Math.PI / 180), 0), cx = fw.reduce((a, d) => a + Math.cos(d.wd * Math.PI / 180), 0);
        const md = (Math.atan2(sx, cx) * 180 / Math.PI + 360) % 360, fws = fw.map(d => d.ws).filter(ok), fwg = fw.map(d => d.wg).filter(ok);
        txt.push(`${fc[0].t}–${fc[fc.length - 1].t} prognozuojamas ${DIRL[DIRS[sec(md)]]} (${DIRS[sec(md)]}) vėjas${fws.length ? `, ${Math.min(...fws) === Math.max(...fws) ? f1(fws[0]).replace(',0', '') : `${f1(Math.min(...fws)).replace(',0', '')}–${f1(Math.max(...fws)).replace(',0', '')}`} m/s` : ''}${fwg.length ? `, gūsiai iki ${f1(Math.max(...fwg)).replace(',0', '')} m/s` : ''}.`); }
      $('wlead').textContent = txt.join(' ');
    } else $('wlead').textContent = 'Vėjo duomenų šiai dienai nėra.';

    $('rows').innerHTML = data.map(d => `<tr class="${d.src === 'f' ? 'fc' : ''}"><td>${esc(d.t)}</td><td>${f(d.temp)}</td><td>${f(d.feels)}</td><td>${f1(d.precip)}</td><td>${ok(d.cloud) ? d.cloud : '–'}</td><td>${f1(d.ws)}</td><td>${f1(d.wg)}</td><td>${dirName(d.wd)}${ok(d.wd) ? ` (${d.wd}°)` : ''}</td><td class="tag">${d.src === 'm' ? 'matavimas' : d.src === 'f' ? 'prognozė' : 'nėra duomenų'}</td></tr>`).join('');

    const S = day.sources || {}, P = day.place || {};
    $('srcT').textContent = `Oro temperatūra ir krituliai (matavimai): ${S.temperature?.name || ''}, apie ${S.temperature?.km ?? '?'} km nuo kaimo.`;
    $('srcX').textContent = `Jutiminė temperatūra, debesuotumas ir vėjas (matavimai): ${S.extra?.name || ''}, apie ${S.extra?.km ?? '?'} km. ${S.temperature?.name || ''} šių dydžių nematuoja. Vėjo kryptis nurodo, iš kur pučia vėjas.`;
    const fcc = day.forecastCreatedUtc ? new Date(day.forecastCreatedUtc.replace(' ', 'T') + 'Z') : null;
    $('srcF').textContent = `Valandos be matavimų: LHMT prognozė vietovei ${S.forecast?.name || ''} (apie ${S.forecast?.km ?? '?'} km)` + (fcc ? `, sudaryta ${fcc.toLocaleString('lt-LT', { timeZone: 'Europe/Vilnius', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : '.');
    $('srcP').textContent = `${P.name || 'Pavadokšnė'}: ${P.area || ''}, ${ok(P.lat) ? P.lat.toFixed(3).replace('.', ',') : ''}° š. pl., ${ok(P.lon) ? P.lon.toFixed(3).replace('.', ',') : ''}° r. ilg.`;
    const gen = new Date(day.generatedAt);
    $('srcU').textContent = `Duomenys atnaujinti ${gen.toLocaleString('lt-LT', { timeZone: 'Europe/Vilnius', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}.`;
    return today;
  };

  const redraw = () => { draw(); drawC(); drawW();
    const r4 = t => Math.round(t * 4) / 4;
    $('zinfo').textContent = isFull() || !N ? 'Visa para' : `${hm(parseInt(data[Math.max(0, Math.ceil(view.a))].t, 10) + (r4(Math.max(0, view.a)) - Math.max(0, Math.ceil(view.a))))}–${hm(parseInt(data[Math.min(N - 1, Math.floor(view.b))].t, 10) + (r4(Math.min(N - 1, view.b)) - Math.min(N - 1, Math.floor(view.b))))}`; };
  for (const el of [s, c, w]) new ResizeObserver(redraw).observe(el);

  // ---------- Mastelis ----------
  const setView = (a, b) => { const span = Math.max(MIN, Math.min(b - a, FULL.b - FULL.a));
    a = Math.max(FULL.a, Math.min(a, FULL.b - span)); view = { a, b: a + span }; redraw(); };
  const zoomAt = (frac, k) => { const span = view.b - view.a, ns = span * k, at = view.a + frac * span; setView(at - frac * ns, at - frac * ns + ns); };
  const plotFrac = (el, ev) => { const r = el.getBoundingClientRect(), W = r.width, narrow = W < 520;
    const L = el === c ? (narrow ? 48 : 52) : (narrow ? 40 : 52), R = el === c ? (narrow ? 36 : 52) : (narrow ? 14 : 26);
    return Math.min(1, Math.max(0, (ev.clientX - r.left - L) / (W - L - R))); };
  for (const el of [s, c, w]) {
    el.style.cursor = 'grab'; el.style.touchAction = 'pan-y';
    el.addEventListener('wheel', ev => { ev.preventDefault(); zoomAt(plotFrac(el, ev), ev.deltaY < 0 ? 0.8 : 1.25); }, { passive: false });
    let drag = null;
    el.addEventListener('pointerdown', ev => { if (ev.pointerType === 'touch') return; drag = { x: ev.clientX, a: view.a, b: view.b, w: el.getBoundingClientRect().width }; el.setPointerCapture(ev.pointerId); el.style.cursor = 'grabbing'; });
    el.addEventListener('pointermove', ev => { if (!drag) return; const d = (ev.clientX - drag.x) / drag.w * (drag.b - drag.a) * 1.15; setView(drag.a - d, drag.b - d); });
    const up = () => { drag = null; el.style.cursor = 'grab'; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('dblclick', () => setView(FULL.a, FULL.b));
  }
  $('zin').addEventListener('click', () => zoomAt(0.5, 0.7));
  $('zout').addEventListener('click', () => zoomAt(0.5, 1 / 0.7));
  $('zreset').addEventListener('click', () => setView(FULL.a, FULL.b));

  // ---------- Duomenų įkėlimas ----------
  const status = (msg, warn) => { $('status').textContent = msg; $('status').classList.toggle('warn', !!warn); };
  const getJSON = async url => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); };

  async function load(date, keepView) {
    $('refresh').disabled = true;
    try {
      try { window.__idx = await getJSON('data/index.json'); } catch { window.__idx = window.__idx || null; }
      const sel = $('day'), dates = window.__idx?.dates || [];
      const want = date || sel.value || window.__idx?.latest;
      sel.innerHTML = dates.map(d => `<option value="${esc(d)}">${esc(d === window.__idx.latest ? `Šiandien (${d})` : d > window.__idx.latest ? `Rytoj (${d}) – prognozė` : d)}</option>`).join('') || '<option value="">Šiandien</option>';
      day = await getJSON(want && want !== window.__idx?.latest ? `data/${encodeURIComponent(want)}.json` : 'data/latest.json');
      sel.value = day.date;
      data = day.hours || []; N = data.length; FULL = { a: -0.5, b: N - 0.5 }; fs = data.findIndex(d => d.src === 'f');
      if (!keepView) view = { ...FULL };
      renderText(); redraw();
      const age = (Date.now() - Date.parse(day.generatedAt)) / 60000;
      if (!navigator.onLine) status('Neprisijungta – rodomi paskutiniai išsaugoti duomenys.', true);
      else if (day.date === window.__idx?.latest && age > 150) status(`Duomenys neatnaujinti ${Math.round(age / 60)} val. – gal sustojo automatinis atnaujinimas.`, true);
      else status('');
    } catch (e) {
      status(navigator.onLine ? 'Nepavyko įkelti duomenų. Bandykite vėliau.' : 'Neprisijungta, o išsaugotų duomenų šiai dienai nėra.', true);
    } finally { $('refresh').disabled = false; }
  }
  $('day').addEventListener('change', ev => load(ev.target.value));
  $('refresh').addEventListener('click', () => load($('day').value, true));
  window.addEventListener('online', () => load($('day').value, true));
  window.addEventListener('offline', () => status('Neprisijungta – rodomi paskutiniai išsaugoti duomenys.', true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && day && day.date === window.__idx?.latest && Date.now() - Date.parse(day.generatedAt) > 20 * 60000) load(day.date, true); });
  setInterval(() => { if (document.visibilityState === 'visible' && day && day.date === window.__idx?.latest) load(day.date, true); }, 15 * 60000);
  load();

  // ---------- PWA ----------
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; $('install').hidden = true; });
  window.addEventListener('appinstalled', () => { $('install').hidden = true; });
}
