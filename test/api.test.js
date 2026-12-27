// Usa una base de datos solo para pruebas: borra las tablas al empezar
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../server/app.js';
import { pool, query, crearTablas } from '../server/db.js';

let servidor, base;

before(async () => {
  if (!process.env.DATABASE_URL?.endsWith('_test')) throw new Error('DATABASE_URL debe terminar en _test');
  await pool.query('DROP TABLE IF EXISTS comentarios, tickets, usuarios');
  await crearTablas();
  servidor = app.listen(0);
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(async () => { servidor.close(); await pool.end(); });

async function pedir(ruta, { metodo = 'GET', token, datos } = {}) {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: datos && JSON.stringify(datos),
  });
  return { estado: r.status, cuerpo: await r.json() };
}

const registrar = async (nombre) => (await pedir('/registro', {
  metodo: 'POST', datos: { nombre, correo: `${nombre}@ejemplo.com`, clave: 'clave-de-prueba' },
})).cuerpo.token;

test('sin sesión no se puede ver tickets', async () => {
  assert.equal((await pedir('/tickets')).estado, 401);
});

test('un cliente no ve los tickets de otro ni puede cambiarlos', async () => {
  const ana = await registrar('ana');
  const luis = await registrar('luis');
  const { cuerpo } = await pedir('/tickets', {
    metodo: 'POST', token: ana, datos: { titulo: 'No imprime', descripcion: 'Error al imprimir' } });
  assert.equal((await pedir(`/tickets/${cuerpo.id}`, { token: luis })).estado, 404);
  assert.equal((await pedir(`/tickets/${cuerpo.id}`, {
    metodo: 'PATCH', token: ana, datos: { estado: 'cerrado' } })).estado, 403);
});

test('el agente cierra un ticket y aparece en el reporte', async () => {
  await registrar('marta');
  await query("UPDATE usuarios SET rol = 'agente' WHERE nombre = 'marta'");
  const { cuerpo: sesion } = await pedir('/login', {
    metodo: 'POST', datos: { correo: 'marta@ejemplo.com', clave: 'clave-de-prueba' } });
  const { cuerpo: tickets } = await pedir('/tickets', { token: sesion.token });
  const r = await pedir(`/tickets/${tickets[0].id}`, {
    metodo: 'PATCH', token: sesion.token, datos: { estado: 'cerrado' } });
  assert.equal(r.estado, 200);
  assert.ok(r.cuerpo.cerrado_en);
  const reporte = await pedir('/reportes', { token: sesion.token });
  assert.deepEqual(reporte.cuerpo.porEstado, [{ estado: 'cerrado', total: 1 }]);
});
