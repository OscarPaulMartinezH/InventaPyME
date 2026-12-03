require('dotenv').config();
const crypto=require('crypto'),express=require('express'),mysql=require('mysql2/promise'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken');
const app=express(),PROD=process.env.NODE_ENV==='production';
app.disable('x-powered-by');app.set('trust proxy',1);
app.use((q,s,n)=>{
 if(PROD&&!q.secure&&q.path!=='/api/health')return s.redirect(301,'https://'+q.headers.host+q.originalUrl);
 s.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'geolocation=(), camera=(), microphone=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"});
 if(PROD)s.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');n()});
app.use(express.json({limit:'100kb'}));app.use(express.static('public'));
const db=mysql.createPool({host:process.env.DB_HOST||'localhost',user:process.env.DB_USER||'root',password:process.env.DB_PASS||'',database:process.env.DB_NAME||'inventapyme',connectionLimit:10});
const SECRET=process.env.JWT_SECRET;
if(!SECRET||SECRET.length<32){console.error('Falta JWT_SECRET (mínimo 32 caracteres). Genere uno con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');process.exit(1)}
const log=(ev,q,x={})=>console.warn(JSON.stringify({t:new Date().toISOString(),ev,ip:q.ip,ruta:q.originalUrl,...x}));
const fail=(s,m)=>{const e=new Error(m);e.status=s;throw e};
const CAIDA=['ECONNREFUSED','ETIMEDOUT','ENOTFOUND','PROTOCOL_CONNECTION_LOST','ER_CON_COUNT_ERROR','ER_SERVER_SHUTDOWN','EPIPE','ECONNRESET'];
const caida=e=>CAIDA.includes(e&&e.code);
const indisp=s=>{s.set('Retry-After','10');s.status(503).json({error:'Servicio temporalmente no disponible'})};
const wrap=f=>(q,s)=>f(q,s).catch(e=>{if(caida(e)){console.error('BD no disponible:',e.code);return indisp(s)}if(!e.status)console.error(e);s.status(e.status||500).json({error:e.status?e.message:'Error interno'})});
async function sesion(q){const u=jwt.verify((q.headers.authorization||'').slice(7),SECRET,{algorithms:['HS256']});const[[r]]=await db.query('SELECT rol,activo FROM usuarios WHERE id=?',[u.id]);if(!r||!r.activo){const e=new Error('inactivo');e.status=401;throw e}return{...u,rol:r.rol}}
const auth=(...roles)=>async(q,s,n)=>{try{q.user=await sesion(q)}catch(e){if(caida(e))return indisp(s);return s.status(401).json({error:'Sesión inválida'})}
 if(roles.length&&!roles.includes(q.user.rol)){log('acceso_denegado',q,{usuario:q.user.id,rol:q.user.rol});return s.status(403).json({error:'Acceso denegado'})}n()};
const opcional=async(q,s,n)=>{try{q.user=await sesion(q)}catch(e){if(caida(e))return indisp(s)}n()};
const STAFF=['admin','empleado'];
const unir=items=>[...items.reduce((m,i)=>m.set(+i.producto_id,(m.get(+i.producto_id)||0)+(parseInt(i.cantidad,10)||0)),new Map())].map(([producto_id,cantidad])=>({producto_id,cantidad}));
async function tx(f){const c=await db.getConnection();try{await c.beginTransaction();const r=await f(c);await c.commit();return r}catch(e){await c.rollback();throw e}finally{c.release()}}
async function mover(c,pid,tipo,cant,motivo,uid){
 const[[p]]=await c.query('SELECT existencia FROM productos WHERE id=? AND activo=1 FOR UPDATE',[pid]);
 if(!p)fail(404,'Producto no encontrado');
 const d=tipo==='salida'?-cant:cant,n=p.existencia+d;
 if(n<0)fail(400,'Existencia insuficiente');
 await c.query('UPDATE productos SET existencia=? WHERE id=?',[n,pid]);
 await c.query('INSERT INTO movimientos(producto_id,tipo,cantidad,saldo,motivo,usuario_id) VALUES(?,?,?,?,?,?)',[pid,tipo,d,n,motivo||null,uid]);}
const sha=k=>crypto.createHash('sha256').update(k).digest('hex');
const tok=u=>({token:jwt.sign({id:u.id,rol:u.rol,nombre:u.nombre},SECRET,{expiresIn:'8h',algorithm:'HS256'}),user:{id:u.id,rol:u.rol,nombre:u.nombre}});

app.get('/api/health',wrap(async(q,s)=>{await db.query('SELECT 1');s.json({ok:true})}));

// Autenticación (HU-01, HU-02)
const COMUNES=new Set(['12345678','123456789','1234567890','password','password1','contraseña','qwerty123','admin1234','11111111','abc12345','iloveyou','12341234']);
const validaPass=(p,c)=>{if(typeof p!=='string'||p.length<8)fail(400,'La contraseña debe tener al menos 8 caracteres');if(p.length>72)fail(400,'La contraseña no puede exceder 72 caracteres');if(COMUNES.has(p.toLowerCase())||p.toLowerCase()===String(c).toLowerCase())fail(400,'La contraseña es demasiado común o igual al correo')};
const FALSO=bcrypt.hashSync('contraseña-ficticia-para-igualar-tiempos',10);
const fallos=new Map(),VENT=15*60*1000,MAXF=10;
const llave=q=>q.ip+'|'+String(q.body&&q.body.correo||'').toLowerCase().slice(0,120);
const espera=k=>{const f=fallos.get(k);if(!f)return 0;if(Date.now()-f.t>VENT){fallos.delete(k);return 0}return f.n>=MAXF?Math.ceil((VENT-(Date.now()-f.t))/1000):0};
const falla=k=>{const f=fallos.get(k);if(!f||Date.now()-f.t>VENT)fallos.set(k,{n:1,t:Date.now()});else f.n++};
setInterval(()=>{for(const[k,f]of fallos)if(Date.now()-f.t>VENT)fallos.delete(k)},60000).unref();
app.post('/api/registro',wrap(async(q,s)=>{const{nombre,correo,password}=q.body;
 if(typeof nombre!=='string'||!nombre.trim()||nombre.length>100||typeof correo!=='string'||correo.length>120||!/^\S+@\S+\.\S+$/.test(correo))fail(400,'Nombre y correo válidos son obligatorios');
 validaPass(password,correo);
 const[[x]]=await db.query('SELECT id FROM usuarios WHERE correo=?',[correo]);if(x)fail(409,'El correo ya está en uso');
 await db.query('INSERT INTO usuarios(nombre,correo,password_hash,rol) VALUES(?,?,?,"cliente")',[nombre.trim(),correo,await bcrypt.hash(password,10)]);
 s.status(201).json({ok:true})}));
app.post('/api/login',wrap(async(q,s)=>{const k=llave(q),w=espera(k);
 if(w){log('login_bloqueado',q,{correo:q.body&&q.body.correo});s.set('Retry-After',String(w));return s.status(429).json({error:'Demasiados intentos fallidos. Intente más tarde.'})}
 const pw=typeof q.body.password==='string'&&q.body.password.length<=72?q.body.password:'';
 const[[u]]=await db.query('SELECT * FROM usuarios WHERE correo=? AND activo=1',[String(q.body.correo||'').slice(0,120)]);
 const ok=await bcrypt.compare(pw,u?u.password_hash:FALSO);
 if(!u||!ok){falla(k);log('login_fallido',q,{correo:String(q.body.correo||'').slice(0,120)});fail(401,'Correo o contraseña incorrectos')}
 fallos.delete(k);s.json(tok(u))}));

// Usuarios (HU-04)
app.get('/api/usuarios',auth('admin'),wrap(async(q,s)=>s.json((await db.query('SELECT id,nombre,correo,rol,activo FROM usuarios ORDER BY id'))[0])));
app.put('/api/usuarios/:id',auth('admin'),wrap(async(q,s)=>{const{rol,activo}=q.body;
 if(!['admin','empleado','cliente'].includes(rol))fail(400,'Rol inválido');
 if(typeof activo!=='boolean')fail(400,'El campo activo debe ser verdadero o falso');
 if(+q.params.id===q.user.id)fail(400,'No puede modificar su propio usuario');
 await db.query('UPDATE usuarios SET rol=?,activo=? WHERE id=?',[rol,activo?1:0,q.params.id]);s.json({ok:true})}));

// Categorías (HU-07)
app.get('/api/categorias',wrap(async(q,s)=>s.json((await db.query('SELECT * FROM categorias ORDER BY nombre'))[0])));
app.post('/api/categorias',auth('admin'),wrap(async(q,s)=>{if(!q.body.nombre)fail(400,'Nombre obligatorio');
 await db.query('INSERT INTO categorias(nombre) VALUES(?)',[q.body.nombre]).catch(()=>fail(409,'La categoría ya existe'));s.status(201).json({ok:true})}));

// Productos y catálogo (HU-05, HU-06, HU-08, HU-09)
app.get('/api/productos',opcional,wrap(async(q,s)=>{const w=['p.activo=1'],a=[];
 if(q.query.q){w.push('p.nombre LIKE ?');a.push('%'+q.query.q+'%')}
 if(q.query.cat){w.push('p.categoria_id=?');a.push(q.query.cat)}
 if(q.query.max){w.push('p.precio<=?');a.push(q.query.max)}
 s.json((await db.query(`SELECT p.id,p.sku,p.nombre,p.descripcion,p.precio,${q.user&&q.user.rol==='admin'?'p.costo,':''}p.existencia,p.minimo,p.categoria_id,c.nombre categoria FROM productos p LEFT JOIN categorias c ON c.id=p.categoria_id WHERE ${w.join(' AND ')} ORDER BY p.nombre LIMIT 500`,a))[0])}));
const dupSku=e=>e.code==='ER_DUP_ENTRY'?fail(409,'El SKU ya existe'):Promise.reject(e);
const prodArgs=b=>[b.sku,b.nombre,b.descripcion||'',b.precio,b.costo||0,b.minimo||5,b.categoria_id||null];
const validar=b=>{if(!b.sku||!b.nombre)fail(400,'SKU y nombre son obligatorios');
 if(!(+b.precio>=0)||!(+b.costo>=0)||!(+b.minimo>=0))fail(400,'Precio, costo y mínimo deben ser números válidos')};
app.post('/api/productos',auth('admin'),wrap(async(q,s)=>{const b=q.body;validar(b);
 await db.query('INSERT INTO productos(sku,nombre,descripcion,precio,costo,minimo,categoria_id) VALUES(?,?,?,?,?,?,?)',prodArgs(b)).catch(dupSku);
 s.status(201).json({ok:true})}));
app.put('/api/productos/:id',auth('admin'),wrap(async(q,s)=>{const b=q.body;validar(b);
 await db.query('UPDATE productos SET sku=?,nombre=?,descripcion=?,precio=?,costo=?,minimo=?,categoria_id=? WHERE id=?',[...prodArgs(b),q.params.id]).catch(dupSku);
 s.json({ok:true})}));
app.delete('/api/productos/:id',auth('admin'),wrap(async(q,s)=>{await db.query('UPDATE productos SET activo=0 WHERE id=?',[q.params.id]);s.json({ok:true})}));

// Inventario (HU-10 a HU-13)
app.post('/api/inventario',auth(...STAFF),wrap(async(q,s)=>{const{producto_id,tipo,motivo}=q.body,cant=parseInt(q.body.cantidad,10);
 if(!['entrada','salida','ajuste'].includes(tipo)||!Number.isInteger(cant)||cant===0)fail(400,'Tipo y cantidad válidos son obligatorios');
 if(tipo!=='ajuste'&&cant<0)fail(400,'La cantidad debe ser positiva');
 if(tipo==='ajuste'&&!motivo)fail(400,'El ajuste requiere un motivo');
 await tx(c=>mover(c,producto_id,tipo,cant,motivo,q.user.id));s.json({ok:true})}));
app.get('/api/inventario/:id',auth(...STAFF),wrap(async(q,s)=>s.json((await db.query('SELECT m.*,u.nombre usuario FROM movimientos m JOIN usuarios u ON u.id=m.usuario_id WHERE producto_id=? ORDER BY m.id DESC LIMIT 100',[q.params.id]))[0])));
app.get('/api/alertas',auth(...STAFF),wrap(async(q,s)=>s.json((await db.query('SELECT id,sku,nombre,existencia,minimo FROM productos WHERE activo=1 AND existencia<=minimo ORDER BY existencia'))[0])));

// Pedidos (HU-14 a HU-16)
app.post('/api/pedidos',auth('cliente'),wrap(async(q,s)=>{const items=q.body.items;if(!Array.isArray(items)||!items.length)fail(400,'El pedido está vacío');
 const id=await tx(async c=>{let total=0;const det=[];
  for(const i of unir(items)){const n=parseInt(i.cantidad,10);if(!(n>0))fail(400,'Cantidad inválida');
   const[[p]]=await c.query('SELECT id,nombre,precio,existencia FROM productos WHERE id=? AND activo=1',[i.producto_id]);
   if(!p)fail(404,'Producto no encontrado');if(n>p.existencia)fail(400,`Existencia insuficiente de ${p.nombre}`);
   total+=n*p.precio;det.push([p.id,n,p.precio])}
  const[r]=await c.query('INSERT INTO pedidos(cliente_id,total) VALUES(?,?)',[q.user.id,total]);
  await c.query('UPDATE pedidos SET folio=? WHERE id=?',['P'+String(r.insertId).padStart(5,'0'),r.insertId]);
  for(const d of det)await c.query('INSERT INTO detalle_pedido(pedido_id,producto_id,cantidad,precio_unitario) VALUES(?,?,?,?)',[r.insertId,...d]);
  return r.insertId});s.status(201).json({id})}));
app.get('/api/pedidos',auth(),wrap(async(q,s)=>{const st=STAFF.includes(q.user.rol);
 const[rows]=await db.query(`SELECT o.id,o.folio,o.estado,o.total,o.fecha,u.nombre cliente,(SELECT GROUP_CONCAT(CONCAT(d.cantidad,'× ',p.nombre) SEPARATOR ', ') FROM detalle_pedido d JOIN productos p ON p.id=d.producto_id WHERE d.pedido_id=o.id) detalle FROM pedidos o JOIN usuarios u ON u.id=o.cliente_id ${st?'':'WHERE o.cliente_id=?'} ORDER BY o.id DESC LIMIT 200`,st?[]:[q.user.id]);s.json(rows)}));
app.put('/api/pedidos/:id/estado',auth(...STAFF),wrap(async(q,s)=>{const e=q.body.estado;
 if(!['confirmado','entregado','cancelado'].includes(e))fail(400,'Estado inválido');
 await tx(async c=>{const[[o]]=await c.query('SELECT * FROM pedidos WHERE id=? FOR UPDATE',[q.params.id]);if(!o)fail(404,'Pedido no encontrado');
  const ok={pendiente:['confirmado','cancelado'],confirmado:['entregado','cancelado']}[o.estado]||[];
  if(!ok.includes(e))fail(400,'Transición de estado no permitida');
  const[it]=await c.query('SELECT producto_id,cantidad FROM detalle_pedido WHERE pedido_id=?',[o.id]);
  if(e==='confirmado')for(const i of it)await mover(c,i.producto_id,'salida',i.cantidad,'Pedido '+o.folio,q.user.id);
  if(e==='cancelado'&&o.estado==='confirmado')for(const i of it)await mover(c,i.producto_id,'entrada',i.cantidad,'Cancelación '+o.folio,q.user.id);
  await c.query('UPDATE pedidos SET estado=? WHERE id=?',[e,o.id])});s.json({ok:true})}));


// Dispositivos IoT: balanzas inteligentes (integración v1.4)
app.post('/api/dispositivos',auth('admin'),wrap(async(q,s)=>{const{nombre,producto_id,peso_unitario_g,ubicacion}=q.body;
 if(!nombre||!(+producto_id>0)||!(+peso_unitario_g>0))fail(400,'Nombre, producto y peso unitario (g) son obligatorios');
 const[[p]]=await db.query('SELECT id FROM productos WHERE id=? AND activo=1',[producto_id]);if(!p)fail(404,'Producto no encontrado');
 const clave=crypto.randomBytes(24).toString('hex');
 const[r]=await db.query('INSERT INTO dispositivos(nombre,clave_hash,producto_id,peso_unitario_g,ubicacion,registrado_por) VALUES(?,?,?,?,?,?)',[nombre,sha(clave),producto_id,peso_unitario_g,ubicacion||null,q.user.id]);
 s.status(201).json({id:r.insertId,clave})}));
app.get('/api/dispositivos',auth('admin'),wrap(async(q,s)=>s.json((await db.query('SELECT d.id,d.nombre,d.ubicacion,d.peso_unitario_g,d.activo,d.ultima_lectura,d.ultima_existencia,p.nombre producto FROM dispositivos d JOIN productos p ON p.id=d.producto_id ORDER BY d.id'))[0])));
app.post('/api/iot/lecturas',wrap(async(q,s)=>{const k=q.headers['x-api-key'];if(!k)fail(401,'Clave de dispositivo requerida');
 const peso=Number(q.body.peso_g);if(q.body.peso_g===null||q.body.peso_g==='' ||!Number.isFinite(peso)||peso<0||peso>1e7)fail(400,'peso_g inválido');
 const r=await tx(async c=>{const[[d]]=await c.query('SELECT * FROM dispositivos WHERE clave_hash=? AND activo=1',[sha(String(k))]);if(!d)fail(401,'Dispositivo no autorizado');
  const n=Math.round(peso/d.peso_unitario_g);
  const[[p]]=await c.query('SELECT existencia FROM productos WHERE id=? AND activo=1 FOR UPDATE',[d.producto_id]);if(!p)fail(404,'Producto no encontrado');
  const delta=n-p.existencia;
  if(delta)await mover(c,d.producto_id,'ajuste',delta,'Lectura IoT: '+d.nombre,d.registrado_por);
  await c.query('UPDATE dispositivos SET ultima_lectura=NOW(),ultima_existencia=? WHERE id=?',[n,d.id]);
  return{existencia:n,ajuste:delta}});s.json(r)}));

// Reportes y panel (HU-17 a HU-20)
app.get('/api/reportes/existencias',auth('admin'),wrap(async(q,s)=>s.json((await db.query('SELECT sku,nombre,existencia,costo,existencia*costo valor FROM productos WHERE activo=1 ORDER BY nombre'))[0])));
app.get('/api/reportes/vendidos',auth('admin'),wrap(async(q,s)=>{const d=q.query.desde||'2000-01-01',h=(q.query.hasta||'2999-12-31')+' 23:59:59';
 s.json((await db.query("SELECT p.nombre,SUM(d.cantidad) vendidos,SUM(d.cantidad*d.precio_unitario) importe FROM detalle_pedido d JOIN pedidos o ON o.id=d.pedido_id JOIN productos p ON p.id=d.producto_id WHERE o.estado IN('confirmado','entregado') AND o.fecha BETWEEN ? AND ? GROUP BY p.id,p.nombre ORDER BY vendidos DESC LIMIT 10",[d,h]))[0])}));
app.get('/api/panel',auth(...STAFF),wrap(async(q,s)=>{const[[a]]=await db.query('SELECT COUNT(*) n FROM productos WHERE activo=1 AND existencia<=minimo');
 const[[b]]=await db.query("SELECT COUNT(*) n FROM pedidos WHERE estado='pendiente'");
 const[[c]]=await db.query("SELECT COALESCE(SUM(total),0) t FROM pedidos WHERE estado IN('confirmado','entregado') AND DATE(fecha)=CURDATE()");
 s.json({agotarse:a.n,pendientes:b.n,ventasHoy:c.t})}));

app.use('/api',(q,s)=>s.status(404).json({error:'Ruta no encontrada'}));
app.use((e,q,s,n)=>{if(e.type==='entity.parse.failed')return s.status(400).json({error:'JSON inválido'});if(e.type==='entity.too.large')return s.status(413).json({error:'Cuerpo demasiado grande'});console.error(e);s.status(500).json({error:'Error interno'})});
process.on('unhandledRejection',e=>console.error('Promesa rechazada sin manejar:',e));
(async()=>{const[[n]]=await db.query('SELECT COUNT(*) n FROM usuarios');
 if(!n.n){const pw=process.env.ADMIN_PASS_INICIAL||crypto.randomBytes(12).toString('base64url');
  await db.query('INSERT INTO usuarios(nombre,correo,password_hash,rol) VALUES("Administrador","admin@inventapyme.com",?,"admin")',[await bcrypt.hash(pw,10)]);
  console.log('Usuario inicial: admin@inventapyme.com / '+(process.env.ADMIN_PASS_INICIAL?'(contraseña definida en ADMIN_PASS_INICIAL)':pw+'  (generada: guárdela, no se vuelve a mostrar)'))}
 app.listen(process.env.PORT||3000,()=>console.log('InventaPyME en http://localhost:'+(process.env.PORT||3000)))})().catch(e=>{console.error('No se pudo iniciar:',e.message);process.exit(1)});
