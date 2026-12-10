import { itemRarity } from '../frontend/src/domain/shopCatalog';
console.log(['color:azul:nxo','color:gris','color:classic','style:red','charge:tulip'].map(i=>i+'='+itemRarity(i)).join(' '));
