// Datos ficticios para probar el sistema
import { pool, query, crearTablas } from '../server/db.js';
import { cifrar } from '../server/auth.js';

await crearTablas();
for (const [nombre, correo, rol] of [
  ['Agente Demo', 'agente@ejemplo.com', 'agente'],
  ['Cliente Demo', 'cliente@ejemplo.com', 'cliente'],
]) {
  await query(
    `INSERT INTO usuarios (nombre, correo, clave_hash, rol) VALUES ($1,$2,$3,$4)
     ON CONFLICT (correo) DO NOTHING`, [nombre, correo, cifrar('demo1234'), rol]);
}
console.log('Usuarios de prueba listos');
await pool.end();
