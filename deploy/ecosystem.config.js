// PM2: mantiene la aplicación activa y la reinicia si se cae (R-03 del Documento 7)
module.exports = { apps: [{ name: 'inventapyme', script: 'server.js', env: { NODE_ENV: 'production' }, max_memory_restart: '300M', time: true }] };
