const db = require('./database');

async function run() {
  console.log('Initializare schema...');
  db.initSchema();

  console.log('Import certificate existente...');
  const r1 = await db.importCertificateExistente();
  if (r1.skipped) console.log('Certificate: deja importate');
  else console.log(`Certificate importate: ${r1.imported}`);

  console.log('Import angajatori (54k randuri, dureaza ~60s)...');
  const r2 = await db.importAngajatori((n) => process.stdout.write(`\r  Procesati: ${n}...`));
  if (r2.skipped) console.log('\nAngajatori: deja importati');
  else console.log(`\nAngajatori importati: ${r2.imported}`);

  console.log('Import coduri CAEN...');
  const r3 = await db.importCaen();
  if (r3.skipped) console.log('CAEN: deja importate');
  else console.log(`CAEN importate: ${r3.imported}`);

  console.log('\nDone. Baza de date e gata.');
  process.exit(0);
}

run().catch(err => {
  console.error('Eroare:', err.message);
  process.exit(1);
});