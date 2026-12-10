import { SHOP_ITEMS } from '../frontend/src/domain/shopCatalog';
for (const i of SHOP_ITEMS) if (!i.rarity) console.log('SIN', i.kind, i.id, i.name);
console.log(SHOP_ITEMS.filter(i=>i.kind==='charge'||i.kind==='color').map(i=>i.id+'='+i.rarity).join(' '));
