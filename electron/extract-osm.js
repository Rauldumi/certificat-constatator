const https = require('https');
const fs = require('fs');

const query = `[out:json][timeout:180];
(
  way["highway"]["name"](46.4,21.7,47.6,22.9);
  node["place"](46.4,21.7,47.6,22.9);
);
out tags;`;

const postData = 'data=' + encodeURIComponent(query);
const body = Buffer.from(postData, 'utf8');

const options = {
  hostname: 'overpass-api.de',
  path: '/api/interpreter',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': body.length,
    'Accept': 'application/json',
    'User-Agent': 'CertApp/1.0'
  }
};

console.log('Se descarcă date OSM pentru județul Bihor (bounding box)...');
console.log('Poate dura 1-2 minute...');

const req = https.request(options, (res) => {
  console.log('Status:', res.statusCode);
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    if (res.statusCode !== 200) {
      console.error('Răspuns:', data.substring(0, 300));
      process.exit(1);
    }
    fs.writeFileSync('electron/osm-bihor.json', data);
    const parsed = JSON.parse(data);
    console.log(`Done. ${parsed.elements.length} elemente descărcate.`);
    
    console.log('\nPrimele 5 elemente:');
    parsed.elements.slice(0, 5).forEach((el, i) => {
      console.log(`${i+1}.`, JSON.stringify(el.tags));
    });
  });
});

req.on('error', (e) => console.error('Eroare:', e.message));
req.write(body);
req.end();