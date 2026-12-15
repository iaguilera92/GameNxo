-- =====================================================================================================================
-- NXO GAMES · ELIMINAR BD (borra TODAS las tablas del juego, con sus datos)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs junto con RacketsFuryBD.sql. No editar a mano: regenerar.
--
-- Para qué: dejar el proyecto de Supabase vacío y volver a crear la BD desde cero con RacketsFuryBD.sql.
-- Borra las 72 tablas (jugadores Y catálogo: un precio cambiado en la BD se pierde), sus índices y disparadores, las
-- 3 funciones y la secuencia del número de jugador. NO toca lo de Supabase (auth, storage…) ni el esquema public.
-- NO SE PUEDE DESHACER. Para borrar solo a los jugadores y conservar el catálogo: RestaurarBD.sql.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run (avisará "operación destructiva": es esto).
-- Después: pegar RacketsFuryBD.sql entero › Run.
-- =====================================================================================================================

begin;
drop table if exists public.reportes_errores cascade;
drop table if exists public.amigos_regalos cascade;
drop table if exists public.amigos_solicitudes cascade;
drop table if exists public.amigos cascade;
drop table if exists public.usuarios_ganancias cascade;
drop table if exists public.anuncios_recompensas cascade;
drop table if exists public.transacciones cascade;
drop table if exists public.partidas_pendientes cascade;
drop table if exists public.ranking_semanal cascade;
drop table if exists public.usuarios_liga_2v2 cascade;
drop table if exists public.usuarios_ranked cascade;
drop table if exists public.usuarios_rivales_recientes cascade;
drop table if exists public.usuarios_partidas_pagadas cascade;
drop table if exists public.usuarios_estadisticas cascade;
drop table if exists public.usuarios_modo_riesgo cascade;
drop table if exists public.usuarios_tienda_cambios cascade;
drop table if exists public.usuarios_tienda_ofertas cascade;
drop table if exists public.usuarios_login_diario cascade;
drop table if exists public.usuarios_cofre cascade;
drop table if exists public.usuarios_ruleta_giros cascade;
drop table if exists public.usuarios_ruleta cascade;
drop table if exists public.usuarios_pase_recompensas cascade;
drop table if exists public.usuarios_pase cascade;
drop table if exists public.usuarios_eventos cascade;
drop table if exists public.usuarios_misiones cascade;
drop table if exists public.usuarios_tutorial cascade;
drop table if exists public.usuarios_zona cascade;
drop table if exists public.usuarios_defensivo_evolucion cascade;
drop table if exists public.usuarios_maestria_premios cascade;
drop table if exists public.usuarios_personajes cascade;
drop table if exists public.usuarios_reacciones cascade;
drop table if exists public.usuarios_equipamiento cascade;
drop table if exists public.usuarios_items cascade;
drop table if exists public.configuracion cascade;
drop table if exists public.productos_tienda cascade;
drop table if exists public.paquetes_dinero cascade;
drop table if exists public.tienda_regalo_opciones cascade;
drop table if exists public.regalos_amigos_opciones cascade;
drop table if exists public.tienda_rotacion cascade;
drop table if exists public.defensivo_evolucion_niveles cascade;
drop table if exists public.maestria_premios cascade;
drop table if exists public.login_diario_premios cascade;
drop table if exists public.cofres_premios cascade;
drop table if exists public.cofres cascade;
drop table if exists public.ruleta_premios cascade;
drop table if exists public.pase_recompensas cascade;
drop table if exists public.pase_temporadas cascade;
drop table if exists public.eventos_retos cascade;
drop table if exists public.eventos cascade;
drop table if exists public.misiones_tutorial_niveles cascade;
drop table if exists public.misiones cascade;
drop table if exists public.desbloqueos cascade;
drop table if exists public.niveles cascade;
drop table if exists public.marcos_perfil cascade;
drop table if exists public.ligas_premios_posicion cascade;
drop table if exists public.ligas_economia cascade;
drop table if exists public.ligas cascade;
drop table if exists public.estilos_zona cascade;
drop table if exists public.colores_personaje cascade;
drop table if exists public.estilos_pelota cascade;
drop table if exists public.efectos_carga cascade;
drop table if exists public.ultis cascade;
drop table if exists public.defensivos cascade;
drop table if exists public.especiales cascade;
drop table if exists public.mascotas cascade;
drop table if exists public.items cascade;
drop table if exists public.personajes cascade;
drop table if exists public.personajes_pasivas cascade;
drop table if exists public.rarezas cascade;
drop table if exists public.sesiones cascade;
drop table if exists public.usuarios_identidades cascade;
drop table if exists public.usuarios cascade;
drop function if exists public.marcar_actualizado_en() cascade;
drop function if exists public.recortar_rivales_recientes() cascade;
drop function if exists public.limpiar_datos_viejos() cascade;
drop sequence if exists public.usuarios_numero_seq;
commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: 0 tablas del juego
select count(*) as tablas_que_quedan from information_schema.tables
where table_schema = 'public' and table_name in ('usuarios', 'usuarios_identidades', 'sesiones', 'rarezas', 'personajes_pasivas', 'personajes', 'items', 'mascotas', 'especiales', 'defensivos', 'ultis', 'efectos_carga', 'estilos_pelota', 'colores_personaje', 'estilos_zona', 'ligas', 'ligas_economia', 'ligas_premios_posicion', 'marcos_perfil', 'niveles', 'desbloqueos', 'misiones', 'misiones_tutorial_niveles', 'eventos', 'eventos_retos', 'pase_temporadas', 'pase_recompensas', 'ruleta_premios', 'cofres', 'cofres_premios', 'login_diario_premios', 'maestria_premios', 'defensivo_evolucion_niveles', 'tienda_rotacion', 'regalos_amigos_opciones', 'tienda_regalo_opciones', 'paquetes_dinero', 'productos_tienda', 'configuracion', 'usuarios_items', 'usuarios_equipamiento', 'usuarios_reacciones', 'usuarios_personajes', 'usuarios_maestria_premios', 'usuarios_defensivo_evolucion', 'usuarios_zona', 'usuarios_tutorial', 'usuarios_misiones', 'usuarios_eventos', 'usuarios_pase', 'usuarios_pase_recompensas', 'usuarios_ruleta', 'usuarios_ruleta_giros', 'usuarios_cofre', 'usuarios_login_diario', 'usuarios_tienda_ofertas', 'usuarios_tienda_cambios', 'usuarios_modo_riesgo', 'usuarios_estadisticas', 'usuarios_partidas_pagadas', 'usuarios_rivales_recientes', 'usuarios_ranked', 'usuarios_liga_2v2', 'ranking_semanal', 'partidas_pendientes', 'transacciones', 'anuncios_recompensas', 'usuarios_ganancias', 'amigos', 'amigos_solicitudes', 'amigos_regalos', 'reportes_errores');
