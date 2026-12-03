// Restablece la contraseña del administrador a ADMIN_PASS_INICIAL (.env)
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const bcrypt = require('bcryptjs'), mysql = require('mysql2/promise');
(async () => {
  const pass = process.env.ADMIN_PASS_INICIAL;
  if (!pass || pass.length < 8) { console.log('Defina ADMIN_PASS_INICIAL (mínimo 8 caracteres) en .env'); process.exit(1); }
  const con = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'inventapyme' });
  const hash = await bcrypt.hash(pass, 10);
  const [r] = await con.query("UPDATE usuarios SET password_hash=?, activo=1, rol='admin' WHERE correo='admin@inventapyme.com'", [hash]);
  if (!r.affectedRows) { await con.query("INSERT INTO usuarios(nombre,correo,password_hash,rol) VALUES('Administrador','admin@inventapyme.com',?,'admin')", [hash]); console.log('Administrador creado.'); }
  else console.log('Contraseña del administrador restablecida.');
  await con.end();
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
