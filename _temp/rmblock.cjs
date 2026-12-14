const fs = require('fs');
// borra un miembro / función: desde la línea que contiene `startStr` (su comentario) hasta la llave que cierra el cuerpo de la 1.ª firma `sig` que le sigue
module.exports = function rmBlock(file, startStr, sig) {
  let s = fs.readFileSync(file, 'utf8');
  let a = s.indexOf(startStr);
  if (a < 0) { console.error(file + ' NO start ' + startStr); process.exit(1); }
  a = s.lastIndexOf('\n', a) + 1;
  const si = s.indexOf(sig, a);
  if (si < 0) { console.error(file + ' NO sig ' + sig); process.exit(1); }
  let i = s.indexOf('{', si + sig.length - 1);
  // saltar llaves de tipos en la firma: buscar la llave de apertura del cuerpo = la última '{' de la línea de la firma
  const eol = s.indexOf('\n', si);
  const lastBrace = s.lastIndexOf('{', eol);
  i = lastBrace;
  let depth = 0, j = i;
  for (; j < s.length; j++) { const c = s[j]; if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) break; } }
  let e = s.indexOf('\n', j) + 1;
  s = s.slice(0, a) + s.slice(e);
  fs.writeFileSync(file, s);
  console.log('rm ok ' + file + ' ' + sig);
};
