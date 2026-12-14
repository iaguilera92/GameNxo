**Cinemática: guion de ULTI LEGENDARIA** (13-12-2026, segunda versión). Va por el mismo camino que HURACÁN y ENERGÍA (``LegendRun``):
- carga de 1,8 s en rojo (``APOCALIPSIS_MATCH_CINE`` y ``APOC_COL_CHARGE``) y el acercamiento a la pelota;
- guion ``logic/EnergyRally.ts`` ``planApocalipsis`` / ``APOCALIPSIS`` (tiempos);
- en el partido, ``MatchScene.apocStart`` y ``tickApocalipsis``;
- el dibujo, en ``fx/apocalipsisCine.ts`` (clase ``ApocalipsisCine``, movida con el reloj del guion).

Ms desde el fin de la carga:
- **0 · golpe al cielo**: swing de la ULTI, que se queda en el cuadro 8 de ``ulti-1`` (``holdFollowThrough(7)``). La pelota roja sube y sale por arriba.
  La **columna de fuego** (``apocalipsis-columna``, 4 cuadros de 384 × 1024 a 12 fps, ADD) va de la raqueta al borde de arriba, con el doble del
  ancho del personaje. Aparece con la pelota, se mantiene 0,3 s y se afina (scaleX a 0 en 0,6 s).
- **300 · oscuridad lenta** (1,2 s a negro, por encima de toda la interfaz). Mientras oscurece entra el **cielo** (``apocalipsis-cielo``):
  - va arriba, con todo el ancho, sobre el negro y bajo el meteorito;
  - deriva y gira muy lento, la grieta late con una copia ADD y caen brasas;
  - tiene **rayos por código** (Graphics ADD): rojos 0xff2a12 con centro blanco-rosado, en zigzag con 1-2 ramas, nacen en las nubes y bajan un
    poco hacia afuera. Cada uno dura ~0,15 s (aparece, parpadea una vez y se apaga), con un destello rojo suave en toda la pantalla;
  - escalada: 1 rayo cada ~0,8 s y cada vez más seguidos y varios a la vez a medida que se acerca el meteorito, al ritmo del temblor y las chispas.
- **1300 · el meteorito nace de la grieta** y baja 4 s creciendo hasta todo el ancho (``worldView.width``). Lleva:
  - el fuego en bucle detrás, la roca y su copia ADD que late; gira lento y tiembla;
  - chispas rojas, brasas y humo de estela;
  - temblor que crece, sombra roja bajo la víctima y rugido grave.
- **5300 · impacto**:
  - un último rayo grande de la grieta al suelo, destello blanco, temblor fuerte y sonidos de la ULTI de FUEGO;
  - la explosión: 8 cuadros con las dos hojas a 14 fps, del ancho de la pantalla, sobre la víctima. La roca se va en el cuadro 1 y el **cráter**
    aparece en el 2, sobre la mitad de la víctima, con lava que late (ADD), humo y brasas;
  - el cielo se desvanece en 0,5 s;
  - la **víctima** queda como con toda ULTI: ``impactStun('inferno')`` (``ulti-hit`` → ``ulti-stun``) y la raqueta sale volando (la del dibujo).
- **Máximo de la explosión (cuadro 5)**: la pelota sale del humo del cráter como un **globo** alto y lento (1,2 s) hacia el que la lanza, con estela de
  fuego roja. Vuelve la luz en ~1 s. El que la lanza deja la pose fija y **corre a ponerse bajo el globo** (``plan.move``, 0,7 s).
- **Último golpe**: el smash del HURACÁN (``smash-power``, la pelota llega en globo y alta: ``powerOverhead``), con **0,2 s de cámara lenta** antes
  del contacto (el reloj del guion va al 30 %), impacto rojo y de fuego y temblor corto. La pelota sale como bola de fuego roja (``fire``
  'apocalipsis').
  - **Es el golpe REAL de la ULTI** (``legendFinalSwing`` → ``infernoImpact``; en red ``netFlushHit``). Desde ahí, ``legendRelease``: la
    devolución de toda ULTI, con el mismo golpe al rival y la misma regla de punto que las demás legendarias.
  - La víctima sigue aturdida y quieta hasta que le llega ese golpe: ``loseRacket`` cambia la raqueta del dibujo por la de verdad y después viene
    ``pickup``. Si no la alcanza, se levanta sola (``apocVictimTick``).
  - El **cráter se desvanece en 2 s después del último golpe** (``releaseCrater``).

**Online**: el aviso ``inferno-cine`` lleva ``power: 'apocalipsis'``, ``bx``/``by`` y la semilla, como toda legendaria
(``netRemoteLegend``). El otro teléfono calcula el mismo guion espejado:
- allí la víctima es su jugador, el meteorito cae sobre su mitad y el globo va hacia el rival;
- el golpe real llega con la red y se aplica al soltar (``netEndRemoteCine``);
- el resultado del punto lo decide el mismo código que en las demás legendarias.

Las imágenes del rival se piden al llegar el aviso (``ensureApocalipsisArt``). Si no alcanzan a cargar, la roca y la explosión se dibujan por
código. En el 2v2 online no está (como las demás legendarias). En PERSONALIZAR, EN ACCIÓN muestra la demostración de una ULTI normal.

