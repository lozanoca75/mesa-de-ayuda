import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

// Las contraseñas nunca se guardan en texto plano, solo sal + hash
export function cifrar(clave) {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(clave, sal, 64).toString('hex')}`;
}

export function coincide(clave, guardado) {
  const [sal, hash] = guardado.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(clave, sal, 64));
}

export const crearToken = ({ id, nombre, rol }) =>
  jwt.sign({ id, nombre, rol }, process.env.JWT_SECRET, { expiresIn: '8h' });

export function requiereSesion(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Debes iniciar sesión' });
  }
}

export function soloAgente(req, res, next) {
  if (req.usuario.rol !== 'agente') return res.status(403).json({ error: 'Solo para agentes' });
  next();
}
