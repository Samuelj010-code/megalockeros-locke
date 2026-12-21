const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const ADMIN_PIN = '9999'; // PIN de administrador

const GROUP_COLORS = {
  Alpha: '#10b981',
  Beta: '#3b82f6',
  Gamma: '#a855f7',
  Omega: '#f59e0b'
};

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) {
  const initDb = {
    version: 1,
    tournament: {
      title: 'Torneo Oficial · MegaLockeros',
      banner: 'https://unsplash.com',
      description: 'Torneo oficial dividido en 4 grupos independientes (Alpha, Beta, Gamma y Omega). Enfrentamientos al mejor de 1 (BO1). Cada Pokémon debilitado al rival suma puntos en la tabla de tu grupo.'
    },
    players: [],
    deaths: [],
    matches: []
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(initDb, null, 2));
}

const readDb = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
function writeDb(db) {
  db.version = (db.version || 0) + 1;
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function sendJson(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function publicState(db) {
  return {
    version: db.version,
    tournament: db.tournament,
    players: db.players.map(({ pin, ...rest }) => rest),
    deaths: db.deaths,
    matches: db.matches
  };
}

http.createServer((req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  const p = u.pathname;

  if (p === '/api/state' && req.method === 'GET') {
    const db = readDb();
    const v = Number(u.searchParams.get('v') || 0);
    if (v && v === db.version) return sendJson(res, 200, { same: true });
    return sendJson(res, 200, publicState(db));
  }

  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let data = {};
    try { data = body ? JSON.parse(body) : {}; } catch {}
    const db = readDb();

    // Registro e inicio de sesión con PIN de 4 dígitos
    if (p === '/api/auth/register' && req.method === 'POST') {
      const name = String(data.name || '').trim();
      const group = ['Alpha', 'Beta', 'Gamma', 'Omega'].includes(data.group) ? data.group : 'Alpha';
      const pin = String(data.pin || '').trim();
      if (!name) return sendJson(res, 400, { error: 'Escribe un nombre de usuario' });
      if (!/^\d{4}$/.test(pin)) return sendJson(res, 400, { error: 'La contraseña debe ser de exactamente 4 números' });
      if (db.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
        return sendJson(res, 400, { error: 'Ese nombre ya existe, usa "Iniciar sesión"' });
      }
            const player = { id: 'p' + Date.now(), name, group, pin };

      db.players.push(player);
      writeDb(db);
      const { pin: _, ...safe } = player;
      return sendJson(res, 200, safe);
    }

    if (p === '/api/auth/login' && req.method === 'POST') {
      const name = String(data.name || '').trim();
      const pin = String(data.pin || '').trim();
      const player = db.players.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!player) return sendJson(res, 400, { error: 'Usuario no encontrado' });
      if (player.pin !== pin) return sendJson(res, 400, { error: 'PIN de 4 dígitos incorrecto' });
      const { pin: _, ...safe } = player;
      return sendJson(res, 200, safe);
    }

    if (p === '/api/auth/admin' && req.method === 'POST') {
      if (String(data.pin || '') !== ADMIN_PIN) return sendJson(res, 400, { error: 'PIN de administrador incorrecto' });
      return sendJson(res, 200, { ok: true });
    }

    // Administración de jugadores y grupos
    if (p.startsWith('/api/players/') && req.method === 'PATCH') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const id = p.split('/').pop();
      const pl = db.players.find((x) => x.id === id);
      if (pl && ['Alpha', 'Beta', 'Gamma', 'Omega'].includes(data.group)) {
        pl.group = data.group;
        pl.color = GROUP_COLORS[data.group];
      }
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p.startsWith('/api/players/') && req.method === 'DELETE') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const id = p.split('/').pop();
      db.players = db.players.filter((x) => x.id !== id);
      db.deaths = db.deaths.filter((x) => x.playerId !== id);
      db.matches = db.matches.filter((x) => x.a !== id && x.b !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    // Cementerio (Muertes indicando ruta)
    if (p === '/api/deaths' && req.method === 'POST') {
      const d = { id: 'd' + Date.now(), ts: Date.now(), ...data };
      db.deaths.unshift(d);
      writeDb(db);
      return sendJson(res, 200, d);
    }

    if (p.startsWith('/api/deaths/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      db.deaths = db.deaths.filter((x) => x.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    // Configuración de Torneo (Admin)
    if (p === '/api/tournament' && req.method === 'PUT') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      db.tournament = {
        title: String(data.title || db.tournament.title),
        banner: String(data.banner || ''),
        description: String(data.description || '')
      };
      writeDb(db);
      return sendJson(res, 200, db.tournament);
    }

    // Combates BO1 por grupo (Admin decide ganador y puntos por Pokémon derrotados)
    if (p === '/api/matches' && req.method === 'POST') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const pa = db.players.find((x) => x.id === data.a);
      const m = {
        id: 'm' + Date.now(),
        ts: Date.now(),
        group: data.group || pa?.group || 'Alpha',
        round: Number(data.round || 1),
        a: data.a,
        b: data.b,
        winner: data.winner || null,
        ptsA: Number(data.ptsA || 0),
        ptsB: Number(data.ptsB || 0)
      };
      db.matches.push(m);
      writeDb(db);
      return sendJson(res, 200, m);
    }

    if (p === '/api/matches/generate' && req.method === 'POST') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const targetGroups = data.group === 'ALL' ? ['Alpha', 'Beta', 'Gamma', 'Omega'] : [data.group];
      let added = 0;
      targetGroups.forEach((g) => {
        const list = db.players.filter((x) => x.group === g);
        if (list.length < 2) return;
        // Mezclar aleatoriamente para el BO1
        const shuffled = [...list].sort(() => Math.random() - 0.5);
        for (let i = 0; i < shuffled.length; i += 2) {
          if (shuffled[i + 1]) {
            db.matches.push({
              id: 'm' + Date.now() + '_' + added,
              ts: Date.now(),
              group: g,
              round: Number(data.round || 1),
              a: shuffled[i].id,
              b: shuffled[i + 1].id,
              winner: null,
              ptsA: 0,
              ptsB: 0
            });
            added++;
          }
        }
      });
      writeDb(db);
      return sendJson(res, 200, { added });
    }

    if (p.startsWith('/api/matches/') && req.method === 'PATCH') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const id = p.split('/').pop();
      const m = db.matches.find((x) => x.id === id);
      if (m) {
        m.winner = data.winner || null;
        m.ptsA = Number(data.ptsA || 0);
        m.ptsB = Number(data.ptsB || 0);
      }
      writeDb(db);
      return sendJson(res, 200, m || {});
    }

    if (p.startsWith('/api/matches/') && req.method === 'DELETE') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      const id = p.split('/').pop();
      db.matches = db.matches.filter((x) => x.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p === '/api/matches' && req.method === 'DELETE') {
      if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
      if (data.group && data.group !== 'ALL') db.matches = db.matches.filter((m) => m.group !== data.group);
      else db.matches = [];
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    let filePath = path.join(PUBLIC, p === '/' ? 'index.html' : p);
    if (!filePath.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
    fs.readFile(filePath, (err, content) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'text/plain' });
      res.end(content);
    });
  });
}).listen(PORT, () => console.log(`Locke server en http://localhost:${PORT}`));
