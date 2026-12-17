/* Where party money lives. 2024 Westminster constituencies on a plain MapLibre base map (OpenFreeMap Positron), coloured by
 * donations to UK parties from companies, unions and other organisations per year (2024 prices), by the constituency of the
 * donor's published postcode, 2001 to 2026. The public view uses constituency totals. Dr Tristan Hotham, Independent researcher, 2026. MIT licence. */
(function () {
  'use strict';
  const STYLE = 'https://tiles.openfreemap.org/styles/positron';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const small = matchMedia('(max-width:800px)').matches;
  const SEQ = ['#F3E6C4', '#E8C27E', '#D08A3E', '#A9512A', '#6B2A1A', '#2E120B'];
  const money = v => v >= 1e6 ? '£' + (v / 1e6).toFixed(1) + 'm' : v >= 1e3 ? '£' + Math.round(v / 1e3).toLocaleString('en-GB') + 'k' : '£' + Math.round(v).toLocaleString('en-GB');
  let map = null, G = null, S = null, P = 'All', T = 'All';
  document.getElementById('theme').addEventListener('click', () => { const r = document.documentElement, d = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = d ? 'light' : 'dark'; });
  const ct = document.getElementById('cartouche'); const fold = f => { ct.classList.toggle('folded', f); document.getElementById('ctToggle').setAttribute('aria-expanded', !f); };
  if (small) fold(true);
  document.getElementById('ctToggle').addEventListener('click', () => fold(!ct.classList.contains('folded')));
  document.getElementById('ctFold').addEventListener('click', () => fold(true));

  function value(code) {
    const s = S.seats[code]; if (!s) return 0;
    let v = 0;
    s.m.forEach((row, i) => { if (P !== 'All' && S.parties[i] !== P) return; row.forEach((x, j) => { if (T === 'All' || S.types[j] === T) v += x; }); });
    return v;
  }
  function recolour() {
    G.features.forEach(f => { const v = value(f.properties.code); f.properties.v = v; f.properties.lv = v > 0 ? Math.log10(Math.max(v, 1000)) : 0; f.properties.has = v > 0 ? 1 : 0; });
    map.getSource('s').setData(G);
    const t = (P === 'All' ? 'All parties' : P) + ', ' + (T === 'All' ? 'all organisations' : T.toLowerCase());
    document.getElementById('keyTitle').textContent = t;
  }
  function popup(code, ll) {
    const s = S.seats[code], inf = S.info[code];
    let h = `<b class="t">${esc(inf.n)}</b><div class="nt">${esc(inf.r)}</div>`;
    if (!s) h += '<p>No company, union or other organisation with an address here gave to a party in the register, 2001 to 2026.</p>';
    else {
      const tot = s.m.flat().reduce((a, b) => a + b, 0);
      h += `<table><tr><td>All organisations</td><td><b>${money(tot)}</b> a year</td></tr>`;
      if (P !== 'All' || T !== 'All') h += `<tr><td>This choice</td><td><b>${money(value(code))}</b> a year</td></tr>`;
      h += `<tr><td>Donations</td><td>${s.d.toLocaleString('en-GB')} from ${s.o.toLocaleString('en-GB')} organisations</td></tr></table>`;
      const byP = S.parties.map((p, i) => [p, s.m[i].reduce((a, b) => a + b, 0)]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]);
      h += '<div class="bars">' + byP.map(a => `<span style="width:${100 * a[1] / tot}%;background:${S.pcol[a[0]]}" title="${esc(a[0])}"></span>`).join('') + '</div>';
      h += '<table>' + byP.slice(0, 4).map(a => `<tr><td><span style="display:inline-block;width:9px;height:9px;background:${S.pcol[a[0]]}"></span> ${esc(a[0])}</td><td>${Math.round(100 * a[1] / tot)}%</td></tr>`).join('') + '</table>';
    }
    h += '<p class="nt">Per year over 2001 to 2026 by the donor\'s address of record (a head office or registered office). Individuals are not included. Source: Electoral Commission register of donations (OGL v3.0).</p>';
    // on phones, move the seat into the lower part of the map so the popup opens below the search and selectors
    if (small) map.easeTo({ center: ll, offset: [0, Math.round(map.getContainer().clientHeight * 0.28)], duration: 400 });
    new maplibregl.Popup({ maxWidth: '340px', anchor: small ? 'bottom' : undefined }).setLngLat(ll).setHTML(h).addTo(map);
  }
  function centroid(f) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best = null, ba = -1;
    polys.forEach(p => { const r = p[0]; let a = 0; for (let i = 1; i < r.length; i++) a += Math.abs((r[i][0] - r[i - 1][0]) * (r[i][1] + r[i - 1][1])); if (a > ba) { ba = a; best = r; } });
    let xs = 0, ys = 0; best.forEach(c => { xs += c[0]; ys += c[1]; });
    return [xs / best.length, ys / best.length];
  }
  function bounds(f) {
    let b = [180, 90, -180, -90];
    (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(p => p[0].forEach(c => { b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; }));
    return [[b[0], b[1]], [b[2], b[3]]];
  }
  function setup() {
    G.features.forEach((f, i) => { f.id = i; });
    map.addSource('s', { type: 'geojson', data: G });
    const lbl = map.getStyle().layers.find(l => l.type === 'symbol');
    const cv = document.createElement('canvas'); cv.width = cv.height = 12; const cx = cv.getContext('2d');
    cx.fillStyle = 'rgba(255,255,255,0.8)'; cx.fillRect(0, 0, 12, 12); cx.strokeStyle = '#B9AE96'; cx.lineWidth = 1.2;
    cx.beginPath(); cx.moveTo(0, 12); cx.lineTo(12, 0); cx.moveTo(-6, 6); cx.lineTo(6, -6); cx.moveTo(6, 18); cx.lineTo(18, 6); cx.stroke();
    map.addImage('hatch', { width: 12, height: 12, data: cx.getImageData(0, 0, 12, 12).data });
    map.addLayer({ id: 'none', type: 'fill', source: 's', filter: ['==', ['get', 'has'], 0], paint: { 'fill-pattern': 'hatch' } }, lbl && lbl.id);
    map.addLayer({ id: 'seats', type: 'fill', source: 's', filter: ['==', ['get', 'has'], 1], paint: {
      'fill-color': ['interpolate', ['linear'], ['get', 'lv'], 3, SEQ[0], 4, SEQ[1], 5, SEQ[2], 6, SEQ[3], 6.6, SEQ[4], 7, SEQ[5]],
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.97, 0.85] } }, lbl && lbl.id);
    map.addLayer({ id: 'lines', type: 'line', source: 's', paint: { 'line-color': '#8C7B5A', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.2, 9, 1.2], 'line-opacity': 0.8 } }, lbl && lbl.id);
    map.addLayer({ id: 'sel', type: 'line', source: 's', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#2B2119', 'line-width': 2.5 } });
    const fl = { type: 'FeatureCollection', features: S.flows.map(f => ({ type: 'Feature', properties: { code: f[0], v: f[5] }, geometry: { type: 'LineString', coordinates: [[f[1], f[2]], [(f[1] + f[3]) / 2 + (f[4] - f[2]) * 0.15, (f[2] + f[4]) / 2 - (f[3] - f[1]) * 0.15], [f[3], f[4]]] } })) };
    map.addSource('f', { type: 'geojson', data: fl });
    map.addLayer({ id: 'flows', type: 'line', source: 'f', layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': '#4B3F72', 'line-opacity': 0.75, 'line-width': ['interpolate', ['linear'], ['get', 'v'], 50000, 1.2, 1500000, 6] } });
    let hov = null;
    ['seats', 'none'].forEach(id => {
      map.on('click', id, e => { const f = e.features[0]; map.setFilter('sel', ['==', ['get', 'code'], f.properties.code]); popup(f.properties.code, e.lngLat); });
      map.on('mousemove', id, e => { map.getCanvas().style.cursor = 'pointer'; if (hov !== null) map.setFeatureState({ source: 's', id: hov }, { hover: false }); hov = e.features[0].id; map.setFeatureState({ source: 's', id: hov }, { hover: true }); });
      map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; if (hov !== null) map.setFeatureState({ source: 's', id: hov }, { hover: false }); hov = null; });
    });
    const tog = (box, ids) => document.getElementById(box).addEventListener('change', e => ids.forEach(id => map.setLayoutProperty(id, 'visibility', e.target.checked ? 'visible' : 'none')));
    tog('lyS', ['seats']); tog('lyN', ['none']); tog('lyO', ['lines']); tog('lyF', ['flows']);
    tog('lyL', map.getStyle().layers.filter(l => l.type === 'symbol').map(l => l.id));
    const sp = document.getElementById('selP'), st = document.getElementById('selT');
    sp.innerHTML = ['All'].concat(S.parties).map(p => `<option value="${esc(p)}">${p === 'All' ? 'All parties' : p === 'Other' ? 'Other parties' : esc(p)}</option>`).join('');
    st.innerHTML = ['All'].concat(S.types).map(t => `<option value="${esc(t)}">${t === 'All' ? 'All organisations' : esc(t)}</option>`).join('');
    sp.addEventListener('change', () => { P = sp.value; recolour(); });
    st.addEventListener('change', () => { T = st.value; recolour(); });
    // search: constituencies and named companies and unions
    const idx = [];
    G.features.forEach(f => idx.push({ k: norm(S.info[f.properties.code].n), t: S.info[f.properties.code].n, sub: 'constituency', f }));
    const q = document.getElementById('q'), sug = document.getElementById('sug');
    let hits = [], cur = -1;
    function go(h) {
      sug.style.display = 'none'; q.value = h.t; map.fitBounds(bounds(h.f), { padding: small ? 30 : 80, maxZoom: 11 });
      map.setFilter('sel', ['==', ['get', 'code'], h.f.properties.code]);
      map.once('moveend', () => popup(h.f.properties.code, centroid(h.f)));
    }
    q.addEventListener('input', () => {
      const v = norm(q.value.trim()); cur = -1;
      if (v.length < 2) { sug.style.display = 'none'; return; }
      const seen = new Set();
      hits = idx.filter(x => x.k.includes(v)).sort((a, b) => (b.k.startsWith(v) - a.k.startsWith(v)) || a.k.length - b.k.length).filter(x => { const k = x.t + x.sub; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
      sug.innerHTML = hits.map((h, i) => `<li role="option" data-i="${i}">${esc(h.t)} <span>${esc(h.sub)}</span></li>`).join('') || '<li>No match</li>';
      sug.style.display = 'block';
    });
    sug.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) go(hits[+li.dataset.i]); });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(hits.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); sug.querySelectorAll('li').forEach((l, i) => l.setAttribute('aria-selected', i === cur)); }
      if (e.key === 'Enter' && hits.length) go(hits[Math.max(cur, 0)]);
      if (e.key === 'Escape') sug.style.display = 'none';
    });
    document.getElementById('keyBar').style.background = `linear-gradient(90deg,${SEQ.join(',')})`;
    recolour();
  }
  const lb = document.getElementById('lyrBtn'), lp = document.getElementById('lp');
  lb.addEventListener('click', () => { const o = !lp.classList.contains('open'); lp.classList.toggle('open', o); lb.setAttribute('aria-expanded', o); });
  Promise.all([fetch('data/seats_map.geojson').then(r => r.json()), fetch('data/site.json').then(r => r.json())]).then(([g, s]) => {
    G = g; S = s;
    map = new maplibregl.Map({ container: 'map', style: STYLE, bounds: [[-8.7, 49.8], [1.9, 59.4]], fitBoundsOptions: { padding: small ? 10 : 30 }, attributionControl: { compact: true }, minZoom: 3.5, maxZoom: 14 });
    window.__map = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('load', () => { document.getElementById('nojs').style.display = 'none'; setup(); });
  }).catch(() => { document.getElementById('nojs').textContent = 'The map data could not be loaded.'; });
})();
