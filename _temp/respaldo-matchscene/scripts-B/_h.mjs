import fs from 'node:fs';
const f = 'src/scenes/match/powers/DogDefenseCtl.ts';
let t = fs.readFileSync(f, 'utf8');
t = t.replace('/** CABECERA */', `/**
 * TEMA: DEFENSA DEL PERRO (DEFENSIVO de la mascota; paso 9): la mascota corre a la pelota, la devuelve y vuelve con su dueño (startDogDef,
 *       dogCanReach, playDogDef, dogShot, dogReturn, tickDogDef, endDogDef), y la del rival online ('defensive' de la mascota: netRemoteDog).
 *       Movido tal cual desde MatchScene.ts.
 * NO HACE: la mascota de siempre (renderPet / renderPetFollower siguen en la escena: preguntan dogDef y llaman a tickDogDef por reenvío), el
 *          DASH (updateDashHit llama a dogReturn por reenvío), el vigilante de la pelota (ballWatchdog no es de este poder).
 * ESTADO PROPIO (private): ninguno; público (la escena lo lee por reenvío): dogDef (la carrera en curso).
 * ESCRIBE COMPARTIDO: la pelota en su golpe, la mascota (sprite, posición), m.dashHit; la red ('defensive').
 * LEE: m.player, m.ball, la mascota equipada (getProfile), m.net…
 * ETAPA del cuadro: la de la mascota (renderPetFollower -> tickDogDef). CICLO: por uso.
 * CASOS: usuario ✔ · rival bot — (no lo usa) · rival online ✔ (netRemoteDog: su mascota hace lo mismo en tu pantalla).
 */`);
fs.writeFileSync(f, t);
