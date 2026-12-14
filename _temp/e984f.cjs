const edit = require('../_temp/rep.cjs');
edit('src/scenes/MatchScene.ts', [[`    const shW = bodyH * 0.4 * (1 - 0.25 * salto);`, `    const shW = bodyH * 0.2 * (1 - 0.25 * salto); // (cambio 984, usuario) la sombra de la mascota, la mitad (antes 0,4)`]]);
edit('src/scenes/match/powers/DogDefenseCtl.ts', [[`    const shW = 150 * L.s * VIEW.CHAR_K * PET_MATCH_K * 0.4;`, `    const shW = 150 * L.s * VIEW.CHAR_K * PET_MATCH_K * 0.2; // (cambio 984) la mitad, como la del peloteo`]]);
edit('src/ui/VersusScreen.ts', [[`const petSh = addPetShadow(scene, petPhoto, 0x000000, 0.4);`, `const petSh = addPetShadow(scene, petPhoto, 0x000000, 0.4, 0.34); // (cambio 984, usuario) la mitad de grande (antes 0,68)`]]);
