const fs = require('fs');
module.exports = function edit(file, pairs) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [a0, b0] of pairs) {
    const a = a0.replace(/\r\n/g, '\n');
    const b = b0.replace(/\r\n/g, '\n');
    const re = new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\n/g, '\\r?\\n'));
    if (!re.test(s)) { console.error(file + ' NO: ' + a.slice(0, 90)); process.exit(1); }
    s = s.replace(re, () => b);
  }
  for (let i = 0; i < 5; i++) { try { fs.writeFileSync(file, s); break; } catch (e) { if (i === 4) throw e; require('child_process').execSync('ping -n 2 127.0.0.1 >nul'); } }
  console.log('ok ' + file);
};
