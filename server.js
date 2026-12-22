const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// ======= PEGA AQUÍ TUS DATOS DE JSONBIN.IO PARA QUE NO SE BORRE NADA =======
const BIN_ID = '6b2a8d9b20bef432c73f31e8';
const API_KEY = '$2a$10$QW9el9.ZF2K2LcHfdBQvgOqK1F/uPfBgWcvApsegqTufmhcYC9fDC';
// =========================================================================

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const ADMIN_PIN = '9999';

const GROUP_COLORS = {
  Alpha: '#10b981',
  Beta: '#3b82f6',
  Gamma: '#a855f7',
  Omega: '#f59e0b'
};

const INITIAL_PLAYERS = [
  // Grupo Alpha
  { id: 'p01', name: 'Nuxtein', group: 'Alpha', pin: '4821' },
  { id: 'p02', name: 'Rubenyonaiquer', group: 'Alpha', pin: '7395' },
  { id: 'p03', name: 'Ellanoteama4878', group: 'Alpha', pin: '1940' },
  { id: 'p04', name: 'Dal_gnz', group: 'Alpha', pin: '6274' },
  { id: 'p05', name: 'Superfiltro', group: 'Alpha', pin: '8512' },
  { id: 'p06', name: 'Xxzeroxx', group: 'Alpha', pin: '3068' },
  { id: 'p07', name: 'Rinto', group: 'Alpha', pin: '9425' },
  { id: 'p08', name: 'Werterstone', group: 'Alpha', pin: '5189' },
  { id: 'p09', name: 'Torosaurio-valiente544 simiol89', group: 'Alpha', pin: '2734' },
  { id: 'p10', name: 'Tomaxi', group: 'Alpha', pin: '7601' },
  { id: 'p11', name: 'Nicobulba777', group: 'Alpha', pin: '4093' },
  // Grupo Beta
  { id: 'p12', name: 'Jfsn', group: 'Beta', pin: '9857' },
  { id: 'p13', name: 'Jam45es', group: 'Beta', pin: '8204' },
  { id: 'p14', name: 'Cromoevergrand', group: 'Beta', pin: '3619' },
  { id: 'p15', name: 'Matelamonica', group: 'Beta', pin: '5082' },
  { id: 'p16', name: 'Loki', group: 'Beta', pin: '9736' },
  { id: 'p17', name: 'Black', group: 'Beta', pin: '2450' },
  { id: 'p18', name: 'Kira', group: 'Beta', pin: '6817' },
  { id: 'p19', name: 'Salex16', group: 'Beta', pin: '1593' },
  { id: 'p20', name: 'Kingajavi', group: 'Beta', pin: '7941' },
  { id: 'p21', name: 'Tiosanto', group: 'Beta', pin: '4268' },
  { id: 'p22', name: 'Killandox', group: 'Beta', pin: '8375' },
  // Grupo Gamma
  { id: 'p23', name: '.awebo', group: 'Gamma', pin: '3129' },
  { id: 'p24', name: 'Iam_duque', group: 'Gamma', pin: '5406' },
  { id: 'p25', name: 'Yeibrami', group: 'Gamma', pin: '1758' },
  { id: 'p26', name: 'Mijawm', group: 'Gamma', pin: '9462' },
  { id: 'p27', name: 'Shaggy', group: 'Gamma', pin: '2837' },
  { id: 'p28', name: 'Ernepro0809', group: 'Gamma', pin: '6194' },
  { id: 'p29', name: 'Rayecarp', group: 'Gamma', pin: '7503' },
  { id: 'p30', name: 'Jokih', group: 'Gamma', pin: '4389' },
  { id: 'p31', name: 'Aaron4261', group: 'Gamma', pin: '8026' },
  { id: 'p32', name: 'Franquin03', group: 'Gamma', pin: '3671' },
  { id: 'p33', name: 'Benjapokefan_32175', group: 'Gamma', pin: '5940' },
  { id: 'p34', name: '[Lord] Shenlong', group: 'Gamma', pin: '9152' },
  // Grupo Omega
  { id: 'p35', name: 'Galardi', group: 'Omega', pin: '2684' },
  { id: 'p36', name: 'Pablopx', group: 'Omega', pin: '7318' },
  { id: 'p37', name: 'Justo', group: 'Omega', pin: '6920' },
  { id: 'p38', name: 'Blackgodevil3', group: 'Omega', pin: '4185' },
  { id: 'p39', name: 'Jorgenitales42', group: 'Omega', pin: '8531' },
  { id: 'p40', name: 'Paco el taco', group: 'Omega', pin: '2076' },
  { id: 'p41', name: 'Flavionube', group: 'Omega', pin: '9348' },
  { id: 'p42', name: 'Xxjoyboy10xx', group: 'Omega', pin: '5712' },
  { id: 'p43', name: 'Zigurath', group: 'Omega', pin: '1490' },
  { id: 'p44', name: 'Serrgio', group: 'Omega', pin: '7864' }
];

function defaultDb() {
  return {
    version: 1,
    tournament: {
      title: 'Torneo Oficial · MegaLockeros',
      banner: 'https://unsplash.com',
      description: 'Torneo oficial dividido en 4 grupos independientes (Alpha, Beta, Gamma y Omega). Enfrentamientos al mejor de 1 (BO1). Cada Pokémon debilitado al rival suma puntos en la tabla de tu grupo.'
    },
    players: INITIAL_PLAYERS,
    deaths: [],
    matches: []
  };
}

let MEMORY_DB = defaultDb();
const hasCloud = BIN_ID && !BIN_ID.startsWith('PEGA_') && API_KEY && !API_KEY.startsWith('PEGA_');

function cloudGet() {
  return new Promise((resolve) => {
    if (!hasCloud) return resolve(null);
    const req = https.request({
      hostname: 'api.jsonbin.io',
      path: `/v3/b/${BIN_ID}/latest`,
      method: 'GET',
      headers: { 'X-Master-Key': API_KEY }
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          const j = JSON.parse(data);
          resolve(j.record && Array.isArray(j.record.players) ? j.record : null);
        } catch { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function cloudSave(db) {
  if (!hasCloud) return;
  const payload = JSON.stringify(db);
  const req = https.request({
    hostname: 'api.jsonbin.io',
    path: `/v3/b/${BIN_ID}`,
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': API_KEY,
      'Content-Length': Buffer.byteLength(payload)
    }
  });
  req.on('error', () => {});
  req.write(payload);
  req.end();
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (fs.existsSync(DB_FILE)) {
  try { MEMORY_DB = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch {}
}

const readDb = () => MEMORY_DB;
function writeDb(db) {
  db.version = (db.version || 0) + 1;
  MEMORY_DB = db;
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); } catch {}
  cloudSave(db);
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

async function start() {
  const remote = await cloudGet();
  if (remote) {
    MEMORY_DB = remote;
    console.log('Datos cargados desde JSONBin en la nube.');
  } else {
    writeDb(MEMORY_DB);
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

      if (p === '/api/auth/register' && req.method === 'POST') {
        const name = String(data.name || '').trim();
        const group = ['Alpha', 'Beta', 'Gamma', 'Omega'].includes(data.group) ? data.group : 'Alpha';
        const pin = String(data.pin || '').trim();
        if (!name) return sendJson(res, 400, { error: 'Escribe un nombre de usuario' });
        if (!/^\d{4}$/.test(pin)) return sendJson(res, 400, { error: 'La contraseña debe ser de exactamente 4 números' });
        if (db.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
          return sendJson(res, 400, { error: 'Ese nombre ya existe, usa "Ya tengo cuenta"' });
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

      if (p.startsWith('/api/players/') && req.method === 'PATCH') {
        if (data.adminPin !== ADMIN_PIN) return sendJson(res, 403, { error: 'Solo administrador' });
        const id = p.split('/').pop();
        const pl = db.players.find((x) => x.id === id);
        if (pl && ['Alpha', 'Beta', 'Gamma', 'Omega'].includes(data.group)) pl.group = data.group;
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
}

start();
