# Migración del backend: AWS EC2 → Oracle Cloud Always Free

(06-12-2026) La cuenta de AWS ya no tiene capa gratuita (~17-20 USD/mes). Plan: respaldar, migrar a Oracle (gratis sin plazo, región Santiago) y recién después cerrar AWS.

## 1. Respaldo (en la terminal SSH del EC2)

```bash
sudo tar czf ~/respaldo-nxo.tgz /opt/nxogames/backend/data /etc/nxogames.env /etc/caddy/Caddyfile ~/*/backend/data ~/*/backend/.env ~/*/backend/logs 2>/dev/null; ls -la ~/respaldo-nxo.tgz
```

Bajarlo al PC (PowerShell local, con la llave `.pem`):

```powershell
scp -i RUTA.pem ec2-user@18.228.46.227:~/respaldo-nxo.tgz .
```

## 2. Prompt para Codex (u otra sesión)

```text
Proyecto: GameNxo (juego Phaser + Capacitor en frontend/, backend Node/Socket.IO en backend/).
Objetivo: migrar el backend de AWS EC2 (São Paulo) a Oracle Cloud "Always Free" (región Santiago, VM Ampere A1 ARM, Ubuntu), sin perder datos y sin cambiar el comportamiento del juego.

Contexto del backend (leer antes de empezar):
- backend/src/server.ts (Express + Socket.IO, puerto 3001), backend/src/config/env.ts (variables de entorno).
- UN SOLO proceso: las salas viven en memoria (nunca cluster ni varias instancias).
- Despliegue actual: backend/deploy/deploy.sh (git pull + npm ci + espera partidos + restart), backend/deploy/nxogames.service (systemd, EnvironmentFile=/etc/nxogames.env, node dist/server.js), backend/deploy/ecosystem.config.cjs (pm2, alternativa), webhook en backend/src/api/deploy.ts.
- En la EC2, Caddy (puerto 443, Let's Encrypt) hace proxy a 127.0.0.1:3001; el dominio es <IP-con-guiones>.sslip.io. TRUST_PROXY=1.
- Datos persistentes a migrar (están en el respaldo respaldo-nxo.tgz): data/friends.json, data/risk-mode.json, data/bug-reports.ndjson, el .env / /etc/nxogames.env (LOG_KEY, CORS_ORIGIN, etc.), el Caddyfile y logs/ (opcional).
- docs/MULTIJUGADOR.md documenta las variables de entorno.
- El frontend tiene la URL fija en frontend/src/net/config.ts: ONLINE_URL = 'https://18-228-46-227.sslip.io'.

Tareas:
1. Escribir docs/MIGRACION-ORACLE.md con pasos exactos para el usuario (no técnico, habla español): crear la cuenta y la VM Always Free en Santiago, abrir los puertos 80 y 443 (Security List de la VCN Y el firewall iptables/ufw de Ubuntu, que en Oracle viene cerrado), entrar por SSH.
2. Script backend/deploy/setup-oracle.sh (idempotente): instala Node LTS (ARM64), git, Caddy; crea el usuario nxo; clona el repo en /opt/nxogames; npm ci + npm run build en backend; instala el servicio systemd; crea /etc/nxogames.env desde el respaldo; Caddyfile con <nueva-IP-con-guiones>.sslip.io -> 127.0.0.1:3001; restaura data/.
3. Cambiar ONLINE_URL en frontend/src/net/config.ts a la nueva IP (pedírsela al usuario) y actualizar el comentario (Oracle, Santiago). Revisar si la IP antigua aparece en otros lugares (grep "18-228-46-227" y "18.228.46.227") y en el CORS del backend.
4. Generar una LOG_KEY nueva, larga y aleatoria (la vieja era débil) y decirle al usuario dónde ponerla.
5. Revisar que deploy.sh y el webhook funcionen en la VM nueva (rutas, usuario, nombre del servicio pm2/systemd) e indicar cómo actualizar el webhook de GitHub a la nueva URL.
6. Verificar: curl https://<nueva>.sslip.io/api/health responde ok; luego el usuario prueba un 1v1 online desde dos teléfonos.
7. Recién después, indicar los pasos para terminar la instancia de AWS (terminate, liberar Elastic IP, borrar volúmenes/snapshots).

Reglas del proyecto:
- Verificar con tsc (npx tsc --noEmit en frontend y en backend); no hay pruebas en navegador.
- Anotar cada cambio al final de NOTAS-CLAUDE.txt con el siguiente número (formato: "721. (fecha) descripción ... tsc OK. Sin probar en telefono ni navegador.").
- No tocar frontend/src/ai/botProduction.ts.
- No hacer commit ni push sin que el usuario lo pida.
- La app instalada en los teléfonos necesita una versión nueva con la URL cambiada: avisarle al usuario.
```

## 3. Cerrar AWS (solo cuando el online ya funcione en Oracle)

1. EC2 → Instances → la instancia → **Terminate** (terminar, no solo detener).
2. EC2 → Elastic IPs → si hay alguna → **Release**.
3. EC2 → Volumes y Snapshots → borrar lo que quede.
4. Revisar que no haya nada en Glue, Secrets Manager ni S3.
5. Opcional: Account → **Close account** (se cobra lo usado hasta ese día).
