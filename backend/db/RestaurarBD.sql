-- =====================================================================================================================
-- NXO GAMES · RESTAURAR BD (borra TODOS los jugadores; conserva el catálogo)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs junto con RacketsFuryBD.sql. No editar a mano: regenerar.
--
-- Para qué: en PRUEBAS, empezar de nuevo sin jugadores sin volver a crear la BD. Borra cuentas, llaves de inicio de sesión, sesiones,
-- progreso, compras, amigos, rankings y reportes. NO toca el catálogo (36 tablas con sus datos: personajes, ítems y precios,
-- poderes, mascotas, ligas, pase, ruleta, premios, productos y configuración): un precio cambiado en la BD se conserva.
-- El número de jugador vuelve a empezar en 111. NO SE PUEDE DESHACER.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run (el editor avisará "operación destructiva": es esto).
-- Los teléfonos con una sesión vieja crean otra cuenta al confirmar su personaje (o al abrir, si ya lo habían elegido).
--
-- 36 tablas de jugadores que se vacían:
--   usuarios
--   usuarios_identidades
--   sesiones
--   usuarios_items
--   usuarios_equipamiento
--   usuarios_reacciones
--   usuarios_personajes
--   usuarios_maestria_premios
--   usuarios_defensivo_evolucion
--   usuarios_zona
--   usuarios_tutorial
--   usuarios_misiones
--   usuarios_eventos
--   usuarios_pase
--   usuarios_pase_recompensas
--   usuarios_ruleta
--   usuarios_ruleta_giros
--   usuarios_cofre
--   usuarios_login_diario
--   usuarios_tienda_ofertas
--   usuarios_tienda_cambios
--   usuarios_modo_riesgo
--   usuarios_estadisticas
--   usuarios_partidas_pagadas
--   usuarios_rivales_recientes
--   usuarios_ranked
--   usuarios_liga_2v2
--   ranking_semanal
--   partidas_pendientes
--   transacciones
--   anuncios_recompensas
--   usuarios_ganancias
--   amigos
--   amigos_solicitudes
--   amigos_regalos
--   reportes_errores
-- =====================================================================================================================

begin;
truncate table
  public.usuarios,
  public.usuarios_identidades,
  public.sesiones,
  public.usuarios_items,
  public.usuarios_equipamiento,
  public.usuarios_reacciones,
  public.usuarios_personajes,
  public.usuarios_maestria_premios,
  public.usuarios_defensivo_evolucion,
  public.usuarios_zona,
  public.usuarios_tutorial,
  public.usuarios_misiones,
  public.usuarios_eventos,
  public.usuarios_pase,
  public.usuarios_pase_recompensas,
  public.usuarios_ruleta,
  public.usuarios_ruleta_giros,
  public.usuarios_cofre,
  public.usuarios_login_diario,
  public.usuarios_tienda_ofertas,
  public.usuarios_tienda_cambios,
  public.usuarios_modo_riesgo,
  public.usuarios_estadisticas,
  public.usuarios_partidas_pagadas,
  public.usuarios_rivales_recientes,
  public.usuarios_ranked,
  public.usuarios_liga_2v2,
  public.ranking_semanal,
  public.partidas_pendientes,
  public.transacciones,
  public.anuncios_recompensas,
  public.usuarios_ganancias,
  public.amigos,
  public.amigos_solicitudes,
  public.amigos_regalos,
  public.reportes_errores
restart identity;
alter sequence public.usuarios_numero_seq restart with 111;
commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: todas en 0
select 'usuarios' as tabla, count(*) as filas from public.usuarios
union all select 'usuarios_identidades' as tabla, count(*) as filas from public.usuarios_identidades
union all select 'sesiones' as tabla, count(*) as filas from public.sesiones
union all select 'usuarios_items' as tabla, count(*) as filas from public.usuarios_items
union all select 'usuarios_equipamiento' as tabla, count(*) as filas from public.usuarios_equipamiento
union all select 'usuarios_reacciones' as tabla, count(*) as filas from public.usuarios_reacciones
union all select 'usuarios_personajes' as tabla, count(*) as filas from public.usuarios_personajes
union all select 'usuarios_maestria_premios' as tabla, count(*) as filas from public.usuarios_maestria_premios
union all select 'usuarios_defensivo_evolucion' as tabla, count(*) as filas from public.usuarios_defensivo_evolucion
union all select 'usuarios_zona' as tabla, count(*) as filas from public.usuarios_zona
union all select 'usuarios_tutorial' as tabla, count(*) as filas from public.usuarios_tutorial
union all select 'usuarios_misiones' as tabla, count(*) as filas from public.usuarios_misiones
union all select 'usuarios_eventos' as tabla, count(*) as filas from public.usuarios_eventos
union all select 'usuarios_pase' as tabla, count(*) as filas from public.usuarios_pase
union all select 'usuarios_pase_recompensas' as tabla, count(*) as filas from public.usuarios_pase_recompensas
union all select 'usuarios_ruleta' as tabla, count(*) as filas from public.usuarios_ruleta
union all select 'usuarios_ruleta_giros' as tabla, count(*) as filas from public.usuarios_ruleta_giros
union all select 'usuarios_cofre' as tabla, count(*) as filas from public.usuarios_cofre
union all select 'usuarios_login_diario' as tabla, count(*) as filas from public.usuarios_login_diario
union all select 'usuarios_tienda_ofertas' as tabla, count(*) as filas from public.usuarios_tienda_ofertas
union all select 'usuarios_tienda_cambios' as tabla, count(*) as filas from public.usuarios_tienda_cambios
union all select 'usuarios_modo_riesgo' as tabla, count(*) as filas from public.usuarios_modo_riesgo
union all select 'usuarios_estadisticas' as tabla, count(*) as filas from public.usuarios_estadisticas
union all select 'usuarios_partidas_pagadas' as tabla, count(*) as filas from public.usuarios_partidas_pagadas
union all select 'usuarios_rivales_recientes' as tabla, count(*) as filas from public.usuarios_rivales_recientes
union all select 'usuarios_ranked' as tabla, count(*) as filas from public.usuarios_ranked
union all select 'usuarios_liga_2v2' as tabla, count(*) as filas from public.usuarios_liga_2v2
union all select 'ranking_semanal' as tabla, count(*) as filas from public.ranking_semanal
union all select 'partidas_pendientes' as tabla, count(*) as filas from public.partidas_pendientes
union all select 'transacciones' as tabla, count(*) as filas from public.transacciones
union all select 'anuncios_recompensas' as tabla, count(*) as filas from public.anuncios_recompensas
union all select 'usuarios_ganancias' as tabla, count(*) as filas from public.usuarios_ganancias
union all select 'amigos' as tabla, count(*) as filas from public.amigos
union all select 'amigos_solicitudes' as tabla, count(*) as filas from public.amigos_solicitudes
union all select 'amigos_regalos' as tabla, count(*) as filas from public.amigos_regalos
union all select 'reportes_errores' as tabla, count(*) as filas from public.reportes_errores;
