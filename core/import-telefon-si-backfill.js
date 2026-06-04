// Script one-time: populează telefon în `angajatori` din Excel și face backfill
// pe `certificate` (reprezentant_legal + telefon) din `angajatori` prin CIF.
//
// Rulare: node core/import-telefon-si-backfill.js
//
// NU modifică logica existentă din database.js — folosește schema lui
// (db.initSchema() asigură coloanele noi prin addEditColumns) și deschide o
// conexiune brută better-sqlite3 pe ACELAȘI DB_PATH, în mod WAL.

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const SheetJS = require('xlsx');
const db = require('./database');

const DB_PATH = path.join(__dirname, '..', 'data', 'certificat.db');

function main() {
  // 0. Asigură schema — coloanele noi (telefon / reprezentant_legal) sunt
  //    create de addEditColumns() apelat din initSchema(). Trebuie ÎNAINTE de PASUL 1.
  db.initSchema();

  // Conexiune brută pe același DB ca database.js.
  const conn = new Database(DB_PATH);
  conn.pragma('journal_mode = WAL');
  conn.pragma('busy_timeout = 5000');

  // ─── PASUL 1 — Populează telefon în angajatori din Excel ──────────────────
  const filePath = path.join(__dirname, '..', 'data', 'IM_RaportInspectorAngajator(8).xlsx');
  if (!fs.existsSync(filePath)) {
    throw new Error('Fișierul IM_RaportInspectorAngajator(8).xlsx lipsește din folderul data/');
  }

  // Citire în mod dense, exact ca importAngajatori din database.js.
  const wb = SheetJS.readFile(filePath, { dense: true });
  const ws = wb.Sheets[wb.SheetNames[0]];

  // Map cuiStr -> telefon (doar telefoane existente, nenule, trimuite).
  const telefoane = new Map();
  for (let i = 7; i < ws.length; i++) {
    const row = ws[i];
    if (!row) continue;

    const cui = row[3]?.v;
    if (!cui) continue;

    // cuiStr identic cu importAngajatori.
    const cuiStr = String(Math.round(Number(cui)));
    if (cuiStr === 'NaN' || cuiStr === '0') continue;

    const telRaw = row[13]?.v;
    if (telRaw === undefined || telRaw === null) continue;

    const telStr = String(telRaw).trim();
    if (!telStr) continue;

    telefoane.set(cuiStr, telStr);
  }

  const updateTelefon = conn.prepare(`
    UPDATE angajatori SET telefon = ?
    WHERE cui = ? AND (telefon IS NULL OR telefon = '')
  `);

  const updateTelefonMany = conn.transaction((map) => {
    let changed = 0;
    for (const [cui, telefon] of map) {
      changed += updateTelefon.run(telefon, cui).changes;
    }
    return changed;
  });

  const telefoaneActualizate = updateTelefonMany(telefoane);
  console.log(
    `PASUL 1 — telefoane în angajatori: ${telefoaneActualizate} rânduri actualizate ` +
    `(din ${telefoane.size} CUI-uri cu telefon găsite în Excel).`
  );

  // ─── PASUL 2 — Backfill certificate (reprezentant_legal + telefon) ────────
  const backfill = conn.prepare(`
    UPDATE certificate
    SET reprezentant_legal = (
          SELECT a.reprezentant_legal FROM angajatori a
          WHERE a.cui = certificate.cif LIMIT 1),
        telefon = (
          SELECT a.telefon FROM angajatori a
          WHERE a.cui = certificate.cif LIMIT 1)
    WHERE EXISTS (SELECT 1 FROM angajatori a WHERE a.cui = certificate.cif)
  `);

  const certificateActualizate = backfill.run().changes;
  console.log(
    `PASUL 2 — backfill certificate (reprezentant_legal + telefon din angajatori): ` +
    `${certificateActualizate} certificate actualizate.`
  );

  conn.close();
}

try {
  main();
  process.exit(0);
} catch (err) {
  console.error('Eroare la import telefon / backfill:', err);
  process.exit(1);
}
