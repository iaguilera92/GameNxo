import fs from 'node:fs';
const [f, h] = [process.argv[2], fs.readFileSync(process.argv[3], 'utf8').replace(/^\uFEFF/, '').trimEnd()];
let t = fs.readFileSync(f, 'utf8');
if (!t.startsWith('/** CABECERA */')) throw new Error('sin marca ' + f);
fs.writeFileSync(f, t.replace('/** CABECERA */', h));
