#!/usr/bin/env node
// Usage: node comparison-sheet.js <manifest.json> <out.html>
// Writes nothing unless both variants have matched evidence.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const VIEWPORTS = ['390x844', '1280x800'];
const PNG_SIGNATURE = '89504e470d0a1a0a';

const isText = v => typeof v === 'string' && v.trim() !== '';
const esc = v => String(v).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Reads the whole PNG, so a cut-off or damaged file never counts as evidence.
function readCapture(file) {
  const data = fs.readFileSync(file);
  if (data.length < 33 || data.toString('hex', 0, 8) !== PNG_SIGNATURE) {
    throw new Error('not a PNG file');
  }
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const pixels = [];
  let ended = false;
  for (let at = 8; at + 12 <= data.length && !ended;) {
    const length = data.readUInt32BE(at);
    const type = data.toString('ascii', at + 4, at + 8);
    if (at + 12 + length > data.length) break;
    if (type === 'IDAT') pixels.push(data.slice(at + 8, at + 8 + length));
    ended = type === 'IEND';
    at += 12 + length;
  }
  if (!ended || !pixels.length) throw new Error('the PNG is incomplete');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[data[25]] || 0;
  const rowBytes = 1 + Math.ceil(width * channels * data[24] / 8);
  // Interlaced files are rare for screenshots; their layout is not length-checked.
  if (zlib.inflateSync(Buffer.concat(pixels)).length < (data[28] ? 1 : rowBytes * height)) {
    throw new Error('the PNG is incomplete');
  }
  return { data, width, height };
}

function check(manifest, baseDir) {
  const problems = [];
  const need = (value, what) => { if (!isText(value)) problems.push(`${what} is missing`); };
  const variants = Array.isArray(manifest.variants) ? manifest.variants : [];
  const regions = Array.isArray(manifest.regions) ? manifest.regions : [];
  const shots = [{}, {}];

  need(manifest.goal, 'goal');
  if (variants.length !== 2) return { problems: problems.concat('exactly two variants are required'), shots };

  variants.forEach((v, i) => {
    ['label', 'url', 'state', 'sampleContent'].forEach(key => need((v || {})[key], `variant ${i + 1} ${key}`));
  });
  ['state', 'sampleContent'].forEach(key => {
    const [a, b] = variants.map(v => (v || {})[key]);
    if (isText(a) && isText(b) && a.trim() !== b.trim()) {
      problems.push(`${key} differs: "${a}" and "${b}"`);
    }
  });

  VIEWPORTS.forEach(viewport => {
    const [width, height] = viewport.split('x').map(Number);
    variants.forEach((v, i) => {
      const name = ((v || {}).captures || {})[viewport];
      if (!isText(name)) return problems.push(`variant ${i + 1} has no ${viewport} capture`);
      try {
        const shot = readCapture(path.resolve(baseDir, name));
        const ratio = v.pixelRatio === undefined ? 1 : v.pixelRatio;
        const fits = (actual, css) => Math.abs(actual - css * ratio) < 1;
        if (!(ratio > 0 && fits(shot.width, width) && fits(shot.height, height))) {
          problems.push(`variant ${i + 1} ${viewport} capture is ${shot.width}x${shot.height}, not that viewport at pixel ratio ${ratio}`);
        }
        shots[i][viewport] = shot;
      } catch (err) {
        problems.push(`variant ${i + 1} ${viewport} capture cannot be used: ${err.message}`);
      }
    });
  });

  if (!regions.length) problems.push('no named region is compared');
  const names = new Set();
  regions.forEach((region, r) => {
    const name = (region || {}).name;
    need(name, `region ${r + 1} name`);
    need((region || {}).where, `region ${r + 1} location`);
    if (names.has(name)) problems.push(`region name "${name}" is used twice`);
    names.add(name);
    const sides = (region || {}).variants;
    if (!Array.isArray(sides) || sides.length !== 2) return problems.push(`region ${r + 1} needs both variants`);
    sides.forEach((side, i) => {
      ['gain', 'downside', 'evidence'].forEach(key => need((side || {})[key], `region ${r + 1} variant ${i + 1} ${key}`));
    });
  });

  return { problems, shots };
}

function render(manifest, shots) {
  const { variants, regions } = manifest;
  const list = items => (Array.isArray(items) && items.length
    ? `<ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`
    : '<p>None reported.</p>');
  const labels = variants.map(v => esc(v.label));

  const screens = VIEWPORTS.map(viewport => `
<h2>Screens at ${viewport.replace('x', ' × ')}</h2>
<div class="pair">${variants.map((v, i) => `
<figure style="max-width:${viewport.split('x')[0]}px">
<figcaption>${labels[i]}</figcaption>
<img alt="${labels[i]} at ${viewport}" src="data:image/png;base64,${shots[i][viewport].data.toString('base64')}">
</figure>`).join('')}
</div>`).join('');

  const rows = regions.map(region => `
<h2>Region: ${esc(region.name)}</h2>
<p>${esc(region.where)}</p>
<div class="pair">${region.variants.map((side, i) => `
<section>
<h3>${labels[i]}</h3>
<dl><dt>Gain</dt><dd>${esc(side.gain)}</dd><dt>Downside</dt><dd>${esc(side.downside)}</dd><dt>Evidence</dt><dd>${esc(side.evidence)}</dd></dl>
</section>`).join('')}
</div>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>Variant comparison</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:1400px;margin:0 auto;padding:16px;color:#1a1a1a;background:#fff;overflow-wrap:anywhere}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
figure,section{margin:0}
img{display:block;width:100%;height:auto;border:1px solid #888}
figcaption,h3,dt{font-weight:600;font-size:1rem;margin:0}
h2{border-top:1px solid #ccc;padding-top:16px}
dd{margin:0 0 8px}
@media (max-width:700px){.pair{grid-template-columns:1fr}}
</style>
</head>
<body>
<h1>Variant comparison</h1>
<p><strong>Goal:</strong> ${esc(manifest.goal)}<br>
<strong>State:</strong> ${esc(variants[0].state)}<br>
<strong>Sample content:</strong> ${esc(variants[0].sampleContent)}</p>
<ul>${variants.map((v, i) => `<li>${labels[i]}: ${esc(v.url)}</li>`).join('')}</ul>
<p>Neither variant is recommended. The choice, by region and with its reason, is yours.</p>
<h2>Rendering limitations</h2>
${list(manifest.limitations)}
${screens}
${rows}
<h2>Not checked</h2>
${list(manifest.notChecked)}
</body>
</html>
`;
}

function main([manifestPath, outPath]) {
  if (!manifestPath || !outPath) throw new Error('usage: comparison-sheet.js <manifest.json> <out.html>');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const { problems, shots } = check(manifest || {}, path.dirname(path.resolve(manifestPath)));
  if (problems.length) {
    throw new Error(`no sheet written, the evidence is not comparable:\n- ${problems.join('\n- ')}`);
  }
  fs.writeFileSync(outPath, render(manifest, shots), { flag: 'wx' });
  console.log(path.resolve(outPath));
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
