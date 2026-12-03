// Carga datos de demostración realistas (productos, usuarios, pedidos y una balanza IoT). Uso: ADMIN_PASS=... node pruebas/demo.mjs
const B = process.env.BASE || 'http://localhost:3000', AM = process.env.ADMIN_MAIL || 'admin@inventapyme.com', AP = process.env.ADMIN_PASS;
const PASS = 'Demo-2026-Clave';
const call = async (m, p, b, h = {}) => { const r = await fetch(`${B}/api/${p}`, { method: m, headers: { 'Content-Type': 'application/json', ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; };
if (!AP) { console.log('Defina ADMIN_PASS con la contraseña del administrador.'); process.exit(1); }
const adm = { Authorization: 'Bearer ' + (await call('POST', 'login', { correo: AM, password: AP })).d?.token };
const ya = (await call('GET', 'productos?q=Cuaderno%20profesional')).d?.length; if (ya) { console.log('Los datos de demostración ya existen.'); process.exit(0); }
const cats = Object.fromEntries((await call('GET', 'categorias')).d.map(c => [c.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), c.id]));
const P = [['DEMO-01', 'Cuaderno profesional 100 hojas', 'Papeleria', 38, 22, 10, 60], ['DEMO-02', 'Pluma azul punto medio', 'Papeleria', 8, 4.5, 20, 200], ['DEMO-03', 'Folder tamaño carta (paquete)', 'Papeleria', 5, 2.8, 30, 25], ['DEMO-04', 'Marcador permanente negro', 'Papeleria', 22, 13, 10, 8], ['DEMO-05', 'Calculadora científica', 'Papeleria', 210, 150, 3, 7], ['DEMO-06', 'Hojas blancas, paquete de 500', 'Papeleria', 115, 85, 5, 40],
  ['DEMO-07', 'Arroz 1 kg', 'Abarrotes', 28, 19, 15, 0], ['DEMO-08', 'Frijol negro 1 kg', 'Abarrotes', 34, 24, 15, 60], ['DEMO-09', 'Aceite vegetal 1 L', 'Abarrotes', 42, 31, 12, 10], ['DEMO-10', 'Atún en lata', 'Abarrotes', 19, 13, 20, 120],
  ['DEMO-11', 'Cloro 1 L', 'Limpieza', 24, 15, 10, 45], ['DEMO-12', 'Jabón líquido 500 ml', 'Limpieza', 39, 27, 8, 30]];
for (const [sku, nombre, c, precio, costo, minimo, ent] of P) { await call('POST', 'productos', { sku, nombre, descripcion: nombre, precio, costo, minimo, categoria_id: cats[c] }, adm); }
const lista = (await call('GET', 'productos?q=', null, adm)).d.filter(x => x.sku.startsWith('DEMO-')); const id = Object.fromEntries(lista.map(x => [x.sku, x.id]));
for (const [sku, , , , , , ent] of P) if (ent) await call('POST', 'inventario', { producto_id: id[sku], tipo: 'entrada', cantidad: ent, motivo: 'Inventario inicial' }, adm);
const reg = async (n, c) => { await call('POST', 'registro', { nombre: n, correo: c, password: PASS }); return (await call('POST', 'login', { correo: c, password: PASS })).d; };
const emp = await reg('Luis Hernández', 'empleado@demo.mx'); await call('PUT', 'usuarios/' + emp.user.id, { rol: 'empleado', activo: true }, adm); const et = { Authorization: 'Bearer ' + (await call('POST', 'login', { correo: 'empleado@demo.mx', password: PASS })).d.token };
const cli = await reg('Andrea López', 'cliente@demo.mx'); const ct = { Authorization: 'Bearer ' + cli.token };
const dev = (await call('POST', 'dispositivos', { nombre: 'Balanza estante A1', producto_id: id['DEMO-07'], peso_unitario_g: 1000, ubicacion: 'Estante A1' }, adm)).d; await call('POST', 'iot/lecturas', { peso_g: 88000 }, { 'X-Api-Key': dev.clave });
const ped = async (items) => { await call('POST', 'pedidos', { items: items.map(([s, c]) => ({ producto_id: id[s], cantidad: c })) }, ct); return (await call('GET', 'pedidos', null, ct)).d[0].id; };
const e = (i, s) => call('PUT', `pedidos/${i}/estado`, { estado: s }, et);
let a = await ped([['DEMO-01', 2], ['DEMO-02', 5]]); await e(a, 'confirmado'); await e(a, 'entregado');
a = await ped([['DEMO-07', 10], ['DEMO-08', 4]]); await e(a, 'confirmado');
await ped([['DEMO-05', 1], ['DEMO-06', 3]]);
a = await ped([['DEMO-11', 6]]); await e(a, 'cancelado');
console.log(`Datos de demostración creados.\nAdministrador: ${AM} / (su contraseña)\nEmpleado: empleado@demo.mx / ${PASS}\nCliente: cliente@demo.mx / ${PASS}\nClave de la balanza IoT (se muestra una sola vez): ${dev.clave}`);
