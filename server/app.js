import express from 'express';
import { fileURLToPath } from 'node:url';
import { query } from './db.js';
import { cifrar, coincide, crearToken, requiereSesion, soloAgente } from './auth.js';

export const app = express();
app.use(express.json());
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

const texto = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const PRIORIDADES = ['baja', 'media', 'alta'];
const ESTADOS = ['abierto', 'en_proceso', 'cerrado'];
const fallo = (res, codigo, error) => res.status(codigo).json({ error });

app.post('/api/registro', async (req, res) => {
  const { nombre, correo, clave } = req.body ?? {};
  if (!texto(nombre, 80) || !texto(correo, 120) || !texto(clave, 100) || clave.length < 8)
    return fallo(res, 400, 'Nombre, correo y contraseña (mínimo 8 caracteres) son obligatorios');
  const filas = await query(
    `INSERT INTO usuarios (nombre, correo, clave_hash) VALUES ($1, lower($2), $3)
     ON CONFLICT (correo) DO NOTHING RETURNING id, nombre, rol`,
    [nombre.trim(), correo.trim(), cifrar(clave)]);
  if (!filas.length) return fallo(res, 409, 'Ese correo ya está registrado');
  res.status(201).json({ token: crearToken(filas[0]), usuario: filas[0] });
});

app.post('/api/login', async (req, res) => {
  const { correo, clave } = req.body ?? {};
  if (!texto(correo, 120) || !texto(clave, 100)) return fallo(res, 400, 'Faltan datos');
  const [u] = await query('SELECT * FROM usuarios WHERE correo = lower($1)', [correo.trim()]);
  if (!u || !coincide(clave, u.clave_hash)) return fallo(res, 401, 'Correo o contraseña incorrectos');
  res.json({ token: crearToken(u), usuario: { id: u.id, nombre: u.nombre, rol: u.rol } });
});

app.use('/api', requiereSesion);

// Un cliente solo ve sus tickets, un agente los ve todos
app.get('/api/tickets', async (req, res) => {
  const { estado } = req.query;
  const filas = await query(
    `SELECT t.id, t.titulo, t.prioridad, t.estado, t.creado_en,
            c.nombre AS autor, a.nombre AS agente
       FROM tickets t
       JOIN usuarios c ON c.id = t.creado_por
       LEFT JOIN usuarios a ON a.id = t.asignado_a
      WHERE ($1::text = 'agente' OR t.creado_por = $2)
        AND ($3::text IS NULL OR t.estado = $3)
      ORDER BY array_position(ARRAY['alta','media','baja'], t.prioridad::text), t.creado_en DESC`,
    [req.usuario.rol, req.usuario.id, ESTADOS.includes(estado) ? estado : null]);
  res.json(filas);
});

app.post('/api/tickets', async (req, res) => {
  const { titulo, descripcion, prioridad = 'media' } = req.body ?? {};
  if (!texto(titulo, 120) || !texto(descripcion, 2000) || !PRIORIDADES.includes(prioridad))
    return fallo(res, 400, 'Revisa el título, la descripción y la prioridad');
  const [t] = await query(
    `INSERT INTO tickets (titulo, descripcion, prioridad, creado_por)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [titulo.trim(), descripcion.trim(), prioridad, req.usuario.id]);
  res.status(201).json(t);
});

// Devuelve el ticket solo si el usuario tiene permiso para verlo
async function buscarTicket(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return undefined;
  const [t] = await query('SELECT * FROM tickets WHERE id = $1', [id]);
  if (t && (req.usuario.rol === 'agente' || t.creado_por === req.usuario.id)) return t;
}

app.get('/api/tickets/:id', async (req, res) => {
  const ticket = await buscarTicket(req);
  if (!ticket) return fallo(res, 404, 'Ticket no encontrado');
  const comentarios = await query(
    `SELECT m.id, m.texto, m.creado_en, u.nombre AS autor
       FROM comentarios m JOIN usuarios u ON u.id = m.autor_id
      WHERE m.ticket_id = $1 ORDER BY m.creado_en`, [ticket.id]);
  res.json({ ...ticket, comentarios });
});

app.post('/api/tickets/:id/comentarios', async (req, res) => {
  const ticket = await buscarTicket(req);
  if (!ticket) return fallo(res, 404, 'Ticket no encontrado');
  if (!texto(req.body?.texto, 1000)) return fallo(res, 400, 'El comentario está vacío');
  const [c] = await query(
    'INSERT INTO comentarios (ticket_id, autor_id, texto) VALUES ($1, $2, $3) RETURNING *',
    [ticket.id, req.usuario.id, req.body.texto.trim()]);
  res.status(201).json(c);
});

app.patch('/api/tickets/:id', soloAgente, async (req, res) => {
  const ticket = await buscarTicket(req);
  if (!ticket) return fallo(res, 404, 'Ticket no encontrado');
  const { estado } = req.body ?? {};
  if (!ESTADOS.includes(estado)) return fallo(res, 400, 'Estado no válido');
  const [t] = await query(
    `UPDATE tickets
        SET estado = $1::varchar,
            asignado_a = COALESCE(asignado_a, $2),
            cerrado_en = CASE WHEN $1::varchar = 'cerrado' THEN now() END
      WHERE id = $3 RETURNING *`,
    [estado, req.usuario.id, ticket.id]);
  res.json(t);
});

app.get('/api/reportes', soloAgente, async (_req, res) => {
  const porEstado = await query('SELECT estado, COUNT(*)::int AS total FROM tickets GROUP BY estado');
  const [{ horas }] = await query(
    `SELECT ROUND(AVG(EXTRACT(EPOCH FROM cerrado_en - creado_en)) / 3600, 1)::float AS horas
       FROM tickets WHERE cerrado_en IS NOT NULL`);
  res.json({ porEstado, horasPromedioCierre: horas });
});

app.use((err, _req, res, _next) => {
  if (err.status === 400) return fallo(res, 400, 'Solicitud mal formada');
  console.error(err);
  fallo(res, 500, 'Error interno');
});
