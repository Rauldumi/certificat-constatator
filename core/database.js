const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const XLSX = require('exceljs');

const DB_PATH = path.join(__dirname, '..', 'data', 'certificat.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function normalizeazaText(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/Ș/g, 's').replace(/ș/g, 's')
    .replace(/Ț/g, 't').replace(/ț/g, 't')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}


function initSchema() {
  const database = getDb();
  database.exec(`
    CREATE TABLE IF NOT EXISTS angajatori (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      cui                TEXT NOT NULL,
      angajator          TEXT NOT NULL,
      localitate         TEXT,
      judet              TEXT,
      adresa             TEXT,
      reprezentant_legal TEXT,
      cod_caen           TEXT,
      domeniu_caen       TEXT,
      forma_juridica     TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_angajatori_cui ON angajatori(cui);

    CREATE TABLE IF NOT EXISTS certificate (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      nr_certificat        INTEGER,
      serie                TEXT,
      data_eliberare       TEXT,
      cif                  TEXT NOT NULL,
      denumire_firma       TEXT,
      tip_document         TEXT,
      continut             TEXT,
      inspector_username   TEXT,
      inspector_nume       TEXT,
      status               TEXT DEFAULT 'activ',
      data_anulare         TEXT,
      nr_certificat_anulat TEXT,
      data_preluare        TEXT,
      sursa                TEXT DEFAULT 'app',
      created_at           DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_certificate_cif ON certificate(cif);
    CREATE INDEX IF NOT EXISTS idx_certificate_nr  ON certificate(nr_certificat);

    CREATE TABLE IF NOT EXISTS activitati (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      certificat_id INTEGER NOT NULL,
      nr_crt        INTEGER,
      denumire      TEXT,
      cod_caen      TEXT,
      adresa        TEXT,
      FOREIGN KEY (certificat_id) REFERENCES certificate(id)
    );

    CREATE TABLE IF NOT EXISTS caen (
      cod      TEXT PRIMARY KEY,
      denumire TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS import_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      fisier     TEXT NOT NULL,
      randuri    INTEGER,
      importat_la DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS jurnal (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      actiune        TEXT NOT NULL,
      certificat_id  INTEGER,
      nr_certificat  INTEGER,
      cif            TEXT,
      denumire_firma TEXT,
      user_nume      TEXT,
      detalii        TEXT,
      created_at     DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_jurnal_actiune ON jurnal(actiune);
    CREATE INDEX IF NOT EXISTS idx_jurnal_nr ON jurnal(nr_certificat);
  `);

  addEditColumns();
}

function addEditColumns() {
  const database = getDb();
  try { database.exec(`ALTER TABLE certificate ADD COLUMN editat_de TEXT`); } catch {}
  try { database.exec(`ALTER TABLE certificate ADD COLUMN editat_la DATETIME`); } catch {}
  try { database.exec(`ALTER TABLE certificate ADD COLUMN reactivat_de TEXT`); } catch {}
  try { database.exec(`ALTER TABLE certificate ADD COLUMN reactivat_la DATETIME`); } catch {}
  try { database.exec(`ALTER TABLE activitati ADD COLUMN adresa TEXT`); } catch {}
  try { database.exec(`ALTER TABLE angajatori ADD COLUMN telefon TEXT`); } catch {}
  try { database.exec(`ALTER TABLE certificate ADD COLUMN reprezentant_legal TEXT`); } catch {}
  try { database.exec(`ALTER TABLE certificate ADD COLUMN telefon TEXT`); } catch {}
}


async function importAngajatori(onProgress) {
  const database = getDb();

  const existing = database.prepare(
    `SELECT id FROM import_log WHERE fisier = 'IM_RaportInspectorAngajator(8).xlsx'`
  ).get();
  if (existing) return { skipped: true };

  const filePath = path.join(__dirname, '..', 'data', 'IM_RaportInspectorAngajator(8).xlsx');
  if (!fs.existsSync(filePath)) {
    throw new Error('Fișierul IM_RaportInspectorAngajator(8).xlsx lipsește din folderul data/');
  }

  const SheetJS = require('xlsx');
  const wb = SheetJS.readFile(filePath, { dense: true });
  const ws = wb.Sheets[wb.SheetNames[0]];

  const insert = database.prepare(`
    INSERT INTO angajatori (cui, angajator, localitate, judet, adresa, reprezentant_legal, cod_caen, domeniu_caen, forma_juridica)
    VALUES (@cui, @angajator, @localitate, @judet, @adresa, @reprezentant_legal, @cod_caen, @domeniu_caen, @forma_juridica)
  `);

  const insertMany = database.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });

  const rows = [];
  let count = 0;

  for (let i = 7; i < ws.length; i++) {
    const row = ws[i];
    if (!row) continue;

    const cui     = row[3]?.v;
    const angajat = row[2]?.v;
    if (!cui || !angajat) continue;

    const cuiStr = String(Math.round(Number(cui)));
    if (cuiStr === 'NaN' || cuiStr === '0') continue;

    rows.push({
      cui:                cuiStr,
      angajator:          String(angajat).trim(),
      localitate:         row[6]?.v  ? String(row[6].v).trim()  : null,
      judet:              row[7]?.v  ? String(row[7].v).trim()  : null,
      adresa:             row[10]?.v ? String(row[10].v).trim() : null,
      reprezentant_legal: row[11]?.v ? String(row[11].v).trim() : null,
      cod_caen:           row[15]?.v ? String(Math.round(Number(row[15].v))) : null,
      domeniu_caen:       row[16]?.v ? String(row[16].v).trim() : null,
      forma_juridica:     row[17]?.v ? String(row[17].v).trim() : null,
    });
    count++;
    if (onProgress && count % 5000 === 0) onProgress(count);
  }

  insertMany(rows);
  database.prepare(`INSERT INTO import_log (fisier, randuri) VALUES (?, ?)`).run('IM_RaportInspectorAngajator(8).xlsx', count);

  return { imported: count };
}

async function importCertificateExistente() {
  const database = getDb();

  const existing = database.prepare(
    `SELECT id FROM import_log WHERE fisier = 'Certificate_Autorizatii_Finalizat.xlsx'`
  ).get();
  if (existing) return { skipped: true };

  const filePath = path.join(__dirname, '..', 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
  if (!fs.existsSync(filePath)) {
    throw new Error('Fișierul Certificate_Autorizatii_Finalizat.xlsx lipsește din folderul data/');
  }

  const workbook = new XLSX.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.worksheets[0];

  const insert = database.prepare(`
    INSERT INTO certificate (nr_certificat, data_eliberare, cif, denumire_firma, status, inspector_nume, sursa)
    VALUES (@nr_certificat, @data_eliberare, @cif, @denumire_firma, @status, @inspector_nume, 'import_excel')
  `);

  const insertMany = database.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });

  const rows = [];
  let count = 0;

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const nrCert = row.getCell(4).value;
    const cif = row.getCell(6).value;
    if (!nrCert || !cif) return;

    const stareRaw = row.getCell(8).value;
    let status = 'activ';
    if (stareRaw) {
      const s = String(stareRaw).toLowerCase().trim();
      if (s === 'finalizat') status = 'finalizat';
      else if (s === 'respins') status = 'anulat';
    }

    const dataCell = row.getCell(5).value;
    let dataEliberare = null;
    if (dataCell) {
      if (dataCell instanceof Date) {
        dataEliberare = dataCell.toLocaleDateString('ro-RO');
      } else {
        dataEliberare = String(dataCell).trim();
      }
    }

    rows.push({
      nr_certificat:  Math.round(Number(nrCert)),
      data_eliberare: dataEliberare,
      cif:            String(Math.round(Number(cif))),
      denumire_firma: row.getCell(7).value ? String(row.getCell(7).value).trim() : null,
      status,
      inspector_nume: row.getCell(10).value ? String(row.getCell(10).value).trim() : null,
    });
    count++;
  });

  insertMany(rows);
  database.prepare(`INSERT INTO import_log (fisier, randuri) VALUES (?, ?)`).run('Certificate_Autorizatii_Finalizat.xlsx', count);

  return { imported: count };
}

async function importCaen() {
  const database = getDb();

  const existing = database.prepare(
    `SELECT id FROM import_log WHERE fisier = 'Corespondenta-CAEN-Rev.2-CAEN-Rev.3_Final_30.05.2025.xlsx'`
  ).get();
  if (existing) return { skipped: true };

  const filePath = path.join(__dirname, '..', 'data', 'Corespondenta-CAEN-Rev.2-CAEN-Rev.3_Final_30.05.2025.xlsx');
  if (!fs.existsSync(filePath)) {
    throw new Error('Fișierul Corespondenta-CAEN lipsește din folderul data/');
  }

  const ExcelJS = require('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.worksheets[0];

  const randuri = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber <= 6) return;
    const cod = row.getCell(3).value;
    const denumire = row.getCell(4).value;
    if (cod && denumire) {
      randuri.push({ cod: cod.toString().trim(), denumire: denumire.toString().trim() });
    }
  });

  const insert = database.prepare('INSERT OR REPLACE INTO caen (cod, denumire) VALUES (?, ?)');
  const insertMany = database.transaction((rows) => {
    for (const r of rows) insert.run(r.cod, r.denumire);
  });
  insertMany(randuri);

  database.prepare(`INSERT INTO import_log (fisier, randuri) VALUES (?, ?)`)
    .run('Corespondenta-CAEN-Rev.2-CAEN-Rev.3_Final_30.05.2025.xlsx', randuri.length);

  return { imported: randuri.length };
}

function getCaen() {
  return getDb().prepare('SELECT cod, denumire FROM caen ORDER BY cod').all();
}


function cautaAngajatorDupaCUI(cui) {
  return getDb().prepare(
    `SELECT * FROM angajatori WHERE cui = ? LIMIT 1`
  ).get(String(cui).trim());
}

function getCertificatDupaCif(cui) {
  return getDb().prepare(`
    SELECT denumire_firma, cif, reprezentant_legal, telefon FROM certificate
    WHERE cif = ? AND denumire_firma IS NOT NULL
    ORDER BY nr_certificat DESC LIMIT 1
  `).get(String(cui).trim());
}

function cautaAngajatoriDupaNume(termen) {
  const t = normalizeazaText(termen);
  return getDb().prepare(`
    SELECT * FROM angajatori
    WHERE LOWER(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        angajator,
        'ă','a'),'Ă','a'),'â','a'),'Â','a'),
        'î','i'),'Î','i'),'ș','s'),'Ș','s'),
        'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ?
    OR LOWER(angajator) LIKE ?
    LIMIT 20
  `).all(`%${t}%`, `%${termen.toLowerCase()}%`);
}

function cautaAngajatoriDupaCIF(termen) {
  if (!termen || termen.length < 3) return [];
  const db = getDb();
  const dinAngajatori = db.prepare(`
    SELECT cui, angajator FROM angajatori WHERE cui LIKE ? LIMIT 10
  `).all(`%${termen}%`);
  const cuiSet = new Set(dinAngajatori.map(a => a.cui));
  const ramase = 10 - dinAngajatori.length;
  let dinCertificate = [];
  if (ramase > 0) {
    dinCertificate = db.prepare(`
      SELECT cif AS cui, denumire_firma AS angajator
      FROM certificate
      WHERE cif LIKE ? AND denumire_firma IS NOT NULL
      GROUP BY cif
      ORDER BY MAX(nr_certificat) DESC
      LIMIT ?
    `).all(`%${termen}%`, ramase);
  }
  const rezultat = [...dinAngajatori];
  for (const c of dinCertificate) {
    if (!cuiSet.has(c.cui)) rezultat.push(c);
  }
  return rezultat;
}

function getCertificateActivePentruCIF(cif) {
  return getDb().prepare(
    `SELECT nr_certificat, data_eliberare, status, inspector_nume, denumire_firma
     FROM certificate
     WHERE cif = ? AND status IN ('activ', 'finalizat')
     ORDER BY nr_certificat DESC`
  ).all(String(cif).trim());
}

function anuleazaCertificateActivePentruCIF(cif) {
  const result = getDb().prepare(`
    UPDATE certificate
    SET status = 'anulat', data_anulare = date('now')
    WHERE cif = ? AND status IN ('activ', 'finalizat')
  `).run(String(cif).trim());
  return result.changes;
}

function getUrmatorulNrCertificat() {
  const row = getDb().prepare(
    `SELECT MAX(nr_certificat) as maxNr FROM certificate`
  ).get();
  return (row?.maxNr ?? 0) + 1;
}

function salveazaCertificat(data) {
  const database = getDb();
  const nrCertificat = getUrmatorulNrCertificat();

  const insertCert = database.prepare(`
    INSERT INTO certificate
      (nr_certificat, serie, data_eliberare, cif, denumire_firma, tip_document,
       continut, inspector_username, inspector_nume, reprezentant_legal, telefon, status, sursa)
    VALUES
      (@nr_certificat, @serie, @data_eliberare, @cif, @denumire_firma, @tip_document,
       @continut, @inspector_username, @inspector_nume, @reprezentant_legal, @telefon, 'activ', 'app')
  `);

  const insertActivitate = database.prepare(`
    INSERT INTO activitati (certificat_id, nr_crt, denumire, cod_caen, adresa)
    VALUES (@certificat_id, @nr_crt, @denumire, @cod_caen, @adresa)
  `);

  const tranzactie = database.transaction(() => {
    const result = insertCert.run({ ...data, nr_certificat: nrCertificat,
      reprezentant_legal: data.reprezentant_legal ?? null,
      telefon: data.telefon ?? null });
    const certId = result.lastInsertRowid;

    if (data.activitati && Array.isArray(data.activitati)) {
      for (const act of data.activitati) {
        insertActivitate.run({
          certificat_id: certId,
          nr_crt:        act.nrCrt,
          denumire:      act.denumire,
          cod_caen:      act.codCaen,
          adresa:        act.adresa ?? null,
        });
      }
    }
    return nrCertificat;
  });

  return tranzactie();
}

function getCertificatComplet(id) {
  const cert = getDb().prepare(
    `SELECT * FROM certificate WHERE id = ?`
  ).get(id);

  if (!cert) return null;

  const activitati = getDb().prepare(
    `SELECT id, nr_crt, denumire, cod_caen, adresa FROM activitati WHERE certificat_id = ? ORDER BY nr_crt`
  ).all(id);

  return { ...cert, activitati };
}

function actualizeazaCertificat(id, data) {
  const database = getDb();

  const updateCert = database.prepare(`
    UPDATE certificate SET
      cif                = @cif,
      denumire_firma     = @denumire_firma,
      tip_document       = @tip_document,
      continut           = @continut,
      inspector_nume     = @inspector_nume,
      reprezentant_legal = @reprezentant_legal,
      telefon            = @telefon,
      editat_de          = @editat_de,
      editat_la          = CURRENT_TIMESTAMP
    WHERE id = @id
  `);

  const deleteActivitati = database.prepare(
    `DELETE FROM activitati WHERE certificat_id = ?`
  );

  const insertActivitate = database.prepare(`
    INSERT INTO activitati (certificat_id, nr_crt, denumire, cod_caen, adresa)
    VALUES (@certificat_id, @nr_crt, @denumire, @cod_caen, @adresa)
  `);

  const tranzactie = database.transaction(() => {
    updateCert.run({
      id,
      cif:                data.cif,
      denumire_firma:     data.denumire_firma,
      tip_document:       data.tip_document,
      continut:           data.continut,
      inspector_nume:     data.inspector_nume,
      reprezentant_legal: data.reprezentant_legal ?? null,
      telefon:            data.telefon ?? null,
      editat_de:          data.editat_de,
    });

    deleteActivitati.run(id);

    if (data.activitati && Array.isArray(data.activitati)) {
      for (const act of data.activitati) {
        insertActivitate.run({
          certificat_id: id,
          nr_crt:        act.nrCrt,
          denumire:      act.denumire,
          cod_caen:      act.codCaen,
          adresa:        act.adresa ?? null,
        });
      }
    }
  });

  tranzactie();
  return true;
}

function anuleazaCertificat(id, nrCertificatAnulat) {
  return getDb().prepare(`
    UPDATE certificate
    SET status = 'anulat',
        data_anulare = date('now'),
        nr_certificat_anulat = ?
    WHERE id = ? AND status = 'activ'
  `).run(nrCertificatAnulat || null, id);
}

function marcheazaPreluat(id, dataPreluare) {
  return getDb().prepare(`
    UPDATE certificate
    SET data_preluare = ?
    WHERE id = ?
  `).run(dataPreluare, id);
}

function resetDataPreluare(id) {
  return getDb().prepare(`
    UPDATE certificate SET data_preluare = NULL WHERE id = ?
  `).run(id);
}

function getIstoricPentruUser(username, isAdmin) {
  return getDb().prepare(
    `SELECT c.*, GROUP_CONCAT(a.cod_caen || ' ' || a.denumire, ' | ') as activitati_text
     FROM certificate c
     LEFT JOIN activitati a ON a.certificat_id = c.id
     GROUP BY c.id
     ORDER BY c.nr_certificat DESC
     LIMIT 500`
  ).all();
}

function cautaCertificate(termen) {
  const n = normalizeazaText(termen);
  return getDb().prepare(`
    SELECT id, nr_certificat, data_eliberare, cif, denumire_firma,
           status, inspector_nume, editat_de
    FROM certificate
    WHERE LOWER(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        denumire_firma,
        'ă','a'),'Ă','a'),'â','a'),'Â','a'),
        'î','i'),'Î','i'),'ș','s'),'Ș','s'),
        'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ?
    OR LOWER(denumire_firma) LIKE ?
    OR cif LIKE ?
    OR CAST(nr_certificat AS TEXT) LIKE ?
    ORDER BY nr_certificat DESC
    LIMIT 50
  `).all(`%${n}%`, `%${termen.toLowerCase()}%`, `%${termen}%`, `%${termen}%`);
}

function cautaAdrese(termen) {
  if (!termen || termen.length < 2) return [];
  const t = normalizeazaText(termen);
  const like = `%${t}%`;
  const likeOrig = `%${termen}%`;

  const strazi = getDb().prepare(`
    SELECT nume, 'strada' as tip FROM strazi
    WHERE LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      nume,'ă','a'),'Ă','a'),'â','a'),'Â','a'),
      'î','i'),'Î','i'),'ș','s'),'Ș','s'),
      'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ? OR LOWER(nume) LIKE ?
    LIMIT 8
  `).all(like, likeOrig);

  const localitati = getDb().prepare(`
    SELECT nume, tip FROM localitati_bihor
    WHERE LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      nume,'ă','a'),'Ă','a'),'â','a'),'Â','a'),
      'î','i'),'Î','i'),'ș','s'),'Ș','s'),
      'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ? OR LOWER(nume) LIKE ?
    LIMIT 5
  `).all(like, likeOrig);

  const custom = getDb().prepare(`
    SELECT adresa as nume, 'custom' as tip FROM adrese_custom
    WHERE LOWER(adresa) LIKE ?
    ORDER BY folosit DESC
    LIMIT 5
  `).all(likeOrig);

  return [...custom, ...localitati, ...strazi];
}

function salveazaAdresaCustom(adresa) {
  if (!adresa || adresa.trim().length < 5) return;
  const db = getDb();
  try {
    db.prepare(`
      INSERT INTO adrese_custom (adresa, folosit) VALUES (?, 1)
      ON CONFLICT(adresa) DO UPDATE SET folosit = folosit + 1
    `).run(adresa.trim());
  } catch {}
}

function adaugaInJurnal(data) {
  return getDb().prepare(`
    INSERT INTO jurnal (actiune, certificat_id, nr_certificat, cif, denumire_firma, user_nume, detalii)
    VALUES (@actiune, @certificat_id, @nr_certificat, @cif, @denumire_firma, @user_nume, @detalii)
  `).run({
    actiune:        data.actiune ?? null,
    certificat_id:  data.certificat_id ?? null,
    nr_certificat:  data.nr_certificat ?? null,
    cif:            data.cif ?? null,
    denumire_firma: data.denumire_firma ?? null,
    user_nume:      data.user_nume ?? null,
    detalii:        data.detalii ?? null,
  });
}

function getJurnal() {
  return getDb().prepare(
    `SELECT * FROM jurnal ORDER BY created_at DESC, id DESC LIMIT 1000`
  ).all();
}

function cautaJurnal(termen) {
  const n = normalizeazaText(termen);
  return getDb().prepare(`
    SELECT * FROM jurnal
    WHERE LOWER(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        denumire_firma,
        'ă','a'),'Ă','a'),'â','a'),'Â','a'),
        'î','i'),'Î','i'),'ș','s'),'Ș','s'),
        'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ?
    OR LOWER(denumire_firma) LIKE ?
    OR LOWER(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
        user_nume,
        'ă','a'),'Ă','a'),'â','a'),'Â','a'),
        'î','i'),'Î','i'),'ș','s'),'Ș','s'),
        'ț','t'),'Ț','t'),'ş','s'),'ţ','t')
    ) LIKE ?
    OR LOWER(user_nume) LIKE ?
    OR cif LIKE ?
    OR CAST(nr_certificat AS TEXT) LIKE ?
    ORDER BY created_at DESC, id DESC
    LIMIT 1000
  `).all(`%${n}%`, `%${termen.toLowerCase()}%`, `%${n}%`, `%${termen.toLowerCase()}%`, `%${termen}%`, `%${termen}%`);
}

function invataDateAngajator(cif, reprezentant, telefon) {
  if (!cif) return;
  const database = getDb();
  try {
    if (reprezentant && reprezentant.trim()) {
      database.prepare(`UPDATE angajatori SET reprezentant_legal = ?
        WHERE cui = ? AND (reprezentant_legal IS NULL OR reprezentant_legal = '')`)
        .run(reprezentant.trim(), String(cif).trim());
    }
    if (telefon && telefon.trim()) {
      database.prepare(`UPDATE angajatori SET telefon = ?
        WHERE cui = ? AND (telefon IS NULL OR telefon = '')`)
        .run(telefon.trim(), String(cif).trim());
    }
  } catch {}
}

module.exports = {
  initSchema,
  importAngajatori,
  invataDateAngajator,
  importCertificateExistente,
  importCaen,
  getCaen,
  cautaAngajatorDupaCUI,
  getCertificatDupaCif,
  cautaAngajatoriDupaNume,
  cautaAngajatoriDupaCIF,
  getCertificateActivePentruCIF,
  getUrmatorulNrCertificat,
  salveazaCertificat,
  getCertificatComplet,
  actualizeazaCertificat,
  anuleazaCertificat,
  anuleazaCertificateActivePentruCIF,
  marcheazaPreluat,
  getIstoricPentruUser,
  cautaCertificate,
  cautaAdrese,
  salveazaAdresaCustom,
  resetDataPreluare,
  adaugaInJurnal,
  getJurnal,
  cautaJurnal,
};
