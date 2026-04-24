const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const ExcelJS = require('exceljs');
const fs = require('fs');
const db = require('./database');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Certificat Constatator',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  const isDev = process.argv.includes('--dev');

  if (isDev) {
    mainWindow.loadURL('http://localhost:4200');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(
      path.join(__dirname, '../dist/certificat-constatator/browser/index.html')
    );
  }
}


app.whenReady().then(async () => {
        try{
            db.initSchema();
            console.log('[DB] Schema initializata');
        } catch (err) {
            console.error('[DB] Eroare schema:', err.message);
        }
        createWindow();

        ipcMain.handle('ping', async () => {
            return 'pong din Electron!';
        });

        ipcMain.handle('get-next-cert-number', async () => {
        try {
            const workbook = new ExcelJS.Workbook();
            const filePath = path.join(__dirname, '../data/Certificate_Autorizatii_Finalizat.xlsx');
            await workbook.xlsx.readFile(filePath);

            const sheet = workbook.worksheets[0];
            let lastNr = 0;

            sheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return; 

            const valA = row.getCell(1).value;
            const valD = row.getCell(4).value;

            if (valA && Number(valA) > lastNr) {
                lastNr = Number(valA);
            }
            if(valD && Number(valD) > lastNr) {
                lastNr = Number(valD);
            }
            });

            return { success: true, lastNumber: lastNr, nextNumber: lastNr + 1 };
        } catch (error) {
            return { success: false, error: error.message };
        }
    });
        ipcMain.handle('get-caen-list', async () => {
            try{
                const workbook = new ExcelJS.Workbook();
                const filePath = path.join(__dirname, '../data/Corespondenta-CAEN-Rev.2-CAEN-Rev.3_Final_30.05.2025.xlsx');
                await workbook.xlsx.readFile(filePath);

                const sheet = workbook.worksheets[0];
                const caenList = [];

                sheet.eachRow((row, rowNumber) => {
                    if(rowNumber <= 6) return;
                    const cod = row.getCell(3).value;
                    const denumire = row.getCell(4).value;
                    if(cod && denumire) {
                    caenList.push({
                        cod: cod.toString().trim(),
                        denumire: denumire.toString().trim()
                        });
                    }
                });

                return {success: true, data: caenList};
            }catch(error) {
                return {succes: false, error: error.message}
            }
        })

        ipcMain.handle('get-angajator-by-cif', async (event, cif) => {
            try {
            const workbook = new ExcelJS.Workbook();
            const filePath = path.join(__dirname, '../data/Certificate_Autorizatii_Finalizat.xlsx');
            await workbook.xlsx.readFile(filePath);

            const sheet = workbook.worksheets[0];
            let rezultat = null;

            sheet.eachRow((row, rowNumber) => {
                if(rowNumber === 1) return;
                const cifRow = row.getCell(6).value;
                if(cifRow && cifRow.toString().trim() === cif.toString().trim()) {
                    rezultat = {
                        cif: cifRow.toString().trim(),
                        denumire: row.getCell(7).value?.toString().trim() || '',
                        stare: row.getCell(8).value?.toString().trim() || 'Necunoscută'
                    };
                }
            });

            if(rezultat) {
                return { success: true, data: rezultat};
            } else {
                return {succes: false, error: 'CIF negăsit'};
            }
        } catch (error) {
            return {success: false, error: error.message};
        }
        })

        ipcMain.handle('get-certificate-by-cif', async (event, cif) => {
            try {
                const workbook = new ExcelJS.Workbook();
                const filePath = path.join(__dirname, '../data/Certificate_Autorizatii_Finalizat.xlsx');
                await workbook.xlsx.readFile(filePath);

                const sheet = workbook.worksheets[0];
                const certificate = [];

                sheet.eachRow((row, rowNumber) => {
                    if(rowNumber === 1) return;
                    const cifRow = row.getCell(6).value;
                    const stareNormalizata = row.getCell(8).value?.toString().trim().toUpperCase() ?? '';
                    const esteActiv = stareNormalizata !== 'FINALIZAT' && stareNormalizata !== 'RESPINS';

                    if(cifRow && cifRow.toString().trim() === cif.toString().trim() && esteActiv) {
                        certificate.push({
                            nrInregistrare: row.getCell(4).value,
                            denumire: row.getCell(7).value?.toString().trim() || '',
                            stare: row.getCell(8).value?.toString().trim() || ''
                        });
                    }
                });
                return {success: true, data: certificate};
            } catch(error) {
                return {success: false, error: error.message};
            }
        });

        ipcMain.handle('login', async (event, {email, parola}) => {
            try {
                const usersPath = path.join(__dirname, 'users.json');
                const users = JSON.parse(fs.readFileSync(usersPath, 'utf-8'));
                const user = users.find(u =>
                    u.email.toLowerCase() === email.toLowerCase() &&
                    u.parola === parola
                );
                if(user) {
                    return {success: true, data: {email: user.email, nume: user.nume, rol: user.rol} };
                } else {
                    return { success: false, error: 'Email sau parolă incorectă'};
                }
            } catch (error) {
                return { success: false, error: error.message };
            }
        });

        ipcMain.handle('save-certificate', async (event, data) => {
            try {
                const workbook = new ExcelJS.Workbook();
                const filePath = path.join(__dirname, '../data/Certificate_Autorizatii_Finalizat.xlsx');
                await workbook.xlsx.readFile(filePath);

                const sheet = workbook.worksheets[0];

                let lastNr = 0;
                sheet.eachRow((row, rowNumber) => {
                    if(rowNumber === 1) return;
                    const valA = row.getCell(1).value;
                    const valD = row.getCell(4).value;
                    if(valA && Number(valA) > lastNr) lastNr = Number(valA);
                    if(valD && Number(valD) > lastNr) lastNr = Number(valD);
                })
                const nrCertificat = lastNr + 1;
                sheet.insertRow(2, [
                    null,null,null,
                    nrCertificat,
                    data.data,
                    data.cif,
                    data.denumireAngajator,
                    'Activ',
                    'Program',
                    data.numeInspector,
                ]);

                await workbook.xlsx.writeFile(filePath);
                return {success: true , nrCertificat};
            } catch (error) {
                return {success: false, error: error.message}
            }
        })

        ipcMain.handle('print-content', async (event, htmlContent) => {
        return new Promise(async (resolve) => {
            const printWindow = new BrowserWindow({
            width: 800,
            height: 1000,
            show: false,
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
            }
            });

            const fullHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <style>
                body { margin: 0; padding: 20mm 25mm; font-family: 'Times New Roman', Times, serif; font-size: 12pt; color: black; }
                </style>
            </head>
            <body>${htmlContent}</body>
            </html>
            `;

            const tempPath = path.join(app.getPath('temp'), 'print-certificat.html');
            fs.writeFileSync(tempPath, fullHtml, 'utf-8');

            printWindow.webContents.once('did-finish-load', () => {
            printWindow.webContents.print({ silent: false, printBackground: true }, (success) => {
                printWindow.close();
                try { fs.unlinkSync(tempPath); } catch(e) {}
                resolve({ success: true }); 
            });
            });

            await printWindow.loadFile(tempPath);
        });
        });

        ipcMain.handle('db-cauta-cui', async(_, cui) => {
            return db.cautaAngajatorDupaCUI(cui);
        })

        ipcMain.handle('db-cauta-angajator', async(_, termen) => {
            return db.cautaAngajatoriDupaNume(termen);
        })

        ipcMain.handle('db-certificate-active-cif', async(_, cif) => {
            return db.getCertificateActivePentruCIF(cif);
        })

        ipcMain.handle('db-urmator-nr-certificat', async() => {
            return db.getUrmatorulNrCertificat();
        })

        ipcMain.handle('db-salveaza-certificat', async (_, data) => {
            return db.salveazaCertificat(data);
        })

        ipcMain.handle('db-istoric-user', async(_, {username, isAdmin }) => {
            return db.getIstoricPentruUser(username, isAdmin);
        })

        ipcMain.handle('db-cauta-certificate', async(_, termen) => {
            return db.cautaCertificate(termen);
        })
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});


