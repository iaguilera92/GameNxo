/**
 * Dirección del servidor multijugador: ÚNICA fuente de verdad de la red del cliente (WebSocket y, si algún día
 * hay, HTTP). Todo lo que necesite el servidor llama a `serverUrl()` justo antes de conectar: así siempre lee
 * el estado actual del interruptor MODO ONLINE de Ajustes (nada se cachea al arrancar).
 *
 *  - MODO ONLINE = ON  → servidor de producción en Google Cloud, Santiago (`ONLINE_URL`).
 *  - MODO ONLINE = OFF → sin multijugador: `serverUrl()` devuelve null y JUGAR usa la búsqueda local.
 * El interruptor se guarda en este dispositivo (localStorage) y persiste al cerrar la app.
 */
import { Capacitor } from '@capacitor/core';
import { isDevMode } from '../domain/devMode';

const KEY_ONLINE = 'gamenxo.onlineMode';
export const SINGLES_SEARCH_MS = 5000;
/**
 * servidor de producción (Google Cloud, Santiago) por HTTPS/WSS: Caddy (puerto 443, certificado de Let's
 * Encrypt) reenvía al servidor Node del puerto 3001. Necesario para que la versión web (https) pueda conectar.
 * La IP pública actual es 34.176.10.108; sslip.io permite usarla como dominio mientras no haya dominio propio.
 */
export const ONLINE_URL = 'https://34-176-10-108.sslip.io';

/** ¿Modo Online activo? Sin valor guardado = ON (servidor de producción). */
export function getOnlineMode(): boolean {
  // (cambio 833, usuario) fuera del MODO DESARROLLO siempre ON: el juego normal necesita el servidor (sin él no se entra)
  if (!isDevMode()) return true;
  try {
    return localStorage.getItem(KEY_ONLINE) !== '0';
  } catch {
    return true;
  }
}

export function setOnlineMode(on: boolean) {
  try {
    localStorage.setItem(KEY_ONLINE, on ? '1' : '0');
  } catch {
    /* sin almacenamiento */
  }
}

/**
 * URL del servidor ACTIVO según el interruptor (se lee en cada llamada), o null si el Modo Online está apagado.
 * En la versión web servida por https, el navegador BLOQUEA conectar a un servidor http/ws (contenido mixto): sin
 * servidor https/wss no se intenta (JUGAR usa la búsqueda local). La app nativa (APK) también
 * se sirve como https://localhost pero permite contenido mixto (capacitor.config), así que NO se limita.
 */
export function serverUrl(): string | null {
  if (!getOnlineMode()) return null;
  // (30-11-2026) SOLO en desarrollo (npm run dev): localStorage 'dev.serverUrl' = 'http://localhost:3001' prueba contra un servidor local.
  // En el APK y en npm run build no existe (import.meta.env.DEV = false).
  if (import.meta.env.DEV) {
    try {
      const o = localStorage.getItem('dev.serverUrl');
      if (o) return o;
    } catch {
      /* sin almacenamiento */
    }
  }
  const securePage = typeof location !== 'undefined' && location.protocol === 'https:';
  if (securePage && !Capacitor.isNativePlatform() && ONLINE_URL.startsWith('http:')) return null;
  return ONLINE_URL;
}
