// InventaPyME · arranque local con un solo comando.
// Crea la base de datos si no existe, completa .env, inicia el servidor y abre el navegador.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn, exec } = require('child_process');
const raiz = __dirname, envRuta = path.join(raiz, '.env');

function leerEnv() {
  const o = {};
  if (fs.existsSync(envRuta)) for (const l of fs.readFileSync(envRuta, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=(.*)$/); if (m) o[m[1]] = m[2].trim();
  }
  return o;
}
function guardarEnv(o) {
  fs.writeFileSync(envRuta, Object.entries(o).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
}

(async () => {
  console.log('\n=== InventaPyME · inicio local ===\n');
  if (!fs.existsSync(path.join(raiz, 'node_modules', 'express'))) {
    console.log('Falta instalar dependencias. Ejecute primero:  npm install\n'); process.exit(1);
  }
  const env = leerEnv();
  let cambio = false;
  if (!env.DB_HOST) { env.DB_HOST = 'localhost'; cambio = true; }
  if (!env.DB_USER) { env.DB_USER = 'root'; cambio = true; }
  if (!env.DB_NAME) { env.DB_NAME = 'inventapyme'; cambio = true; }
  if (!env.PORT) { env.PORT = '3000'; cambio = true; }
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) { env.JWT_SECRET = crypto.randomBytes(48).toString('hex'); cambio = true; console.log('Se generó un JWT_SECRET nuevo.'); }
  if (!env.ADMIN_PASS_INICIAL) { env.ADMIN_PASS_INICIAL = 'Admin-' + crypto.randomBytes(5).toString('hex') + '-2026'; cambio = true; }
  if (cambio) guardarEnv(env);

  const mysql = require('mysql2/promise');
  let con;
  try {
    con = await mysql.createConnection({ host: env.DB_HOST, user: env.DB_USER, password: env.DB_PASS || '', multipleStatements: true });
  } catch (e) {
    console.log('No se pudo conectar a MySQL: ' + e.message);
    console.log('\n1) Verifique que el servicio MySQL esté iniciado (services.msc → MySQL80 → Iniciar).');
    console.log('2) Verifique DB_USER y DB_PASS en el archivo .env.\n');
    process.exit(1);
  }
  const [bd] = await con.query('SHOW DATABASES LIKE ?', [env.DB_NAME]);
  let hayTablas = false;
  if (bd.length) { const [t] = await con.query('SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=? AND table_name=?', [env.DB_NAME, 'usuarios']); hayTablas = t[0].n > 0; }
  if (!hayTablas) {
    console.log('Creando base de datos y tablas...');
    await con.query(fs.readFileSync(path.join(raiz, 'schema.sql'), 'utf8'));
    console.log('Base de datos lista.');
  } else console.log('La base de datos ya existe: se conserva.');
  await con.end();

  const srv = spawn(process.execPath, ['server.js'], { cwd: raiz, stdio: 'inherit' });
  srv.on('exit', c => process.exit(c || 0));
  const url = 'http://localhost:' + env.PORT;
  setTimeout(() => {
    console.log('\nAbra ' + url + '   (Ctrl+C para detener)');
    console.log('Administrador: admin@inventapyme.com');
    console.log('Contraseña:    ver ADMIN_PASS_INICIAL en el archivo .env (solo aplica si el administrador se crea en este arranque)\n');
    exec('start "" ' + url);
  }, 2500);
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
