// Simulador de balanzas inteligentes y gateway de borde para InventaPyME (v1.4).
// Uso: node pruebas/iot.mjs  (servidor en marcha). Crea un producto, un dispositivo y envía lecturas simuladas.
const B = process.env.BASE || 'http://localhost:3000', AM = process.env.ADMIN_MAIL || 'admin@inventapyme.com', AP = process.env.ADMIN_PASS || 'Admin1234';
const U = Date.now().toString().slice(-7), out = [];
const call = async (m, p, b, h = {}) => { const t0 = performance.now(); const r = await fetch(`${B}/api/${p}`, { method: m, headers: { 'Content-Type': 'application/json', ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d, ms: performance.now() - t0 }; };
const paso = (caso, desc, esperado, obtenido, ok) => out.push({ caso, desc, esperado, obtenido: String(obtenido), ok });
const eq = (c, d, e, o) => paso(c, d, e, o, e === o);
const rnd = (() => { let a = 12345; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
const gauss = (s) => s * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
// Gateway de borde: cuantiza a unidades, filtra el ruido (solo envía cambios) y conserva una cola si no hay conexión.
class Gateway { constructor(send, unit) { this.send = send; this.unit = unit; this.cola = []; this.ultimo = null; this.enviados = 0; this.filtrados = 0; }
  async leer(peso) { const n = Math.round(peso / this.unit); if (n === this.ultimo) { this.filtrados++; return; } this.ultimo = n; this.cola.push(peso); await this.vaciar(); }
  async vaciar() { while (this.cola.length) { try { await this.send(this.cola[0]); this.cola.shift(); this.enviados++; } catch { return; } } } }
const login = await call('POST', 'login', { correo: AM, password: AP }); const adm = { Authorization: 'Bearer ' + login.d?.token };
if (!login.d?.token) { console.log('No se pudo iniciar sesión como administrador.'); process.exit(1); }
const sku = 'IOT' + U; await call('POST', 'productos', { sku, nombre: 'Prod ' + sku, precio: 30, costo: 18, minimo: 5 }, adm);
const q = 'productos?q=' + encodeURIComponent('Prod ' + sku); const prod = (await call('GET', q)).d[0]; const exist = async () => (await call('GET', q)).d[0].existencia;
const UNIT = 250;
let C = 'IOT-1 Registro del dispositivo y autenticación';
const cliMail = `iot_${U}@prueba.mx`; await call('POST', 'registro', { nombre: 'Cliente', correo: cliMail, password: 'Clave12345' }); const ct = (await call('POST', 'login', { correo: cliMail, password: 'Clave12345' })).d.token;
eq(C, 'Un cliente (rol no administrador) no puede registrar dispositivos', 403, (await call('POST', 'dispositivos', { nombre: 'x', producto_id: prod.id, peso_unitario_g: UNIT }, { Authorization: 'Bearer ' + ct })).s);
eq(C, 'Registro con datos incompletos', 400, (await call('POST', 'dispositivos', { nombre: 'x' }, adm)).s);
const reg = await call('POST', 'dispositivos', { nombre: 'Balanza ' + U, producto_id: prod.id, peso_unitario_g: UNIT, ubicacion: 'Estante A1' }, adm); const KEY = reg.d?.clave; const H = { 'X-Api-Key': KEY };
paso(C, 'Administrador registra la balanza y recibe la clave', '201 y clave de 48 caracteres', `${reg.s} y clave de ${KEY?.length}`, reg.s === 201 && KEY?.length === 48);
eq(C, 'Lectura sin clave', 401, (await call('POST', 'iot/lecturas', { peso_g: 100 })).s);
eq(C, 'Lectura con clave inválida', 401, (await call('POST', 'iot/lecturas', { peso_g: 100 }, { 'X-Api-Key': 'x'.repeat(48) })).s);
eq(C, 'La clave del dispositivo no sirve como sesión de usuario', 401, (await call('POST', 'productos', { sku: 'Z' + U, nombre: 'Z', precio: 1 }, { Authorization: 'Bearer ' + KEY })).s);
C = 'IOT-2 Ingesta de lecturas y reglas de negocio';
const l1 = await call('POST', 'iot/lecturas', { peso_g: 5000 }, H);
paso(C, 'Lectura de 5,000 g (250 g por unidad) fija la existencia en 20', '200, existencia 20, ajuste +20', `${l1.s}, existencia ${l1.d?.existencia}, ajuste ${l1.d?.ajuste}`, l1.s === 200 && l1.d?.existencia === 20 && l1.d?.ajuste === 20);
eq(C, 'La existencia en el catálogo coincide', 20, await exist());
const l2 = await call('POST', 'iot/lecturas', { peso_g: 4000 }, H);
paso(C, 'Lectura de 4,000 g reduce la existencia a 16', '200, ajuste -4', `${l2.s}, ajuste ${l2.d?.ajuste}`, l2.s === 200 && l2.d?.ajuste === -4);
const l3 = await call('POST', 'iot/lecturas', { peso_g: 4010 }, H);
eq(C, 'Una lectura con ruido (4,010 g) no genera movimiento', 0, l3.d?.ajuste);
const kx = (await call('GET', 'inventario/' + prod.id, null, adm)).d;
paso(C, 'El historial registra los ajustes con motivo IoT y saldo correcto', 'saldos 16, 20; motivo "Lectura IoT"', `saldos ${kx.map(x => x.saldo).join(', ')}; motivo "${kx[0]?.motivo?.slice(0, 11)}"`, kx.map(x => x.saldo).join() === '16,20' && kx[0].motivo.startsWith('Lectura IoT'));
eq(C, 'Peso negativo', 400, (await call('POST', 'iot/lecturas', { peso_g: -5 }, H)).s);
eq(C, 'Peso no numérico', 400, (await call('POST', 'iot/lecturas', { peso_g: 'abc' }, H)).s);
eq(C, 'Peso vacío', 400, (await call('POST', 'iot/lecturas', { peso_g: '' }, H)).s);
await call('POST', 'iot/lecturas', { peso_g: 1000 }, H);
const al = ((await call('GET', 'alertas', null, adm)).d || []).some(a => a.sku === sku);
paso(C, 'Con 4 unidades (mínimo 5) el producto aparece en alertas', 'incluido', al ? 'incluido' : 'ausente', al);
const lst = (await call('GET', 'dispositivos', null, adm)).d.find(d => d.nombre === 'Balanza ' + U);
paso(C, 'El listado muestra la última lectura y no expone la clave', 'ultima_existencia 4, sin clave', `ultima_existencia ${lst?.ultima_existencia}, ${lst && ('clave' in lst || 'clave_hash' in lst) ? 'con clave' : 'sin clave'}`, lst?.ultima_existencia === 4 && !('clave' in lst) && !('clave_hash' in lst));
C = 'IOT-3 Gateway de borde: filtrado de ruido y tráfico';
await call('POST', 'iot/lecturas', { peso_g: 4000 }, H);
const plan = []; for (let i = 0; i < 200; i++) plan.push(i < 80 ? 16 : i < 130 ? 15 : 13);
const gw = new Gateway(async (p) => { const r = await call('POST', 'iot/lecturas', { peso_g: p }, H); if (r.s !== 200) throw new Error('fallo'); }, UNIT);
for (const u of plan) await gw.leer(u * UNIT + gauss(40));
paso(C, '200 lecturas ruidosas (σ = 40 g) con 3 niveles de existencia', 'menos de 10 envíos (sin filtro: 200)', `${gw.enviados} envíos, ${gw.filtrados} filtradas (reducción de ${(100 * (1 - gw.enviados / 200)).toFixed(1)} %)`, gw.enviados < 10);
eq(C, 'La existencia final coincide con la última lectura (13 unidades)', 13, await exist());
C = 'IOT-4 Pérdida de conexión: cola del gateway';
let caida = true; const gw2 = new Gateway(async (p) => { if (caida) throw new Error('sin enlace'); const r = await call('POST', 'iot/lecturas', { peso_g: p }, H); if (r.s !== 200) throw new Error('fallo'); }, UNIT);
for (const u of [12, 11, 10, 9, 8]) await gw2.leer(u * UNIT);
eq(C, 'Con el enlace caído, las 5 lecturas quedan en cola', 5, gw2.cola.length);
eq(C, 'La existencia en el servidor no cambia durante la caída', 13, await exist());
caida = false; await gw2.vaciar();
eq(C, 'Al restablecerse el enlace, la cola se vacía en orden', 0, gw2.cola.length);
eq(C, 'La existencia final es la de la última lectura (8 unidades)', 8, await exist());
C = 'IOT-5 Rendimiento de la ingesta (100 lecturas secuenciales por tipo)';
const medir = async (cambia) => { const t = []; for (let i = 0; i < 100; i++) { const w = cambia ? (i % 2 ? 6 : 7) * UNIT : 8 * UNIT; if (!cambia && i === 0) await call('POST', 'iot/lecturas', { peso_g: w }, H); const r = await call('POST', 'iot/lecturas', { peso_g: w }, H); t.push(r.ms); } t.sort((a, b) => a - b); return { p50: t[49], p95: t[94], p99: t[98] }; };
const a = await medir(false), b = await medir(true);
paso(C, 'Lecturas sin cambio de existencia', 'P95 ≤ 1000 ms', `P50 ${a.p50.toFixed(0)} ms, P95 ${a.p95.toFixed(0)} ms, P99 ${a.p99.toFixed(0)} ms`, a.p95 <= 1000);
paso(C, 'Lecturas con ajuste de existencia (escritura de movimiento)', 'P95 ≤ 1000 ms', `P50 ${b.p50.toFixed(0)} ms, P95 ${b.p95.toFixed(0)} ms, P99 ${b.p99.toFixed(0)} ms`, b.p95 <= 1000);
const f = out.filter(x => !x.ok); let c0 = ''; for (const x of out) { if (x.caso !== c0) { c0 = x.caso; console.log('\n== ' + c0); } console.log(`${x.ok ? 'OK ' : 'FALLA'} | ${x.desc} | esperado: ${x.esperado} | obtenido: ${x.obtenido}`); }
console.log(`\nResumen: ${out.length - f.length} de ${out.length} verificaciones correctas, ${f.length} fallidas.`); process.exit(f.length ? 1 : 0);
