const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'certificat.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// 1. Creează tabelele dacă nu există
db.exec(`
  CREATE TABLE IF NOT EXISTS strazi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nume TEXT NOT NULL,
    sursa TEXT DEFAULT 'osm'
  );
  CREATE INDEX IF NOT EXISTS idx_strazi_nume ON strazi(nume);

  CREATE TABLE IF NOT EXISTS localitati_bihor (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nume TEXT NOT NULL,
    tip TEXT,
    sursa TEXT DEFAULT 'osm'
  );
  CREATE INDEX IF NOT EXISTS idx_localitati_nume ON localitati_bihor(nume);

  CREATE TABLE IF NOT EXISTS adrese_custom (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    adresa TEXT NOT NULL UNIQUE,
    folosit INTEGER DEFAULT 1,
    creat_la DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_adrese_custom ON adrese_custom(adresa);
`);

// 2. Citește JSON
const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'osm-bihor.json'), 'utf-8'));
const elements = raw.elements;

// 3. Import localități Bihor
const localitatiExistente = db.prepare('SELECT COUNT(*) as n FROM localitati_bihor').get();
if (localitatiExistente.n === 0) {
  const noduri = elements.filter(e => e.type === 'node' && e.tags?.name && e.tags?.place);
  const bihorNoduri = noduri.filter(e =>
    e.tags['siruta:county_code'] === 'BH' ||
    e.tags['is_in:county'] === 'Bihor' ||
    e.tags['siruta:county'] === 'Bihor'
  );

  const insertLoc = db.prepare('INSERT OR IGNORE INTO localitati_bihor (nume, tip) VALUES (?, ?)');
  const insertManyLoc = db.transaction((rows) => {
    for (const r of rows) insertLoc.run(r.nume, r.tip);
  });

  const locuniqueMap = new Map();
  for (const n of bihorNoduri) {
    if (!locuniqueMap.has(n.tags.name)) {
      locuniqueMap.set(n.tags.name, n.tags.place);
    }
  }

  insertManyLoc([...locuniqueMap.entries()].map(([nume, tip]) => ({ nume, tip })));
  console.log(`Localități importate: ${locuniqueMap.size}`);
} else {
  console.log('Localități: deja importate');
}

// 4. Import străzi
const straziExistente = db.prepare('SELECT COUNT(*) as n FROM strazi').get();
if (straziExistente.n === 0) {
  const ways = elements.filter(e => e.type === 'way' && e.tags?.name);

  const insertStrada = db.prepare('INSERT OR IGNORE INTO strazi (nume) VALUES (?)');
  const insertManyStrazi = db.transaction((names) => {
    for (const n of names) insertStrada.run(n);
  });

  const numeUnice = [...new Set(ways.map(e => e.tags.name).filter(Boolean))];
  insertManyStrazi(numeUnice);
  console.log(`Străzi importate: ${numeUnice.length}`);
} else {
  console.log('Străzi: deja importate');
}

console.log('Done.');
db.close();
