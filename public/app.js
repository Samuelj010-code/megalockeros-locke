(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GROUPS = ['Alpha', 'Beta', 'Gamma', 'Omega'];
  const GROUP_COLORS = { Alpha: '#10b981', Beta: '#3b82f6', Gamma: '#a855f7', Omega: '#f59e0b' };
  const COLORS = ['#10b981', '#3b82f6', '#a855f7', '#f59e0b', '#ff6b8b', '#4cc9f0', '#ff9f68', '#b8e063'];

  let S = { version: 0, players: [], lockes: [], captures: [], deaths: [], matches: [] };
  let me = null;
  let seenDeaths = null;
  try { me = localStorage.getItem('me'); } catch {}

  async function api(method, url, body) {
    const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(j.error || 'Error', true); throw new Error(j.error); }
    await refresh();
    return j;
  }
  async function refresh() {
    try {
      const r = await fetch('/api/state?v=' + S.version, { cache: 'no-store' });
      const j = await r.json();
      if (j.same) return;
      const prev = S;
      S = j;
      if (seenDeaths && S.deaths.length) {
        const fresh = S.deaths.filter((d) => !seenDeaths.has(d.id) && d.playerId !== me);
        if (fresh[0]) toast('✝ ' + (pl(fresh[0].playerId)?.name || '?') + ' ha perdido a ' + fresh[0].species);
      }
      seenDeaths = new Set(S.deaths.map((d) => d.id));
      render(prev);
    } catch {}
  }
  setInterval(refresh, 4000);

  const pl = (id) => S.players.find((p) => p.id === id);
  const dot = (p) => `<span class="dot" style="background:${esc(p?.color || '#888')}"></span>`;
  const chip = (p) => (p ? `${dot(p)}${esc(p.name)}` : '<i>(borrado)</i>');

  let tt;
  function toast(msg, err) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(tt); tt = setTimeout(() => (t.className = 'toast'), 3200);
  }

  const dlg = $('#dlg'), form = $('#dlgForm');
  function openDlg(html, onSubmit) {
    form.innerHTML = html;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const sub = e.submitter;
      if (sub && sub.value === 'cancel') return dlg.close();
      try { if ((await onSubmit(new FormData(form), sub)) !== false) dlg.close(); } catch {}
    };
    form.querySelectorAll('[data-act]').forEach((b) => (b.onclick = async () => { try { if ((await onSubmit(null, { value: b.dataset.act })) !== false) dlg.close(); } catch {} }));
    form.querySelectorAll('[data-close]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); dlg.close(); }));
    dlg.showModal();
    const f = form.querySelector('input:not([type=radio]):not([type=hidden]),textarea,select'); f && f.focus();
  }
  const playerOptions = (sel) => GROUPS.map((g) => {
    const list = S.players.filter((p) => (p.group || 'Alpha') === g);
    if (!list.length) return '';
    return `<optgroup label="Grupo ${g}">${list.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>`;
  }).join('');
  const cancelBtn = '<button class="btn ghost" data-close type="button">Cancelar</button>';

  function needPlayer() {
    if (me && pl(me)) return true;
    toast('Primero elige tu perfil en "Entrar"', true);
    openMe();
    return false;
  }
  function openMe() {
    const cur = pl(me);
    openDlg(`
      <h3>${cur ? 'Tu perfil' : '¿Quién eres?'}</h3>
      <p class="count">Selecciona tu nombre de la lista o crea un jugador nuevo.</p>
      ${S.players.length ? `<label>Jugadores del server (${S.players.length})</label><div class="plist" style="max-height:220px;overflow:auto">${S.players.map((p) => `
        <div><span>${chip(p)} <small class="mono" style="opacity:.7">[${esc(p.group || 'Alpha')}]</small></span><span>
          <button type="button" class="btn small ${p.id === me ? 'primary' : 'ghost'}" data-act="pick:${p.id}">Soy yo</button>
          <button type="button" class="btn small ghost danger" data-act="del:${p.id}" title="Borrar jugador">✕</button></span></div>`).join('')}</div>` : ''}
      <label for="pn">Nuevo jugador</label>
      <div class="row">
        <input id="pn" name="name" maxlength="32" placeholder="Nombre">
        <select name="group">${GROUPS.map((g) => `<option value="${g}">Grupo ${g}</option>`).join('')}</select>
      </div>
      <label>Color</label>
      <div class="colors">${COLORS.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${i === S.players.length % COLORS.length ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div>
      <div class="actions">${cancelBtn}<button class="btn primary" value="new">Crear y entrar</button></div>`,
    async (fd, sub) => {
      const v = sub?.value || '';
      if (v.startsWith('pick:')) { setMe(v.slice(5)); return; }
      if (v.startsWith('del:')) {
        const p = pl(v.slice(4));
        if (!confirm(`¿Borrar a ${p.name}? Se borran también sus capturas, muertos y combates.`)) return false;
        await api('DELETE', '/players/' + p.id);
        if (me === p.id) setMe(null);
        openMe(); return false;
      }
      const name = (fd.get('name') || '').trim();
      if (!name) { toast('Escribe un nombre', true); return false; }
      const p = await api('POST', '/players', { name, group: fd.get('group'), color: fd.get('color') });
      setMe(p.id);
    });
  }
  function setMe(id) { me = id; try { id ? localStorage.setItem('me', id) : localStorage.removeItem('me'); } catch {} render(); }
  $('#meBtn').onclick = openMe;

  function render() {
    const cur = pl(me);
    $('#meBtn').innerHTML = cur ? `${dot(cur)}${esc(cur.name)}` : 'Entrar';
    renderHome(); renderLocke(); renderCaptures(); renderGraves(); renderLeague();
  }
  function renderLocke() {
    $('#lockeBox').innerHTML = S.lockes.map((l) => `
      <div class="locke">
        <article class="locke-main">
          <small>Locke · ${esc(l.region)}</small>
          <h3>${esc(l.name)}</h3>
          <dl class="facts">
            <dt>Juego</dt><dd>${esc(l.game)}</dd>
            <dt>Estado</dt><dd><span class="pill-s">${esc(l.status)}</span></dd>
            <dt>Participantes</dt><dd>${S.players.length} jugadores en 4 grupos (Alpha, Beta, Gamma, Omega)</dd>
          </dl>
        </article>
        <div class="card">
          <h3>Reglas</h3>
          <div class="rules">${esc(l.rules) || 'Sin reglas todavía.'}</div>
          <div class="rules-actions"><button class="btn small ghost" data-edit-locke="${l.id}">Editar reglas</button></div>
        </div>
      </div>`).join('');
    document.querySelectorAll('[data-edit-locke]').forEach((b) => (b.onclick = () => {
      const l = S.lockes.find((x) => x.id === b.dataset.editLocke);
      openDlg(`<h3>${esc(l.name)}</h3>
        <label>Estado</label>
        <div class="seg">${['En curso', 'Pausado', 'Terminado'].map((s) => `<label><input type="radio" name="status" value="${s}" ${l.status === s ? 'checked' : ''}><span>${s}</span></label>`).join('')}</div>
        <label for="ru">Reglas</label><textarea id="ru" name="rules" rows="8">${esc(l.rules)}</textarea>
        <div class="actions">${cancelBtn}<button class="btn primary">Guardar</button></div>`,
      async (fd) => { await api('PUT', '/lockes/' + l.id, { rules: fd.get('rules'), status: fd.get('status') }); });
    }));
  }

  // ---- Capturas ----
  const capKey = (route, pid) => S.captures.find((c) => c.route === route && c.playerId === pid);
  function allZones() {
    const known = new Set(window.ROUTES.flatMap((z) => z.items));
    const extra = [...new Set(S.captures.map((c) => c.route).filter((r) => !known.has(r)))];
    return extra.length ? [...window.ROUTES, { zone: 'Zonas personalizadas', items: extra }] : window.ROUTES;
  }
  function routeMeta(name) {
    const n = name.toLowerCase();
    const num = n.match(/ruta\s*(\d+)/i);
    if (num) return { icon: num[1], type: 'RUTA', clr: '#00e5b4' };
    if (n.includes('cueva') || n.includes('túnel') || n.includes('montaña') || n.includes('monte') || n.includes('mina') || n.includes('gruta')) return { icon: '⛰️', type: 'CUEVA / MONTE', clr: '#a855f7' };
    if (n.includes('ciudad') || n.includes('pueblo') || n.includes('villa')) return { icon: '🏙️', type: 'ZONA URBANA', clr: '#f59e0b' };
    if (n.includes('bosque') || n.includes('arboleda') || n.includes('jardín') || n.includes('santuario')) return { icon: '🌿', type: 'NATURALEZA', clr: '#10b981' };
    if (n.includes('mar') || n.includes('bahía') || n.includes('río') || n.includes('lago') || n.includes('playa') || n.includes('puente')) return { icon: '🌊', type: 'COSTA / AGUA', clr: '#3b82f6' };
    return { icon: '✦', type: 'PRIMER ENCUENTRO', clr: '#00e5b4' };
  }

  function renderCaptures() {
    const q = $('#routeFilter').value.trim().toLowerCase();
    const zones = allZones();
    let globalIdx = 0;

    const out = zones.map((z, zi) => {
      const items = z.items.filter((r) => !q || r.toLowerCase().includes(q) || z.zone.toLowerCase().includes(q));
      if (!items.length) return '';

      const doneCount = z.items.filter((r) => me ? capKey(r, me) : S.captures.some((c) => c.route === r)).length;
      const dots = z.items.map((r) => {
        const has = me ? capKey(r, me) : S.captures.some((c) => c.route === r);
        return `<span class="zdot ${has ? 'on' : ''}"></span>`;
      }).join('');

      const cards = items.map((r) => {
        globalIdx++;
        const numStr = String(globalIdx).padStart(2, '0');
        const meta = routeMeta(r);
        const myCap = me ? capKey(r, me) : null;
        const allInRoute = S.captures.filter((c) => c.route === r);

        let stClass = '';
        let badgeHtml = `<span class="rc-tag" style="color:${meta.clr}">${meta.type}</span>`;

        if (myCap) {
          if (myCap.status === 'failed') {
            stClass = 'is-fail';
            badgeHtml = `<span class="rc-res fail">✕ Falló</span>`;
          } else if (myCap.status === 'dupe') {
            stClass = 'is-dupe';
            badgeHtml = `<span class="rc-res dupe">↻ Repetido</span>`;
          } else {
            stClass = myCap.alive ? 'is-cap' : 'is-dead';
            badgeHtml = `<span class="rc-res ${myCap.alive ? 'ok' : 'dead'}">${myCap.alive ? '●' : '💀'} ${esc(myCap.species)}${myCap.nick ? ` “${esc(myCap.nick)}”` : ''}</span>`;
          }
        }

        return `<div class="rcard ${stClass}" data-open-route="${esc(r)}" tabindex="0" role="button">
          <div class="rc-top">
            <span class="rc-num">N.º ${numStr}</span>
            ${allInRoute.length ? `<button type="button" class="rc-who" data-who-route="${esc(r)}" title="Ver capturas del server">👥 ${allInRoute.length}</button>` : ''}
          </div>
          <div class="rc-ico" style="--ic:${meta.clr}">${meta.icon}</div>
          <b class="rc-name">${esc(r)}</b>
          ${badgeHtml}
        </div>`;
      }).join('');

      return `<section class="zblock">
        <header class="zhead">
          <div>
            <span class="mono" style="color:var(--gold)">ZONA ${zi + 1} DE ${zones.length}</span>
            <h3>${esc(z.zone)}</h3>
            <div class="zprog">
              <span class="zpill">${doneCount} / ${z.items.length}</span>
              <div class="zdots">${dots}</div>
            </div>
          </div>
          <div class="zart" aria-hidden="true"></div>
        </header>
        <div class="rgrid">${cards}</div>
      </section>`;
    }).join('');

    $('#capGrid').innerHTML = out || '<div class="empty-msg">Ninguna ruta coincide con tu búsqueda.</div>';

    document.querySelectorAll('[data-open-route]').forEach((el) => {
      el.onclick = (e) => {
        if (e.target.closest('[data-who-route]')) return;
        openCapture(el.dataset.openRoute, me);
      };
    });

    document.querySelectorAll('[data-who-route]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const r = btn.dataset.whoRoute;
        const list = S.captures.filter((c) => c.route === r);
        openDlg(`
          <h3>${esc(r)}</h3>
          <p class="count">${list.length} registro${list.length === 1 ? '' : 's'} en el servidor</p>
          <div class="plist" style="max-height:280px;overflow:auto">
            ${list.map((c) => {
              const p = pl(c.playerId);
              const txt = c.status === 'failed' ? 'Falló' : c.status === 'dupe' ? 'Repetido' : `${esc(c.species)}${c.nick ? ` (“${esc(c.nick)}”)` : ''} ${c.alive ? '' : '💀'}`;
              return `<div><span>${chip(p)}</span><b>${txt}</b></div>`;
            }).join('')}
          </div>
          <div class="actions">
            <button type="button" class="btn primary" data-act="reg">Registrar mi encuentro</button>
            ${cancelBtn}
          </div>`,
        async (_, sub) => {
          if (sub?.value === 'reg') setTimeout(() => openCapture(r, me), 50);
        });
      };
    });
  }
  $('#routeFilter').oninput = renderCaptures;

  function openCapture(route, pid, custom) {
    if (!needPlayer()) return;
    const c = route ? capKey(route, pid || me) : null;
    const cur = pid || me;
    openDlg(`
      <h3>${custom ? 'Zona personalizada' : 'Registrar captura'}</h3>
      ${custom ? '<label for="cr">Nombre de la zona</label><input id="cr" name="route" maxlength="80" required>' : `<p class="count">${esc(route)}</p><input type="hidden" name="route" value="${esc(route)}">`}
      <label for="cp">Jugador</label><select id="cp" name="playerId">${playerOptions(cur)}</select>
      <label>Resultado</label>
      <div class="seg">${[['captured', 'Capturado'], ['failed', 'Falló'], ['dupe', 'Repetido']].map(([v, t]) => `<label><input type="radio" name="status" value="${v}" ${(c?.status || 'captured') === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <div class="row"><div><label for="cs">Pokémon</label><input id="cs" name="species" maxlength="40" value="${esc(c?.species)}" placeholder="Ej: Zorua"></div>
      <div><label for="cn">Mote</label><input id="cn" name="nick" maxlength="24" value="${esc(c?.nick)}"></div></div>
      <label for="cl">Nivel</label><input id="cl" name="level" type="number" min="1" max="100" value="${c?.level || ''}">
      <div class="actions">
        ${c ? `<button class="btn ghost danger" value="del" type="submit">Borrar</button>` : ''}
        ${c && c.status === 'captured' && c.alive ? '<button class="btn ghost" value="dead" type="submit">☠ Murió</button>' : ''}
        ${cancelBtn}<button class="btn primary" value="save">Guardar</button>
      </div>`,
    async (fd, sub) => {
      if (sub?.value === 'del') { await api('DELETE', '/captures/' + c.id); return; }
      const payload = { route: fd.get('route'), playerId: fd.get('playerId'), status: fd.get('status'), species: fd.get('species'), nick: fd.get('nick'), level: fd.get('level') };
      const saved = await api('POST', '/captures', payload);
      if (sub?.value === 'dead') { setTimeout(() => openDeath(saved), 50); return; }
      toast('Captura guardada');
    });
  }
  $('#addRoute').onclick = () => openCapture(null, null, true);

  // ---- Muertos ----
  function openDeath(cap) {
    if (!needPlayer()) return;
    openDlg(`
      <h3>✝ Subir un muerto</h3><p class="count">Le aparecerá a todo el server.</p>
      <label for="dp">Jugador</label><select id="dp" name="playerId">${playerOptions(cap?.playerId || me)}</select>
      <div class="row"><div><label for="ds">Pokémon</label><input id="ds" name="species" maxlength="40" required value="${esc(cap?.species)}"></div>
      <div><label for="dn">Mote</label><input id="dn" name="nick" maxlength="24" value="${esc(cap?.nick)}"></div></div>
      <div class="row"><div><label for="dl">Nivel</label><input id="dl" name="level" type="number" min="1" max="100" value="${cap?.level || ''}"></div>
      <div><label for="dr">Ruta / lugar</label><input id="dr" name="route" maxlength="80" list="routeList" value="${esc(cap?.route)}"></div></div>
      <datalist id="routeList">${allZones().flatMap((z) => z.items).map((r) => `<option value="${esc(r)}">`).join('')}</datalist>
      <label for="dc">¿Cómo murió?</label><input id="dc" name="cause" maxlength="240" placeholder="Crítico en el último turno…">
      <div class="actions">${cancelBtn}<button class="btn primary">Publicar</button></div>`,
    async (fd) => {
      const species = (fd.get('species') || '').trim();
      if (!species) { toast('Falta el Pokémon', true); return false; }
      const route = (fd.get('route') || '').trim();
      const pid = fd.get('playerId');
      const linked = cap?.id || S.captures.find((c) => c.playerId === pid && c.alive && c.status === 'captured' && c.species.toLowerCase() === species.toLowerCase() && (!route || c.route === route))?.id;
      await api('POST', '/deaths', { playerId: pid, species, nick: fd.get('nick'), level: fd.get('level'), route, cause: fd.get('cause'), captureId: linked });
      toast('Descanse en paz, ' + species);
      if (document.documentElement.dataset.view === 'guia') location.hash = '#/guia/muertos';
    });
  }
  $('#addDeath').onclick = () => openDeath();

  function renderGraves() {
    $('#deathCount').textContent = S.deaths.length ? `${S.deaths.length} caído${S.deaths.length === 1 ? '' : 's'}` : '';
    if (!S.deaths.length) { $('#graves').innerHTML = '<div class="empty-msg" style="grid-column:1/-1">Todavía no ha muerto nadie. Qué raro.</div>'; return; }
    const now = Date.now();
    $('#graves').innerHTML = S.deaths.map((d) => {
      const p = pl(d.playerId);
      const date = new Date(d.ts).toLocaleDateString('es', { day: 'numeric', month: 'short' });
      return `<article class="grave ${now - d.ts < 60000 ? 'fresh' : ''}">
        <button class="x" data-del-death="${d.id}" title="Eliminar (se revive)" aria-label="Eliminar">✕</button>
        <h4>${esc(d.species)}</h4>
        ${d.nick ? `<div class="nick">“${esc(d.nick)}”</div>` : ''}
        <div class="meta">${d.level ? 'Nv. ' + d.level : ''}${d.level && d.route ? ' · ' : ''}${esc(d.route)}</div>
        ${d.cause ? `<p class="cause">“${esc(d.cause)}”</p>` : ''}
        <span class="by">${chip(p)}</span>
        <div class="meta">${date}</div>
      </article>`;
    }).join('');
    document.querySelectorAll('[data-del-death]').forEach((b) => (b.onclick = async () => {
      if (confirm('¿Eliminar este registro? Si estaba ligado a una captura, vuelve a estar vivo.')) await api('DELETE', '/deaths/' + b.dataset.delDeath);
    }));
  }

  // ---- Liga (4 Tablas por Grupo) ----
  function standings(groupFilter) {
    const list = groupFilter ? S.players.filter((p) => (p.group || 'Alpha') === groupFilter) : S.players;
    const t = Object.fromEntries(list.map((p) => [p.id, { p, pj: 0, g: 0, d: 0, pts: 0, form: [] }]));
    S.matches.filter((m) => m.winner).sort((a, b) => a.ts - b.ts).forEach((m) => {
      [m.a, m.b].forEach((id) => {
        const r = t[id]; if (!r) return;
        const won = m.winner === id;
        r.pj++; won ? (r.g++, (r.pts += 3)) : r.d++;
        r.form.push(won ? 'W' : 'L');
      });
    });
    return Object.values(t).sort((a, b) => b.pts - a.pts || (b.g - b.d) - (a.g - a.d) || b.g - a.g || a.p.name.localeCompare(b.p.name));
  }
  function renderLeague() {
    let grid = $('#groupsGrid');
    if (!grid) {
      const sec = $('#g-clasificacion');
      if (!sec) return;
      grid = document.createElement('div');
      grid.id = 'groupsGrid';
      grid.className = 'groups-grid';
      sec.appendChild(grid);
    }

    grid.innerHTML = GROUPS.map((g) => {
      const rows = standings(g);
      return `<div class="card group-card" style="border-top:3px solid ${GROUP_COLORS[g]}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h3 style="margin:0;font-size:20px;font-weight:900">Grupo ${g}</h3>
          <span class="mono" style="color:${GROUP_COLORS[g]}">${rows.length} JUGADORES</span>
        </div>
        <div class="tbl-wrap" style="border:0">
          <table class="league">
            <thead><tr><th>#</th><th style="text-align:left">Jugador</th><th>PJ</th><th>G</th><th>P</th><th>Pts</th><th>Forma</th></tr></thead>
            <tbody>${rows.map((r, i) => `<tr>
              <td><b>${i + 1}</b></td>
              <td class="nm">${chip(r.p)}</td>
              <td>${r.pj}</td><td>${r.g}</td><td>${r.d}</td>
              <td class="pts">${r.pts}</td>
              <td><span class="form">${r.form.slice(-5).map((f) => `<i class="${f}">${f === 'W' ? 'G' : 'P'}</i>`).join('') || '—'}</span></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
    }).join('');

    const byRound = {};
    [...S.matches].sort((a, b) => (a.round || 999) - (b.round || 999) || a.ts - b.ts).forEach((m) => ((byRound[m.round || 0] ||= []).push(m)));
    const keys = Object.keys(byRound).sort((a, b) => (a || 999) - (b || 999));
    if ($('#fixtures')) {
      $('#fixtures').innerHTML = keys.length ? keys.map((k) => `<div class="round"><h4>${k === '0' ? 'Amistosos' : 'Jornada ' + k}</h4>${byRound[k].map((m) => {
        const a = pl(m.a), b = pl(m.b);
        const cls = (id) => (m.winner ? (m.winner === id ? 'win' : 'lose') : '');
        return `<div class="fx"><button class="t ${cls(m.a)}" data-win="${m.id}:${m.a}" title="Marcar victoria">${chip(a)}</button>
          <span class="vs">${m.winner ? 'vs' : '<span class="pending">pendiente</span>'}</span>
          <button class="t ${cls(m.b)}" data-win="${m.id}:${m.b}" title="Marcar victoria">${chip(b)}</button>
          <button class="x" data-del-match="${m.id}" title="Borrar" aria-label="Borrar combate">✕</button></div>`;
      }).join('')}</div>`).join('') : '<div class="empty-msg">Sin combates. Registra uno o genera el calendario por grupos.</div>';
    }
    document.querySelectorAll('[data-win]').forEach((b) => (b.onclick = () => { const [id, w] = b.dataset.win.split(':'); const m = S.matches.find((x) => x.id === id); api('PATCH', '/matches/' + id, { winner: m.winner === w ? null : w }); }));
    document.querySelectorAll('[data-del-match]').forEach((b) => (b.onclick = () => confirm('¿Borrar este combate?') && api('DELETE', '/matches/' + b.dataset.delMatch)));
  }
  $('#addMatch').onclick = () => {
    if (S.players.length < 2) return toast('Hacen falta al menos 2 jugadores', true);
    openDlg(`
      <h3>Registrar combate</h3><p class="count">No hay empates: siempre gana uno (+3 pts).</p>
      <div class="row"><div><label for="ma">Jugador A</label><select id="ma" name="a">${playerOptions(me)}</select></div>
      <div><label for="mb">Jugador B</label><select id="mb" name="b">${playerOptions(S.players.find((p) => p.id !== me)?.id)}</select></div></div>
      <label>Ganador</label>
      <div class="seg"><label><input type="radio" name="w" value="a" checked><span>Gana A</span></label><label><input type="radio" name="w" value="b"><span>Gana B</span></label></div>
      <div class="actions">${cancelBtn}<button class="btn primary">Guardar</button></div>`,
    async (fd) => {
      const a = fd.get('a'), b = fd.get('b');
      if (a === b) { toast('Elige dos jugadores distintos', true); return false; }
      await api('POST', '/matches', { a, b, winner: fd.get('w') === 'a' ? a : b });
      toast('Combate registrado');
    });
  };
  $('#genCal').onclick = () => {
    openDlg(`<h3>Generar calendario por grupos</h3><p class="count">Crea los enfrentamientos dentro de cada grupo (Alpha, Beta, Gamma y Omega).</p>
      <div class="seg"><label><input type="radio" name="d" value="1" checked><span>Solo ida</span></label><label><input type="radio" name="d" value="2"><span>Ida y vuelta</span></label></div>
      <div class="actions">${cancelBtn}<button class="btn primary">Generar</button></div>`,
    async (fd) => { const r = await api('POST', '/matches/generate', { double: fd.get('d') === '2' }); toast(`${r.added} combates creados`); });
  };
  $('#clearCal').onclick = () => { if (S.matches.length && confirm('¿Borrar TODOS los combates y reiniciar las 4 tablas?')) api('DELETE', '/matches'); };

  // ---------- Inicio ----------
  const CFG = window.CFG || {};
  const lockeName = () => S.lockes[0]?.name || 'Super N';
  function zoneStats() {
    return allZones().map((z) => {
      const done = z.items.filter((r) => S.captures.some((c) => c.route === r)).length;
      return { name: z.zone, done, total: z.items.length };
    });
  }
  function renderHome() {
    const zs = zoneStats();
    let now = 0; zs.forEach((z, i) => { if (z.done > 0) now = i; });
    if (zs[now] && zs[now].done === zs[now].total && now < zs.length - 1) now++;
    const caps = S.captures.filter((c) => c.status === 'captured');
    const alive = caps.filter((c) => c.alive);
    const totalR = zs.reduce((a, z) => a + z.total, 0), doneR = zs.reduce((a, z) => a + z.done, 0);
    const lk = lockeName(), zone = zs[now]?.name || '';
    if ($('#nextName')) $('#nextName').textContent = `${lk} · ${zone}`;
    if ($('#nextSub')) $('#nextSub').textContent = `${S.lockes[0]?.game || 'Pokémon Negro 2'} · EN VIVO`;
    if ($('#s2Title')) $('#s2Title').textContent = `Progreso por zonas · ${zone}`;
    if ($('#s2Lead')) $('#s2Lead').textContent = `${S.players.length} jugadores en 4 grupos, ${caps.length} capturas y ${S.deaths.length} caído${S.deaths.length === 1 ? '' : 's'}. Registra tus encuentros y compite en tiempo real.`;
    if ($('#s2Bar')) $('#s2Bar').style.width = Math.round((doneR / Math.max(1, totalR)) * 100) + '%';
    if ($('#tiles')) $('#tiles').innerHTML = zs.map((z, i) => `<a class="tile ${z.done === z.total ? 'done' : i === now ? 'now' : z.done ? '' : 'later'}" href="#/guia/capturas"><b>${esc(z.name)}</b><small>${z.done}/${z.total} rutas</small></a>`).join('');
    const lead = standings()[0];
    if ($('#packBack')) $('#packBack').innerHTML = `<span class="mono">ESTADO GLOBAL</span><h4>${esc(lk)}</h4>
      <ul><li><span>Jugadores</span><b>${S.players.length}</b></li><li><span>Capturas</span><b>${caps.length}</b></li><li><span>Vivos</span><b>${alive.length}</b></li><li><span>Caídos</span><b>${S.deaths.length}</b></li></ul>
      <span class="lead">${lead && lead.pj ? '🏆 Líder: ' + esc(lead.p.name) + ' (' + lead.p.group + ') · ' + lead.pts + ' pts' : '4 Grupos activos: Alpha, Beta, Gamma y Omega'}</span>`;
  }
  if ($('#homeDeath')) $('#homeDeath').onclick = () => openDeath();

  // ---------- Equipos ----------
  function renderTeams() {
    if (!S.players.length) { $('#teams').innerHTML = '<div class="empty-msg">Aún no hay jugadores.</div>'; return; }
    $('#teams').className = 'teams-acc';
    $('#teams').innerHTML = S.players.map((p, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const mine = S.captures.filter((c) => c.playerId === p.id && c.status === 'captured');
      const alive = mine.filter((c) => c.alive), dead = mine.filter((c) => !c.alive);
      const li = (c, d) => `<li class="${d ? 'd' : ''}"><span>${esc(c.species)}${c.nick ? ` <small>“${esc(c.nick)}”</small>` : ''}</span><small>${esc(c.route)}</small></li>`;
      return `<details class="tacc" style="--c:${esc(p.color)}">
        <summary>
          <span class="tacc-num">${num}</span>
          <span class="tacc-dot"></span>
          <b class="tacc-name">${esc(p.name)}</b>
          <span class="tacc-grp">${esc(p.group || 'Alpha')}</span>
          <span class="tacc-stat">${alive.length} vivos · ${dead.length} caídos</span>
          <span class="tacc-ico">▾</span>
        </summary>
        <div class="tacc-body">
          ${mine.length ? `<ul>${alive.map((c) => li(c)).join('')}${dead.map((c) => li(c, 1)).join('')}</ul>` : '<div class="none">Sin capturas registradas todavía.</div>'}
        </div>
      </details>`;
    }).join('');
  }


  // ---------- Ruleta, marquesina, subnav ----------
  // ---------- Marquesina y subnav ----------
  const SECS = [
    ['normas', 'Normas'],
    ['levelcap', 'Level Cap'],
    ['participantes', 'Participantes'],
    ['capturas', 'Capturas'],
    ['muertos', 'Muertos'],
    ['clasificacion', 'Clasificación'],
    ['calendario', 'Calendario']
  ];

  (function buildGuide() {
    if ($('#wheel')) {
      const C = 300, r0 = 62, r1 = 262, n = SECS.length, step = 360 / n;
      const pt = (r, a) => [C + r * Math.sin((a * Math.PI) / 180), C - r * Math.cos((a * Math.PI) / 180)];
      const fills = ['#10b981', '#059669', '#3b82f6', '#2563eb', '#0d9488', '#1d4ed8', '#0ea5e9'];
      const slices = SECS.map(([id, label], i) => {
        const a0 = i * step + 1.2, a1 = (i + 1) * step - 1.2, mid = i * step + step / 2;
        const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
        const rot = mid - 90, flip = Math.cos((rot * Math.PI) / 180) < 0;
        return `<g class="slice" tabindex="0" role="link" aria-label="${label}" data-sec="${id}">
          <path d="M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z" fill="${fills[i % fills.length]}" stroke="#060911" stroke-width="5" stroke-linejoin="round"/>
          <g transform="translate(${C} ${C}) rotate(${flip ? rot + 180 : rot})"><text x="${flip ? -(r0 + r1) / 2 : (r0 + r1) / 2}" text-anchor="middle" dominant-baseline="central">${label.toUpperCase()}</text></g></g>`;
      }).join('');
      const ticks = Array.from({ length: 36 }, (_, i) => { const [a, b] = pt(283, i * 10), [c, d] = pt(293, i * 10); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#00e5b4" stroke-opacity=".6" stroke-width="2"/>`; }).join('');
      $('#wheel').innerHTML = `<svg viewBox="0 0 600 600" role="navigation" aria-label="Secciones de la guía">
        <circle cx="300" cy="300" r="296" fill="#11192c"/><circle cx="300" cy="300" r="276" fill="#060911"/>${ticks}${slices}
        <circle cx="300" cy="300" r="52" fill="#11192c"/><circle cx="300" cy="300" r="9" fill="#00e5b4"/></svg>`;
      document.querySelectorAll('.slice').forEach((g) => {
        const go = () => { location.hash = '#/guia/' + g.dataset.sec; };
        g.onclick = go; g.onkeydown = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go());
      });
    }

    if ($('#marq')) {
      const words = ['4 Grupos: Alpha · Beta · Gamma · Omega', 'Una ruta, una oportunidad', 'Si cae, se queda', 'Pokémon Negro 2', 'Todo el server lo ve'];
      const row = words.map((w) => `<span>${w}</span><span>✦</span>`).join('');
      $('#marq').innerHTML = row + row;
    }

    if ($('#subnav')) {
      $('#subnav').innerHTML = SECS.map(([id, l]) => `<a href="#/guia/${id}" data-sec="${id}">${l}</a>`).join('');
    }
  })();
  // ---------- Router ----------
  const html = document.documentElement;
  let lastView = null;
  function drawTopnav(view) {
    const lk = view === 'guia'
      ? [['#/', 'Inicio'], ['#/guia', 'La guía'], ['#/guia/clasificacion', '4 Grupos']]
      : [['#/guia', lockeName()], ['#/guia/capturas', 'Capturas'], ['#/guia/muertos', 'Muertos'], ['#/guia/clasificacion', '4 Grupos']];
    $('#topnav').innerHTML = lk.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('');
  }
  function route() {
    const [v, sec] = location.hash.replace(/^#\/?/, '').split('/');
    const guia = v === 'guia';
    const view = guia ? 'guia' : 'home';
    const changed = view !== lastView;
    html.dataset.view = view;
    $('#view-home').hidden = guia; $('#view-guia').hidden = !guia;
    if (changed) drawTopnav(view);
    if (guia) {
      const t = sec && $('#g-' + sec);
      requestAnimationFrame(() => {
        if (t) t.scrollIntoView({ behavior: changed ? 'instant' : 'smooth' });
        else if (changed) window.scrollTo({ top: 0, behavior: 'instant' });
      });
      document.querySelectorAll('#subnav a').forEach((a) => a.classList.toggle('on', a.dataset.sec === sec));
    } else if (changed) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    lastView = view;
  }
  window.addEventListener('hashchange', route);

  addEventListener('scroll', () => {
    if (html.dataset.view !== 'guia') return;
    let cur = null;
    SECS.forEach(([id]) => { const el = $('#g-' + id); if (el && el.getBoundingClientRect().top < 160) cur = id; });
    document.querySelectorAll('#subnav a').forEach((a) => a.classList.toggle('on', a.dataset.sec === cur));
  }, { passive: true });

  ['#discordBtn', '#discordFoot'].forEach((q) => { if (CFG.discord) $(q).href = CFG.discord; else $(q).hidden = true; });
  $('#brandName').textContent = CFG.siteName || 'MegaLockeros';
  $('#brandTag').textContent = CFG.tagline || 'Comunidad de lockes';
  document.title = `${CFG.siteName || 'MegaLockeros'} · Super N`;
  function applyTheme(t) {
    html.dataset.theme = t; $('#themeBtn').textContent = t === 'day' ? '☀ Día' : '☾ Noche';
    try { localStorage.setItem('theme', t); } catch {}
  }
  $('#themeBtn').onclick = () => applyTheme(html.dataset.theme === 'day' ? 'night' : 'day');
  let savedTheme = 'night'; try { savedTheme = localStorage.getItem('theme') || 'night'; } catch {}
  applyTheme(savedTheme);

  route();
  refresh();
})();
