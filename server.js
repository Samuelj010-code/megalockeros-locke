const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const BIN_ID = '6b2a8d9b20bef432c73f31e8';
const API_KEY = '$2a$10$QW9el9.ZF2K2LcHfdBQvgOqK1F/uPfBgWcvApsegqTufmhcYC9fDC';

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const ADMIN_PIN = '9999';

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
  { id: 'p45', name: 'Deemo', group: 'Alpha', pin: '5831' },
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
  { id: 'p46', name: 'Samuelj10', group: 'Beta', pin: '2547' },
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

// Los 69 enfrentamientos oficiales (Rondas 1, 2 y 3 de los 4 grupos)
const OFFICIAL_FIXTURES = [
  // GRUPO ALPHA
  ['Alpha', 1, 'Nuxtein', 'Deemo'],
  ['Alpha', 1, 'Rubenyonaiquer', 'Rinto'],
  ['Alpha', 1, 'Ellanoteama4878', 'Superfiltro'],
  ['Alpha', 1, 'Dal_gnz', 'Xxzeroxx'],
  ['Alpha', 1, 'Werterstone', 'Nicobulba777'],
  ['Alpha', 1, 'Torosaurio-valiente544 simiol89', 'Tomaxi'],
  ['Alpha', 2, 'Nuxtein', 'Tomaxi'],
  ['Alpha', 2, 'Rubenyonaiquer', 'Xxzeroxx'],
  ['Alpha', 2, 'Ellanoteama4878', 'Torosaurio-valiente544 simiol89'],
  ['Alpha', 2, 'Dal_gnz', 'Deemo'],
  ['Alpha', 2, 'Superfiltro', 'Nicobulba777'],
  ['Alpha', 2, 'Rinto', 'Werterstone'],
  ['Alpha', 3, 'Nuxtein', 'Rinto'],
  ['Alpha', 3, 'Rubenyonaiquer', 'Nicobulba777'],
  ['Alpha', 3, 'Ellanoteama4878', 'Deemo'],
  ['Alpha', 3, 'Dal_gnz', 'Superfiltro'],
  ['Alpha', 3, 'Xxzeroxx', 'Torosaurio-valiente544 simiol89'],
  ['Alpha', 3, 'Werterstone', 'Tomaxi'],

  // GRUPO BETA
  ['Beta', 1, 'Jfsn', 'Kira'],
  ['Beta', 1, 'Jam45es', 'Black'],
  ['Beta', 1, 'Cromoevergrand', 'Loki'],
  ['Beta', 1, 'Matelamonica', 'Salex16'],
  ['Beta', 1, 'Kingajavi', 'Tiosanto'],
  ['Beta', 1, 'Samuelj10', 'Killandox'],
  ['Beta', 2, 'Jfsn', 'Black'],
  ['Beta', 2, 'Jam45es', 'Tiosanto'],
  ['Beta', 2, 'Cromoevergrand', 'Kira'],
  ['Beta', 2, 'Matelamonica', 'Loki'],
  ['Beta', 2, 'Salex16', 'Samuelj10'],
  ['Beta', 2, 'Kingajavi', 'Killandox'],
  ['Beta', 3, 'Jfsn', 'Matelamonica'],
  ['Beta', 3, 'Jam45es', 'Kira'],
  ['Beta', 3, 'Cromoevergrand', 'Kingajavi'],
  ['Beta', 3, 'Loki', 'Black'],
  ['Beta', 3, 'Salex16', 'Killandox'],
  ['Beta', 3, 'Tiosanto', 'Samuelj10'],

  // GRUPO GAMMA
  ['Gamma', 1, '.awebo', 'Ernepro0809'],
  ['Gamma', 1, 'Iam_duque', 'Jokih'],
  ['Gamma', 1, 'Yeibrami', 'Rayecarp'],
  ['Gamma', 1, 'Mijawm', 'Shaggy'],
  ['Gamma', 1, 'Aaron4261', 'Benjapokefan_32175'],
  ['Gamma', 1, 'Franquin03', '[Lord] Shenlong'],
  ['Gamma', 2, '.awebo', 'Mijawm'],
  ['Gamma', 2, 'Iam_duque', 'Franquin03'],
  ['Gamma', 2, 'Yeibrami', 'Aaron4261'],
  ['Gamma', 2, 'Shaggy', 'Rayecarp'],
  ['Gamma', 2, 'Ernepro0809', '[Lord] Shenlong'],
  ['Gamma', 2, 'Jokih', 'Benjapokefan_32175'],
  ['Gamma', 3, '.awebo', 'Aaron4261'],
  ['Gamma', 3, 'Iam_duque', 'Rayecarp'],
  ['Gamma', 3, 'Yeibrami', 'Shaggy'],
  ['Gamma', 3, 'Mijawm', 'Benjapokefan_32175'],
  ['Gamma', 3, 'Ernepro0809', 'Franquin03'],
  ['Gamma', 3, 'Jokih', '[Lord] Shenlong'],

  // GRUPO OMEGA
  ['Omega', 1, 'Galardi', 'Paco el taco'],
  ['Omega', 1, 'Pablopx', 'Xxjoyboy10xx'],
  ['Omega', 1, 'Justo', 'Flavionube'],
  ['Omega', 1, 'Blackgodevil3', 'Serrgio'],
  ['Omega', 1, 'Jorgenitales42', 'Zigurath'],
  ['Omega', 2, 'Galardi', 'Zigurath'],
  ['Omega', 2, 'Pablopx', 'Justo'],
  ['Omega', 2, 'Blackgodevil3', 'Xxjoyboy10xx'],
  ['Omega', 2, 'Jorgenitales42', 'Paco el taco'],
  ['Omega', 2, 'Flavionube', 'Serrgio'],
  ['Omega', 3, 'Galardi', 'Pablopx'],
  ['Omega', 3, 'Justo', 'Paco el taco'],
  ['Omega', 3, 'Blackgodevil3', 'Zigurath'],
  ['Omega', 3, 'Jorgenitales42', 'Flavionube'],
  ['Omega', 3, 'Xxjoyboy10xx', 'Serrgio']
];

function buildOfficialMatches(players) {
  const findOrMake = (name, group) => {
    let p = players.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!p) {
      p = { id: 'p_' + name.toLowerCase().replace(/[^a-z0-9]/g, ''), name, group, pin: '0000' };
      players.push(p);
    }
    return p.id;
  };

  return OFFICIAL_FIXTURES.map(([group, round, nameA, nameB], idx) => ({
    id: 'm_of_' + (idx + 1),
    ts: Date.now() + idx,
    group,
    round,
    a: findOrMake(nameA, group),
    b: findOrMake(nameB, group),
    winner: null,
    ptsA: 0,
    ptsB: 0
  }));
}

function defaultDb() {
  const players = JSON.parse(JSON.stringify(INITIAL_PLAYERS));
  return {
    version: 1,
    tournament: {
      title: 'Torneo Oficial · MegaLockeros',
      banner: 'https://unsplash.com',
      description: 'Torneo oficial dividido en 4 grupos independientes (Alpha, Beta, Gamma y Omega). Enfrentamientos al mejor de 1 (BO1). Cada Pokémon debilitado al rival suma puntos en la tabla de tu grupo.'
    },
    players,
    deaths: [],
    matches: buildOfficialMatches(players)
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
    INITIAL_PLAYERS.forEach((ip) => {
      if (!MEMORY_DB.players.some((x) => x.name.toLowerCase() === ip.name.toLowerCase())) {
        MEMORY_DB.players.push(ip);
      }
    });
    if (!Array.isArray(MEMORY_DB.matches) || MEMORY_DB.matches.length === 0) {
      MEMORY_DB.matches = buildOfficialMatches(MEMORY_DB.players);
    }
    writeDb(MEMORY_DB);
    console.log('Datos sincronizados con JSONBin en la nube.');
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
        const existing = db.players.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (existing) {
          if (existing.pin === '0000') {
            existing.pin = pin;
            existing.group = group;
            writeDb(db);
            const { pin: _, ...safe } = existing;
            return sendJson(res, 200, safe);
          }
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
