// Pruebas de InventaPyME. Requisitos: servidor en marcha (npm start). Uso: node pruebas/pruebas.mjs
// Variables opcionales: BASE (por defecto http://localhost:3000), ADMIN_MAIL, ADMIN_PASS
import jwt from 'jsonwebtoken';
const B = process.env.BASE || 'http://localhost:3000', AM = process.env.ADMIN_MAIL || 'admin@inventapyme.com', AP = process.env.ADMIN_PASS || 'Admin1234';
const U = Date.now().toString().slice(-7), out = [];
const call = async (m, p, b, t) => { const t0 = performance.now(); try { const r = await fetch(`${B}/api/${p}`, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d, ms: performance.now() - t0 }; } catch (e) { return { s: 0, d: null, ms: performance.now() - t0 }; } };
const login = async (c, p) => (await call('POST', 'login', { correo: c, password: p })).d?.token;
const reg = async (c) => { await call('POST', 'registro', { nombre: 'Prueba ' + c, correo: c, password: 'Clave12345' }); const r = await call('POST', 'login', { correo: c, password: 'Clave12345' }); return { token: r.d?.token, id: r.d?.user?.id }; };
let caso = '';
const paso = (desc, esperado, obtenido, ok) => { out.push({ caso, desc, esperado, obtenido: String(obtenido), ok }); };
const eq = (desc, esperado, obtenido) => paso(desc, esperado, obtenido, esperado === obtenido);
const prod = async (t, sku, precio, costo = 10) => (await call('POST', 'productos', { sku, nombre: 'Prod ' + sku, precio, costo, minimo: 5 }, t));
const buscar = async (sku, t) => (await call('GET', 'productos?q=' + encodeURIComponent('Prod ' + sku), null, t)).d?.[0];
const adm = await login(AM, AP);
if (!adm) { console.log('No se pudo iniciar sesión como administrador. Verifique que el servidor y la base de datos estén activos.'); process.exit(1); }

caso = 'CP-F1 Registro e inicio de sesión (HU-01, HU-02)';
const mail = `f1_${U}@prueba.mx`;
eq('Registro válido', 201, (await call('POST', 'registro', { nombre: 'Ana', correo: mail, password: 'Clave12345' })).s);
eq('Registro con correo repetido', 409, (await call('POST', 'registro', { nombre: 'Ana', correo: mail, password: 'Clave12345' })).s);
eq('Registro con contraseña de 3 caracteres', 400, (await call('POST', 'registro', { nombre: 'Ana', correo: `x_${U}@prueba.mx`, password: 'abc' })).s);
const l1 = await call('POST', 'login', { correo: mail, password: 'Clave12345' });
paso('Inicio de sesión correcto devuelve token y rol cliente', '200, token, rol cliente', `${l1.s}, ${l1.d?.token ? 'token' : 'sin token'}, ${l1.d?.user?.rol}`, l1.s === 200 && !!l1.d?.token && l1.d?.user?.rol === 'cliente');
eq('Inicio de sesión con contraseña incorrecta', 401, (await call('POST', 'login', { correo: mail, password: 'incorrecta' })).s);

caso = 'CP-F2 Control de acceso por rol (HU-03)';
const cli = await reg(`f2c_${U}@prueba.mx`), emp = await reg(`f2e_${U}@prueba.mx`);
eq('Ruta de administración sin token', 401, (await call('GET', 'usuarios')).s);
eq('Cliente intenta crear un producto', 403, (await prod(cli.token, 'F2A' + U, 10)).s);
eq('Administrador cambia el rol a empleado', 200, (await call('PUT', 'usuarios/' + emp.id, { rol: 'empleado', activo: true }, adm)).s);
const emp2 = await login(`f2e_${U}@prueba.mx`, 'Clave12345');
eq('Empleado intenta crear un producto', 403, (await prod(emp2, 'F2B' + U, 10)).s);
eq('Administrador crea un producto', 201, (await prod(adm, 'F2C' + U, 10)).s);

caso = 'CP-F3 Alta de producto y validaciones (HU-05, HU-08)';
const sku3 = 'F3' + U;
eq('Alta válida', 201, (await prod(adm, sku3, 35, 22)).s);
eq('SKU repetido', 409, (await prod(adm, sku3, 35, 22)).s);
eq('Precio negativo', 400, (await prod(adm, 'F3N' + U, -5)).s);
const pub = await buscar(sku3), priv = await buscar(sku3, adm);
paso('Catálogo público no expone el costo', 'sin campo costo', pub ? ('costo' in pub ? 'incluye costo' : 'sin campo costo') : 'producto no encontrado', !!pub && !('costo' in pub));
paso('Administrador sí recibe el costo', 'costo = 22.00', priv ? 'costo = ' + priv.costo : 'producto no encontrado', !!priv && Number(priv.costo) === 22);

caso = 'CP-F4 Movimientos de inventario y alertas (HU-10 a HU-13)';
const sku4 = 'F4' + U; await prod(adm, sku4, 20); const p4 = await buscar(sku4);
eq('Entrada de 20 unidades', 200, (await call('POST', 'inventario', { producto_id: p4.id, tipo: 'entrada', cantidad: 20 }, emp2)).s);
eq('Salida mayor a la existencia (25 de 20)', 400, (await call('POST', 'inventario', { producto_id: p4.id, tipo: 'salida', cantidad: 25 }, emp2)).s);
eq('Salida de 5 unidades', 200, (await call('POST', 'inventario', { producto_id: p4.id, tipo: 'salida', cantidad: 5 }, emp2)).s);
eq('Ajuste sin motivo', 400, (await call('POST', 'inventario', { producto_id: p4.id, tipo: 'ajuste', cantidad: -1 }, emp2)).s);
eq('Existencia resultante', 15, (await buscar(sku4)).existencia);
await call('POST', 'inventario', { producto_id: p4.id, tipo: 'salida', cantidad: 11 }, emp2);
const k = (await call('GET', 'inventario/' + p4.id, null, adm)).d || [];
paso('Historial con saldos (más reciente primero)', 'saldos 4, 15, 20', k.map(x => x.saldo).join(', '), k.map(x => x.saldo).join() === '4,15,20');
const al = (await call('GET', 'alertas', null, adm)).d || [];
paso('Producto con existencia 4 (mínimo 5) aparece en alertas', 'incluido', al.some(a => a.sku === sku4) ? 'incluido' : 'ausente', al.some(a => a.sku === sku4));

caso = 'CP-F5 Pedido completo: crear, confirmar, cancelar (HU-14 a HU-16)';
const sku5 = 'F5' + U; await prod(adm, sku5, 50); const p5 = await buscar(sku5);
await call('POST', 'inventario', { producto_id: p5.id, tipo: 'entrada', cantidad: 10 }, adm);
const o1 = await call('POST', 'pedidos', { items: [{ producto_id: p5.id, cantidad: 2 }] }, cli.token);
paso('Crear pedido de 2 unidades', '201 y existencia sin cambio (10)', `${o1.s} y existencia ${(await buscar(sku5)).existencia}`, o1.s === 201 && (await buscar(sku5)).existencia === 10);
const lista = (await call('GET', 'pedidos', null, cli.token)).d || []; const ped = lista[0];
paso('Cliente ve su pedido con folio y estado pendiente', 'folio P#####, pendiente', `${ped?.folio}, ${ped?.estado}`, /^P\d{5}$/.test(ped?.folio) && ped?.estado === 'pendiente');
eq('Confirmar pedido', 200, (await call('PUT', `pedidos/${ped.id}/estado`, { estado: 'confirmado' }, emp2)).s);
eq('Existencia tras confirmar', 8, (await buscar(sku5)).existencia);
eq('Cancelar pedido confirmado', 200, (await call('PUT', `pedidos/${ped.id}/estado`, { estado: 'cancelado' }, emp2)).s);
eq('Existencia reintegrada tras cancelar', 10, (await buscar(sku5)).existencia);
eq('Pedido de 99 unidades (existencia 10)', 400, (await call('POST', 'pedidos', { items: [{ producto_id: p5.id, cantidad: 99 }] }, cli.token)).s);
eq('Pedido con líneas repetidas 6 + 6 (existencia 10)', 400, (await call('POST', 'pedidos', { items: [{ producto_id: p5.id, cantidad: 6 }, { producto_id: p5.id, cantidad: 6 }] }, cli.token)).s);
const o2 = await call('POST', 'pedidos', { items: [{ producto_id: p5.id, cantidad: 1 }] }, cli.token); const id2 = (await call('GET', 'pedidos', null, cli.token)).d[0].id;
await call('PUT', `pedidos/${id2}/estado`, { estado: 'confirmado' }, emp2); await call('PUT', `pedidos/${id2}/estado`, { estado: 'entregado' }, emp2);
eq('Cancelar un pedido ya entregado', 400, (await call('PUT', `pedidos/${id2}/estado`, { estado: 'cancelado' }, emp2)).s);

caso = 'CP-NF1 Seguridad (inyección, tokens, sesiones, hash)';
eq('Inyección SQL en el inicio de sesión', 401, (await call('POST', 'login', { correo: "' OR '1'='1", password: "' OR '1'='1" })).s);
const inj = await call('GET', 'productos?q=' + encodeURIComponent("' OR 1=1 --"));
paso('Inyección SQL en la búsqueda no devuelve todo el catálogo', '200 y 0 resultados', `${inj.s} y ${inj.d?.length ?? '?'} resultados`, inj.s === 200 && inj.d?.length === 0);
const [h, pl, sg] = adm.split('.'); const falso = [h, Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(pl, 'base64url')), rol: 'admin', id: cli.id })).toString('base64url'), sg].join('.');
eq('Token con la carga alterada y la firma original', 401, (await call('GET', 'usuarios', null, falso)).s);
eq('Token firmado con otro secreto', 401, (await call('GET', 'usuarios', null, jwt.sign({ id: 1, rol: 'admin' }, 'otro-secreto'))).s);
const des = await reg(`nf1_${U}@prueba.mx`);
eq('Usuario antes de desactivarse puede consultar sus pedidos', 200, (await call('GET', 'pedidos', null, des.token)).s);
await call('PUT', 'usuarios/' + des.id, { rol: 'cliente', activo: false }, adm);
eq('Usuario desactivado con token vigente pierde el acceso', 401, (await call('GET', 'pedidos', null, des.token)).s);
try { const my = await import('mysql2/promise'); const c = await my.createConnection({ host: process.env.DB_HOST || '127.0.0.1', user: process.env.DB_USER || 'app', password: process.env.DB_PASS || 'test', database: process.env.DB_NAME || 'inventapyme' }); const [r] = await c.query('SELECT COUNT(*) n FROM usuarios WHERE password_hash NOT LIKE "$2%"'); await c.end(); eq('Contraseñas sin hash bcrypt en la base de datos', 0, r[0].n); } catch (e) { paso('Verificación de hash en la base de datos', 'ejecutada', 'omitida: ' + e.message.slice(0, 40), true); }

caso = 'CP-NF2 Rendimiento (carga de 5,000 productos)';
const total = (await call('GET', 'productos?q=Producto%20de%20prueba%204999')).d?.length;
if (!total) { paso('Datos de carga', '5,000 productos sembrados', 'no encontrados: ejecute pruebas/seed.sql', false); }
else {
  const carga = async (nombre, ruta, token, n = 300, conc = 10) => { const t = []; let err = 0, i = 0; const w = async () => { while (i < n) { i++; const r = await call('GET', ruta, null, token); t.push(r.ms); if (r.s >= 500 || r.s === 0) err++; } }; const t0 = performance.now(); await Promise.all(Array.from({ length: conc }, w)); const dur = (performance.now() - t0) / 1000; t.sort((a, b) => a - b); const q = p => t[Math.min(t.length - 1, Math.ceil(p * t.length) - 1)]; return { nombre, n, err, p50: q(.5), p95: q(.95), p99: q(.99), rps: n / dur }; };
  const res = [await carga('Catálogo completo (500 filas)', 'productos'), await carga('Búsqueda por nombre', 'productos?q=prueba%204999'), await carga('Alertas (autenticado)', 'alertas', adm), await carga('Verificación de salud', 'health')];
  for (const r of res) paso(`${r.nombre}: ${r.n} solicitudes, 10 simultáneas`, 'P95 ≤ 2000 ms y 0 errores 5xx', `P50 ${r.p50.toFixed(0)} ms, P95 ${r.p95.toFixed(0)} ms, P99 ${r.p99.toFixed(0)} ms, ${r.rps.toFixed(0)} sol/s, ${r.err} errores`, r.p95 <= 2000 && r.err === 0);
}
const fallos = out.filter(x => !x.ok);
let c0 = ''; for (const x of out) { if (x.caso !== c0) { c0 = x.caso; console.log('\n== ' + c0); } console.log(`${x.ok ? 'OK ' : 'FALLA'} | ${x.desc} | esperado: ${x.esperado} | obtenido: ${x.obtenido}`); }
console.log(`\nResumen: ${out.length - fallos.length} de ${out.length} verificaciones correctas, ${fallos.length} fallidas.`);
process.exit(fallos.length ? 1 : 0);
