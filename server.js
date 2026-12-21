const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const GROUPS_SEED = {
  Alpha: [
    'NUXTEIN', 'RUBENYONAIQUER', 'ELLANOTEAMA4878', 'DAL__GNZ',
    'SUPERFILTRO', 'XXZEROXX', 'RINTO', 'DEEMO',
    'WERTERSTONE', 'TOROSAURIO-VALIENTE544 SIMIOL89', 'TOMAXI', 'NICOBULBA777'
  ],
  Beta: [
    'black_the_whisper', 'King.Javii', 'samuelj010', 'Alexander',
    'CromoEvergrand', 'jam45es', 'JFSN', 'Killandox',
    'Kiro', 'Loki', 'Mate', 'Tiosanto'
  ],
  Gamma: [
    'Awebo', '[Lord] ShenLong', 'Aaron', 'Benja_Drzke',
    'Ernepro0809', 'Franquin03', 'iam_duque', 'Mijael',
    'RayeCarp', 'Shaggy', 'Yeibrami', 'jokih'
  ],
  Omega: [
    'Galardi_0202_', 'JoyBoy', 'zigurath', '_.juuustooo._',
    'Flavionube', 'ironvzla', 'JorgeNitales42', 'Lucas64',
    'PabloPX06', 'paco el taco', 'Rubin', 'Trikinho___07xd'
  ]
};

const GROUP_COLORS = {
  Alpha: '#10b981',
  Beta: '#3b82f6',
  Gamma: '#a855f7',
  Omega: '#f59e0b'
};

function seedPlayers() {
  const list = [];
  let idx = 1;
  for (const [group, names] of Object.entries(GROUPS_SEED)) {
    for (const name of names) {
      list.push({ id: 'p' + idx++, name, group, color: GROUP_COLORS[group] });
    }
  }
  return list;
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) {
  const initDb = {
    version: 1,
    players: seedPlayers(),
    lockes: [{
      id: 'l1',
      name: 'Super N',
      region: 'Teselia',
      game: 'Pokémon Negro 2',
      status: 'En curso',
      rules: '• Primer Pokémon de cada ruta.\n• Mote obligatorio a cada captura.\n• Pokémon debilitado = muerto permanentemente.\n• No superar el nivel máximo del líder de gimnasio.\n• Cláusula de duplicados activa.'
    }],
    captures: [],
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

http.createServer((req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  const p = u.pathname;

  if (p === '/api/state' && req.method === 'GET') {
    const db = readDb();
    const v = Number(u.searchParams.get('v') || 0);
    if (v && v === db.version) return sendJson(res, 200, { same: true });
    return sendJson(res, 200, db);
  }

  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const data = body ? JSON.parse(body) : {};
    const db = readDb();

    if (p === '/api/players' && req.method === 'POST') {
      const grp = data.group || 'Alpha';
      const player = { id: 'p' + Date.now(), name: data.name, group: grp, color: data.color || GROUP_COLORS[grp] || '#10b981' };
      db.players.push(player);
      writeDb(db);
      return sendJson(res, 200, player);
    }

    if (p.startsWith('/api/players/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      db.players = db.players.filter((x) => x.id !== id);
      db.captures = db.captures.filter((x) => x.playerId !== id);
      db.deaths = db.deaths.filter((x) => x.playerId !== id);
      db.matches = db.matches.filter((x) => x.a !== id && x.b !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p.startsWith('/api/lockes/') && req.method === 'PUT') {
      const id = p.split('/').pop();
      const l = db.lockes.find((x) => x.id === id);
      if (l) Object.assign(l, data);
      writeDb(db);
      return sendJson(res, 200, l || {});
    }

    if (p === '/api/captures' && req.method === 'POST') {
      let c = db.captures.find((x) => x.route === data.route && x.playerId === data.playerId);
      if (c) Object.assign(c, data);
      else {
        c = { id: 'c' + Date.now(), alive: true, ...data };
        db.captures.push(c);
      }
      writeDb(db);
      return sendJson(res, 200, c);
    }

    if (p.startsWith('/api/captures/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      db.captures = db.captures.filter((x) => x.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p === '/api/deaths' && req.method === 'POST') {
      const d = { id: 'd' + Date.now(), ts: Date.now(), ...data };
      db.deaths.unshift(d);
      if (data.captureId) {
        const c = db.captures.find((x) => x.id === data.captureId);
        if (c) c.alive = false;
      }
      writeDb(db);
      return sendJson(res, 200, d);
    }

    if (p.startsWith('/api/deaths/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      const d = db.deaths.find((x) => x.id === id);
      if (d?.captureId) {
        const c = db.captures.find((x) => x.id === d.captureId);
        if (c) c.alive = true;
      }
      db.deaths = db.deaths.filter((x) => x.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p === '/api/matches' && req.method === 'POST') {
      const m = { id: 'm' + Date.now(), ts: Date.now(), round: data.round || 0, ...data };
      db.matches.push(m);
      writeDb(db);
      return sendJson(res, 200, m);
    }

    if (p === '/api/matches/generate' && req.method === 'POST') {
      const groups = ['Alpha', 'Beta', 'Gamma', 'Omega'];
      let added = 0;
      const exists = (a, b) => db.matches.some((m) => (m.a === a && m.b === b) || (!data.double && m.a === b && m.b === a));
      groups.forEach((g) => {
        const list = db.players.filter((x) => (x.group || 'Alpha') === g);
        if (list.length < 2) return;
        const arr = [...list];
        if (arr.length % 2) arr.push(null);
        const rounds = arr.length - 1;
        for (let r = 0; r < rounds; r++) {
          for (let i = 0; i < arr.length / 2; i++) {
            const p1 = arr[i], p2 = arr[arr.length - 1 - i];
            if (p1 && p2 && !exists(p1.id, p2.id)) {
              db.matches.push({ id: 'm' + Date.now() + '_' + added, ts: Date.now(), round: r + 1, a: p1.id, b: p2.id, winner: null });
              added++;
            }
          }
          arr.splice(1, 0, arr.pop());
        }
        if (data.double) {
          for (let r = 0; r < rounds; r++) {
            for (let i = 0; i < arr.length / 2; i++) {
              const p1 = arr[arr.length - 1 - i], p2 = arr[i];
              if (p1 && p2 && !exists(p1.id, p2.id)) {
                db.matches.push({ id: 'm' + Date.now() + '_' + added, ts: Date.now(), round: rounds + r + 1, a: p1.id, b: p2.id, winner: null });
                added++;
              }
            }
            arr.splice(1, 0, arr.pop());
          }
        }
      });
      writeDb(db);
      return sendJson(res, 200, { added });
    }

    if (p.startsWith('/api/matches/') && req.method === 'PATCH') {
      const id = p.split('/').pop();
      const m = db.matches.find((x) => x.id === id);
      if (m) m.winner = data.winner;
      writeDb(db);
      return sendJson(res, 200, m || {});
    }

    if (p.startsWith('/api/matches/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      db.matches = db.matches.filter((x) => x.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (p === '/api/matches' && req.method === 'DELETE') {
      db.matches = [];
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
