globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} } as any;
const R = await import('../frontend/src/domain/shopRotation.ts');
const W = await import('../frontend/src/domain/ranked.ts');
const now = Date.now();
const week = W.weekIdAt(now);
console.log('semana', week, 'dia (0=lunes)', R.apocalipsisDayOfWeek(week), 'hoy es', R.isApocalipsisDay(now));
for (let d = 0; d < 7; d++) { const t = now + d * 86400000; console.log(new Date(t).toISOString().slice(0,10), R.isApocalipsisDay(t)); }
