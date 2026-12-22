(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GROUPS = ['Alpha', 'Beta', 'Gamma', 'Omega'];
  const GROUP_COLORS = { Alpha: '#10b981', Beta: '#3b82f6', Gamma: '#a855f7', Omega: '#f59e0b' };

  let S = { version: 0, tournament: {}, players: [], deaths: [], matches: [] };
  let me = null;
  let adminPin = null;
  let activeTourGroup = 'Alpha';
  let seenDeaths = null;

  try { me = localStorage.getItem('me'); } catch {}
  try { adminPin = sessionStorage.getItem('adminPin'); } catch {}

  async function api(method, url, body) {
    const r = await fetch('/api' + url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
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
      S = j;
      if (me && !pl(me)) setMe(null);
      if (seenDeaths && S.deaths.length) {
        const fresh = S.deaths.filter((d) => !seenDeaths.has(d.id) && d.playerId !== me);
        if (fresh[0]) toast('💀 ' + (pl(fresh[0].playerId)?.name || '?') + ' perdió a ' + fresh[0].species + ' en ' + fresh[0].route);
      }
      seenDeaths = new Set(S.deaths.map((d) => d.id));
      render();
    } catch {}
  }
  setInterval(refresh, 4000);

  const pl = (id) => S.players.find((p) => p.id === id);
   const dot = () => '';
  const chip = (p) => (p ? `<span>${esc(p.name)}</span>` : '<i>(eliminado)</i>');

  let tt;
  function toast(msg, err) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(tt); tt = setTimeout(() => (t.className = 'toast'), 3400);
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
    form.querySelectorAll('[data-act]').forEach((b) => (b.onclick = async () => {
      try { if ((await onSubmit(null, { value: b.dataset.act })) !== false) dlg.close(); } catch {}
    }));
    form.querySelectorAll('[data-close]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); dlg.close(); }));
    dlg.showModal();
    const f = form.querySelector('input:not([type=radio]):not([type=hidden]),textarea,select'); f && f.focus();
  }
  const cancelBtn = '<button class="btn ghost" data-close type="button">Cancelar</button>';

  // ---------- Autenticación Usuario (PIN 4 dígitos) ----------
  function setMe(id) {
    me = id;
    try { id ? localStorage.setItem('me', id) : localStorage.removeItem('me'); } catch {}
    render();
  }

  function openAuth() {
    const cur = pl(me);
    if (cur) {
      openDlg(`
        <h3>Tu cuenta</h3>
        <p class="count">Conectado como <b>${esc(cur.name)}</b> · <span style="color:${GROUP_COLORS[cur.group]}">Grupo ${esc(cur.group)}</span></p>
        <div class="actions">
          <button type="button" class="btn ghost danger" data-act="logout">Cerrar sesión</button>
          ${cancelBtn}
        </div>`,
      (_, sub) => {
        if (sub?.value === 'logout') { setMe(null); toast('Sesión cerrada'); }
      });
      return;
    }

    openDlg(`
      <h3>Entrar o Crear Cuenta</h3>
      <p class="count">Usa un PIN de 4 números para proteger tu usuario.</p>
      <div class="seg" style="margin-bottom:12px">
        <label><input type="radio" name="mode" value="register" checked><span>Crear cuenta nueva</span></label>
        <label><input type="radio" name="mode" value="login"><span>Ya tengo cuenta</span></label>
      </div>
      <label for="aname">Nombre de usuario (Discord)</label>
      <input id="aname" name="name" maxlength="28" placeholder="Ej: Samuelj010" required>
      <div id="grpField">
        <label for="agrp">Elige tu grupo asignado</label>
        <select id="agrp" name="group">
          ${GROUPS.map((g) => `<option value="${g}">Grupo ${g}</option>`).join('')}
        </select>
      </div>
      <label for="apin">Contraseña (4 números)</label>
      <input id="apin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Ej: 1234" required>
      <div class="actions">${cancelBtn}<button class="btn primary">Continuar</button></div>`,
    async (fd) => {
      const mode = fd.get('mode');
      const name = fd.get('name');
      const pin = fd.get('pin');
      if (mode === 'register') {
        const p = await api('POST', '/auth/register', { name, group: fd.get('group'), pin });
        setMe(p.id);
        activeTourGroup = p.group;
        toast(`¡Bienvenido ${p.name}! Entraste al Grupo ${p.group}`);
      } else {
        const p = await api('POST', '/auth/login', { name, pin });
        setMe(p.id);
        activeTourGroup = p.group;
        toast(`Sesión iniciada como ${p.name}`);
      }
    });

    form.querySelectorAll('input[name="mode"]').forEach((r) => {
      r.onchange = () => {
        $('#grpField').style.display = r.value === 'register' && r.checked ? 'block' : 'none';
      };
    });
  }
  $('#meBtn').onclick = openAuth;
  if ($('#homeAuth')) $('#homeAuth').onclick = openAuth;

  // ---------- Panel de Administrador ----------
  function openAdmin() {
    if (!adminPin) {
      openDlg(`
        <h3>Acceso Administrador</h3>
        <p class="count">Ingresa el PIN maestro para gestionar grupos, jugadores y torneos.</p>
        <label for="adpin">PIN de Administrador</label>
        <input id="adpin" name="pin" type="password" inputmode="numeric" maxlength="8" required>
        <div class="actions">${cancelBtn}<button class="btn primary">Entrar como Admin</button></div>`,
      async (fd) => {
        const pin = fd.get('pin');
        await api('POST', '/auth/admin', { pin });
        adminPin = pin;
        try { sessionStorage.setItem('adminPin', pin); } catch {}
        toast('Modo Administrador activado');
        render();
      });
      return;
    }

    openDlg(`
      <h3>🛡️ Gestión de Grupos y Participantes</h3>
      <p class="count">Cambia de grupo o elimina participantes (${S.players.length} registrados).</p>
      <div class="plist" style="max-height:300px;overflow:auto">
        ${S.players.length ? S.players.map((p) => `
          <div style="gap:8px">
            <span style="margin-right:auto">${chip(p)}</span>
            <select data-move-p="${p.id}" style="width:auto;padding:4px 8px;font-size:12px">
              ${GROUPS.map((g) => `<option value="${g}" ${p.group === g ? 'selected' : ''}>${g}</option>`).join('')}
            </select>
            <button type="button" class="btn small ghost danger" data-del-p="${p.id}">✕</button>
          </div>`).join('') : '<p class="count">Aún no hay jugadores registrados.</p>'}
      </div>
      <div class="actions">
        <button type="button" class="btn ghost danger" data-act="exitAdmin">Salir de Admin</button>
        ${cancelBtn}
      </div>`,
    async (_, sub) => {
      if (sub?.value === 'exitAdmin') {
        adminPin = null;
        try { sessionStorage.removeItem('adminPin'); } catch {}
        toast('Saliste del modo Administrador');
        render();
      }
    });

    form.querySelectorAll('[data-move-p]').forEach((sel) => {
      sel.onchange = async () => {
        await api('PATCH', '/players/' + sel.dataset.moveP, { adminPin, group: sel.value });
        toast('Grupo actualizado');
      };
    });
    form.querySelectorAll('[data-del-p]').forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm('¿Eliminar a este jugador y todos sus registros?')) return;
        await api('DELETE', '/players/' + btn.dataset.delP, { adminPin });
        openAdmin();
      };
    });
  }
  $('#adminBtn').onclick = openAdmin;

  // ---------- Render Principal ----------
  function render() {
    const cur = pl(me);
    $('#meBtn').innerHTML = cur ? `${dot(cur)}${esc(cur.name)} (${esc(cur.group)})` : 'Entrar / Registro';
    $('#adminBtn').innerHTML = adminPin ? '🛡️ Admin ON' : '🛡️ Admin';
    $('#adminBtn').style.borderColor = adminPin ? 'var(--gold)' : '';
    if ($('#adminTourTools')) $('#adminTourTools').hidden = !adminPin;

       renderHome();
    renderTournament();
    renderLeague();
    renderGraves();
    renderMyMatches();

  }

  // ---------- Inicio ----------
  function renderHome() {
    const counts = GROUPS.map((g) => ({ g, n: S.players.filter((p) => p.group === g).length }));
    if ($('#packBack')) {
      $('#packBack').innerHTML = `
        <span class="mono">ESTADO EN VIVO</span>
        <h4>${esc(S.tournament?.title || 'MegaLockeros')}</h4>
        <ul>
          ${counts.map((c) => `<li><span style="color:${GROUP_COLORS[c.g]}">Grupo ${c.g}</span><b>${c.n}</b></li>`).join('')}
        </ul>
        <span class="lead">💀 ${S.deaths.length} Pokémon caídos · ⚔️ ${S.matches.length} combates BO1</span>`;
    }
  }

  // ---------- Torneos BO1 por Grupo ----------
  function renderTournament() {
    const t = S.tournament || {};
    if ($('#tourHeader')) {
      $('#tourHeader').innerHTML = `
        ${t.banner ? `<img class="tour-img" src="${esc(t.banner)}" alt="Banner del Torneo">` : ''}
        <div class="tour-info">
          <span class="mono" style="color:var(--gold)">FORMATO BO1 · PUNTOS POR POKÉMON DERROTADOS</span>
          <h3>${esc(t.title || 'Torneo Oficial')}</h3>
          <p>${esc(t.description || '')}</p>
        </div>`;
    }

    if ($('#tourTabs')) {
      $('#tourTabs').innerHTML = GROUPS.map((g) => {
        const on = activeTourGroup === g;
        return `<button type="button" class="gtab ${on ? 'on' : ''}" style="--gc:${GROUP_COLORS[g]}" data-gtab="${g}">
          Grupo ${g} (${S.matches.filter((m) => m.group === g).length})
        </button>`;
      }).join('');
      document.querySelectorAll('[data-gtab]').forEach((b) => {
        b.onclick = () => { activeTourGroup = b.dataset.gtab; renderTournament(); };
      });
    }

    const list = S.matches.filter((m) => m.group === activeTourGroup);
    if ($('#tourBoard')) {
      if (!list.length) {
        $('#tourBoard').innerHTML = `<div class="empty-msg">Aún no hay enfrentamientos BO1 generados para el <b>Grupo ${activeTourGroup}</b>.</div>`;
      } else {
        $('#tourBoard').innerHTML = `<div class="bo1-grid">${list.map((m) => {
          const a = pl(m.a), b = pl(m.b);
          const isMine = me && (m.a === me || m.b === me);
          const winA = m.winner === m.a, winB = m.winner === m.b;
          return `<article class="bo1-card ${isMine ? 'mine' : ''}" style="--gc:${GROUP_COLORS[activeTourGroup]}">
            <div class="bo1-head">
              <span class="mono">RONDA ${m.round || 1} · BO1</span>
              <span class="bo1-status ${m.winner ? 'done' : ''}">${m.winner ? 'FINALIZADO' : isMine ? 'TU COMBATE' : 'PENDIENTE'}</span>
            </div>
            <div class="bo1-vs">
              <div class="bo1-p ${winA ? 'win' : m.winner ? 'lose' : ''}">
                <span>${chip(a)}</span>
                <b>${m.ptsA || 0} pts</b>
              </div>
              <div class="bo1-mid">VS</div>
              <div class="bo1-p ${winB ? 'win' : m.winner ? 'lose' : ''}">
                <span>${chip(b)}</span>
                <b>${m.ptsB || 0} pts</b>
              </div>
            </div>
            ${adminPin ? `<div class="bo1-admin">
              <button type="button" class="btn small line" data-res-m="${m.id}">⚖️ Resultado y Puntos</button>
              <button type="button" class="btn small ghost danger" data-del-m="${m.id}">✕</button>
            </div>` : ''}
          </article>`;
        }).join('')}</div>`;
      }
    }

    // Acciones Admin de Torneo
    document.querySelectorAll('[data-res-m]').forEach((btn) => {
      btn.onclick = () => {
        const m = S.matches.find((x) => x.id === btn.dataset.resM);
        if (!m) return;
        const a = pl(m.a), b = pl(m.b);
        openDlg(`
          <h3>Resultado BO1 · Grupo ${esc(m.group)}</h3>
          <p class="count">Elige al ganador y asigna los puntos por Pokémon derrotados.</p>
          <label>Ganador del BO1</label>
          <div class="seg">
            <label><input type="radio" name="winner" value="" ${!m.winner ? 'checked' : ''}><span>Pendiente</span></label>
            <label><input type="radio" name="winner" value="${m.a}" ${m.winner === m.a ? 'checked' : ''}><span>${esc(a?.name || 'A')}</span></label>
            <label><input type="radio" name="winner" value="${m.b}" ${m.winner === m.b ? 'checked' : ''}><span>${esc(b?.name || 'B')}</span></label>
          </div>
          <div class="row">
            <div><label>Puntos para ${esc(a?.name || 'A')}</label><input type="number" name="ptsA" min="0" max="50" value="${m.ptsA || 0}"></div>
            <div><label>Puntos para ${esc(b?.name || 'B')}</label><input type="number" name="ptsB" min="0" max="50" value="${m.ptsB || 0}"></div>
          </div>
          <div class="actions">${cancelBtn}<button class="btn primary">Guardar resultado</button></div>`,
        async (fd) => {
          await api('PATCH', '/matches/' + m.id, {
            adminPin,
            winner: fd.get('winner') || null,
            ptsA: fd.get('ptsA'),
            ptsB: fd.get('ptsB')
          });
          toast('Resultado y puntos actualizados');
        });
      };
    });

    document.querySelectorAll('[data-del-m]').forEach((btn) => {
      btn.onclick = async () => {
        if (confirm('¿Eliminar este enfrentamiento?')) await api('DELETE', '/matches/' + btn.dataset.delM, { adminPin });
      };
    });
  }

  if ($('#editTourBtn')) $('#editTourBtn').onclick = () => {
    const t = S.tournament || {};
    openDlg(`
      <h3>Editar Información del Torneo</h3>
      <label>Título</label><input name="title" value="${esc(t.title)}" required>
      <label>URL de Imagen / Banner</label><input name="banner" value="${esc(t.banner)}" placeholder="https://...">
      <label>Descripción general</label><textarea name="description" rows="4">${esc(t.description)}</textarea>
      <div class="actions">${cancelBtn}<button class="btn primary">Guardar</button></div>`,
    async (fd) => {
      await api('PUT', '/tournament', { adminPin, title: fd.get('title'), banner: fd.get('banner'), description: fd.get('description') });
      toast('Torneo actualizado');
    });
  };

  if ($('#genTourBtn')) $('#genTourBtn').onclick = () => {
    openDlg(`
      <h3>Generar Cruces BO1</h3>
      <p class="count">Empareja automáticamente a los jugadores dentro de su grupo.</p>
      <label>Grupo a generar</label>
      <select name="group">
        <option value="${activeTourGroup}">Solo Grupo ${activeTourGroup}</option>
        <option value="ALL">Los 4 grupos a la vez</option>
      </select>
      <label>Número de Ronda</label>
      <input type="number" name="round" min="1" max="20" value="1">
      <div class="actions">${cancelBtn}<button class="btn primary">Generar cruces</button></div>`,
    async (fd) => {
      const r = await api('POST', '/matches/generate', { adminPin, group: fd.get('group'), round: fd.get('round') });
      toast(`${r.added} combates BO1 creados`);
    });
  };

  if ($('#addMatchBtn')) $('#addMatchBtn').onclick = () => {
    const list = S.players.filter((p) => p.group === activeTourGroup);
    if (list.length < 2) return toast(`Faltan al menos 2 jugadores en Grupo ${activeTourGroup}`, true);
    const opts = list.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    openDlg(`
      <h3>Crear duelo manual · Grupo ${activeTourGroup}</h3>
      <div class="row">
        <div><label>Jugador A</label><select name="a">${opts}</select></div>
        <div><label>Jugador B</label><select name="b">${opts}</select></div>
      </div>
      <label>Ronda</label><input type="number" name="round" min="1" value="1">
      <div class="actions">${cancelBtn}<button class="btn primary">Crear duelo</button></div>`,
    async (fd) => {
      if (fd.get('a') === fd.get('b')) { toast('Elige dos jugadores distintos', true); return false; }
      await api('POST', '/matches', { adminPin, group: activeTourGroup, a: fd.get('a'), b: fd.get('b'), round: fd.get('round') });
      toast('Duelo creado');
    });
  };

  if ($('#clearTourBtn')) $('#clearTourBtn').onclick = async () => {
    if (confirm(`¿Borrar todos los combates del Grupo ${activeTourGroup}?`)) {
      await api('DELETE', '/matches', { adminPin, group: activeTourGroup });
      toast('Combates borrados');
    }
  };

  // ---------- Clasificación por Grupos ----------
  function standings(group) {
    const list = S.players.filter((p) => p.group === group);
    const t = Object.fromEntries(list.map((p) => [p.id, { p, pj: 0, g: 0, d: 0, pts: 0 }]));
    S.matches.filter((m) => m.group === group && m.winner).forEach((m) => {
      if (t[m.a]) {
        t[m.a].pj++;
        t[m.a].pts += Number(m.ptsA || 0);
        if (m.winner === m.a) t[m.a].g++; else t[m.a].d++;
      }
      if (t[m.b]) {
        t[m.b].pj++;
        t[m.b].pts += Number(m.ptsB || 0);
        if (m.winner === m.b) t[m.b].g++; else t[m.b].d++;
      }
    });
    return Object.values(t).sort((a, b) => b.pts - a.pts || b.g - a.g || a.p.name.localeCompare(b.p.name));
  }

  function renderLeague() {
    if (!$('#groupsGrid')) return;
    $('#groupsGrid').innerHTML = GROUPS.map((g) => {
      const rows = standings(g);
      return `<div class="card group-card" style="border-top:3px solid ${GROUP_COLORS[g]}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h3 style="margin:0;font-size:20px;font-weight:900;color:${GROUP_COLORS[g]}">Grupo ${g}</h3>
          <span class="mono" style="color:var(--muted)">${rows.length} JUGADORES</span>
        </div>
        <div class="tbl-wrap" style="border:0">
          <table class="league">
            <thead><tr><th>#</th><th style="text-align:left">Jugador</th><th>PJ</th><th>G</th><th>P</th><th>Pts</th></tr></thead>
            <tbody>${rows.length ? rows.map((r, i) => `<tr>
              <td><b>${i + 1}</b></td>
              <td class="nm">${chip(r.p)}</td>
              <td>${r.pj}</td><td>${r.g}</td><td>${r.d}</td>
              <td class="pts">${r.pts}</td>
            </tr>`).join('') : `<tr><td colspan="6" style="color:var(--muted);padding:16px">Aún no hay jugadores en este grupo.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    }).join('');
  }

  // ---------- Cementerio (Solo muertes indicando ruta) ----------
     let PKMN_LIST = null;
  async function loadPokemonList() {
    if (PKMN_LIST && PKMN_LIST.length) return PKMN_LIST;
    try {
            const r = await fetch('https://pokeapi.co' + '/api/v2/pokemon?limit=1025');
      const j = await r.json();
      PKMN_LIST = j.results.map((p, i) => ({
        num: String(i + 1).padStart(4, '0'),
        name: p.name.charAt(0).toUpperCase() + p.name.slice(1).replace(/-/g, ' ')
      }));
    } catch { PKMN_LIST = []; }
    return PKMN_LIST;
  }
  loadPokemonList();

  function openDeath() {
    if (!me || !pl(me)) {
      toast('Primero inicia sesión o crea tu cuenta', true);
      openAuth();
      return;
    }
    const routeOptions = (window.ROUTES || []).flatMap((z) => z.items).map((r) => `<option value="${esc(r)}">`).join('');
    openDlg(`
      <h3>💀 Registrar Pokémon Muerto</h3>
      <p class="count">Se publicará en el cementerio a nombre de <b>${esc(pl(me).name)}</b>.</p>
      <div class="row">
        <div class="pk-wrap">
          <label for="ds">Pokémon *</label>
          <input id="ds" name="species" maxlength="40" autocomplete="off" required placeholder="Escribe o busca...">
          <div id="pkDrop" class="pk-drop" hidden></div>
        </div>
        <div><label for="dn">Mote</label><input id="dn" name="nick" maxlength="24" placeholder="Opcional"></div>
      </div>
      <div class="row">
        <div><label for="dl">Nivel</label><input id="dl" name="level" type="number" min="1" max="100"></div>
        <div><label for="dr">Ruta donde murió *</label><input id="dr" name="route" maxlength="80" list="routeList" required placeholder="Ej: Ruta 4"></div>
      </div>
      <datalist id="routeList">${routeOptions}</datalist>
      <label for="dc">Causa de la baja</label>
      <input id="dc" name="cause" maxlength="200" placeholder="Crítico de Camila, explosión...">
      <div class="actions">${cancelBtn}<button class="btn primary">Registrar muerte</button></div>`,
    async (fd) => {
      const species = (fd.get('species') || '').trim();
      const route = (fd.get('route') || '').trim();
      if (!species || !route) { toast('Indica el Pokémon y la ruta', true); return false; }
      await api('POST', '/deaths', {
        playerId: me,
        species,
        nick: fd.get('nick'),
        level: fd.get('level'),
        route,
        cause: fd.get('cause')
      });
      toast('Descanse en paz, ' + species);
      location.hash = '#/guia/muertos';
    });

    const inp = $('#ds'), drop = $('#pkDrop');
    async function showMatches() {
      const list = await loadPokemonList();
      const q = inp.value.trim().toLowerCase();
      const hits = list.filter((p) => !q || p.name.toLowerCase().includes(q) || p.num.includes(q)).slice(0, 80);
      if (!hits.length) { drop.hidden = true; return; }
      drop.innerHTML = hits.map((p) => `<div class="pk-opt" data-pk="${esc(p.name)}"><span>#${p.num}</span><b>${esc(p.name)}</b></div>`).join('');
      drop.hidden = false;
      drop.querySelectorAll('.pk-opt').forEach((el) => {
        el.onmousedown = (e) => {
          e.preventDefault();
          inp.value = el.dataset.pk;
          drop.hidden = true;
        };
      });
    }
    inp.oninput = showMatches;
    inp.onfocus = showMatches;
    inp.onblur = () => setTimeout(() => { drop.hidden = true; }, 150);
  }


  $('#addDeath').onclick = openDeath;
  if ($('#homeDeath')) $('#homeDeath').onclick = openDeath;
   function getPokeSprite(species) {
    if (!PKMN_LIST || !species) return '';
    const clean = species.trim().toLowerCase();
    const found = PKMN_LIST.find((p) => p.name.toLowerCase() === clean);
    if (!found) return '';
    const id = Number(found.num);
    const host = 'r' + 'a' + 'w.' + 'githubusercontent.com';
    return ['https:/', host, 'PokeAPI', 'sprites', 'master', 'sprites', 'pokemon', id + '.png'].join('/');
  }

    let adminGravePlayer = 'ALL';

  function renderGraves() {
    const filterEl = $('#adminGraveFilter');
    const subEl = $('#graveSub');

    if (adminPin && filterEl) {
      filterEl.hidden = false;
      const sortedPlayers = [...S.players].sort((a, b) => a.name.localeCompare(b.name));
      filterEl.innerHTML = `<option value="ALL">🛡️ Todos los jugadores (${S.deaths.length})</option>` +
        sortedPlayers.map((p) => {
          const n = S.deaths.filter((d) => d.playerId === p.id).length;
          return `<option value="${p.id}" ${adminGravePlayer === p.id ? 'selected' : ''}>${esc(p.name)} · Grupo ${esc(p.group)} (${n})</option>`;
        }).join('');
      if (adminGravePlayer !== 'ALL' && !pl(adminGravePlayer)) adminGravePlayer = 'ALL';
      filterEl.value = adminGravePlayer;
      filterEl.onchange = () => { adminGravePlayer = filterEl.value; renderGraves(); };
    } else if (filterEl) {
      filterEl.hidden = true;
    }

    let list = [];
    if (adminPin) {
      list = adminGravePlayer === 'ALL' ? S.deaths : S.deaths.filter((d) => d.playerId === adminGravePlayer);
      if (subEl) subEl.textContent = adminGravePlayer === 'ALL'
        ? 'Vista de Administrador: mostrando el cementerio de todos los participantes.'
        : `Vista de Administrador: cementerio individual de ${pl(adminGravePlayer)?.name || 'jugador'}.`;
    } else if (me && pl(me)) {
      list = S.deaths.filter((d) => d.playerId === me);
      if (subEl) subEl.textContent = `Cementerio personal de ${pl(me).name}.`;
    } else {
      if (subEl) subEl.textContent = 'Inicia sesión para ver y registrar tus Pokémon caídos.';
      $('#deathCount').textContent = '';
      $('#graves').innerHTML = '<div class="empty-msg" style="grid-column:1/-1">Inicia sesión arriba en <b>Entrar / Registro</b> para ver tu cementerio individual.</div>';
      return;
    }

    $('#deathCount').textContent = list.length ? `${list.length} baja${list.length === 1 ? '' : 's'}` : '';
    if (!list.length) {
      $('#graves').innerHTML = '<div class="empty-msg" style="grid-column:1/-1">No hay bajas registradas en este cementerio.</div>';
      return;
    }

    $('#graves').innerHTML = list.map((d) => {
      const p = pl(d.playerId);
      const canDel = adminPin || (me && d.playerId === me);
      const date = new Date(d.ts).toLocaleDateString('es', { day: 'numeric', month: 'short' });
      const sprite = getPokeSprite(d.species);
      return `<article class="grave no-skull">
        ${canDel ? `<button class="x" data-del-death="${d.id}" title="Eliminar">✕</button>` : ''}
        ${sprite ? `<img class="grave-sprite" src="${sprite}" alt="${esc(d.species)}" loading="lazy">` : ''}
        <h4>${esc(d.species)}</h4>
        ${d.nick ? `<div class="nick">“${esc(d.nick)}”</div>` : ''}
        <div class="meta"><b>Ruta: ${esc(d.route || 'Desconocida')}</b>${d.level ? ' · Nv. ' + d.level : ''}</div>
        ${d.cause ? `<p class="cause">“${esc(d.cause)}”</p>` : ''}
        ${adminPin ? `<span class="by">${chip(p)}</span>` : ''}
        <div class="meta">${date}</div>
      </article>`;
    }).join('');

    document.querySelectorAll('[data-del-death]').forEach((b) => (b.onclick = async () => {
      if (confirm('¿Eliminar este registro del cementerio?')) await api('DELETE', '/deaths/' + b.dataset.delDeath);
    }));
  }

  // ---------- 04 Combates Individuales + Control Admin ----------
  let adminMatchPlayer = 'ALL';

  function renderMyMatches() {
    const grid = $('#myMatchesGrid');
    const subEl = $('#matchSub');
    const filterEl = $('#adminMatchFilter');
    const countEl = $('#myMatchCount');
    if (!grid) return;

    if (adminPin && filterEl) {
      filterEl.hidden = false;
      const sortedPlayers = [...S.players].sort((a, b) => a.name.localeCompare(b.name));
      filterEl.innerHTML = `<option value="ALL">🛡️ Todos los jugadores (${S.matches.length})</option>` +
        sortedPlayers.map((p) => {
          const n = S.matches.filter((m) => m.a === p.id || m.b === p.id).length;
          return `<option value="${p.id}" ${adminMatchPlayer === p.id ? 'selected' : ''}>${esc(p.name)} · Grupo ${esc(p.group)} (${n})</option>`;
        }).join('');
      if (adminMatchPlayer !== 'ALL' && !pl(adminMatchPlayer)) adminMatchPlayer = 'ALL';
      filterEl.value = adminMatchPlayer;
      filterEl.onchange = () => { adminMatchPlayer = filterEl.value; renderMyMatches(); };
    } else if (filterEl) {
      filterEl.hidden = true;
    }

    let list = [];
    const targetId = adminPin ? (adminMatchPlayer === 'ALL' ? null : adminMatchPlayer) : me;

    if (adminPin) {
      list = targetId ? S.matches.filter((m) => m.a === targetId || m.b === targetId) : S.matches;
      if (subEl) subEl.textContent = targetId
        ? `Vista Admin: combates de ${pl(targetId)?.name || 'jugador'}. Marca realizado, resultado y guarda cambios.`
        : 'Vista Admin: todos los combates. Filtra por jugador, marca realizado, resultado y guarda cambios.';
    } else if (me && pl(me)) {
      list = S.matches.filter((m) => m.a === me || m.b === me);
      if (subEl) subEl.textContent = `Tus enfrentamientos individuales, ${pl(me).name}.`;
    } else {
      if (subEl) subEl.textContent = 'Inicia sesión para ver tus combates asignados.';
      if (countEl) countEl.textContent = '';
      grid.innerHTML = '<div class="empty-msg" style="grid-column:1/-1">Inicia sesión arriba en <b>Entrar / Registro</b> para ver tus combates.</div>';
      return;
    }

    if (countEl) countEl.textContent = list.length ? `${list.length} combate${list.length === 1 ? '' : 's'}` : '';
    if (!list.length) {
      grid.innerHTML = '<div class="empty-msg" style="grid-column:1/-1">No hay combates registrados para este jugador.</div>';
      return;
    }

    grid.innerHTML = list.map((m) => {
      const a = pl(m.a), b = pl(m.b);
      const isDone = Boolean(m.winner);
      const refId = targetId || m.a;
      const isA = refId === m.a;
      const meP = isA ? a : b;
      const oppP = isA ? b : a;
      const myPts = isA ? (m.ptsA || 0) : (m.ptsB || 0);
      const oppPts = isA ? (m.ptsB || 0) : (m.ptsA || 0);

      let badge = 'PENDIENTE';
      let badgeCls = '';
      if (isDone) {
        if (targetId) {
          const won = m.winner === targetId;
          badge = won ? 'GANÓ' : 'PERDIÓ';
          badgeCls = won ? 'done' : '';
        } else {
          badge = 'REALIZADO';
          badgeCls = 'done';
        }
      }

      const selVal = !m.winner ? '' : (m.winner === refId ? 'win' : 'lose');

      return `<article class="bo1-card ${!isDone ? 'mine' : ''}" style="--gc:${GROUP_COLORS[m.group] || '#00e5b4'}">
        <div class="bo1-head">
          <span class="mono">GRUPO ${esc(m.group)} · RONDA ${m.round || 1}</span>
          <span class="bo1-status ${badgeCls}">${badge}</span>
        </div>
        <div class="bo1-vs">
          <div class="bo1-p ${m.winner === (isA ? m.a : m.b) ? 'win' : isDone ? 'lose' : ''}">
            <span>${chip(meP)}</span>
            <b>${myPts} pts</b>
          </div>
          <div class="bo1-mid">VS</div>
          <div class="bo1-p ${m.winner === (isA ? m.b : m.a) ? 'win' : isDone ? 'lose' : ''}">
            <span>${chip(oppP)}</span>
            <b>${oppPts} pts</b>
          </div>
        </div>

        ${adminPin ? `<form class="bo1-admin" data-save-match="${m.id}" data-ref="${refId}" style="flex-direction:column;gap:8px;align-items:stretch">
          <label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer;font-size:13px;color:var(--text)">
            <input type="checkbox" name="done" ${isDone ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--gold)">
            <span>Combate ya se hizo</span>
          </label>
          <div class="row" style="gap:8px">
            <div>
              <label style="margin:0 0 4px;font-size:11px">Resultado (${esc(meP?.name || 'Jugador')})</label>
              <select name="outcome" style="padding:6px 8px;font-size:13px">
                <option value="" ${selVal === '' ? 'selected' : ''}>Sin definir</option>
                <option value="win" ${selVal === 'win' ? 'selected' : ''}>Ganó</option>
                <option value="lose" ${selVal === 'lose' ? 'selected' : ''}>Perdió</option>
              </select>
            </div>
            <div>
              <label style="margin:0 0 4px;font-size:11px">Pts ${esc(meP?.name || 'A')} / ${esc(oppP?.name || 'B')}</label>
              <div style="display:flex;gap:4px">
                <input type="number" name="ptsMe" min="0" max="50" value="${myPts}" style="padding:6px;font-size:13px">
                <input type="number" name="ptsOpp" min="0" max="50" value="${oppPts}" style="padding:6px;font-size:13px">
              </div>
            </div>
          </div>
          <button type="submit" class="btn gold small" style="width:100%;justify-content:center">💾 Guardar cambios</button>
        </form>` : ''}
      </article>`;
    }).join('');

    grid.querySelectorAll('[data-save-match]').forEach((f) => {
      f.onsubmit = async (e) => {
        e.preventDefault();
        const id = f.dataset.saveMatch;
        const refId = f.dataset.ref;
        const m = S.matches.find((x) => x.id === id);
        if (!m) return;
        const fd = new FormData(f);
        const done = fd.get('done') === 'on';
        const outcome = fd.get('outcome');
        const ptsMe = Number(fd.get('ptsMe') || 0);
        const ptsOpp = Number(fd.get('ptsOpp') || 0);

        if (done && !outcome) {
          toast('Elige si Ganó o Perdió antes de guardar', true);
          return;
        }
        const isA = refId === m.a;
        const oppId = isA ? m.b : m.a;
        let winner = null;
        if (done && outcome === 'win') winner = refId;
        if (done && outcome === 'lose') winner = oppId;

        await api('PATCH', '/matches/' + id, {
          adminPin,
          winner,
          ptsA: isA ? ptsMe : ptsOpp,
          ptsB: isA ? ptsOpp : ptsMe
        });
        toast('Cambios del combate guardados');
      };
    });
  }


  // ---------- Navegación ----------
  const SECS = [
    ['torneos', 'Torneos BO1'],
    ['clasificacion', 'Clasificación'],
    ['muertos', 'Cementerio']
    ['combates', 'Combates']
  ];
  $('#subnav').innerHTML = SECS.map(([id, l]) => `<a href="#/guia/${id}" data-sec="${id}">${l}</a>`).join('');

  const html = document.documentElement;
  function route() {
    const [v, sec] = location.hash.replace(/^#\/?/, '').split('/');
    const guia = v === 'guia';
    html.dataset.view = guia ? 'guia' : 'home';
    $('#view-home').hidden = guia;
    $('#view-guia').hidden = !guia;
    $('#topnav').innerHTML = [
      ['#/', 'Inicio'],
      ['#/guia/torneos', 'Torneos BO1'],
      ['#/guia/clasificacion', '4 Grupos'],
      ['#/guia/muertos', 'Cementerio']
      ['#/guia/combates', 'Combates']
    ].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
    if (guia && sec && $('#g-' + sec)) {
      requestAnimationFrame(() => $('#g-' + sec).scrollIntoView({ behavior: 'smooth' }));
    }
    document.querySelectorAll('#subnav a').forEach((a) => a.classList.toggle('on', a.dataset.sec === sec));
  }
  window.addEventListener('hashchange', route);

  const CFG = window.CFG || {};
  ['#discordBtn', '#discordFoot'].forEach((q) => { if (CFG.discord) $(q).href = CFG.discord; else $(q).hidden = true; });
  $('#brandName').textContent = CFG.siteName || 'MegaLockeros';
  $('#brandTag').textContent = CFG.tagline || 'Comunidad de lockes';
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
