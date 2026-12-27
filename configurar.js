// Crea el archivo .env con una clave secreta propia de cada instalación
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('El archivo .env ya existe');
} else {
  const plantilla = readFileSync('.env.example', 'utf8');
  writeFileSync('.env', plantilla.replace('JWT_SECRET=', `JWT_SECRET=${randomBytes(32).toString('hex')}`));
  console.log('Archivo .env creado');
}
