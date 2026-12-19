-- =====================================================================================================================
-- NXO GAMES · BASE DE DATOS INICIAL (Supabase / PostgreSQL 15 o más)
-- GENERADO por frontend/tools/gen-supabase-sql.mjs con los datos de frontend/src/domain/. No editar a mano: regenerar.
-- Diseño (tablas, columnas y reglas): docs/BASE-DE-DATOS.md.
--
-- Cómo usarlo: Supabase › SQL Editor › pegar TODO este archivo › Run. Va en una sola transacción: si algo falla no se crea nada.
-- Se puede ejecutar más de una vez: crea solo lo que falta y NO pisa filas que ya existen (los precios cambiados en la BD se conservan).
-- Si la BD se creó con una versión anterior de este script, la sección 8 le agrega primero las columnas nuevas.
--
-- 72 tablas. Datos iniciales:
--   rarezas                       5
--   personajes_pasivas            5
--   personajes                   11
--   items                       212
--   mascotas                      4
--   especiales                   15
--   defensivos                   13
--   ultis                        15
--   efectos_carga                15
--   estilos_pelota               14
--   colores_personaje             7
--   estilos_zona                  6
--   ligas                         6
--   ligas_economia               12
--   ligas_premios_posicion        4
--   marcos_perfil                12
--   niveles                      20
--   desbloqueos                  13
--   misiones                     38
--   misiones_tutorial_niveles    48
--   eventos                       1
--   eventos_retos                19
--   pase_temporadas               1
--   pase_recompensas             62
--   ruleta_premios               10
--   cofres                        3
--   cofres_premios                3
--   login_diario_premios          7
--   maestria_premios             10
--   defensivo_evolucion_niveles    5
--   tienda_rotacion               6
--   regalos_amigos_opciones      10
--   tienda_regalo_opciones        6
--   paquetes_dinero               6
--   productos_tienda            131
--   configuracion                19
-- =====================================================================================================================

begin;

-- ================================================================ 1. CUENTA E INICIO DE SESIÓN
create sequence if not exists public.usuarios_numero_seq start with 111;

create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default '' check (char_length(nombre) <= 32),
  numero integer not null unique default nextval('public.usuarios_numero_seq'),
  nivel integer not null default 1 check (nivel >= 1),
  xp integer not null default 0 check (xp >= 0),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  regalo_tienda_dia date,
  onboarding_listo boolean not null default false,
  mascotas_desbloqueadas boolean not null default false,
  pais text check (char_length(pais) <= 60),
  pais_codigo text check (pais_codigo ~ '^[A-Z]{2}$'),
  plataforma text check (plataforma in ('web', 'android', 'ios')),
  creado_en timestamptz not null default now(),
  ultimo_acceso timestamptz not null default now()
);
alter sequence public.usuarios_numero_seq owned by public.usuarios.numero;

create table if not exists public.usuarios_identidades (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  proveedor text not null check (proveedor in ('playgames', 'facebook', 'google', 'apple', 'guest')),
  proveedor_uid text not null,
  email text,
  vinculado_en timestamptz not null default now(),
  unique (proveedor, proveedor_uid)
);
create index if not exists usuarios_identidades_usuario_idx on public.usuarios_identidades (usuario_id);

create table if not exists public.sesiones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  token_hash text not null unique,
  dispositivo text,
  creada_en timestamptz not null default now(),
  vence_en timestamptz not null,
  revocada_en timestamptz,
  ultimo_uso timestamptz not null default now()
);
create index if not exists sesiones_usuario_idx on public.sesiones (usuario_id);
create index if not exists sesiones_vence_idx on public.sesiones (vence_en);

-- ================================================================ 2. CATÁLOGO DEL JUEGO (clave = id fijo del código)
create table if not exists public.rarezas (
  id text primary key,
  nombre text not null,
  orden integer not null
);

create table if not exists public.personajes_pasivas (
  id text primary key,
  nombre text not null,
  descripcion text not null,
  combo text not null,
  valor_min numeric(5,3) not null,
  valor_max numeric(5,3) not null
);

create table if not exists public.personajes (
  id text primary key,
  nombre text not null,
  pasiva_id text references public.personajes_pasivas(id),
  jugable boolean not null default true,
  activo boolean not null default true
);

create table if not exists public.items (
  id text primary key,
  tipo text not null check (tipo in ('ability', 'skin', 'style', 'inferno', 'charge', 'defensive', 'smash', 'emote', 'color', 'zone', 'mascota')),
  nombre text not null,
  rareza_id text references public.rarezas(id),
  personaje_id text references public.personajes(id),
  precio_dinero integer check (precio_dinero >= 0),
  precio_clp integer check (precio_clp >= 0),
  nivel_minimo integer not null default 1 check (nivel_minimo >= 1),
  solo_dinero_real boolean not null default false,
  solo_mascotas boolean not null default false,
  en_rotacion boolean not null default false,
  admite_descuento boolean not null default false,
  disponible boolean not null default false,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now(),
  check (not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis')))
);
create index if not exists items_tipo_idx on public.items (tipo);

create table if not exists public.mascotas (
  id text primary key,
  nombre text not null,
  rareza_id text references public.rarezas(id),
  item_id text unique references public.items(id),
  activo boolean not null default true
);

create table if not exists public.especiales (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.defensivos (
  id text primary key,
  item_id text unique references public.items(id),
  mascota_id text references public.mascotas(id),
  por_defecto boolean not null default false
);

create table if not exists public.ultis (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.efectos_carga (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.estilos_pelota (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.colores_personaje (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.estilos_zona (
  id text primary key,
  item_id text unique references public.items(id),
  por_defecto boolean not null default false
);

create table if not exists public.ligas (
  id text primary key,
  nombre text not null,
  orden integer not null unique
);

create table if not exists public.ligas_economia (
  liga_id text not null references public.ligas(id),
  modo text not null check (modo in ('1v1', '2v2')),
  entrada integer check (entrada >= 0),
  premio_victoria integer check (premio_victoria >= 0),
  meta_semanal integer check (meta_semanal > 0),
  premio_semanal_monedas integer not null default 0 check (premio_semanal_monedas >= 0),
  premio_semanal_dinero integer not null default 0 check (premio_semanal_dinero >= 0),
  premio_semanal_rayos integer not null default 0 check (premio_semanal_rayos >= 0),
  requisito_victorias integer not null default 0 check (requisito_victorias >= 0),
  desciende_a text references public.ligas(id),
  primary key (liga_id, modo),
  check ((modo = '1v1') = (entrada is not null and premio_victoria is not null))
);

create table if not exists public.ligas_premios_posicion (
  modo text not null check (modo in ('1v1', '2v2')),
  hasta_posicion integer not null check (hasta_posicion >= 1),
  etiqueta text not null,
  monedas integer not null default 0 check (monedas >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  primary key (modo, hasta_posicion)
);

create table if not exists public.marcos_perfil (
  id text primary key,
  liga_id text not null references public.ligas(id),
  modo text not null check (modo in ('1v1', '2v2')),
  unique (liga_id, modo)
);

create table if not exists public.niveles (
  nivel integer primary key check (nivel >= 1),
  xp_necesaria integer check (xp_necesaria > 0),
  premio_monedas integer not null default 0 check (premio_monedas >= 0),
  premio_dinero integer not null default 0 check (premio_dinero >= 0),
  premio_item_id text references public.items(id)
);

create table if not exists public.desbloqueos (
  id text primary key,
  nivel integer not null check (nivel >= 0)
);

create table if not exists public.misiones (
  id text primary key,
  titulo text not null,
  monedas integer not null check (monedas >= 0),
  tipo text not null check (tipo in ('partido', 'tutorial')),
  activa boolean not null default true
);

create table if not exists public.misiones_tutorial_niveles (
  nivel integer not null check (nivel >= 1),
  orden integer not null check (orden >= 1),
  mision_id text not null references public.misiones(id),
  obligatoria boolean not null default false,
  primary key (nivel, orden),
  unique (nivel, mision_id)
);

create table if not exists public.eventos (
  id text primary key,
  nombre text not null,
  descripcion text,
  inicio timestamptz,
  fin timestamptz,
  activo boolean not null default true,
  check (inicio is null or fin is null or fin > inicio)
);

create table if not exists public.eventos_retos (
  id text primary key,
  evento_id text references public.eventos(id),
  titulo text not null,
  descripcion text,
  consejo text,
  requiere text check (requiere in ('tiles', 'puddles', 'lava', 'flip')),
  meta integer not null default 1 check (meta >= 1),
  premio_tipo text check (premio_tipo in ('coins', 'coins2v2', 'xp', 'cash', 'item')),
  premio_cantidad integer not null default 0 check (premio_cantidad >= 0),
  premio_item_id text references public.items(id),
  orden integer not null,
  activo boolean not null default true
);

create table if not exists public.pase_temporadas (
  id text primary key,
  nombre text not null,
  mes date not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  xp_por_nivel integer not null check (xp_por_nivel > 0),
  niveles integer not null check (niveles > 0),
  duplicado_dinero integer not null default 0 check (duplicado_dinero >= 0),
  activa boolean not null default false,
  check (fin > inicio)
);

create table if not exists public.pase_recompensas (
  temporada_id text not null references public.pase_temporadas(id),
  nivel integer not null check (nivel >= 0),
  linea text not null check (linea in ('gratis', 'premium')),
  tipo text not null check (tipo in ('cash', 'coins', 'coins2v2', 'rays', 'chest', 'item', 'character', 'mystery')),
  cantidad integer not null default 0 check (cantidad >= 0),
  item_id text references public.items(id),
  personaje_id text references public.personajes(id),
  sorpresa_categoria text check (sorpresa_categoria in ('charge', 'color', 'emote', 'style')),
  sorpresa_legendaria boolean not null default false,
  sorpresa_primero_item_id text references public.items(id),
  primary key (temporada_id, nivel, linea),
  check ((tipo = 'item') = (item_id is not null)),
  check ((tipo = 'character') = (personaje_id is not null)),
  check ((tipo = 'mystery') = (sorpresa_categoria is not null))
);

create table if not exists public.ruleta_premios (
  id text primary key,
  etiqueta text not null,
  tipo text not null check (tipo in ('cash', 'coins', 'coins2v2', 'xp', 'epic', 'cosmetic', 'chest')),
  cantidad integer not null default 0 check (cantidad >= 0),
  opciones jsonb,
  peso integer not null check (peso >= 0),
  rareza text not null check (rareza in ('common', 'uncommon', 'rare', 'epic', 'special')),
  orden integer not null
);

create table if not exists public.cofres (
  nivel integer primary key check (nivel between 0 and 2),
  nombre text not null,
  horas_apertura integer not null check (horas_apertura >= 0),
  monedas integer not null default 0 check (monedas >= 0),
  xp integer not null default 0 check (xp >= 0),
  dinero integer not null default 0 check (dinero >= 0)
);

create table if not exists public.cofres_premios (
  cofre_nivel integer not null references public.cofres(nivel),
  item_id text not null references public.items(id),
  orden integer not null,
  primary key (cofre_nivel, item_id)
);

create table if not exists public.login_diario_premios (
  dia integer primary key check (dia between 1 and 7),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  item_id text references public.items(id)
);

create table if not exists public.maestria_premios (
  nivel integer primary key check (nivel >= 1),
  puntos_necesarios integer not null check (puntos_necesarios >= 1),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  sorpresa boolean not null default false,
  color_id text references public.colores_personaje(id)
);

create table if not exists public.defensivo_evolucion_niveles (
  nivel integer primary key check (nivel >= 1),
  usos_nivel integer not null check (usos_nivel >= 1),
  usos_acumulados integer not null check (usos_acumulados >= 1),
  xp integer not null default 0 check (xp >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  da_evolucion boolean not null default false
);
create table if not exists public.tienda_rotacion (
  tipo text primary key check (tipo in ('ability', 'skin', 'style', 'inferno', 'charge', 'defensive', 'smash', 'emote', 'color', 'zone', 'mascota')),
  horas integer not null check (horas in (12, 24)),
  cantidad integer not null check (cantidad >= 1),
  item_fijo_id text references public.items(id),
  siempre_contador boolean not null default false,
  precio_cambio integer not null default 0 check (precio_cambio >= 0)
);

create table if not exists public.regalos_amigos_opciones (
  tipo text not null check (tipo in ('coins', 'coins2v2', 'xp', 'cash')),
  cantidad integer not null check (cantidad > 0),
  peso integer not null check (peso >= 0),
  primary key (tipo, cantidad)
);

create table if not exists public.tienda_regalo_opciones (
  tipo text not null check (tipo in ('coins', 'coins2v2', 'cash')),
  cantidad integer not null check (cantidad > 0),
  peso integer not null check (peso >= 0),
  primary key (tipo, cantidad)
);

create table if not exists public.paquetes_dinero (
  id text primary key,
  nombre text not null,
  dinero integer not null check (dinero > 0),
  cinta text check (cinta in ('popular', 'best')),
  orden integer not null,
  activo boolean not null default true
);

create table if not exists public.productos_tienda (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9_.]*$'),
  tipo_tienda text not null check (tipo_tienda in ('consumible', 'no_consumible')),
  entrega text not null check (entrega in ('item', 'paquete_dinero', 'pase_premium', 'cambio_nombre')),
  variante text not null default 'normal' check (variante in ('normal', 'rebaja', 'oferta')),
  item_id text references public.items(id),
  paquete_id text references public.paquetes_dinero(id),
  temporada_id text references public.pase_temporadas(id),
  nombre text not null,
  descripcion text,
  precio_clp integer not null check (precio_clp > 0),
  en_google boolean not null default false,
  en_apple boolean not null default false,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now(),
  check ((entrega = 'item') = (item_id is not null)),
  check ((entrega = 'paquete_dinero') = (paquete_id is not null)),
  check ((entrega = 'pase_premium') = (temporada_id is not null)),
  check (variante = 'normal' or entrega = 'item'),
  unique (item_id, variante)
);

create table if not exists public.configuracion (
  clave text primary key,
  valor jsonb not null,
  descripcion text,
  actualizado_en timestamptz not null default now()
);

-- ================================================================ 3. PROGRESO DE CADA USUARIO
create table if not exists public.usuarios_items (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  item_id text not null references public.items(id),
  origen text not null check (origen in ('inicio', 'tienda', 'dinero_real', 'pase', 'ruleta', 'cofre', 'regalo', 'tutorial', 'maestria', 'evento', 'soporte')),
  obtenido_en timestamptz not null default now(),
  primary key (usuario_id, item_id)
);

create table if not exists public.usuarios_equipamiento (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  personaje_id text not null references public.personajes(id),
  estilo_pelota_id text references public.estilos_pelota(id),
  habilidad_1 text,
  habilidad_2 text,
  ulti_id text references public.ultis(id),
  efecto_carga_id text references public.efectos_carga(id),
  especial_id text references public.especiales(id),
  defensivo_id text references public.defensivos(id),
  color_id text references public.colores_personaje(id),
  estilo_zona_id text references public.estilos_zona(id),
  marco_id text references public.marcos_perfil(id),
  marco_2v2_id text references public.marcos_perfil(id),
  mascota_id text references public.mascotas(id),
  reacciones_base_de text references public.personajes(id)
);

create table if not exists public.usuarios_reacciones (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  personaje_id text not null,
  posicion integer not null check (posicion between 0 and 5),
  reaccion_id text not null references public.items(id),
  primary key (usuario_id, personaje_id, posicion)
);

create table if not exists public.usuarios_personajes (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  personaje_id text not null references public.personajes(id),
  puntos_maestria integer not null default 0 check (puntos_maestria >= 0),
  zona_fuerza integer not null default 0 check (zona_fuerza >= 0),
  zona_velocidad integer not null default 0 check (zona_velocidad >= 0),
  zona_precision integer not null default 0 check (zona_precision >= 0),
  zona_agilidad integer not null default 0 check (zona_agilidad >= 0),
  zona_resistencia integer not null default 0 check (zona_resistencia >= 0),
  primary key (usuario_id, personaje_id)
);

create table if not exists public.usuarios_maestria_premios (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  personaje_id text not null references public.personajes(id),
  nivel integer not null references public.maestria_premios(nivel),
  cobrado_en timestamptz,
  duplicado_anuncio boolean not null default false,
  primary key (usuario_id, personaje_id, nivel)
);

create table if not exists public.usuarios_defensivo_evolucion (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  defensivo_id text not null references public.defensivos(id),
  usos integer not null default 0 check (usos >= 0),
  nivel_cobrado integer not null default 0 check (nivel_cobrado >= 0),
  activa boolean not null default false check (not activa or nivel_cobrado >= 5),
  primary key (usuario_id, defensivo_id)
);
create table if not exists public.usuarios_zona (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  rayos integer not null default 0 check (rayos >= 0)
);

create table if not exists public.usuarios_tutorial (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  aviso_id text not null,
  primary key (usuario_id, aviso_id)
);

create table if not exists public.usuarios_misiones (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  mision_id text not null references public.misiones(id),
  cumplida_en timestamptz not null default now(),
  primary key (usuario_id, mision_id)
);

create table if not exists public.usuarios_eventos (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  reto_id text not null references public.eventos_retos(id),
  avance integer not null default 0 check (avance >= 0),
  cobrado_en timestamptz,
  primary key (usuario_id, reto_id)
);

create table if not exists public.usuarios_pase (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  temporada_id text not null references public.pase_temporadas(id),
  xp integer not null default 0 check (xp >= 0),
  premium boolean not null default false,
  bonus_cobrado boolean not null default false,
  primary key (usuario_id, temporada_id)
);

create table if not exists public.usuarios_pase_recompensas (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  temporada_id text not null,
  nivel integer not null,
  linea text not null,
  item_id text references public.items(id),
  dinero_compensacion integer not null default 0 check (dinero_compensacion >= 0),
  cobrado_en timestamptz not null default now(),
  primary key (usuario_id, temporada_id, nivel, linea),
  foreign key (temporada_id, nivel, linea) references public.pase_recompensas(temporada_id, nivel, linea)
);

create table if not exists public.usuarios_ruleta (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  ciclo date,
  victorias integer not null default 0 check (victorias >= 0),
  -- (16-12-2026) AYUDA AL QUE GANA POCO (docs/ECONOMIA.md §8.1): lunes de la semana y dinero total ganado al empezarla
  semana date,
  semana_dinero integer check (semana_dinero >= 0)
);

create table if not exists public.usuarios_ruleta_giros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  ciclo date not null,
  indice integer not null check (indice >= 0),
  extra boolean not null default false,
  partida_id text,
  sector_id text references public.ruleta_premios(id),
  nivel_ruleta text not null default 'normal' check (nivel_ruleta in ('normal', 'gold', 'epic', 'legendary')),
  toques integer not null default 0 check (toques >= 0),
  premio_tipo text check (premio_tipo in ('coins', 'coins2v2', 'xp', 'cash', 'item', 'chest')),
  premio_cantidad integer not null default 0 check (premio_cantidad >= 0),
  premio_item_id text references public.items(id),
  premio_base_cantidad integer check (premio_base_cantidad >= 0),
  premio_nombre text,
  cobrado boolean not null default false,
  duplicado_anuncio boolean not null default false,
  presentado boolean not null default false,
  semilla bigint check (semilla is null or semilla between 0 and 4294967295), -- (cambio 830) la sortea el servidor al girar
  creado_en timestamptz not null default now(),
  unique (usuario_id, extra, indice)
);
create index if not exists usuarios_ruleta_giros_usuario_idx on public.usuarios_ruleta_giros (usuario_id, ciclo);

create table if not exists public.usuarios_cofre (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  cofre_nivel integer not null references public.cofres(nivel),
  listo_en timestamptz not null
);

create table if not exists public.usuarios_login_diario (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  semana date,
  dias_cobrados integer[] not null default '{}',
  ultimo_cobro date,
  anuncio_dia date
);

create table if not exists public.usuarios_tienda_ofertas (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('ability', 'skin', 'style', 'inferno', 'charge', 'defensive', 'smash', 'emote', 'color', 'zone', 'mascota')),
  ventana integer not null,
  posicion integer not null check (posicion >= 0),
  item_id text not null references public.items(id),
  precio_dinero integer check (precio_dinero >= 0),
  precio_clp integer check (precio_clp >= 0),
  descuento integer not null default 0 check (descuento between 0 and 100),
  producto_id text references public.productos_tienda(id),
  vence_en timestamptz not null,
  primary key (usuario_id, tipo, ventana, posicion)
);
create index if not exists usuarios_tienda_ofertas_vence_idx on public.usuarios_tienda_ofertas (vence_en);

create table if not exists public.usuarios_tienda_cambios (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  semana date not null,
  tipo text not null references public.tienda_rotacion(tipo),
  primary key (usuario_id, semana, tipo)
);

create table if not exists public.usuarios_modo_riesgo (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  semana date not null,
  activado_en timestamptz not null
);

-- (10-12-2026, usuario, cambio 824) SOLO contadores por modo (una fila por cuenta y modo; no se guardan partidas). Los modos online
-- (1v1_online = amistoso o duelo, ranked, 2v2_online) los anota el SERVIDOR al terminar el partido; los de este teléfono contra bots
-- (1v1_bot, ranked_bot, 2v2, evento) llegan con el perfil y nunca bajan.
create table if not exists public.usuarios_estadisticas (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  modo text not null check (modo in ('1v1_bot', '1v1_online', 'ranked', 'ranked_bot', '2v2', '2v2_online', 'evento')),
  jugadas integer not null default 0 check (jugadas >= 0),
  ganadas integer not null default 0 check (ganadas >= 0),
  perdidas integer not null default 0 check (perdidas >= 0),
  abandonos integer not null default 0 check (abandonos >= 0),
  games_ganados integer not null default 0 check (games_ganados >= 0),
  games_perdidos integer not null default 0 check (games_perdidos >= 0),
  ultima_partida timestamptz,
  primary key (usuario_id, modo)
);

-- (10-12-2026, usuario, cambio 835) PARTIDOS YA PAGADOS: el servidor entrega los premios de cada partido UNA vez (EXP, monedas, misiones,
-- maestría, rachas). Solo los últimos 30 de cada cuenta; pagada_en = hora del servidor (no paga dos partidos con muy poco tiempo entre ellos).
create table if not exists public.usuarios_partidas_pagadas (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  partida_id text not null check (partida_id ~ '^[A-Za-z0-9:._-]{1,60}$'),
  pagada_en timestamptz not null,
  primary key (usuario_id, partida_id)
);

create table if not exists public.usuarios_rivales_recientes (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  rival_id uuid not null references public.usuarios(id) on delete cascade,
  relacion text not null check (relacion in ('rival', 'companero')),
  jugado_en timestamptz not null default now(),
  primary key (usuario_id, rival_id),
  check (usuario_id <> rival_id)
);
create index if not exists usuarios_rivales_recientes_fecha_idx on public.usuarios_rivales_recientes (usuario_id, jugado_en desc);
create index if not exists usuarios_rivales_recientes_rival_idx on public.usuarios_rivales_recientes (rival_id);

-- ================================================================ 4. COMPETITIVO (1v1 Y 2V2)
create table if not exists public.usuarios_ranked (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  desbloqueado boolean not null default false,
  liga_id text not null default 'bronze' references public.ligas(id),
  mejor_liga_id text not null default 'bronze' references public.ligas(id),
  liga_vista_id text not null default 'bronze' references public.ligas(id),
  semana date,
  mes date,
  temporada_cerrada date,
  semana_partidas integer not null default 0 check (semana_partidas >= 0),
  semana_neto integer not null default 0,
  semana_victorias integer not null default 0 check (semana_victorias >= 0),
  semana_derrotas integer not null default 0 check (semana_derrotas >= 0),
  semana_neto_en timestamptz,
  total_victorias integer not null default 0 check (total_victorias >= 0),
  total_derrotas integer not null default 0 check (total_derrotas >= 0),
  racha integer not null default 0 check (racha >= 0),
  mejor_racha integer not null default 0 check (mejor_racha >= 0),
  semana_racha integer not null default 0 check (semana_racha >= 0),
  semana_mejor_racha integer not null default 0 check (semana_mejor_racha >= 0)
);

create table if not exists public.usuarios_liga_2v2 (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  liga_id text not null default 'bronze' references public.ligas(id),
  mejor_liga_id text not null default 'bronze' references public.ligas(id),
  liga_vista_id text not null default 'bronze' references public.ligas(id),
  semana date,
  semana_partidas integer not null default 0 check (semana_partidas >= 0),
  semana_neto integer not null default 0,
  semana_victorias integer not null default 0 check (semana_victorias >= 0),
  semana_derrotas integer not null default 0 check (semana_derrotas >= 0),
  semana_neto_en timestamptz,
  total_victorias integer not null default 0 check (total_victorias >= 0),
  total_derrotas integer not null default 0 check (total_derrotas >= 0),
  racha integer not null default 0 check (racha >= 0),
  mejor_racha integer not null default 0 check (mejor_racha >= 0),
  semana_racha integer not null default 0 check (semana_racha >= 0),
  semana_mejor_racha integer not null default 0 check (semana_mejor_racha >= 0)
);

create table if not exists public.ranking_semanal (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  modo text not null check (modo in ('1v1', '2v2')),
  semana date not null,
  liga_id text not null references public.ligas(id),
  partidas integer not null default 0 check (partidas >= 0),
  victorias integer not null default 0 check (victorias >= 0),
  neto integer not null default 0,
  posicion integer check (posicion >= 1),
  sube_a text references public.ligas(id),
  elegible boolean not null default false,
  premio_monedas integer not null default 0 check (premio_monedas >= 0),
  premio_dinero integer not null default 0 check (premio_dinero >= 0),
  premio_rayos integer not null default 0 check (premio_rayos >= 0),
  premio_etiqueta text,
  cofre_dinero integer not null default 0 check (cofre_dinero >= 0),
  cobrado_en timestamptz,
  unique (usuario_id, modo, semana)
);

create table if not exists public.partidas_pendientes (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  partida_id text not null,
  modo text not null check (modo in ('1v1', '2v2')),
  liga_id text references public.ligas(id),
  apuesta integer not null default 1 check (apuesta >= 1),
  entrada integer not null default 0 check (entrada >= 0),
  premio integer not null default 0 check (premio >= 0),
  riesgo integer not null default 1 check (riesgo >= 1),
  empezada_en timestamptz not null default now(),
  primary key (usuario_id, partida_id)
);

-- ================================================================ 5. ECONOMÍA (DINERO REAL Y ANUNCIOS)
create table if not exists public.transacciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios(id) on delete set null,
  tienda text not null check (tienda in ('google', 'apple')),
  tienda_transaccion_id text not null,
  producto_id text not null references public.productos_tienda(id),
  precio_pagado_micros bigint check (precio_pagado_micros >= 0),
  moneda text,
  estado text not null check (estado in ('validada', 'entregada', 'reembolsada', 'cancelada')),
  prueba boolean not null default false,
  comprobante text,
  creada_en timestamptz not null default now(),
  entregada_en timestamptz,
  reembolsada_en timestamptz,
  unique (tienda, tienda_transaccion_id)
);
create index if not exists transacciones_usuario_idx on public.transacciones (usuario_id);

create table if not exists public.anuncios_recompensas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  anuncio_id text not null unique,
  motivo text not null,
  referencia text,
  entregado_en timestamptz not null default now()
);
create index if not exists anuncios_recompensas_usuario_idx on public.anuncios_recompensas (usuario_id);
create index if not exists anuncios_recompensas_fecha_idx on public.anuncios_recompensas (entregado_en);

-- (10-12-2026, usuario, cambio 821) LO GANADO por origen: solo totales (sin historial). Nunca bajan (el servidor guarda el mayor).
create table if not exists public.usuarios_ganancias (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  origen text not null check (origen in ('pase', 'ruleta', 'cofre', 'premio_diario', 'tienda', 'liga_1v1', 'liga_2v2', 'maestria', 'amigos')),
  monedas integer not null default 0 check (monedas >= 0),
  monedas_2v2 integer not null default 0 check (monedas_2v2 >= 0),
  dinero integer not null default 0 check (dinero >= 0),
  rayos integer not null default 0 check (rayos >= 0),
  items integer not null default 0 check (items >= 0),
  cobros integer not null default 0 check (cobros >= 0),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, origen)
);

-- ================================================================ 6. AMIGOS
create table if not exists public.amigos (
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  amigo_id uuid not null references public.usuarios(id) on delete cascade,
  desde timestamptz not null default now(),
  primary key (usuario_id, amigo_id),
  check (usuario_id <> amigo_id)
);
create index if not exists amigos_amigo_idx on public.amigos (amigo_id);

create table if not exists public.amigos_solicitudes (
  de_id uuid not null references public.usuarios(id) on delete cascade,
  para_id uuid not null references public.usuarios(id) on delete cascade,
  enviada_en timestamptz not null default now(),
  primary key (de_id, para_id),
  check (de_id <> para_id)
);
create index if not exists amigos_solicitudes_para_idx on public.amigos_solicitudes (para_id);

create table if not exists public.amigos_regalos (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references public.usuarios(id) on delete cascade,
  para_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('coins', 'coins2v2', 'xp', 'cash')),
  cantidad integer not null check (cantidad > 0),
  enviado_en timestamptz not null default now(),
  cobrado_en timestamptz,
  check (de_id <> para_id)
);
create index if not exists amigos_regalos_para_idx on public.amigos_regalos (para_id);
create index if not exists amigos_regalos_envio_idx on public.amigos_regalos (de_id, para_id, enviado_en desc);

-- ================================================================ 7. SOPORTE
create table if not exists public.reportes_errores (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios(id) on delete cascade,
  texto text not null,
  datos jsonb,
  creado_en timestamptz not null default now()
);
create index if not exists reportes_errores_fecha_idx on public.reportes_errores (creado_en);
create index if not exists reportes_errores_usuario_idx on public.reportes_errores (usuario_id);


-- ================================================================ 8. ACTUALIZACIÓN DE UNA BD CREADA CON UNA VERSIÓN ANTERIOR DE ESTE SCRIPT
-- Los create table de arriba no cambian una tabla que ya existe: si la BD viene de una versión anterior, aquí se le agrega lo nuevo antes
-- de cargar los datos (las filas nuevas, como los productos de oferta, las agrega la sección 12). En una BD nueva no hace nada.
do $$
begin
  -- (09-12-2026) ofertas −30 % con dinero real: qué ítems pueden salir rebajados (los legendarios nunca)
  if not exists (select 1 from pg_attribute where attrelid = 'public.items'::regclass and attname = 'admite_descuento' and not attisdropped) then
    alter table public.items add column admite_descuento boolean not null default false;
    alter table public.items add check (not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis')));
    update public.items set admite_descuento = true where id in ('style:tulip', 'style:hearts', 'inferno:fire', 'inferno:ice', 'inferno:wind', 'inferno:lightning', 'inferno:tulip', 'inferno:shadow', 'inferno:light', 'inferno:ultra', 'inferno:barrage', 'inferno:acid', 'zone:fire', 'zone:ice', 'zone:toxic') and rareza_id not in ('legendaria', 'apocalipsis');
  end if;
  -- (09-12-2026) productos de dinero real: normal, rebaja (personaje con su pasiva repetida) u oferta (rebaja −30 % de la Tienda)
  if not exists (select 1 from pg_attribute where attrelid = 'public.productos_tienda'::regclass and attname = 'variante' and not attisdropped) then
    alter table public.productos_tienda add column variante text not null default 'normal' check (variante in ('normal', 'rebaja', 'oferta'));
    update public.productos_tienda set variante = 'rebaja' where id in ('skin_flo_rebaja', 'skin_zac_rebaja', 'skin_mai_rebaja', 'skin_net_rebaja', 'skin_mat_rebaja', 'skin_isa_rebaja', 'skin_rin_rebaja', 'skin_jun_rebaja');
    alter table public.productos_tienda add check (variante = 'normal' or entrega = 'item');
    alter table public.productos_tienda add unique (item_id, variante);
  end if;
  -- (09-12-2026) claves nuevas de la configuración de la Tienda (las que ya tiene no cambian)
  update public.configuracion
    set valor = '{"efectos_pelota_con_oferta":2,"sufijo_producto_oferta":"_oferta"}'::jsonb || valor, descripcion = 'Tienda: rebaja de las ofertas (solo ítems con items.admite_descuento, nunca legendarios; con dinero real se cobra el producto <id>_oferta, a un precio terminado en 90), defensivos baratos del tutorial y precio de las reacciones legendarias.'
    where clave = 'tienda' and valor -> 'sufijo_producto_oferta' is null;
  -- (10-12-2026, usuario) de dónde se creó la cuenta: país (nombre y código) y plataforma (web, android, ios)
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'pais' and not attisdropped) then
    alter table public.usuarios add column pais text check (char_length(pais) <= 60);
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'pais_codigo' and not attisdropped) then
    alter table public.usuarios add column pais_codigo text check (pais_codigo ~ '^[A-Z]{2}$');
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.usuarios'::regclass and attname = 'plataforma' and not attisdropped) then
    alter table public.usuarios add column plataforma text check (plataforma in ('web', 'android', 'ios'));
  end if;
end;
$$;


-- ================================================================ 9. FUNCIONES Y DISPARADORES
-- actualizado_en al día en cada cambio (el servidor relee el catálogo si cambió)
create or replace function public.marcar_actualizado_en() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;
create or replace trigger items_actualizado_en before update on public.items
  for each row execute function public.marcar_actualizado_en();
create or replace trigger productos_tienda_actualizado_en before update on public.productos_tienda
  for each row execute function public.marcar_actualizado_en();
create or replace trigger configuracion_actualizado_en before update on public.configuracion
  for each row execute function public.marcar_actualizado_en();

-- últimos 15 rivales: al entrar uno nuevo se borran los más antiguos
create or replace function public.recortar_rivales_recientes() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.usuarios_rivales_recientes r
   where r.usuario_id = new.usuario_id
     and r.rival_id not in (
       select x.rival_id from public.usuarios_rivales_recientes x
        where x.usuario_id = new.usuario_id
        order by x.jugado_en desc, x.rival_id
        limit 15);
  return null;
end;
$$;
create or replace trigger usuarios_rivales_recientes_recortar after insert on public.usuarios_rivales_recientes
  for each row execute function public.recortar_rivales_recientes();

-- borrado automático (no saturar la BD): el servidor la llama una vez al día y recibe cuántas filas borró de cada tabla
create or replace function public.limpiar_datos_viejos() returns jsonb
language plpgsql set search_path = '' as $$
declare
  r jsonb := '{}'::jsonb;
  n integer;
begin
  delete from public.reportes_errores where creado_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('reportes_errores', n);
  delete from public.anuncios_recompensas where entregado_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('anuncios_recompensas', n);
  delete from public.sesiones where vence_en < now() - interval '30 days' or revocada_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('sesiones', n);
  delete from public.usuarios_tienda_ofertas where vence_en < now();
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_tienda_ofertas', n);
  delete from public.usuarios_tienda_cambios where semana < current_date - 14;
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_tienda_cambios', n);
  delete from public.usuarios_ruleta_giros
   where (not extra and ciclo < current_date - 2) or (extra and cobrado and creado_en < now() - interval '7 days');
  get diagnostics n = row_count; r := r || jsonb_build_object('usuarios_ruleta_giros', n);
  delete from public.amigos_solicitudes where enviada_en < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('amigos_solicitudes', n);
  delete from public.amigos_regalos
   where enviado_en < now() - interval '30 days' or (cobrado_en is not null and enviado_en < now() - interval '1 day');
  get diagnostics n = row_count; r := r || jsonb_build_object('amigos_regalos', n);
  delete from public.ranking_semanal where cobrado_en is not null and semana < current_date - 56;
  get diagnostics n = row_count; r := r || jsonb_build_object('ranking_semanal', n);
  return r;
end;
$$;


-- ================================================================ 10. SEGURIDAD
-- RLS activado en TODAS las tablas y SIN políticas: la app nunca habla con Supabase. Solo el servidor (clave de servicio,
-- en /etc/nxogames.env) lee y escribe. Se quitan además los permisos de los roles públicos de Supabase (anon y authenticated).
alter table public.usuarios enable row level security;
alter table public.usuarios_identidades enable row level security;
alter table public.sesiones enable row level security;
alter table public.rarezas enable row level security;
alter table public.personajes_pasivas enable row level security;
alter table public.personajes enable row level security;
alter table public.items enable row level security;
alter table public.mascotas enable row level security;
alter table public.especiales enable row level security;
alter table public.defensivos enable row level security;
alter table public.ultis enable row level security;
alter table public.efectos_carga enable row level security;
alter table public.estilos_pelota enable row level security;
alter table public.colores_personaje enable row level security;
alter table public.estilos_zona enable row level security;
alter table public.ligas enable row level security;
alter table public.ligas_economia enable row level security;
alter table public.ligas_premios_posicion enable row level security;
alter table public.marcos_perfil enable row level security;
alter table public.niveles enable row level security;
alter table public.desbloqueos enable row level security;
alter table public.misiones enable row level security;
alter table public.misiones_tutorial_niveles enable row level security;
alter table public.eventos enable row level security;
alter table public.eventos_retos enable row level security;
alter table public.pase_temporadas enable row level security;
alter table public.pase_recompensas enable row level security;
alter table public.ruleta_premios enable row level security;
alter table public.cofres enable row level security;
alter table public.cofres_premios enable row level security;
alter table public.login_diario_premios enable row level security;
alter table public.maestria_premios enable row level security;
alter table public.defensivo_evolucion_niveles enable row level security;
alter table public.tienda_rotacion enable row level security;
alter table public.regalos_amigos_opciones enable row level security;
alter table public.tienda_regalo_opciones enable row level security;
alter table public.paquetes_dinero enable row level security;
alter table public.productos_tienda enable row level security;
alter table public.configuracion enable row level security;
alter table public.usuarios_items enable row level security;
alter table public.usuarios_equipamiento enable row level security;
alter table public.usuarios_reacciones enable row level security;
alter table public.usuarios_personajes enable row level security;
alter table public.usuarios_maestria_premios enable row level security;
alter table public.usuarios_defensivo_evolucion enable row level security;
alter table public.usuarios_zona enable row level security;
alter table public.usuarios_tutorial enable row level security;
alter table public.usuarios_misiones enable row level security;
alter table public.usuarios_eventos enable row level security;
alter table public.usuarios_pase enable row level security;
alter table public.usuarios_pase_recompensas enable row level security;
alter table public.usuarios_ruleta enable row level security;
alter table public.usuarios_ruleta_giros enable row level security;
alter table public.usuarios_cofre enable row level security;
alter table public.usuarios_login_diario enable row level security;
alter table public.usuarios_tienda_ofertas enable row level security;
alter table public.usuarios_tienda_cambios enable row level security;
alter table public.usuarios_modo_riesgo enable row level security;
alter table public.usuarios_estadisticas enable row level security;
alter table public.usuarios_partidas_pagadas enable row level security;
alter table public.usuarios_rivales_recientes enable row level security;
alter table public.usuarios_ranked enable row level security;
alter table public.usuarios_liga_2v2 enable row level security;
alter table public.ranking_semanal enable row level security;
alter table public.partidas_pendientes enable row level security;
alter table public.transacciones enable row level security;
alter table public.anuncios_recompensas enable row level security;
alter table public.usuarios_ganancias enable row level security;
alter table public.amigos enable row level security;
alter table public.amigos_solicitudes enable row level security;
alter table public.amigos_regalos enable row level security;
alter table public.reportes_errores enable row level security;

do $$
declare
  t text;
  f text;
begin
  foreach t in array array['usuarios', 'usuarios_identidades', 'sesiones', 'rarezas', 'personajes_pasivas', 'personajes', 'items', 'mascotas', 'especiales', 'defensivos', 'ultis', 'efectos_carga', 'estilos_pelota', 'colores_personaje', 'estilos_zona', 'ligas', 'ligas_economia', 'ligas_premios_posicion', 'marcos_perfil', 'niveles', 'desbloqueos', 'misiones', 'misiones_tutorial_niveles', 'eventos', 'eventos_retos', 'pase_temporadas', 'pase_recompensas', 'ruleta_premios', 'cofres', 'cofres_premios', 'login_diario_premios', 'maestria_premios', 'defensivo_evolucion_niveles', 'tienda_rotacion', 'regalos_amigos_opciones', 'tienda_regalo_opciones', 'paquetes_dinero', 'productos_tienda', 'configuracion', 'usuarios_items', 'usuarios_equipamiento', 'usuarios_reacciones', 'usuarios_personajes', 'usuarios_maestria_premios', 'usuarios_defensivo_evolucion', 'usuarios_zona', 'usuarios_tutorial', 'usuarios_misiones', 'usuarios_eventos', 'usuarios_pase', 'usuarios_pase_recompensas', 'usuarios_ruleta', 'usuarios_ruleta_giros', 'usuarios_cofre', 'usuarios_login_diario', 'usuarios_tienda_ofertas', 'usuarios_tienda_cambios', 'usuarios_modo_riesgo', 'usuarios_estadisticas', 'usuarios_partidas_pagadas', 'usuarios_rivales_recientes', 'usuarios_ranked', 'usuarios_liga_2v2', 'ranking_semanal', 'partidas_pendientes', 'transacciones', 'anuncios_recompensas', 'usuarios_ganancias', 'amigos', 'amigos_solicitudes', 'amigos_regalos', 'reportes_errores'] loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on table public.%I from anon', t);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on table public.%I from authenticated', t);
    end if;
    -- el servidor (clave de servicio = rol service_role) sí: explícito, por si el proyecto no lo da solo
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    end if;
  end loop;
  foreach f in array array['public.marcar_actualizado_en()', 'public.recortar_rivales_recientes()', 'public.limpiar_datos_viejos()'] loop
    execute format('revoke execute on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function %s from anon', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke execute on function %s from authenticated', f);
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on sequence public.usuarios_numero_seq from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on sequence public.usuarios_numero_seq from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage, select on sequence public.usuarios_numero_seq to service_role;
  end if;
end;
$$;

-- ================================================================ 11. DESCRIPCIONES (se ven en el editor de tablas)
comment on table public.usuarios is 'La cuenta de cada jugador (lo que es un solo valor). numero: su número de jugador (desde 111), nunca cambia. pais / pais_codigo / plataforma: dónde y desde qué (web, android, ios) se creó.';
comment on table public.usuarios_identidades is 'Llaves de inicio de sesión de una cuenta: Google Play Juegos, Facebook, Google, Apple o invitado (id del teléfono).';
comment on table public.sesiones is 'Sesiones abiertas (solo el hash del token). Se borran a los 30 días de vencer o cerrarse.';
comment on table public.rarezas is 'Rarezas de los ítems (default, especial, épica, legendaria, apocalipsis).';
comment on table public.personajes_pasivas is 'Las 5 pasivas (varios personajes comparten una). valor_min / valor_max: de nivel 1 a 10 de maestría.';
comment on table public.personajes is 'Personajes. jugable = false: solo retrato (aún no se puede jugar, como el del final del Pase).';
comment on table public.items is 'TODO lo que se tiene o se compra. precio_dinero = dinero virtual; precio_clp = dinero real (null = no se vende así). personaje_id: ítems de un personaje (reacciones, colores). admite_descuento: puede salir con la rebaja −30 % de la Tienda (nunca un legendario).';
comment on table public.mascotas is 'Mascotas (se abren al llegar a la liga de configuracion.mascotas). Se compran (item_id; la de regalo sin ítem). Su DEFENSIVO está en defensivos.mascota_id.';
comment on table public.especiales is 'Poderes del ESPECIAL (smash:<id>).';
comment on table public.defensivos is 'Poderes del DEFENSIVO (defensive:<id>). mascota_id: lo hace esa mascota (solo se compra en MASCOTAS).';
comment on table public.ultis is 'Poderes de la ULTI (inferno:<id>).';
comment on table public.efectos_carga is 'Efectos de CARGANDO GOLPE (charge:<id>).';
comment on table public.estilos_pelota is 'Efectos de pelota / estelas (style:<id>).';
comment on table public.colores_personaje is 'Estilos de color de la ropa. Se tienen por personaje (ítem color:<id>:<personaje>) o para todos (item_id).';
comment on table public.estilos_zona is 'Estilos de la ZONA (zone:<id>). La Eléctrica es de todos y no es un ítem.';
comment on table public.ligas is 'Ligas (las mismas para 1v1 Ranked y la liga 2v2).';
comment on table public.ligas_economia is 'Economía de cada liga por modo: entrada y premio por partido, meta semanal para subir (null = liga máxima) y recompensa semanal.';
comment on table public.ligas_premios_posicion is 'Premios extra por posición al cerrar la semana (se suman a la recompensa de la liga).';
comment on table public.marcos_perfil is 'Marcos del perfil: uno por liga y modo (se ganan al llegar a la liga).';
comment on table public.niveles is 'Niveles de la cuenta: EXP para pasar al siguiente (null = nivel máximo) y regalo al llegar.';
comment on table public.desbloqueos is 'Nivel de la cuenta con el que se abre cada cosa (ids de domain/unlocks.ts).';
comment on table public.misiones is 'Misiones por partido (tipo partido) y del tutorial (tipo tutorial). monedas = premio en el 1v1.';
comment on table public.misiones_tutorial_niveles is 'Misiones que trae el partido de cada nivel del tutorial (máximo 4). obligatoria: el nivel no sube sin cumplirlas.';
comment on table public.eventos is 'EVENTOS del botón TORNEO (mapas con dificultades extra). inicio / fin null = siempre.';
comment on table public.eventos_retos is 'Retos de los eventos (evento_id null = de todos). requiere: dificultad que debe estar encendida.';
comment on table public.pase_temporadas is 'Temporadas del Pase (igual para todos). El Pase Premium se compra con su producto en productos_tienda.';
comment on table public.pase_recompensas is 'Premio de cada nivel del Pase por línea (gratis / premium). Nivel 0 = regalo de bienvenida. mystery = SORPRESA: el servidor elige algo que el jugador no tenga.';
comment on table public.ruleta_premios is 'Sectores de la ruleta diaria (peso en puntos básicos: suman 10000).';
comment on table public.cofres is 'Cofre evolutivo: normal (0), especial (1) y épico (2), con su premio.';
comment on table public.cofres_premios is 'Cosméticos que trae el cofre (el primero que el jugador no tenga).';
comment on table public.login_diario_premios is 'Premio diario por día de la semana (1 = lunes … 7 = domingo).';
comment on table public.maestria_premios is 'Premios por nivel de maestría de un personaje (puntos acumulados).';
comment on table public.tienda_rotacion is 'Categorías de la Tienda que rotan: cada cuántas horas, cuántas se ven, oferta fija y precio del CAMBIO semanal.';
comment on table public.regalos_amigos_opciones is 'Lo que puede traer un regalo entre amigos (peso relativo).';
comment on table public.tienda_regalo_opciones is 'Lo que puede traer el REGALO GRATIS diario de la Tienda (peso relativo).';
comment on table public.paquetes_dinero is 'Paquetes de DINERO virtual que se compran con dinero real (su producto está en productos_tienda).';
comment on table public.productos_tienda is 'Productos de dinero real tal como se crean en Google Play Console y App Store Connect (MISMO id en las dos). precio_clp = referencia: cobra el precio de cada consola. variante: normal, rebaja (personaje con su pasiva repetida) u oferta (rebaja −30 % de la Tienda).';
comment on table public.configuracion is 'Valores generales que el servidor usa y se cambian sin publicar la app.';
comment on table public.usuarios_items is 'Lo que tiene cada jugador.';
comment on table public.usuarios_equipamiento is 'Lo que lleva puesto cada jugador (null = el de por defecto).';
comment on table public.usuarios_reacciones is 'Reacciones equipadas. personaje_id = * es la selección compartida por todos los personajes.';
comment on table public.usuarios_personajes is 'Progreso por personaje: puntos de maestría y atributos de la ZONA.';
comment on table public.usuarios_maestria_premios is 'Premios de maestría alcanzados (cobrado_en null = por cobrar).';
comment on table public.defensivo_evolucion_niveles is 'EVOLUCIÓN DEL DEFENSIVO: los 5 niveles (usos, EXP y dinero al cobrar; el último da la evolución).';
comment on table public.usuarios_defensivo_evolucion is 'Usos de cada defensivo, nivel de evolución cobrado y si la evolución está activada.';
comment on table public.usuarios_zona is 'Rayos de la ZONA de la cuenta (se gastan en los atributos de cada personaje).';
comment on table public.usuarios_tutorial is 'Avisos del tutorial ya vistos.';
comment on table public.usuarios_misiones is 'Misiones del tutorial ya cumplidas (las del partido no se guardan: se cobran al terminar).';
comment on table public.usuarios_eventos is 'Avance en los retos de los eventos.';
comment on table public.usuarios_pase is 'Pase de cada jugador por temporada.';
comment on table public.usuarios_pase_recompensas is 'Niveles del Pase ya cobrados, con lo que se entregó (el ítem de una SORPRESA no cambia).';
comment on table public.usuarios_ruleta is 'Ruleta diaria: ciclo (día) y victorias del ciclo.';
comment on table public.usuarios_ruleta_giros is 'Giros de la ruleta del ciclo (extra = giro de bonificación, no caduca).';
comment on table public.usuarios_cofre is 'Cofre evolutivo del jugador (uno a la vez).';
comment on table public.usuarios_login_diario is 'Premio diario: semana en curso (su lunes) y días ya cobrados (0 = lunes … 6 = domingo).';
comment on table public.usuarios_tienda_ofertas is 'Ofertas que el servidor le mostró en la ventana actual (el precio no cambia hasta que vence la ventana).';
comment on table public.usuarios_tienda_cambios is 'CAMBIO de ofertas pagado (una vez por categoría y semana).';
comment on table public.usuarios_modo_riesgo is 'Última activación del MODO RIESGO x2.';
comment on table public.usuarios_estadisticas is 'SOLO contadores de partidas por modo (no se guardan partidas).';
comment on table public.usuarios_partidas_pagadas is 'Últimos 30 partidos ya pagados (el servidor entrega cada premio de partido una vez).';
comment on table public.usuarios_rivales_recientes is 'Últimos 15 rivales o compañeros online (para agregarlos a amigos). Al entrar el 16.º se borra el más antiguo.';
comment on table public.usuarios_ranked is 'Ranked 1v1: liga y semana en curso.';
comment on table public.usuarios_liga_2v2 is 'Liga 2v2: liga y semana en curso.';
comment on table public.ranking_semanal is 'Cierre de cada semana (1v1 y 2v2) con su recompensa. Las cobradas de más de 8 semanas se borran.';
comment on table public.partidas_pendientes is 'Partida con apuesta en curso (para liquidarla una sola vez). Se borra al liquidarla.';
comment on table public.transacciones is 'Pagos con dinero real validados con Google / Apple. Nunca se borran.';
comment on table public.usuarios_ganancias is 'Lo que ha ganado cada jugador por origen (pase, ruleta, cofre, premio diario, regalo de la Tienda, ligas, maestría, amigos): solo totales, nunca bajan.';
comment on table public.anuncios_recompensas is 'Premios por anuncio ya entregados (un anuncio, una vez). Se borran a los 30 días.';
comment on table public.amigos is 'Amistades: una fila por cada lado.';
comment on table public.amigos_solicitudes is 'Solicitudes de amistad pendientes (se borran al responder o a los 30 días).';
comment on table public.amigos_regalos is 'Regalos entre amigos (se borran al día de cobrarlos o a los 30 días).';
comment on table public.reportes_errores is 'Reportes de errores de la app (se borran a los 30 días).';

-- ================================================================ 12. DATOS INICIALES (catálogo, precios, pase, ruleta, ligas, configuración…)
-- rarezas (5)
insert into public.rarezas (id, nombre, orden) values
  ('default', 'DEFAULT', 0),
  ('especial', 'ESPECIAL', 1),
  ('epica', 'ÉPICA', 2),
  ('legendaria', 'LEGENDARIA', 3),
  ('apocalipsis', 'APOCALIPSIS', 4)
on conflict do nothing;

-- personajes_pasivas (5)
insert into public.personajes_pasivas (id, nombre, descripcion, combo, valor_min, valor_max) values
  ('agility', 'AGILIDAD', 'Corres más rápido y llegas más lejos a la pelota.', 'Aumenta su alcance para devolver.', 0.01, 0.1),
  ('precision', 'PRECISIÓN', 'Tus golpes y tu saque se desvían menos.', 'Apunta a las esquinas.', 0.01, 0.1),
  ('resistance', 'RESISTENCIA', 'Tu DEFENSIVO se recarga antes y te aturden menos tiempo.', 'Bloquea el Especial rival.', 0.01, 0.1),
  ('spin', 'EFECTO', 'Tu saque y tu golpe tienen más efecto.', 'Devolución con más curva.', 0.01, 0.1),
  ('strength', 'FUERZA', 'Tus golpes salen más fuertes y rápidos.', 'Devolución mucho más potente.', 0.01, 0.1)
on conflict do nothing;

-- personajes (11)
insert into public.personajes (id, nombre, pasiva_id, jugable, activo) values
  ('nxo', 'Nxo', 'agility', true, true),
  ('mai', 'Mai', 'precision', true, true),
  ('mat', 'Mat', 'spin', true, true),
  ('isa', 'Isa', 'spin', true, true),
  ('jun', 'Jun', 'resistance', true, true),
  ('net', 'Net', 'strength', true, true),
  ('zac', 'Zac', 'strength', true, true),
  ('flo', 'Flo', 'resistance', true, true),
  ('rin', 'Rin', 'agility', true, true),
  ('gus', 'Gus', 'precision', true, true),
  ('ant', 'Ant', null, false, true)
on conflict do nothing;

-- items (212)
insert into public.items (id, tipo, nombre, rareza_id, personaje_id, precio_dinero, precio_clp, nivel_minimo, solo_dinero_real, solo_mascotas, en_rotacion, admite_descuento, disponible, activo) values
  ('ability:dash', 'ability', 'Defensivo', null, null, null, null, 1, false, false, false, false, false, true),
  ('ability:smash', 'ability', 'Especial', null, null, null, null, 1, false, false, false, false, false, true),
  ('skin:flo', 'skin', 'Flo', null, 'flo', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:zac', 'skin', 'Zac', null, 'zac', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:mai', 'skin', 'Mai', null, 'mai', 200, 5490, 1, false, false, false, false, false, true),
  ('skin:net', 'skin', 'Net', null, 'net', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:mat', 'skin', 'Mat', null, 'mat', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:isa', 'skin', 'Isa', null, 'isa', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:rin', 'skin', 'Rin', null, 'rin', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:jun', 'skin', 'Jun', null, 'jun', 200, 5490, 1, false, false, true, false, true, true),
  ('skin:nxo', 'skin', 'Nxo', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('skin:gus', 'skin', 'Gus', null, 'gus', null, null, 1, false, false, false, false, false, true),
  ('style:blue', 'style', 'Azul', 'especial', null, 40, 490, 1, false, false, false, false, true, true),
  ('style:red', 'style', 'Rojo', 'especial', null, 40, 490, 1, false, false, false, false, true, true),
  ('style:green', 'style', 'Verde', 'especial', null, 40, 490, 1, false, false, false, false, true, true),
  ('style:gold', 'style', 'Oro', 'especial', null, 80, 990, 1, false, false, false, false, true, true),
  ('style:pink', 'style', 'Rosado', 'especial', null, 50, 690, 1, false, false, false, false, true, true),
  ('style:rainbow', 'style', 'Arcoíris', 'legendaria', null, 3500, 59990, 1, false, false, false, false, true, true),
  ('style:ember', 'style', 'Brasas', 'especial', null, 120, 1490, 1, false, false, false, false, true, true),
  ('style:frost', 'style', 'Hielo', 'especial', null, 120, 1490, 1, false, false, false, false, true, true),
  ('style:neon', 'style', 'Neón', 'especial', null, 120, 1490, 1, false, false, false, false, true, true),
  ('style:smoke', 'style', 'Humo', 'especial', null, 120, 1490, 1, false, false, false, false, true, true),
  ('style:tulip', 'style', 'Tulipanes', 'epica', null, 240, 1990, 1, false, false, false, true, true, true),
  ('style:hearts', 'style', 'Corazones', 'epica', null, 240, 1990, 1, false, false, false, true, true, true),
  ('style:stars', 'style', 'Estrellas', 'legendaria', null, 3500, 59990, 1, false, false, false, false, true, true),
  ('style:classic', 'style', 'Por defecto', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('inferno:fire', 'inferno', 'Fuego', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:ice', 'inferno', 'Hielo', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:wind', 'inferno', 'Viento', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:lightning', 'inferno', 'Rayo', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:tulip', 'inferno', 'Tulipán', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('inferno:shadow', 'inferno', 'Sombra', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:light', 'inferno', 'Luz', 'especial', null, 80, 990, 1, false, false, true, true, true, true),
  ('inferno:ultra', 'inferno', 'Ultra Efecto', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('inferno:barrage', 'inferno', 'Ráfaga', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('inferno:acid', 'inferno', 'Bola de Ácido', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('inferno:energy', 'inferno', 'Bola de Energía', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('inferno:hurricane', 'inferno', 'Huracán', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('inferno:helicopter', 'inferno', 'Tornado', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('inferno:apocalipsis', 'inferno', 'Meteoro', 'apocalipsis', null, 13000, 199990, 1, false, false, true, false, true, true),
  ('inferno:default', 'inferno', 'Default', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('charge:fire', 'charge', 'Fuego', 'especial', null, 35, 1290, 1, false, false, true, false, true, true),
  ('charge:energy', 'charge', 'Energía', 'especial', null, 35, 1290, 1, false, false, true, false, true, true),
  ('charge:hielo', 'charge', 'Hielo', 'especial', null, 60, 1990, 1, false, false, true, false, true, true),
  ('charge:light', 'charge', 'Rayo', 'especial', null, 60, 1990, 1, false, false, true, false, true, true),
  ('charge:wild', 'charge', 'Viento', 'especial', null, 60, 1990, 1, false, false, true, false, true, true),
  ('charge:tulip', 'charge', 'Tulipán', 'epica', null, 240, 1390, 1, false, false, true, false, true, true),
  ('charge:shadow', 'charge', 'Sombra', 'epica', null, 240, 1990, 1, false, false, true, false, true, true),
  ('charge:luz', 'charge', 'Luz', 'epica', null, 240, 1990, 1, false, false, true, false, true, true),
  ('charge:glitch', 'charge', 'Glitch', 'epica', null, 240, 1990, 1, false, false, true, false, true, true),
  ('charge:arena', 'charge', 'Arena', 'epica', null, 240, 1990, 1, false, false, true, false, true, true),
  ('charge:time', 'charge', 'Tiempo', 'legendaria', null, 3500, 59990, 1, false, false, true, false, true, true),
  ('charge:volcan', 'charge', 'Volcán', 'legendaria', null, 3500, 59990, 1, false, false, true, false, true, true),
  ('charge:galaxia', 'charge', 'Galaxia', 'legendaria', null, 3500, 59990, 1, false, false, true, false, true, true),
  ('charge:classic', 'charge', 'Clásico', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('charge:pulso', 'charge', 'Pulso', 'especial', null, null, null, 1, false, false, false, false, false, true),
  ('defensive:blink', 'defensive', 'Destello', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('defensive:shadow', 'defensive', 'Sombra', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('defensive:jump', 'defensive', 'Supersalto', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('defensive:skate', 'defensive', 'Patinaje', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('defensive:lightning', 'defensive', 'Relámpago', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('defensive:wings', 'defensive', 'Alas de Fuego', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('defensive:slowmo', 'defensive', 'Impacto', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('defensive:flash', 'defensive', 'Samurai', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('defensive:perro', 'defensive', 'Embestida', 'epica', null, 150, 3990, 1, false, true, false, false, true, true),
  ('defensive:flaca', 'defensive', 'Coletazo', 'epica', null, 150, 3990, 1, false, true, false, false, true, true),
  ('defensive:gorda', 'defensive', 'Coletazo', 'epica', null, 150, 3990, 1, false, true, false, false, true, true),
  ('defensive:oddie', 'defensive', 'Coletazo', 'epica', null, 150, 3990, 1, false, true, false, false, true, true),
  ('defensive:dash', 'defensive', 'Dash', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('smash:fire', 'smash', 'Fuego', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:ice', 'smash', 'Hielo', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:wind', 'smash', 'Viento', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:lightning', 'smash', 'Rayo', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:shadow', 'smash', 'Sombra', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:light', 'smash', 'Luz', 'especial', null, 70, 990, 1, false, false, true, false, true, true),
  ('smash:comet', 'smash', 'Cometa', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('smash:prism', 'smash', 'Prisma', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('smash:paint', 'smash', 'Pintura', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('smash:pixel', 'smash', 'Pixel', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('smash:girasol', 'smash', 'Girasol', 'epica', null, 230, 2990, 1, false, false, true, false, true, true),
  ('smash:dragon', 'smash', 'Dragón', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('smash:kraken', 'smash', 'Kraken', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('smash:lava', 'smash', 'Lava', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('smash:default', 'smash', 'Default', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('emote:happy:nxo', 'emote', 'Risa · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:nxo', 'emote', 'Pensando · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:nxo', 'emote', 'Enojado · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:nxo', 'emote', 'Llorando · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:furious:nxo', 'emote', 'Furioso · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:laugh2:nxo', 'emote', 'Risa 2 · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:nervous:nxo', 'emote', 'Nervioso · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:heartbreak:nxo', 'emote', 'Corazón roto · NXO', null, 'nxo', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:mai', 'emote', 'Risa · MAI', null, 'mai', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:mai', 'emote', 'Pensando · MAI', null, 'mai', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:mai', 'emote', 'Enojado · MAI', null, 'mai', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:mai', 'emote', 'Llorando · MAI', null, 'mai', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:mat', 'emote', 'Risa · MAT', null, 'mat', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:mat', 'emote', 'Pensando · MAT', null, 'mat', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:mat', 'emote', 'Enojado · MAT', null, 'mat', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:mat', 'emote', 'Llorando · MAT', null, 'mat', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:isa', 'emote', 'Risa · ISA', null, 'isa', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:isa', 'emote', 'Pensando · ISA', null, 'isa', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:isa', 'emote', 'Enojado · ISA', null, 'isa', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:isa', 'emote', 'Llorando · ISA', null, 'isa', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:jun', 'emote', 'Risa · JUN', null, 'jun', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:jun', 'emote', 'Pensando · JUN', null, 'jun', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:jun', 'emote', 'Enojado · JUN', null, 'jun', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:jun', 'emote', 'Llorando · JUN', null, 'jun', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:net', 'emote', 'Risa · NET', null, 'net', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:net', 'emote', 'Pensando · NET', null, 'net', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:net', 'emote', 'Enojado · NET', null, 'net', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:net', 'emote', 'Llorando · NET', null, 'net', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:zac', 'emote', 'Risa · ZAC', null, 'zac', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:zac', 'emote', 'Pensando · ZAC', null, 'zac', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:zac', 'emote', 'Enojado · ZAC', null, 'zac', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:zac', 'emote', 'Llorando · ZAC', null, 'zac', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:rin', 'emote', 'Risa · RIN', null, 'rin', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:rin', 'emote', 'Pensando · RIN', null, 'rin', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:rin', 'emote', 'Enojado · RIN', null, 'rin', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:rin', 'emote', 'Llorando · RIN', null, 'rin', null, null, 1, false, false, false, false, false, true),
  ('emote:happy:flo', 'emote', 'Risa · FLO', null, 'flo', null, null, 1, false, false, false, false, false, true),
  ('emote:cool:flo', 'emote', 'Pensando · FLO', null, 'flo', null, null, 1, false, false, false, false, false, true),
  ('emote:wow:flo', 'emote', 'Enojado · FLO', null, 'flo', null, null, 1, false, false, false, false, false, true),
  ('emote:cry:flo', 'emote', 'Llorando · FLO', null, 'flo', null, null, 1, false, false, false, false, false, true),
  ('emote:shades:nxo', 'emote', 'Lentes · NXO', 'legendaria', 'nxo', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:nxo', 'emote', 'Tesoro · NXO', 'legendaria', 'nxo', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:mai', 'emote', 'Lentes · MAI', 'legendaria', 'mai', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:mai', 'emote', 'Tesoro · MAI', 'legendaria', 'mai', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:mat', 'emote', 'Lentes · MAT', 'legendaria', 'mat', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:mat', 'emote', 'Tesoro · MAT', 'legendaria', 'mat', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:isa', 'emote', 'Lentes · ISA', 'legendaria', 'isa', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:isa', 'emote', 'Tesoro · ISA', 'legendaria', 'isa', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:jun', 'emote', 'Lentes · JUN', 'legendaria', 'jun', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:jun', 'emote', 'Tesoro · JUN', 'legendaria', 'jun', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:net', 'emote', 'Lentes · NET', 'legendaria', 'net', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:net', 'emote', 'Tesoro · NET', 'legendaria', 'net', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:zac', 'emote', 'Lentes · ZAC', 'legendaria', 'zac', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:zac', 'emote', 'Tesoro · ZAC', 'legendaria', 'zac', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:rin', 'emote', 'Lentes · RIN', 'legendaria', 'rin', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:rin', 'emote', 'Tesoro · RIN', 'legendaria', 'rin', null, 4990, 1, true, false, false, false, true, true),
  ('emote:shades:flo', 'emote', 'Lentes · FLO', 'legendaria', 'flo', null, 4990, 1, true, false, false, false, true, true),
  ('emote:treasure:flo', 'emote', 'Tesoro · FLO', 'legendaria', 'flo', null, 4990, 1, true, false, false, false, true, true),
  ('color:classic', 'color', 'Clásico', 'default', null, null, null, 1, false, false, false, false, false, true),
  ('color:gris', 'color', 'Gris · Todos', 'especial', null, null, null, 1, false, false, false, false, false, true),
  ('color:azul:nxo', 'color', 'Azul · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:azul:mai', 'color', 'Azul · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:azul:jun', 'color', 'Azul · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:azul:gus', 'color', 'Azul · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:azul:mat', 'color', 'Azul · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:azul:rin', 'color', 'Azul · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:azul:zac', 'color', 'Azul · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:azul:isa', 'color', 'Azul · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:azul:net', 'color', 'Azul · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:azul:flo', 'color', 'Azul · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('color:verde:nxo', 'color', 'Verde · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:verde:mai', 'color', 'Verde · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:verde:jun', 'color', 'Verde · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:verde:gus', 'color', 'Verde · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:verde:mat', 'color', 'Verde · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:verde:rin', 'color', 'Verde · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:verde:zac', 'color', 'Verde · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:verde:isa', 'color', 'Verde · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:verde:net', 'color', 'Verde · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:verde:flo', 'color', 'Verde · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('color:morado:nxo', 'color', 'Morado · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:morado:mai', 'color', 'Morado · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:morado:jun', 'color', 'Morado · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:morado:gus', 'color', 'Morado · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:morado:mat', 'color', 'Morado · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:morado:rin', 'color', 'Morado · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:morado:zac', 'color', 'Morado · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:morado:isa', 'color', 'Morado · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:morado:net', 'color', 'Morado · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:morado:flo', 'color', 'Morado · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:nxo', 'color', 'Dorado · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:mai', 'color', 'Dorado · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:jun', 'color', 'Dorado · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:gus', 'color', 'Dorado · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:mat', 'color', 'Dorado · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:rin', 'color', 'Dorado · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:zac', 'color', 'Dorado · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:isa', 'color', 'Dorado · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:net', 'color', 'Dorado · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:dorado:flo', 'color', 'Dorado · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:nxo', 'color', 'Sombra · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:mai', 'color', 'Sombra · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:jun', 'color', 'Sombra · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:gus', 'color', 'Sombra · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:mat', 'color', 'Sombra · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:rin', 'color', 'Sombra · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:zac', 'color', 'Sombra · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:isa', 'color', 'Sombra · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:net', 'color', 'Sombra · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:sombra:flo', 'color', 'Sombra · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('color:gris:nxo', 'color', 'Gris · NXO', 'especial', 'nxo', null, null, 1, false, false, false, false, false, true),
  ('color:gris:mai', 'color', 'Gris · MAI', 'especial', 'mai', null, null, 1, false, false, false, false, false, true),
  ('color:gris:jun', 'color', 'Gris · JUN', 'especial', 'jun', null, null, 1, false, false, false, false, false, true),
  ('color:gris:gus', 'color', 'Gris · GUS', 'especial', 'gus', null, null, 1, false, false, false, false, false, true),
  ('color:gris:mat', 'color', 'Gris · MAT', 'especial', 'mat', null, null, 1, false, false, false, false, false, true),
  ('color:gris:rin', 'color', 'Gris · RIN', 'especial', 'rin', null, null, 1, false, false, false, false, false, true),
  ('color:gris:zac', 'color', 'Gris · ZAC', 'especial', 'zac', null, null, 1, false, false, false, false, false, true),
  ('color:gris:isa', 'color', 'Gris · ISA', 'especial', 'isa', null, null, 1, false, false, false, false, false, true),
  ('color:gris:net', 'color', 'Gris · NET', 'especial', 'net', null, null, 1, false, false, false, false, false, true),
  ('color:gris:flo', 'color', 'Gris · FLO', 'especial', 'flo', null, null, 1, false, false, false, false, false, true),
  ('zone:fire', 'zone', 'Fuego', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('zone:shadow', 'zone', 'Sombra', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('zone:ice', 'zone', 'Hielo', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('zone:toxic', 'zone', 'Tóxico', 'epica', null, 240, 2990, 1, false, false, true, true, true, true),
  ('zone:divine', 'zone', 'Luz', 'legendaria', null, 4500, 69990, 1, false, false, true, false, true, true),
  ('mascota:flaca', 'mascota', 'Flaca', 'epica', null, 350, 6990, 1, false, true, false, false, true, true),
  ('mascota:gorda', 'mascota', 'Gorda', 'epica', null, 350, 6990, 1, false, true, false, false, true, true),
  ('mascota:oddie', 'mascota', 'Oddie', 'epica', null, 350, 6990, 1, false, true, false, false, true, true)
on conflict do nothing;

-- mascotas (4)
insert into public.mascotas (id, nombre, rareza_id, item_id, activo) values
  ('perro', 'JAMES', 'epica', null, true),
  ('flaca', 'FLACA', 'epica', 'mascota:flaca', true),
  ('gorda', 'GORDA', 'epica', 'mascota:gorda', true),
  ('oddie', 'ODDIE', 'epica', 'mascota:oddie', true)
on conflict do nothing;

-- especiales (15)
insert into public.especiales (id, item_id, por_defecto) values
  ('default', 'smash:default', true),
  ('fire', 'smash:fire', false),
  ('ice', 'smash:ice', false),
  ('wind', 'smash:wind', false),
  ('lightning', 'smash:lightning', false),
  ('shadow', 'smash:shadow', false),
  ('light', 'smash:light', false),
  ('comet', 'smash:comet', false),
  ('prism', 'smash:prism', false),
  ('paint', 'smash:paint', false),
  ('pixel', 'smash:pixel', false),
  ('girasol', 'smash:girasol', false),
  ('dragon', 'smash:dragon', false),
  ('lava', 'smash:lava', false),
  ('kraken', 'smash:kraken', false)
on conflict do nothing;

-- defensivos (13)
insert into public.defensivos (id, item_id, mascota_id, por_defecto) values
  ('dash', 'defensive:dash', null, true),
  ('blink', 'defensive:blink', null, false),
  ('shadow', 'defensive:shadow', null, false),
  ('jump', 'defensive:jump', null, false),
  ('skate', 'defensive:skate', null, false),
  ('lightning', 'defensive:lightning', null, false),
  ('wings', 'defensive:wings', null, false),
  ('slowmo', 'defensive:slowmo', null, false),
  ('flash', 'defensive:flash', null, false),
  ('perro', 'defensive:perro', 'perro', false),
  ('flaca', 'defensive:flaca', 'flaca', false),
  ('gorda', 'defensive:gorda', 'gorda', false),
  ('oddie', 'defensive:oddie', 'oddie', false)
on conflict do nothing;

-- ultis (15)
insert into public.ultis (id, item_id, por_defecto) values
  ('default', 'inferno:default', true),
  ('fire', 'inferno:fire', false),
  ('ice', 'inferno:ice', false),
  ('wind', 'inferno:wind', false),
  ('lightning', 'inferno:lightning', false),
  ('tulip', 'inferno:tulip', false),
  ('shadow', 'inferno:shadow', false),
  ('light', 'inferno:light', false),
  ('ultra', 'inferno:ultra', false),
  ('barrage', 'inferno:barrage', false),
  ('acid', 'inferno:acid', false),
  ('energy', 'inferno:energy', false),
  ('hurricane', 'inferno:hurricane', false),
  ('helicopter', 'inferno:helicopter', false),
  ('apocalipsis', 'inferno:apocalipsis', false)
on conflict do nothing;

-- efectos_carga (15)
insert into public.efectos_carga (id, item_id, por_defecto) values
  ('classic', 'charge:classic', true),
  ('pulso', 'charge:pulso', false),
  ('fire', 'charge:fire', false),
  ('energy', 'charge:energy', false),
  ('hielo', 'charge:hielo', false),
  ('light', 'charge:light', false),
  ('wild', 'charge:wild', false),
  ('tulip', 'charge:tulip', false),
  ('shadow', 'charge:shadow', false),
  ('luz', 'charge:luz', false),
  ('glitch', 'charge:glitch', false),
  ('arena', 'charge:arena', false),
  ('time', 'charge:time', false),
  ('volcan', 'charge:volcan', false),
  ('galaxia', 'charge:galaxia', false)
on conflict do nothing;

-- estilos_pelota (14)
insert into public.estilos_pelota (id, item_id, por_defecto) values
  ('blue', 'style:blue', false),
  ('red', 'style:red', false),
  ('green', 'style:green', false),
  ('gold', 'style:gold', false),
  ('pink', 'style:pink', false),
  ('rainbow', 'style:rainbow', false),
  ('ember', 'style:ember', false),
  ('frost', 'style:frost', false),
  ('neon', 'style:neon', false),
  ('smoke', 'style:smoke', false),
  ('tulip', 'style:tulip', false),
  ('hearts', 'style:hearts', false),
  ('stars', 'style:stars', false),
  ('classic', 'style:classic', true)
on conflict do nothing;

-- colores_personaje (7)
insert into public.colores_personaje (id, item_id, por_defecto) values
  ('classic', 'color:classic', true),
  ('azul', null, false),
  ('verde', null, false),
  ('morado', null, false),
  ('dorado', null, false),
  ('sombra', null, false),
  ('gris', 'color:gris', false)
on conflict do nothing;

-- estilos_zona (6)
insert into public.estilos_zona (id, item_id, por_defecto) values
  ('electric', null, true),
  ('fire', 'zone:fire', false),
  ('ice', 'zone:ice', false),
  ('toxic', 'zone:toxic', false),
  ('shadow', 'zone:shadow', false),
  ('divine', 'zone:divine', false)
on conflict do nothing;

-- ligas (6)
insert into public.ligas (id, nombre, orden) values
  ('bronze', 'Bronce', 1),
  ('silver', 'Plata', 2),
  ('gold', 'Oro', 3),
  ('platinum', 'Platino', 4),
  ('diamond', 'Diamante', 5),
  ('challenger', 'Challenger', 6)
on conflict do nothing;

-- ligas_economia (12)
insert into public.ligas_economia (liga_id, modo, entrada, premio_victoria, meta_semanal, premio_semanal_monedas, premio_semanal_dinero, premio_semanal_rayos, requisito_victorias, desciende_a) values
  ('bronze', '1v1', 500, 1000, 15000, 6000, 0, 1, 3, 'bronze'),
  ('silver', '1v1', 1000, 2000, 30000, 8000, 10, 1, 3, 'bronze'),
  ('gold', '1v1', 2000, 4000, 60000, 9000, 20, 1, 3, 'silver'),
  ('platinum', '1v1', 4000, 8000, 120000, 12000, 30, 1, 3, 'gold'),
  ('diamond', '1v1', 8000, 16000, 240000, 15000, 50, 1, 3, 'platinum'),
  ('challenger', '1v1', 16000, 32000, null, 20000, 75, 1, 3, 'diamond'),
  ('bronze', '2v2', null, null, 300, 60, 0, 1, 3, null),
  ('silver', '2v2', null, null, 450, 90, 5, 1, 3, null),
  ('gold', '2v2', null, null, 650, 120, 10, 1, 3, null),
  ('platinum', '2v2', null, null, 900, 160, 15, 1, 3, null),
  ('diamond', '2v2', null, null, 1200, 220, 25, 1, 3, null),
  ('challenger', '2v2', null, null, null, 300, 40, 1, 3, null)
on conflict do nothing;

-- ligas_premios_posicion (4)
insert into public.ligas_premios_posicion (modo, hasta_posicion, etiqueta, monedas, dinero) values
  ('1v1', 1, 'TOP 1', 5000, 50),
  ('1v1', 3, 'TOP 2-3', 3500, 35),
  ('1v1', 10, 'TOP 4-10', 2000, 20),
  ('1v1', 50, 'TOP 11-50', 500, 5)
on conflict do nothing;

-- marcos_perfil (12)
insert into public.marcos_perfil (id, liga_id, modo) values
  ('bronze', 'bronze', '1v1'),
  ('silver', 'silver', '1v1'),
  ('gold', 'gold', '1v1'),
  ('platinum', 'platinum', '1v1'),
  ('diamond', 'diamond', '1v1'),
  ('challenger', 'challenger', '1v1'),
  ('2v2:bronze', 'bronze', '2v2'),
  ('2v2:silver', 'silver', '2v2'),
  ('2v2:gold', 'gold', '2v2'),
  ('2v2:platinum', 'platinum', '2v2'),
  ('2v2:diamond', 'diamond', '2v2'),
  ('2v2:challenger', 'challenger', '2v2')
on conflict do nothing;

-- niveles (20)
insert into public.niveles (nivel, xp_necesaria, premio_monedas, premio_dinero, premio_item_id) values
  (1, 190, 0, 0, null),
  (2, 190, 0, 0, null),
  (3, 190, 0, 0, null),
  (4, 190, 0, 0, null),
  (5, 190, 0, 0, null),
  (6, 190, 0, 0, null),
  (7, 190, 0, 0, null),
  (8, 190, 0, 0, null),
  (9, 190, 0, 0, null),
  (10, 190, 0, 0, 'charge:pulso'),
  (11, 190, 0, 0, null),
  (12, 190, 0, 0, 'style:blue'),
  (13, 190, 0, 0, null),
  (14, 190, 0, 0, null),
  (15, 190, 0, 0, null),
  (16, 190, 0, 0, null),
  (17, 190, 0, 0, null),
  (18, 190, 0, 0, null),
  (19, 190, 0, 0, null),
  (20, null, 0, 0, null)
on conflict do nothing;

-- desbloqueos (13)
insert into public.desbloqueos (id, nivel) values
  ('defensive', 2),
  ('pass', 5),
  ('special', 4),
  ('ulti', 6),
  ('styles', 14),
  ('trail', 12),
  ('charge', 10),
  ('zone', 8),
  ('spin', 2),
  ('defensiveEvolve', 20),
  ('ranked', 20),
  ('mastery', 1),
  ('eventos', 0)
on conflict do nothing;

-- misiones (38)
insert into public.misiones (id, titulo, monedas, tipo, activa) values
  ('dropZero', 'Drop Shot 0', 20, 'partido', true),
  ('skyLaunch', '¡Hasta la vista!', 40, 'partido', true),
  ('netDuel', 'Duelo RED', 20, 'partido', true),
  ('comboTwice', 'Combo x2', 20, 'partido', true),
  ('guideJoystick', 'Usar joystick', 20, 'tutorial', true),
  ('guideJoystickUpDown', 'Joystick a los lados', 15, 'tutorial', true),
  ('guideDirectServe', 'Saque directo', 20, 'tutorial', true),
  ('tWin', 'Gana el partido', 10, 'tutorial', true),
  ('t02Def', 'Defensivo', 10, 'tutorial', true),
  ('t02Lob', 'Haz un globo', 10, 'tutorial', true),
  ('t03Drop', 'Drop shot', 10, 'tutorial', true),
  ('tRemate', 'SMASH normal', 15, 'tutorial', true),
  ('tSpecial', 'Usar especial', 10, 'tutorial', true),
  ('tCharge', 'Golpe cargado', 10, 'tutorial', true),
  ('tChargedLob', 'Globo disparado', 15, 'tutorial', true),
  ('tDrop0', 'DROP SHOT 0', 15, 'tutorial', true),
  ('t05Smash', 'SMASH cargado', 15, 'tutorial', true),
  ('tUlti', 'Usar Ulti', 10, 'tutorial', true),
  ('tPickRacket', 'Recoge tu raqueta', 10, 'tutorial', true),
  ('tDive', 'Haz una estirada', 15, 'tutorial', true),
  ('tDuel', 'Ganar Duelo red', 15, 'tutorial', true),
  ('tLobBack', 'Devuelve globo', 10, 'tutorial', true),
  ('tZone', 'Entra en ZONA', 15, 'tutorial', true),
  ('tDescon', 'Gana por desconcentración', 10, 'tutorial', true),
  ('tSky', 'Manda al rival a las estrellas', 15, 'tutorial', true),
  ('tPoints3', 'Gana 3 puntos', 10, 'tutorial', true),
  ('tDef', 'Usa el DEFENSIVO', 10, 'tutorial', true),
  ('tPerfect', 'Saque PERFECTO', 10, 'tutorial', true),
  ('tTeamPoint', 'Punto de tu compañero', 10, 'tutorial', true),
  ('tSpinServe', 'Saca con efecto', 10, 'tutorial', true),
  ('t02DefReturn', 'Devuélvela', 10, 'tutorial', false),
  ('t03Left', 'A la izquierda', 10, 'tutorial', false),
  ('t03Right', 'A la derecha', 10, 'tutorial', false),
  ('t04Arm', 'Arma el ESPECIAL', 10, 'tutorial', false),
  ('t04Stun', 'Aturde al rival', 15, 'tutorial', false),
  ('tGood', 'Golpe BIEN', 10, 'tutorial', false),
  ('tStreak2', '2 PERFECTOS seguidos', 15, 'tutorial', false),
  ('tRacket', 'Rival sin raqueta', 15, 'tutorial', false)
on conflict do nothing;

-- misiones_tutorial_niveles (48)
insert into public.misiones_tutorial_niveles (nivel, orden, mision_id, obligatoria) values
  (1, 1, 'guideJoystick', true),
  (1, 2, 'guideJoystickUpDown', true),
  (1, 3, 'guideDirectServe', true),
  (1, 4, 'tWin', true),
  (2, 1, 't02Def', true),
  (2, 2, 't02Lob', true),
  (2, 3, 'tWin', true),
  (3, 1, 't03Drop', true),
  (3, 2, 'tRemate', true),
  (3, 3, 'tWin', true),
  (4, 1, 'tSpecial', true),
  (4, 2, 'tCharge', true),
  (4, 3, 'tChargedLob', true),
  (4, 4, 'tWin', true),
  (5, 1, 'tDrop0', false),
  (5, 2, 't05Smash', false),
  (5, 3, 'tWin', false),
  (6, 1, 'tUlti', false),
  (6, 2, 'tPickRacket', false),
  (6, 3, 'tWin', false),
  (7, 1, 'tDive', false),
  (7, 2, 'tDuel', false),
  (7, 3, 'tLobBack', false),
  (7, 4, 'tWin', false),
  (8, 1, 'tZone', false),
  (8, 2, 'tDescon', false),
  (8, 3, 'tWin', false),
  (9, 1, 'tUlti', false),
  (9, 2, 'tSky', false),
  (9, 3, 'tWin', false),
  (10, 1, 'tCharge', false),
  (10, 2, 'tSpecial', false),
  (10, 3, 'tPoints3', false),
  (11, 1, 'tDuel', false),
  (11, 2, 'tDef', false),
  (11, 3, 'tSpecial', false),
  (12, 1, 'tPerfect', false),
  (12, 2, 'tDef', false),
  (12, 3, 'tWin', false),
  (13, 1, 'tDef', false),
  (13, 2, 'tSpecial', false),
  (13, 3, 'tUlti', false),
  (14, 1, 'tTeamPoint', false),
  (14, 2, 'tUlti', false),
  (14, 3, 'tPoints3', false),
  (15, 1, 'tSpinServe', false),
  (15, 2, 'tPerfect', false),
  (15, 3, 'tWin', false)
on conflict do nothing;

-- eventos (1)
insert into public.eventos (id, nombre, descripcion, inicio, fin, activo) values
  ('lava', 'CANCHA EXTREMA', 'Baldosas que se encienden y charcos de lava. Pisarlos te frena.', null, null, true)
on conflict do nothing;

-- eventos_retos (19)
insert into public.eventos_retos (id, evento_id, titulo, descripcion, consejo, requiere, meta, premio_tipo, premio_cantidad, premio_item_id, orden, activo) values
  ('serveNormal', null, 'Saque normal', 'Mete un saque normal en el cuadro.', 'Saque normal: pulsa en lo más alto de la pelota.', null, 1, null, 0, null, 1, true),
  ('serveSpin', null, 'Saque con efecto', 'Mete un saque con efecto en el cuadro.', 'Saque con efecto: el botón morado.', null, 1, null, 0, null, 2, true),
  ('chargedTimed', null, 'Golpe cargado a tiempo', 'Golpe cargado con BIEN o PERFECTO.', 'Carga el golpe y suelta justo al contacto.', null, 1, null, 0, null, 3, true),
  ('lob', null, 'Globo', 'Joystick arriba al golpear.', 'Globo: joystick arriba al golpear.', null, 1, null, 0, null, 4, true),
  ('side', null, 'Golpe lateral', 'Joystick a un lado al golpear.', 'Lateral: joystick a izquierda o derecha al golpear.', null, 1, null, 0, null, 5, true),
  ('drop', null, 'Cortita', 'Joystick abajo al golpear.', 'Cortita: joystick abajo al golpear.', null, 1, null, 0, null, 6, true),
  ('dropZero', null, 'Drop Shot 0', 'Gana un punto con la cortita cargada al máximo.', 'Drop Shot 0: carga al máximo con el joystick abajo.', null, 1, null, 0, null, 7, true),
  ('volley', null, 'Volea', 'Golpea la pelota antes de que bote.', 'Volea: sube a la red y pégale antes del bote.', null, 1, null, 0, null, 8, true),
  ('remate', null, 'Remate', 'Remata un globo del rival.', 'Remate: entra en el círculo del globo.', null, 1, null, 0, null, 9, true),
  ('superSmash', null, 'Super Smash', 'Remate perfecto o ESPECIAL dentro del círculo.', 'Super Smash: toca justo cuando se cierra el aro.', null, 1, null, 0, null, 10, true),
  ('dive', null, 'Estirada', 'Llega a una pelota lejana estirándote.', 'Estirada: carga el golpe con la pelota lejos.', null, 1, null, 0, null, 11, true),
  ('combo', null, 'Combo', 'Usa tu COMBO con la barra llena.', 'Combo: llena la barra y tócala.', null, 1, null, 0, null, 12, true),
  ('stun', null, 'Aturdir', 'Aturde al rival con tu ESPECIAL o tu ULTI.', 'Aturdir: el rival tiene que tocar tu ESPECIAL.', null, 1, null, 0, null, 13, true),
  ('dashLava', null, 'Esquiva la lava', 'Cruza lava con tu DEFENSIVO sin quemarte.', 'Usa el DEFENSIVO para pasar por la lava.', 'lava', 1, null, 0, null, 14, true),
  ('defensive', null, 'Defensivo', 'Usa tu DEFENSIVO.', 'Defensivo: úsalo cuando no llegas.', null, 1, null, 0, null, 15, true),
  ('special', null, 'Especial', 'Golpea con tu ESPECIAL.', 'Especial: ármalo antes de golpear.', null, 1, null, 0, null, 16, true),
  ('ulti', null, 'Ulti', 'Lanza tu ULTI.', 'Ulti: gana puntos para cargarla.', null, 1, null, 0, null, 17, true),
  ('flipPoint', null, 'Punto desde arriba', 'Gana un punto tras el giro de cancha.', 'Tras el giro, juega desde arriba.', 'flip', 1, null, 0, null, 18, false),
  ('noLava', null, 'Sin pisar lava', 'Golpea N pelotas seguidas sin pisar lava.', 'Mira el suelo: el aviso sale antes de la lava.', 'lava', 10, null, 0, null, 19, true)
on conflict do nothing;

-- pase_temporadas (1)
insert into public.pase_temporadas (id, nombre, mes, inicio, fin, xp_por_nivel, niveles, duplicado_dinero, activa) values
  ('S1', 'TEMPORADA 1', '2026-12-01', timestamptz '2026-12-01 00:00:00 America/Santiago', timestamptz '2027-01-01 00:00:00 America/Santiago', 100, 30, 3, true)
on conflict do nothing;

-- pase_recompensas (62)
insert into public.pase_recompensas (temporada_id, nivel, linea, tipo, cantidad, item_id, personaje_id, sorpresa_categoria, sorpresa_legendaria, sorpresa_primero_item_id) values
  ('S1', 0, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 0, 'premium', 'cash', 5, null, null, null, false, null),
  ('S1', 1, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 1, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 2, 'gratis', 'mystery', 0, null, null, 'emote', false, null),
  ('S1', 2, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 3, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 3, 'premium', 'mystery', 0, null, null, 'style', false, null),
  ('S1', 4, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 4, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 5, 'gratis', 'mystery', 0, null, null, 'style', false, null),
  ('S1', 5, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 6, 'gratis', 'coins2v2', 50, null, null, null, false, null),
  ('S1', 6, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 7, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 7, 'premium', 'chest', 0, null, null, null, false, null),
  ('S1', 8, 'gratis', 'mystery', 0, null, null, 'emote', false, null),
  ('S1', 8, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 9, 'gratis', 'coins', 500, null, null, null, false, null),
  ('S1', 9, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 10, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 10, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 11, 'gratis', 'chest', 0, null, null, null, false, null),
  ('S1', 11, 'premium', 'mystery', 0, null, null, 'emote', true, null),
  ('S1', 12, 'gratis', 'cash', 1, null, null, null, false, null),
  ('S1', 12, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 13, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 13, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 14, 'gratis', 'mystery', 0, null, null, 'emote', false, null),
  ('S1', 14, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 15, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 15, 'premium', 'mystery', 0, null, null, 'charge', false, null),
  ('S1', 16, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 16, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 17, 'gratis', 'mystery', 0, null, null, 'color', false, 'color:gris'),
  ('S1', 17, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 18, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 18, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 19, 'gratis', 'coins2v2', 100, null, null, null, false, null),
  ('S1', 19, 'premium', 'cash', 2, null, null, null, false, null),
  ('S1', 20, 'gratis', 'mystery', 0, null, null, 'emote', false, null),
  ('S1', 20, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 21, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 21, 'premium', 'mystery', 0, null, null, 'color', false, null),
  ('S1', 22, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 22, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 23, 'gratis', 'mystery', 0, null, null, 'charge', false, null),
  ('S1', 23, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 24, 'gratis', 'coins', 1000, null, null, null, false, null),
  ('S1', 24, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 25, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 25, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 26, 'gratis', 'rays', 1, null, null, null, false, null),
  ('S1', 26, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 27, 'gratis', 'cash', 2, null, null, null, false, null),
  ('S1', 27, 'premium', 'mystery', 0, null, null, 'emote', true, null),
  ('S1', 28, 'gratis', 'cash', 3, null, null, null, false, null),
  ('S1', 28, 'premium', 'cash', 3, null, null, null, false, null),
  ('S1', 29, 'gratis', 'cash', 3, null, null, null, false, null),
  ('S1', 29, 'premium', 'cash', 4, null, null, null, false, null),
  ('S1', 30, 'gratis', 'character', 0, null, 'ant', null, false, null),
  ('S1', 30, 'premium', 'character', 0, null, 'ant', null, false, null)
on conflict do nothing;

-- ruleta_premios (10)
insert into public.ruleta_premios (id, etiqueta, tipo, cantidad, opciones, peso, rareza, orden) values
  ('d1', '1', 'cash', 1, null, 2700, 'common', 1),
  ('d5', '5', 'cash', 5, null, 300, 'rare', 2),
  ('c50', '50', 'coins', 50, null, 2000, 'common', 3),
  ('cos1', 'ESPECIAL', 'cosmetic', 0, null, 200, 'special', 4),
  ('x25', '25', 'xp', 25, null, 1000, 'uncommon', 5),
  ('c100', '100', 'coins', 100, null, 1500, 'uncommon', 6),
  ('epic', 'ÉPICO', 'epic', 0, '[{"tipo":"coins","cantidad":500,"peso":1},{"tipo":"xp","cantidad":250,"peso":1}]'::jsonb, 100, 'epic', 7),
  ('c150', '150', 'coins', 150, null, 800, 'rare', 8),
  ('chest', 'COFRE', 'chest', 0, null, 500, 'epic', 9),
  ('v30', '30', 'coins2v2', 30, null, 900, 'uncommon', 10)
on conflict do nothing;

-- cofres (3)
insert into public.cofres (nivel, nombre, horas_apertura, monedas, xp, dinero) values
  (0, 'COFRE NORMAL', 48, 200, 60, 3),
  (1, 'COFRE ESPECIAL', 48, 450, 140, 8),
  (2, 'COFRE ÉPICO', 48, 900, 300, 20)
on conflict do nothing;

-- cofres_premios (3)
insert into public.cofres_premios (cofre_nivel, item_id, orden) values
  (2, 'style:gold', 1),
  (2, 'style:red', 2),
  (2, 'style:green', 3)
on conflict do nothing;

-- login_diario_premios (7)
insert into public.login_diario_premios (dia, monedas, monedas_2v2, dinero, item_id) values
  (1, 250, 0, 0, null),
  (2, 0, 30, 0, null),
  (3, 400, 0, 0, null),
  (4, 500, 0, 5, null),
  (5, 0, 60, 0, null),
  (6, 800, 30, 0, null),
  (7, 3500, 0, 10, null)
on conflict do nothing;

-- maestria_premios (10)
insert into public.maestria_premios (nivel, puntos_necesarios, monedas, monedas_2v2, dinero, sorpresa, color_id) values
  (1, 1, 17, 1, 0, false, null),
  (2, 3, 33, 2, 0, false, null),
  (3, 7, 50, 3, 0, false, null),
  (4, 15, 83, 5, 5, false, null),
  (5, 27, 133, 8, 0, true, null),
  (6, 43, 200, 12, 10, false, null),
  (7, 63, 267, 16, 0, false, null),
  (8, 88, 367, 22, 15, false, null),
  (9, 118, 500, 30, 0, false, null),
  (10, 158, 750, 45, 20, false, 'dorado')
on conflict do nothing;

-- defensivo_evolucion_niveles (5)
insert into public.defensivo_evolucion_niveles (nivel, usos_nivel, usos_acumulados, xp, dinero, da_evolucion) values
  (1, 10, 10, 100, 0, false),
  (2, 20, 30, 200, 0, false),
  (3, 30, 60, 300, 2, false),
  (4, 40, 100, 400, 0, false),
  (5, 50, 150, 500, 5, true)
on conflict do nothing;

-- tienda_rotacion (6)
insert into public.tienda_rotacion (tipo, horas, cantidad, item_fijo_id, siempre_contador, precio_cambio) values
  ('skin', 24, 2, null, true, 100),
  ('charge', 12, 3, null, true, 100),
  ('smash', 12, 3, 'smash:kraken', false, 100),
  ('defensive', 12, 3, null, false, 100),
  ('inferno', 24, 3, null, false, 100),
  ('zone', 24, 2, null, true, 100)
on conflict do nothing;

-- regalos_amigos_opciones (10)
insert into public.regalos_amigos_opciones (tipo, cantidad, peso) values
  ('coins', 10, 30),
  ('coins', 15, 15),
  ('coins', 25, 5),
  ('coins2v2', 5, 30),
  ('coins2v2', 8, 15),
  ('coins2v2', 10, 5),
  ('xp', 20, 20),
  ('xp', 40, 8),
  ('cash', 1, 6),
  ('cash', 2, 2)
on conflict do nothing;

-- tienda_regalo_opciones (6)
insert into public.tienda_regalo_opciones (tipo, cantidad, peso) values
  ('coins', 10, 30),
  ('coins', 15, 15),
  ('coins', 25, 5),
  ('coins2v2', 5, 30),
  ('coins2v2', 8, 15),
  ('coins2v2', 10, 5)
on conflict do nothing;

-- paquetes_dinero (6)
insert into public.paquetes_dinero (id, nombre, dinero, cinta, orden, activo) values
  ('cash-s', 'Puñado', 50, null, 1, true),
  ('cash-m', 'Fajo', 130, null, 2, true),
  ('cash-l', 'Maletín', 350, 'popular', 3, true),
  ('cash-xl', 'Bolsa', 750, null, 4, true),
  ('cash-xxl', 'Cofre', 2000, null, 5, true),
  ('cash-max', 'Caja fuerte', 4500, 'best', 6, true)
on conflict do nothing;

-- productos_tienda (131)
insert into public.productos_tienda (id, tipo_tienda, entrega, variante, item_id, paquete_id, temporada_id, nombre, descripcion, precio_clp, en_google, en_apple, activo) values
  ('skin_flo', 'no_consumible', 'item', 'normal', 'skin:flo', null, null, 'Personaje Flo', 'Personaje jugable · Resistencia', 5490, false, false, true),
  ('skin_flo_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:flo', null, null, 'Personaje Flo (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_zac', 'no_consumible', 'item', 'normal', 'skin:zac', null, null, 'Personaje Zac', 'Personaje jugable · Fuerza', 5490, false, false, true),
  ('skin_zac_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:zac', null, null, 'Personaje Zac (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_mai', 'no_consumible', 'item', 'normal', 'skin:mai', null, null, 'Personaje Mai', 'Personaje jugable · Precisión', 5490, false, false, false),
  ('skin_mai_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:mai', null, null, 'Personaje Mai (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, false),
  ('skin_net', 'no_consumible', 'item', 'normal', 'skin:net', null, null, 'Personaje Net', 'Personaje jugable · Fuerza', 5490, false, false, true),
  ('skin_net_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:net', null, null, 'Personaje Net (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_mat', 'no_consumible', 'item', 'normal', 'skin:mat', null, null, 'Personaje Mat', 'Personaje jugable · Efecto', 5490, false, false, true),
  ('skin_mat_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:mat', null, null, 'Personaje Mat (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_isa', 'no_consumible', 'item', 'normal', 'skin:isa', null, null, 'Personaje Isa', 'Personaje jugable · Efecto', 5490, false, false, true),
  ('skin_isa_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:isa', null, null, 'Personaje Isa (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_rin', 'no_consumible', 'item', 'normal', 'skin:rin', null, null, 'Personaje Rin', 'Personaje jugable · Agilidad', 5490, false, false, true),
  ('skin_rin_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:rin', null, null, 'Personaje Rin (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('skin_jun', 'no_consumible', 'item', 'normal', 'skin:jun', null, null, 'Personaje Jun', 'Personaje jugable · Resistencia', 5490, false, false, true),
  ('skin_jun_rebaja', 'no_consumible', 'item', 'rebaja', 'skin:jun', null, null, 'Personaje Jun (rebaja)', 'Rebaja: ya tienes otro con su pasiva', 4390, false, false, true),
  ('style_blue', 'no_consumible', 'item', 'normal', 'style:blue', null, null, 'Efecto de pelota Azul', 'Estela para tus golpes', 490, false, false, true),
  ('style_red', 'no_consumible', 'item', 'normal', 'style:red', null, null, 'Efecto de pelota Rojo', 'Estela para tus golpes', 490, false, false, true),
  ('style_green', 'no_consumible', 'item', 'normal', 'style:green', null, null, 'Efecto de pelota Verde', 'Estela para tus golpes', 490, false, false, true),
  ('style_gold', 'no_consumible', 'item', 'normal', 'style:gold', null, null, 'Efecto de pelota Oro', 'Estela para tus golpes', 990, false, false, true),
  ('style_pink', 'no_consumible', 'item', 'normal', 'style:pink', null, null, 'Efecto de pelota Rosado', 'Estela para tus golpes', 690, false, false, true),
  ('style_rainbow', 'no_consumible', 'item', 'normal', 'style:rainbow', null, null, 'Efecto de pelota Arcoíris', 'Estela para tus golpes', 59990, false, false, true),
  ('style_ember', 'no_consumible', 'item', 'normal', 'style:ember', null, null, 'Efecto de pelota Brasas', 'Estela para tus golpes', 1490, false, false, true),
  ('style_frost', 'no_consumible', 'item', 'normal', 'style:frost', null, null, 'Efecto de pelota Hielo', 'Estela para tus golpes', 1490, false, false, true),
  ('style_neon', 'no_consumible', 'item', 'normal', 'style:neon', null, null, 'Efecto de pelota Neón', 'Estela para tus golpes', 1490, false, false, true),
  ('style_smoke', 'no_consumible', 'item', 'normal', 'style:smoke', null, null, 'Efecto de pelota Humo', 'Estela para tus golpes', 1490, false, false, true),
  ('style_tulip', 'no_consumible', 'item', 'normal', 'style:tulip', null, null, 'Efecto de pelota Tulipanes', 'Estela para tus golpes', 1990, false, false, true),
  ('style_tulip_oferta', 'no_consumible', 'item', 'oferta', 'style:tulip', null, null, 'Tulipanes (oferta)', 'Oferta -30 %: Estela para tus golpes', 1390, false, false, true),
  ('style_hearts', 'no_consumible', 'item', 'normal', 'style:hearts', null, null, 'Efecto de pelota Corazones', 'Estela para tus golpes', 1990, false, false, true),
  ('style_hearts_oferta', 'no_consumible', 'item', 'oferta', 'style:hearts', null, null, 'Corazones (oferta)', 'Oferta -30 %: Estela para tus golpes', 1390, false, false, true),
  ('style_stars', 'no_consumible', 'item', 'normal', 'style:stars', null, null, 'Efecto de pelota Estrellas', 'Estela para tus golpes', 59990, false, false, true),
  ('inferno_fire', 'no_consumible', 'item', 'normal', 'inferno:fire', null, null, 'Ulti Fuego', 'Golpe de fuego devastador', 990, false, false, true),
  ('inferno_fire_oferta', 'no_consumible', 'item', 'oferta', 'inferno:fire', null, null, 'Ulti Fuego (oferta)', 'Oferta -30 %: Golpe de fuego devastador', 690, false, false, true),
  ('inferno_ice', 'no_consumible', 'item', 'normal', 'inferno:ice', null, null, 'Ulti Hielo', 'Remolino de hielo', 990, false, false, true),
  ('inferno_ice_oferta', 'no_consumible', 'item', 'oferta', 'inferno:ice', null, null, 'Ulti Hielo (oferta)', 'Oferta -30 %: Remolino de hielo', 690, false, false, true),
  ('inferno_wind', 'no_consumible', 'item', 'normal', 'inferno:wind', null, null, 'Ulti Viento', 'Torbellino de viento', 990, false, false, true),
  ('inferno_wind_oferta', 'no_consumible', 'item', 'oferta', 'inferno:wind', null, null, 'Ulti Viento (oferta)', 'Oferta -30 %: Torbellino de viento', 690, false, false, true),
  ('inferno_lightning', 'no_consumible', 'item', 'normal', 'inferno:lightning', null, null, 'Ulti Rayo', 'Esfera eléctrica', 990, false, false, true),
  ('inferno_lightning_oferta', 'no_consumible', 'item', 'oferta', 'inferno:lightning', null, null, 'Ulti Rayo (oferta)', 'Oferta -30 %: Esfera eléctrica', 690, false, false, true),
  ('inferno_tulip', 'no_consumible', 'item', 'normal', 'inferno:tulip', null, null, 'Ulti Tulipán', 'Ráfaga de pétalos', 2990, false, false, true),
  ('inferno_tulip_oferta', 'no_consumible', 'item', 'oferta', 'inferno:tulip', null, null, 'Ulti Tulipán (oferta)', 'Oferta -30 %: Ráfaga de pétalos', 2090, false, false, true),
  ('inferno_shadow', 'no_consumible', 'item', 'normal', 'inferno:shadow', null, null, 'Ulti Sombra', 'Esfera de oscuridad', 990, false, false, true),
  ('inferno_shadow_oferta', 'no_consumible', 'item', 'oferta', 'inferno:shadow', null, null, 'Ulti Sombra (oferta)', 'Oferta -30 %: Esfera de oscuridad', 690, false, false, true),
  ('inferno_light', 'no_consumible', 'item', 'normal', 'inferno:light', null, null, 'Ulti Luz', 'Luz sagrada dorada', 990, false, false, true),
  ('inferno_light_oferta', 'no_consumible', 'item', 'oferta', 'inferno:light', null, null, 'Ulti Luz (oferta)', 'Oferta -30 %: Luz sagrada dorada', 690, false, false, true),
  ('inferno_ultra', 'no_consumible', 'item', 'normal', 'inferno:ultra', null, null, 'Ulti Ultra Efecto', 'Efecto brutal de aire', 2990, false, false, true),
  ('inferno_ultra_oferta', 'no_consumible', 'item', 'oferta', 'inferno:ultra', null, null, 'Ulti Ultra Efecto (oferta)', 'Oferta -30 %: Efecto brutal de aire', 2090, false, false, true),
  ('inferno_barrage', 'no_consumible', 'item', 'normal', 'inferno:barrage', null, null, 'Ulti Ráfaga', 'Ráfaga de pelotas', 2990, false, false, true),
  ('inferno_barrage_oferta', 'no_consumible', 'item', 'oferta', 'inferno:barrage', null, null, 'Ulti Ráfaga (oferta)', 'Oferta -30 %: Ráfaga de pelotas', 2090, false, false, true),
  ('inferno_acid', 'no_consumible', 'item', 'normal', 'inferno:acid', null, null, 'Ulti Bola de Ácido', 'Esfera de ácido burbujeante', 2990, false, false, true),
  ('inferno_acid_oferta', 'no_consumible', 'item', 'oferta', 'inferno:acid', null, null, 'Ulti Bola de Ácido (oferta)', 'Oferta -30 %: Esfera de ácido burbujeante', 2090, false, false, true),
  ('inferno_energy', 'no_consumible', 'item', 'normal', 'inferno:energy', null, null, 'Ulti Bola de Energía', 'Bola de energía gigante', 69990, false, false, true),
  ('inferno_hurricane', 'no_consumible', 'item', 'normal', 'inferno:hurricane', null, null, 'Ulti Huracán', 'Viento y tornado', 69990, false, false, true),
  ('inferno_helicopter', 'no_consumible', 'item', 'normal', 'inferno:helicopter', null, null, 'Ulti Tornado', 'Giro y remate eléctrico', 69990, false, false, true),
  ('inferno_apocalipsis', 'no_consumible', 'item', 'normal', 'inferno:apocalipsis', null, null, 'Ulti Meteoro', 'Destruye la cancha de tu rival', 199990, false, false, true),
  ('charge_fire', 'no_consumible', 'item', 'normal', 'charge:fire', null, null, 'Cargando golpe Fuego', 'Aro de llamas', 1290, false, false, true),
  ('charge_energy', 'no_consumible', 'item', 'normal', 'charge:energy', null, null, 'Cargando golpe Energía', 'Aro de energía azul', 1290, false, false, true),
  ('charge_hielo', 'no_consumible', 'item', 'normal', 'charge:hielo', null, null, 'Cargando golpe Hielo', 'Aro de hielo y cristales', 1990, false, false, true),
  ('charge_light', 'no_consumible', 'item', 'normal', 'charge:light', null, null, 'Cargando golpe Rayo', 'Aro eléctrico dorado', 1990, false, false, true),
  ('charge_wild', 'no_consumible', 'item', 'normal', 'charge:wild', null, null, 'Cargando golpe Viento', 'Torbellino de viento y hojas', 1990, false, false, true),
  ('charge_tulip', 'no_consumible', 'item', 'normal', 'charge:tulip', null, null, 'Cargando golpe Tulipán', 'Pétalos giratorios', 1390, false, false, true),
  ('charge_shadow', 'no_consumible', 'item', 'normal', 'charge:shadow', null, null, 'Cargando golpe Sombra', 'Aro de energía oscura', 1990, false, false, true),
  ('charge_luz', 'no_consumible', 'item', 'normal', 'charge:luz', null, null, 'Cargando golpe Luz', 'Aro de energía luminosa', 1990, false, false, true),
  ('charge_glitch', 'no_consumible', 'item', 'normal', 'charge:glitch', null, null, 'Cargando golpe Glitch', 'Aro digital distorsionado', 1990, false, false, true),
  ('charge_arena', 'no_consumible', 'item', 'normal', 'charge:arena', null, null, 'Cargando golpe Arena', 'Torbellino de arena dorada', 1990, false, false, true),
  ('charge_time', 'no_consumible', 'item', 'normal', 'charge:time', null, null, 'Cargando golpe Tiempo', 'Reloj de energía temporal', 59990, false, false, true),
  ('charge_volcan', 'no_consumible', 'item', 'normal', 'charge:volcan', null, null, 'Cargando golpe Volcán', 'Suelo agrietado con lava', 59990, false, false, true),
  ('charge_galaxia', 'no_consumible', 'item', 'normal', 'charge:galaxia', null, null, 'Cargando golpe Galaxia', 'Remolino cósmico', 59990, false, false, true),
  ('defensive_blink', 'no_consumible', 'item', 'normal', 'defensive:blink', null, null, 'Defensivo Destello', 'Teletransporte con revés', 990, false, false, true),
  ('defensive_shadow', 'no_consumible', 'item', 'normal', 'defensive:shadow', null, null, 'Defensivo Sombra', 'Clon de sombra', 990, false, false, true),
  ('defensive_jump', 'no_consumible', 'item', 'normal', 'defensive:jump', null, null, 'Defensivo Supersalto', 'Salto con onda', 990, false, false, true),
  ('defensive_skate', 'no_consumible', 'item', 'normal', 'defensive:skate', null, null, 'Defensivo Patinaje', 'Patinaje sobre hielo', 990, false, false, true),
  ('defensive_lightning', 'no_consumible', 'item', 'normal', 'defensive:lightning', null, null, 'Defensivo Relámpago', 'Rayo con estela', 2990, false, false, true),
  ('defensive_wings', 'no_consumible', 'item', 'normal', 'defensive:wings', null, null, 'Defensivo Alas de Fuego', 'Vuela con alas de fuego', 2990, false, false, true),
  ('defensive_slowmo', 'no_consumible', 'item', 'normal', 'defensive:slowmo', null, null, 'Defensivo Impacto', 'Cae envuelto en fuego', 69990, false, false, true),
  ('defensive_flash', 'no_consumible', 'item', 'normal', 'defensive:flash', null, null, 'Defensivo Samurai', 'Círculo de luz y revés', 69990, false, false, true),
  ('defensive_perro', 'no_consumible', 'item', 'normal', 'defensive:perro', null, null, 'Defensivo Embestida', 'Se congela la jugada', 3990, false, false, true),
  ('defensive_flaca', 'no_consumible', 'item', 'normal', 'defensive:flaca', null, null, 'Defensivo Coletazo', 'Se congela la jugada', 3990, false, false, true),
  ('defensive_gorda', 'no_consumible', 'item', 'normal', 'defensive:gorda', null, null, 'Defensivo Coletazo', 'Se congela la jugada', 3990, false, false, true),
  ('defensive_oddie', 'no_consumible', 'item', 'normal', 'defensive:oddie', null, null, 'Defensivo Coletazo', 'Se congela la jugada', 3990, false, false, true),
  ('smash_fire', 'no_consumible', 'item', 'normal', 'smash:fire', null, null, 'Especial Fuego', 'Bola de fuego', 990, false, false, true),
  ('smash_ice', 'no_consumible', 'item', 'normal', 'smash:ice', null, null, 'Especial Hielo', 'Pelota helada', 990, false, false, true),
  ('smash_wind', 'no_consumible', 'item', 'normal', 'smash:wind', null, null, 'Especial Viento', 'Torbellino verde', 990, false, false, true),
  ('smash_lightning', 'no_consumible', 'item', 'normal', 'smash:lightning', null, null, 'Especial Rayo', 'Pelota eléctrica', 990, false, false, true),
  ('smash_shadow', 'no_consumible', 'item', 'normal', 'smash:shadow', null, null, 'Especial Sombra', 'Esfera de sombra', 990, false, false, true),
  ('smash_light', 'no_consumible', 'item', 'normal', 'smash:light', null, null, 'Especial Luz', 'Esfera de luz', 990, false, false, true),
  ('smash_comet', 'no_consumible', 'item', 'normal', 'smash:comet', null, null, 'Especial Cometa', 'Meteorito con cráter', 2990, false, false, true),
  ('smash_prism', 'no_consumible', 'item', 'normal', 'smash:prism', null, null, 'Especial Prisma', 'Cristal que se refracta', 2990, false, false, true),
  ('smash_paint', 'no_consumible', 'item', 'normal', 'smash:paint', null, null, 'Especial Pintura', 'Brochazos de dos colores', 2990, false, false, true),
  ('smash_pixel', 'no_consumible', 'item', 'normal', 'smash:pixel', null, null, 'Especial Pixel', 'Pixel art de 8 bits', 2990, false, false, true),
  ('smash_girasol', 'no_consumible', 'item', 'normal', 'smash:girasol', null, null, 'Especial Girasol', 'Flor dorada y pétalos', 2990, false, false, true),
  ('smash_dragon', 'no_consumible', 'item', 'normal', 'smash:dragon', null, null, 'Especial Dragón', 'Dragón de fuego', 69990, false, false, true),
  ('smash_kraken', 'no_consumible', 'item', 'normal', 'smash:kraken', null, null, 'Especial Kraken', 'Tentáculos y espuma', 69990, false, false, true),
  ('smash_lava', 'no_consumible', 'item', 'normal', 'smash:lava', null, null, 'Especial Lava', 'Lava viva y roca ardiente', 69990, false, false, true),
  ('emote_shades_nxo', 'no_consumible', 'item', 'normal', 'emote:shades:nxo', null, null, 'Reacción Lentes · NXO', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_nxo', 'no_consumible', 'item', 'normal', 'emote:treasure:nxo', null, null, 'Reacción Tesoro · NXO', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_mai', 'no_consumible', 'item', 'normal', 'emote:shades:mai', null, null, 'Reacción Lentes · MAI', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_mai', 'no_consumible', 'item', 'normal', 'emote:treasure:mai', null, null, 'Reacción Tesoro · MAI', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_mat', 'no_consumible', 'item', 'normal', 'emote:shades:mat', null, null, 'Reacción Lentes · MAT', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_mat', 'no_consumible', 'item', 'normal', 'emote:treasure:mat', null, null, 'Reacción Tesoro · MAT', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_isa', 'no_consumible', 'item', 'normal', 'emote:shades:isa', null, null, 'Reacción Lentes · ISA', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_isa', 'no_consumible', 'item', 'normal', 'emote:treasure:isa', null, null, 'Reacción Tesoro · ISA', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_jun', 'no_consumible', 'item', 'normal', 'emote:shades:jun', null, null, 'Reacción Lentes · JUN', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_jun', 'no_consumible', 'item', 'normal', 'emote:treasure:jun', null, null, 'Reacción Tesoro · JUN', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_net', 'no_consumible', 'item', 'normal', 'emote:shades:net', null, null, 'Reacción Lentes · NET', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_net', 'no_consumible', 'item', 'normal', 'emote:treasure:net', null, null, 'Reacción Tesoro · NET', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_zac', 'no_consumible', 'item', 'normal', 'emote:shades:zac', null, null, 'Reacción Lentes · ZAC', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_zac', 'no_consumible', 'item', 'normal', 'emote:treasure:zac', null, null, 'Reacción Tesoro · ZAC', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_rin', 'no_consumible', 'item', 'normal', 'emote:shades:rin', null, null, 'Reacción Lentes · RIN', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_rin', 'no_consumible', 'item', 'normal', 'emote:treasure:rin', null, null, 'Reacción Tesoro · RIN', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_shades_flo', 'no_consumible', 'item', 'normal', 'emote:shades:flo', null, null, 'Reacción Lentes · FLO', 'Reacción legendaria animada', 4990, false, false, true),
  ('emote_treasure_flo', 'no_consumible', 'item', 'normal', 'emote:treasure:flo', null, null, 'Reacción Tesoro · FLO', 'Reacción legendaria animada', 4990, false, false, true),
  ('zone_fire', 'no_consumible', 'item', 'normal', 'zone:fire', null, null, 'Estilo de zona Fuego', 'Aura de llamas', 2990, false, false, true),
  ('zone_fire_oferta', 'no_consumible', 'item', 'oferta', 'zone:fire', null, null, 'Estilo de zona Fuego (oferta)', 'Oferta -30 %: Aura de llamas', 2090, false, false, true),
  ('zone_shadow', 'no_consumible', 'item', 'normal', 'zone:shadow', null, null, 'Estilo de zona Sombra', 'Oscuridad y humo', 69990, false, false, true),
  ('zone_ice', 'no_consumible', 'item', 'normal', 'zone:ice', null, null, 'Estilo de zona Hielo', 'Aura de escarcha', 2990, false, false, true),
  ('zone_ice_oferta', 'no_consumible', 'item', 'oferta', 'zone:ice', null, null, 'Estilo de zona Hielo (oferta)', 'Oferta -30 %: Aura de escarcha', 2090, false, false, true),
  ('zone_toxic', 'no_consumible', 'item', 'normal', 'zone:toxic', null, null, 'Estilo de zona Tóxico', 'Aura de veneno', 2990, false, false, true),
  ('zone_toxic_oferta', 'no_consumible', 'item', 'oferta', 'zone:toxic', null, null, 'Estilo de zona Tóxico (oferta)', 'Oferta -30 %: Aura de veneno', 2090, false, false, true),
  ('zone_divine', 'no_consumible', 'item', 'normal', 'zone:divine', null, null, 'Estilo de zona Luz', 'Aura de luz dorada', 69990, false, false, true),
  ('mascota_flaca', 'no_consumible', 'item', 'normal', 'mascota:flaca', null, null, 'Mascota Flaca', 'Mascota que te acompaña', 6990, false, false, true),
  ('mascota_gorda', 'no_consumible', 'item', 'normal', 'mascota:gorda', null, null, 'Mascota Gorda', 'Mascota que te acompaña', 6990, false, false, true),
  ('mascota_oddie', 'no_consumible', 'item', 'normal', 'mascota:oddie', null, null, 'Mascota Oddie', 'Mascota que te acompaña', 6990, false, false, true),
  ('cash_s', 'consumible', 'paquete_dinero', 'normal', null, 'cash-s', null, 'Puñado (50 de dinero)', '50 de dinero para la Tienda', 1490, false, false, true),
  ('cash_m', 'consumible', 'paquete_dinero', 'normal', null, 'cash-m', null, 'Fajo (130 de dinero)', '130 de dinero para la Tienda', 2990, false, false, true),
  ('cash_l', 'consumible', 'paquete_dinero', 'normal', null, 'cash-l', null, 'Maletín (350 de dinero)', '350 de dinero para la Tienda', 6990, false, false, true),
  ('cash_xl', 'consumible', 'paquete_dinero', 'normal', null, 'cash-xl', null, 'Bolsa (750 de dinero)', '750 de dinero para la Tienda', 13990, false, false, true),
  ('cash_xxl', 'consumible', 'paquete_dinero', 'normal', null, 'cash-xxl', null, 'Cofre (2000 de dinero)', '2000 de dinero para la Tienda', 34990, false, false, true),
  ('cash_max', 'consumible', 'paquete_dinero', 'normal', null, 'cash-max', null, 'Caja fuerte (4500 de dinero)', '4500 de dinero para la Tienda', 69990, false, false, true),
  ('pase_s1', 'no_consumible', 'pase_premium', 'normal', null, null, 'S1', 'Pase Premium · Temporada 1', 'Línea premium del Pase de temporada', 3990, false, false, true),
  ('cambio_nombre', 'consumible', 'cambio_nombre', 'normal', null, null, null, 'Cambio de nombre', 'Cambia tu nombre de usuario', 19990, false, false, true)
on conflict do nothing;

-- configuracion (19)
insert into public.configuracion (clave, valor, descripcion) values
  ('reinicio_diario', '{"zona_horaria":"America/Santiago","hora":23,"minuto":59}'::jsonb, 'Corte del día del juego (ruleta, premio diario, Tienda, semanas): 23:59 hora de Chile.'),
  ('progresion', '{"nivel_maximo":20,"xp_victoria":190,"xp_derrota":95,"xp_rendicion":0,"monedas_victoria":50,"monedas_derrota":10,"monedas_rendicion":0}'::jsonb, 'EXP y monedas por partido 1v1 (la EXP de cada nivel está en niveles).'),
  ('monedas_2v2_partido', '{"victoria":30,"derrota":15,"rendicion":30,"apuestas":[1,2]}'::jsonb, 'MONEDAS 2V2 que suma o resta cada partido 2v2 (por la apuesta x1 / x2).'),
  ('cuenta_nueva', '{"items":["ability:dash","ability:smash","style:classic"],"monedas":0,"dinero":0}'::jsonb, 'Con qué empieza una cuenta nueva (más el personaje que elige al empezar: skin:<id>).'),
  ('nombre_usuario', '{"largo_min":3,"largo_max":12}'::jsonb, 'Largo permitido del nombre de usuario.'),
  ('cambio_nombre', '{"precio_dinero":1100,"precio_clp":19990,"producto_id":"cambio_nombre"}'::jsonb, 'Precio de cambiar el nombre de usuario.'),
  ('personaje_misma_pasiva', '{"precio_dinero":170,"precio_clp":4390,"sufijo_producto":"_rebaja"}'::jsonb, 'Precio rebajado de un PERSONAJE si ya tienes otro con su misma pasiva (producto <id>_rebaja).'),
  ('tienda', '{"descuento_oferta_pct":30,"efectos_pelota_con_oferta":2,"sufijo_producto_oferta":"_oferta","defensivos_tutorial":["defensive:blink","defensive:shadow","defensive:skate"],"precio_tutorial":20,"solo_defensivos_tutorial_hasta_nivel":5,"precio_tutorial_nivel_menor_a":20,"reaccion_legendaria_clp":4990}'::jsonb, 'Tienda: rebaja de las ofertas (solo ítems con items.admite_descuento, nunca legendarios; con dinero real se cobra el producto <id>_oferta, a un precio terminado en 90), defensivos baratos del tutorial y precio de las reacciones legendarias.'),
  ('ruleta', '{"por_dia":5,"duplicado_monedas":300,"toques_max":4,"subir_nivel_puntos_basicos":{"normal":{"gold":1200,"epic":200},"gold":{"epic":1000}},"bonus_pct":{"normal":0,"gold":15,"epic":20,"legendary":50},"regalo":{"tipos":["style","charge"],"rareza":"especial","colores":["azul","verde","morado"]}}'::jsonb, 'Ruleta diaria: giros por día, niveles (normal / gold / epic) y la caja de regalo del sector ESPECIAL.'),
  ('cofre', '{"monedas_si_ya_epico":150}'::jsonb, 'Cofre evolutivo: monedas si sale con el cofre ya ÉPICO.'),
  ('ranked', '{"premio_mult":2,"apuestas":[1,2],"bono_rendicion":0.5,"tamano_tabla":100,"descenso_mensual":false,"bots_cuentan_para_premios":false,"cofre_semanal_dinero":{"min":3,"max":10}}'::jsonb, 'Ranked 1v1 (entrada y premio de cada liga en ligas_economia) y liga 2v2: apuestas x1 / x2, tabla de 100, cofre de fin de semana (dinero al azar), descenso mensual en pausa. Con servidor los bots no quitan premios por posición (D7).'),
  ('modo_riesgo', '{"duracion_min":10,"multiplicador":2,"dia":"lunes"}'::jsonb, 'MODO RIESGO x2: una vez por semana, los lunes.'),
  ('maestria', '{"desde_nivel_cuenta":1,"nivel_maximo":10,"valor_por_nivel":0.01,"sorpresa_reacciones":["happy","cool","wow","cry","furious","laugh2","nervous","heartbreak"],"sorpresa_duplicado_dinero":3}'::jsonb, 'Maestrías: +1 % de pasiva por nivel; reacciones posibles en la SORPRESA del nivel 5.'),
  ('defensivo_evolucion', '{"carga_partido":4,"tope_usos_partido":40}'::jsonb, 'EVOLUCIÓN DEL DEFENSIVO: defensivos usados en un partido para cargar la evolución y tope de usos que cuenta un partido.'),
  ('premio_diario', '{"primer_premio":{"monedas":500,"dinero":10}}'::jsonb, 'El PRIMER premio diario (guía del nivel 3) es siempre este.'),
  ('apuesta_tutorial', '{"desde_nivel":10,"entrada":100,"premio":200}'::jsonb, 'Apuesta de los partidos del tutorial.'),
  ('mascotas', '{"liga_desbloqueo":"silver"}'::jsonb, 'Las MASCOTAS se abren al llegar a esta liga (1v1 o 2v2).'),
  ('amigos', '{"maximo":100,"regalos_max":30,"solicitudes_max":50,"regalo_cada_horas":24}'::jsonb, 'Amigos: tope de la lista, de regalos y de solicitudes; un regalo por amigo cada 24 h.'),
  ('eventos', '{"tiebreak":{"points":7,"winBy":2},"nivel_bot":null,"lava":{"effect":"slow","slow":{"mult":0.5,"lingerMs":500},"stun":{"ms":600,"cooldownMs":1500},"defensiveDodges":true,"startDelayMs":3000,"progression":{"everyMs":8000,"factor":0.85,"minFactor":0.35},"maxCoverage":0.4,"tiles":{"enabled":true,"cols":4,"rows":3,"perWave":2,"warnMs":1200,"activeMs":3000,"cooldownMs":4000},"puddles":{"enabled":true,"radius":45,"lifeMs":5000,"blinkMs":1500,"maxPerSide":2,"warnMs":1200,"everyMs":6000,"serveClear":150}},"giro":{"enabled":false,"everyPoints":5,"countdownMs":3000,"durationPoints":2,"invertControls":false},"consejos_resumen":3}'::jsonb, 'EVENTOS (TORNEO): reglas del tiebreak y de la lava (misma forma que EVENTOS en domain/eventosConfig.ts).')
on conflict do nothing;

commit;
-- (cambio 842) que la API de Supabase vea ya las tablas nuevas (si no: "Could not find the table … in the schema cache")
notify pgrst, 'reload schema';

-- comprobación: filas de cada tabla del catálogo
select 'rarezas' as tabla, count(*) as filas from public.rarezas
union all select 'personajes_pasivas' as tabla, count(*) as filas from public.personajes_pasivas
union all select 'personajes' as tabla, count(*) as filas from public.personajes
union all select 'items' as tabla, count(*) as filas from public.items
union all select 'mascotas' as tabla, count(*) as filas from public.mascotas
union all select 'especiales' as tabla, count(*) as filas from public.especiales
union all select 'defensivos' as tabla, count(*) as filas from public.defensivos
union all select 'ultis' as tabla, count(*) as filas from public.ultis
union all select 'efectos_carga' as tabla, count(*) as filas from public.efectos_carga
union all select 'estilos_pelota' as tabla, count(*) as filas from public.estilos_pelota
union all select 'colores_personaje' as tabla, count(*) as filas from public.colores_personaje
union all select 'estilos_zona' as tabla, count(*) as filas from public.estilos_zona
union all select 'ligas' as tabla, count(*) as filas from public.ligas
union all select 'ligas_economia' as tabla, count(*) as filas from public.ligas_economia
union all select 'ligas_premios_posicion' as tabla, count(*) as filas from public.ligas_premios_posicion
union all select 'marcos_perfil' as tabla, count(*) as filas from public.marcos_perfil
union all select 'niveles' as tabla, count(*) as filas from public.niveles
union all select 'desbloqueos' as tabla, count(*) as filas from public.desbloqueos
union all select 'misiones' as tabla, count(*) as filas from public.misiones
union all select 'misiones_tutorial_niveles' as tabla, count(*) as filas from public.misiones_tutorial_niveles
union all select 'eventos' as tabla, count(*) as filas from public.eventos
union all select 'eventos_retos' as tabla, count(*) as filas from public.eventos_retos
union all select 'pase_temporadas' as tabla, count(*) as filas from public.pase_temporadas
union all select 'pase_recompensas' as tabla, count(*) as filas from public.pase_recompensas
union all select 'ruleta_premios' as tabla, count(*) as filas from public.ruleta_premios
union all select 'cofres' as tabla, count(*) as filas from public.cofres
union all select 'cofres_premios' as tabla, count(*) as filas from public.cofres_premios
union all select 'login_diario_premios' as tabla, count(*) as filas from public.login_diario_premios
union all select 'maestria_premios' as tabla, count(*) as filas from public.maestria_premios
union all select 'defensivo_evolucion_niveles' as tabla, count(*) as filas from public.defensivo_evolucion_niveles
union all select 'tienda_rotacion' as tabla, count(*) as filas from public.tienda_rotacion
union all select 'regalos_amigos_opciones' as tabla, count(*) as filas from public.regalos_amigos_opciones
union all select 'tienda_regalo_opciones' as tabla, count(*) as filas from public.tienda_regalo_opciones
union all select 'paquetes_dinero' as tabla, count(*) as filas from public.paquetes_dinero
union all select 'productos_tienda' as tabla, count(*) as filas from public.productos_tienda
union all select 'configuracion' as tabla, count(*) as filas from public.configuracion;
