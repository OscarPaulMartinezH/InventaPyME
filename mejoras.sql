-- Migración v1.1 para bases ya creadas con v1.0
USE inventapyme;
ALTER TABLE productos ADD INDEX idx_prod_activo_nombre(activo,nombre);
ALTER TABLE pedidos ADD INDEX idx_ped_estado_fecha(estado,fecha);

-- v1.4: integración IoT (idempotente)
CREATE TABLE IF NOT EXISTS dispositivos(id INT AUTO_INCREMENT PRIMARY KEY,nombre VARCHAR(80) NOT NULL,clave_hash CHAR(64) NOT NULL UNIQUE,producto_id INT NOT NULL,peso_unitario_g DECIMAL(10,2) NOT NULL CHECK(peso_unitario_g>0),ubicacion VARCHAR(80),activo TINYINT NOT NULL DEFAULT 1,ultima_lectura TIMESTAMP NULL,ultima_existencia INT NULL,registrado_por INT NOT NULL,FOREIGN KEY(producto_id) REFERENCES productos(id),FOREIGN KEY(registrado_por) REFERENCES usuarios(id));
