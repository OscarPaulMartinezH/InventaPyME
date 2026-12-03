# InventaPyME
Catálogo e inventario digital para PyME: gestión de productos, existencias, pedidos y reportes, con balanzas inteligentes (IoT) simuladas.
Proyecto integrador · Instituto Tecnológico de Tijuana · Ingeniería en Sistemas Computacionales · Equipo: [Nombre del integrante 1], [Nombre del integrante 2], [Nombre del integrante 3]

## Tecnologías
Node.js 22 + Express 4 · MySQL 8 (probado también con MariaDB 10.11) · HTML, CSS y JavaScript sin frameworks · bcryptjs · jsonwebtoken · PM2 y Nginx para producción.

## Estructura
`server.js` API y servidor · `public/` interfaz web · `schema.sql` base de datos · `mejoras.sql` migraciones para bases anteriores · `pruebas/` pruebas automatizadas y datos de demostración · `deploy/` despliegue (PM2, Nginx, respaldo, instalador para Ubuntu/EC2).

## Instalación local
1. Instalar Node.js (LTS) y MySQL 8; clonar el repositorio y ejecutar `npm install`.
2. Crear la base: `mysql -u root -p < schema.sql` (en Windows, si `mysql` no se reconoce, usar MySQL Workbench o la ruta completa del ejecutable).
3. Copiar `.env.example` a `.env` y completar `DB_PASS` y `JWT_SECRET` (obligatorio, mínimo 32 caracteres):
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
4. Definir `ADMIN_PASS_INICIAL` en `.env` (o anotar la contraseña aleatoria que se muestra una sola vez al primer arranque).
5. `npm start` y abrir http://localhost:3000 (usuario inicial: `admin@inventapyme.com`).

## Demostración y pruebas
- Datos de demostración: `ADMIN_PASS=<contraseña> node pruebas/demo.mjs` (12 productos, usuarios `empleado@demo.mx` y `cliente@demo.mx` con contraseña `Demo-2026-Clave`, pedidos en varios estados y una balanza IoT). **Solo para entornos de demostración.**
- Carga de 5,000 productos: `mysql -u root -p inventapyme < pruebas/seed.sql`.
- Pruebas (con el servidor en marcha; **crean datos: usar solo en un entorno de pruebas**): `npm test` (42 verificaciones funcionales, de seguridad y rendimiento), `npm run test:iot` (24, integración IoT) y `npm run test:seguridad` (25, auditoría; requiere `ADMIN_PASS` y, opcionalmente, `JWT_SECRET`).

## Producción (resumen)
Servidor Ubuntu con el proyecto en `/opt/inventapyme`, `.env` con `NODE_ENV=production`, base de datos MySQL (por ejemplo, Amazon RDS), y `sudo bash deploy/instalar-ec2.sh <dominio> <correo>`. El script instala Node.js, PM2, Nginx y Certbot (HTTPS), y programa un respaldo diario (`deploy/respaldo.sh`). **No se probó en un servidor real**; revíselo antes de ejecutarlo. Verificación: `curl https://<dominio>/api/health`.

## Roles
Administrador (todo) · Empleado (inventario y pedidos) · Cliente (catálogo, carrito y sus pedidos).

## API principal
`POST /api/registro | login` · `GET /api/productos` (público) · `POST/PUT/DELETE /api/productos` (admin) · `POST /api/inventario` · `GET /api/inventario/:id` · `GET /api/alertas` · `POST /api/pedidos` · `GET /api/pedidos` · `PUT /api/pedidos/:id/estado` · `GET /api/reportes/existencias | vendidos` · `GET /api/panel` · `GET/PUT /api/usuarios` · `POST/GET /api/dispositivos` · `POST /api/iot/lecturas` (clave de dispositivo) · `GET /api/health`.

## Seguridad
Contraseñas con bcrypt; JWT HS256 de 8 horas validado contra la base en cada solicitud; límite de 10 intentos fallidos por 15 minutos; consultas preparadas; cabeceras de seguridad; HTTPS y HSTS con `NODE_ENV=production`; secretos en variables de entorno.

## Historial de versiones
1.0 versión inicial · 1.1 mejoras de rendimiento y usabilidad · 1.2 correcciones de la revisión por pares · 1.3 resiliencia y pruebas · 1.4 integración IoT · 1.5 seguridad · **2.0 entrega final** (despliegue, demostración y documentación).

## Limitaciones conocidas
El token se guarda en `localStorage`; la política CSP conserva `unsafe-inline`; sin recuperación de contraseña, correo de notificaciones ni carga de imágenes; el límite de intentos es en memoria (una sola instancia); la integración IoT es simulada (sin hardware físico); el despliegue en AWS no se probó en un servidor real.
