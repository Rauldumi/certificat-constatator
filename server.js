const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const db = require('./core/database');

const app = express();

let sesiuneActiva = null;
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'dist', 'certificat-constatator', 'browser')));

try {
  db.initSchema();
  console.log('[DB] Schema initializata');
} catch (err) {
  console.error('[DB] Eroare schema:', err.message);
}


app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'pong din Express!' });
});


app.get('/api/caen', async (_req, res) => {
  try {
    const workbook = new ExcelJS.Workbook();
    const filePath = path.join(__dirname, 'data', 'Corespondenta-CAEN-Rev.2-CAEN-Rev.3_Final_30.05.2025.xlsx');
    await workbook.xlsx.readFile(filePath);

    const sheet = workbook.worksheets[0];
    const caenList = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber <= 6) return;
      const cod = row.getCell(3).value;
      const denumire = row.getCell(4).value;
      if (cod && denumire) {
        caenList.push({ cod: cod.toString().trim(), denumire: denumire.toString().trim() });
      }
    });

    res.json({ success: true, data: caenList });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});


function normalizeazaUser(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/ă/g, 'a').replace(/â/g, 'a').replace(/î/g, 'i')
    .replace(/ș/g, 's').replace(/ş/g, 's')
    .replace(/ț/g, 't').replace(/ţ/g, 't')
    .trim();
}

app.post('/api/auth/login', (req, res) => {
  try {
    const { user, parola } = req.body;
    const usersPath = path.join(__dirname, 'core', 'users.json');
    const users = JSON.parse(fs.readFileSync(usersPath, 'utf-8'));
    const found = users.find(u =>
      normalizeazaUser(u.user) === normalizeazaUser(user) &&
      u.parola === parola
    );
    if (found) {
      res.json({ success: true, data: { user: found.user, nume: found.nume, rol: found.rol } });
    } else {
      res.json({ success: false, error: 'Utilizator sau parolă incorectă' });
    }
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});


app.get('/api/angajatori/cui/:cui', (req, res) => {
  try {
    const angajator = db.cautaAngajatorDupaCUI(req.params.cui);
    if (angajator) {
      return res.json({ success: true, data: {
        cif: angajator.cui,
        denumire: angajator.angajator,
        stare: '',
        reprezentant_legal: angajator.reprezentant_legal || '',
        telefon: angajator.telefon || ''
      }});
    }
    const fallback = db.getCertificatDupaCif(req.params.cui);
    if (fallback) {
      return res.json({ success: true, data: {
        cif: fallback.cif,
        denumire: fallback.denumire_firma,
        stare: '',
        reprezentant_legal: fallback.reprezentant_legal || '',
        telefon: fallback.telefon || ''
      }});
    }
    res.json({ success: false, error: 'CIF negăsit' });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.get('/api/angajatori/db/:cui', (req, res) => {
  try {
    res.json(db.cautaAngajatorDupaCUI(req.params.cui));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/angajatori/search', (req, res) => {
  try {
    res.json(db.cautaAngajatoriDupaNume(req.query.q || ''));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/angajatori/search-cif', (req, res) => {
  try {
    res.json(db.cautaAngajatoriDupaCIF(req.query.q || ''));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/adrese/search', (req, res) => {
  try {
    res.json(db.cautaAdrese(req.query.q || ''));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/adrese/custom', (req, res) => {
  try {
    db.salveazaAdresaCustom(req.body.adresa);
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});


app.get('/api/certificate/next-number', (_req, res) => {
  try {
    const nextNumber = db.getUrmatorulNrCertificat();
    res.json({ success: true, lastNumber: nextNumber - 1, nextNumber });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.get('/api/certificate/active/:cif', (req, res) => {
  try {
    res.json(db.getCertificateActivePentruCIF(req.params.cif));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/certificate/search', (req, res) => {
  try {
    res.json(db.cautaCertificate(req.query.q || ''));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/certificate', (req, res) => {
  try {
    const nrCertificat = db.salveazaCertificat(req.body);

    db.invataDateAngajator(req.body.cif, req.body.reprezentant_legal, req.body.telefon);

    try {
      db.adaugaInJurnal({
        actiune: 'Creat',
        certificat_id: null,
        nr_certificat: nrCertificat,
        cif: req.body.cif,
        denumire_firma: req.body.denumire_firma,
        user_nume: req.body.inspector_nume,
        detalii: null,
      });
    } catch (jErr) {
      console.error('[Jurnal] Eroare la logare creare:', jErr.message);
    }

    res.json({ success: true, nrCertificat });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});


app.get('/api/certificate/excel/:cif', async (req, res) => {
  try {
    const workbook = new ExcelJS.Workbook();
    const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
    await workbook.xlsx.readFile(filePath);

    const sheet = workbook.worksheets[0];
    const certificate = [];
    const cif = req.params.cif;

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const cifRow = row.getCell(6).value;
      const stareNormalizata = row.getCell(8).value?.toString().trim().toUpperCase() ?? '';
      const esteActiv = stareNormalizata !== 'RESPINS' && stareNormalizata !== 'ANULAT';
      if (cifRow && cifRow.toString().trim() === cif.toString().trim() && esteActiv) {
        certificate.push({
          nrInregistrare: row.getCell(4).value,
          denumire:       row.getCell(7).value?.toString().trim() || '',
          stare:          row.getCell(8).value?.toString().trim() || '',
        });
      }
    });

    res.json({ success: true, data: certificate });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.post('/api/certificate/valideaza', async (req, res) => {
  try {
    const {
      cif, denumireAngajator, nrCertificat, data, tipDocument, continut,
      serie, inspector_username, inspector_nome, activitati, numeInspector, semnatar,
      reprezentant_legal, telefon,
    } = req.body;

    let certificateAnulateAuto = [];
    try {
      certificateAnulateAuto = db.getCertificateActivePentruCIF(cif) || [];
    } catch (jErr) {
      console.error('[Jurnal] Eroare la citirea certificatelor active:', jErr.message);
    }

    db.anuleazaCertificateActivePentruCIF(cif);

    const nrSalvat = db.salveazaCertificat({
      serie:              (serie ?? '').toString(),
      data_eliberare:     data,
      cif,
      denumire_firma:     denumireAngajator,
      tip_document:       tipDocument,
      continut,
      inspector_username,
      inspector_nume:     inspector_nome,
      reprezentant_legal,
      telefon,
      activitati,
    });

    db.invataDateAngajator(cif, reprezentant_legal, telefon);

    try {
      db.adaugaInJurnal({
        actiune: 'Creat',
        certificat_id: null,
        nr_certificat: nrSalvat,
        cif,
        denumire_firma: denumireAngajator,
        user_nume: inspector_nome,
        detalii: null,
      });
    } catch (jErr) {
      console.error('[Jurnal] Eroare la logare creare (valideaza):', jErr.message);
    }

    for (const certAnulat of certificateAnulateAuto) {
      try {
        db.adaugaInJurnal({
          actiune: 'Anulat automat',
          certificat_id: null,
          nr_certificat: certAnulat.nr_certificat,
          cif,
          denumire_firma: certAnulat.denumire_firma,
          user_nume: inspector_nome,
          detalii: 'Anulat automat la validarea certificatului nr. ' + nrSalvat,
        });
      } catch (jErr) {
        console.error('[Jurnal] Eroare la logare anulare automata:', jErr.message);
      }
    }

    const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const sheet = workbook.worksheets[0];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const cifRow = row.getCell(6).value;
      if (cifRow && cifRow.toString().trim() === cif.toString().trim()) {
        const stare = row.getCell(8).value?.toString().trim().toUpperCase() ?? '';
        if (stare === 'ACTIV' || stare === 'FINALIZAT') {
          row.getCell(8).value = 'Anulat';
        }
      }
    });

    const headerRow = sheet.getRow(1);
    if (!headerRow.getCell(12).value) headerRow.getCell(12).value = 'Reprez. Legal';
    if (!headerRow.getCell(13).value) headerRow.getCell(13).value = 'Telefon';
    headerRow.commit && headerRow.commit();

    sheet.insertRow(2, [
      null, null, null,
      nrSalvat,
      data,
      cif,
      denumireAngajator,
      'Activ',
      'Program',
      numeInspector,
      null,                       // K = Data Preluarii (gol)
      reprezentant_legal || '',   // L
      telefon || '',              // M
    ]);

    await workbook.xlsx.writeFile(filePath);

    res.json({ success: true, nrCertificat: nrSalvat });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.post('/api/certificate/excel-save', async (req, res) => {
  try {
    const workbook = new ExcelJS.Workbook();
    const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
    await workbook.xlsx.readFile(filePath);

    const sheet = workbook.worksheets[0];
    const data = req.body;
    const headerRow = sheet.getRow(1);
    if (!headerRow.getCell(12).value) headerRow.getCell(12).value = 'Reprez. Legal';
    if (!headerRow.getCell(13).value) headerRow.getCell(13).value = 'Telefon';
    headerRow.commit && headerRow.commit();
    sheet.insertRow(2, [
      null, null, null,
      data.nrCertificat,
      data.data,
      data.cif,
      data.denumireAngajator,
      'Activ',
      'Program',
      data.numeInspector,
      null,                            // K = Data Preluarii (gol)
      data.reprezentant_legal || '',   // L
      data.telefon || '',              // M
    ]);
    await workbook.xlsx.writeFile(filePath);
    res.json({ success: true, nrCertificat: data.nrCertificat });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});


app.post('/api/istoric', (req, res) => {
  try {
    const { username, isAdmin } = req.body;
    res.json(db.getIstoricPentruUser(username, isAdmin));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jurnal', (_req, res) => {
  try {
    res.json(db.getJurnal());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/jurnal/search', (req, res) => {
  try {
    res.json(db.cautaJurnal(req.query.q || ''));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/print-content', (req, res) => {
  const { htmlContent } = req.body;
  if (!htmlContent) {
    return res.json({ success: false, error: 'htmlContent lipsește' });
  }
  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 20mm 25mm; font-family: 'Times New Roman', Times, serif; font-size: 12pt; color: black; }
  </style>
</head>
<body>${htmlContent}</body>
</html>`;
  res.json({ success: true, html: fullHtml });
});



app.get('/api/certificate/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalid' });
    const cert = db.getCertificatComplet(id);
    if (!cert) return res.status(404).json({ error: 'Certificat negăsit' });
    res.json(cert);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/certificate/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalid' });
    const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
    try {
      const fd = fs.openSync(filePath, 'r+');
      fs.closeSync(fd);
    } catch (err) {
      if (err.code === 'EBUSY') {
        return res.json({ success: false, error: `EBUSY: resource busy or locked, open '${filePath}'` });
      }
    }
    let certVechi = null;
    try {
      certVechi = db.getCertificatComplet(id);
    } catch (jErr) {
      console.error('[Jurnal] Eroare la citirea certificatului vechi:', jErr.message);
    }

    db.actualizeazaCertificat(id, req.body);
    const cert = db.getCertificatComplet(id);
    if (cert) {
      db.invataDateAngajator(cert.cif, cert.reprezentant_legal, cert.telefon);
    }
    if (cert && cert.nr_certificat) {
      try {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(filePath);
        const sheet = workbook.worksheets[0];
        const headerRow = sheet.getRow(1);
        if (!headerRow.getCell(12).value) headerRow.getCell(12).value = 'Reprez. Legal';
        if (!headerRow.getCell(13).value) headerRow.getCell(13).value = 'Telefon';
        headerRow.commit && headerRow.commit();
        sheet.eachRow((row) => {
          const val = row.getCell(4).value;
          if (val !== null && val !== undefined && Number(val) === cert.nr_certificat) {
            row.getCell(6).value = cert.cif;
            row.getCell(7).value = cert.denumire_firma;
            row.getCell(12).value = cert.reprezentant_legal || '';
            row.getCell(13).value = cert.telefon || '';
          }
        });
        await workbook.xlsx.writeFile(filePath);
      } catch (excelErr) {
        console.error('[Excel] Eroare la actualizare Excel:', excelErr.message);
      }
    }

    try {
      if (cert) {
        const schimbari = [];
        if (certVechi) {
          if (certVechi.cif !== cert.cif) {
            schimbari.push(`CIF: ${certVechi.cif} → ${cert.cif}`);
          }
          if (certVechi.denumire_firma !== cert.denumire_firma) {
            schimbari.push(`Denumire: ${certVechi.denumire_firma} → ${cert.denumire_firma}`);
          }
          if (certVechi.tip_document !== cert.tip_document) {
            schimbari.push(`Tip document: ${certVechi.tip_document} → ${cert.tip_document}`);
          }
          if (certVechi.continut !== cert.continut) {
            schimbari.push('Conținut modificat');
          }

          // Comparare activitate cu activitate (vechi din SQLite vs nou din req.body).
          // SQLite (getCertificatComplet): denumire, cod_caen (fără adresa).
          // req.body (formular): denumire, codCaen (fără adresa în fluxul curent).
          const norm = (v) => (v === null || v === undefined) ? '' : String(v).trim();
          const actVechi = Array.isArray(certVechi.activitati) ? certVechi.activitati : [];
          const actNoi = Array.isArray(req.body.activitati) ? req.body.activitati : [];
          const maxLen = Math.max(actVechi.length, actNoi.length);

          for (let i = 0; i < maxLen; i++) {
            const av = actVechi[i];
            const an = actNoi[i];

            if (av && an) {
              const denV = norm(av.denumire);
              const denN = norm(an.denumire ?? an.denumireActivitate);
              if (denV !== denN) {
                schimbari.push(`Activitate ${i + 1} denumire: ${denV} → ${denN}`);
              }

              const codV = norm(av.cod_caen);
              const codN = norm(an.codCaen ?? an.cod_caen);
              if (codV !== codN) {
                schimbari.push(`Activitate ${i + 1} cod CAEN: ${codV} → ${codN}`);
              }

              const adrV = norm(av.adresa);
              const adrN = norm(an.adresa);
              if (adrV !== adrN) {
                schimbari.push(`Activitate ${i + 1} adresă: ${adrV} → ${adrN}`);
              }
            } else if (an && !av) {
              schimbari.push(`Activitate ${i + 1} adăugată`);
            } else if (av && !an) {
              schimbari.push(`Activitate ${i + 1} ștearsă`);
            }
          }
        }
        db.adaugaInJurnal({
          actiune: 'Editat',
          certificat_id: id,
          nr_certificat: cert.nr_certificat,
          cif: cert.cif,
          denumire_firma: cert.denumire_firma,
          user_nume: req.body.editat_de_nume,
          detalii: schimbari.length ? schimbari.join('; ') : null,
        });
      }
    } catch (jErr) {
      console.error('[Jurnal] Eroare la logare editare:', jErr.message);
    }

    res.json({ success: true });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.patch('/api/certificate/:id/anuleaza', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalid' });

    const { username, nrCertificatAnulat } = req.body;
    const usersPath = path.join(__dirname, 'core', 'users.json');
    const users = JSON.parse(fs.readFileSync(usersPath, 'utf-8'));
    const user = users.find(u => u.user === username);
    if (!user || user.rol !== 'admin') {
      return res.status(403).json({ success: false, error: 'Acces interzis' });
    }

    db.anuleazaCertificat(id, nrCertificatAnulat);

    const cert = db.getCertificatComplet(id);
    if (cert && cert.nr_certificat) {
      try {
        const workbook = new ExcelJS.Workbook();
        const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
        await workbook.xlsx.readFile(filePath);
        const sheet = workbook.worksheets[0];
        sheet.eachRow((row) => {
          const val = row.getCell(4).value;
          if (val !== null && val !== undefined && Number(val) === cert.nr_certificat) {
            row.getCell(8).value = 'Anulat';
          }
        });
        await workbook.xlsx.writeFile(filePath);
      } catch (excelErr) {
        console.error('[Excel] Eroare la anulare Excel:', excelErr.message);
      }
    }

    try {
      if (cert) {
        db.adaugaInJurnal({
          actiune: 'Anulat',
          certificat_id: id,
          nr_certificat: cert.nr_certificat,
          cif: cert.cif,
          denumire_firma: cert.denumire_firma,
          user_nume: req.body.user_nume,
          detalii: null,
        });
      }
    } catch (jErr) {
      console.error('[Jurnal] Eroare la logare anulare:', jErr.message);
    }

    res.json({ success: true });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.patch('/api/certificate/:id/preluat', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalid' });

    const { dataPreluare } = req.body;

    db.marcheazaPreluat(id, dataPreluare);

    const cert = db.getCertificatComplet(id);
    if (cert && cert.nr_certificat) {
      try {
        const workbook = new ExcelJS.Workbook();
        const filePath = path.join(__dirname, 'data', 'Certificate_Autorizatii_Finalizat.xlsx');
        await workbook.xlsx.readFile(filePath);
        const sheet = workbook.worksheets[0];
        const headerRow = sheet.getRow(1);
        if (!headerRow.getCell(11).value) {
          headerRow.getCell(11).value = 'Data Preluarii';
          headerRow.commit();
        }
        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const val = row.getCell(4).value;
          if (val !== null && val !== undefined && Number(val) === cert.nr_certificat) {
            row.getCell(8).value = 'Finalizat';
            row.getCell(11).value = dataPreluare || new Date().toLocaleDateString('ro-RO');
            row.commit();
          }
        });
        await workbook.xlsx.writeFile(filePath);
      } catch (excelErr) {
        console.error('[Excel] Eroare la marcare preluat Excel:', excelErr.message);
        db.resetDataPreluare(id);
        return res.json({ success: false, error: 'Fișierul Excel este deschis. Închide-l și încearcă din nou.' });
      }
    }

    try {
      if (cert) {
        db.adaugaInJurnal({
          actiune: 'Preluat',
          certificat_id: id,
          nr_certificat: cert.nr_certificat,
          cif: cert.cif,
          denumire_firma: cert.denumire_firma,
          user_nume: req.body.user_nume,
          detalii: 'Data preluării: ' + dataPreluare,
        });
      }
    } catch (jErr) {
      console.error('[Jurnal] Eroare la logare preluare:', jErr.message);
    }

    res.json({ success: true, data_preluare: dataPreluare });
  } catch (error) {
    res.json({ success: false, error: error.message });
  }
});

app.post('/api/session/acquire', (req, res) => {
  const { username, nume } = req.body;
  const acum = Date.now();
  if (sesiuneActiva === null || (acum - sesiuneActiva.lastPing) > 60000) {
    sesiuneActiva = { username, nume, loginAt: acum, lastPing: acum };
    return res.json({ success: true });
  }
  res.json({ success: false, ocupatDe: sesiuneActiva.nume });
});

app.post('/api/session/ping', (req, res) => {
  const { username } = req.body;
  if (sesiuneActiva && sesiuneActiva.username === username) {
    sesiuneActiva.lastPing = Date.now();
    return res.json({ success: true });
  }
  res.json({ success: false });
});

app.post('/api/session/release', (req, res) => {
  const { username } = req.body;
  if (sesiuneActiva && sesiuneActiva.username === username) {
    sesiuneActiva = null;
    return res.json({ success: true });
  }
  res.json({ success: false });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'certificat-constatator', 'browser', 'index.html'));
});


app.listen(PORT, () => {
  console.log(`[Server] Express pornit pe http://localhost:${PORT}`);
});
