# Mesa de ayuda

Sistema de tickets de soporte. Los clientes reportan problemas y los agentes los atienden.

![Panel del agente](docs/panel-agente.png)

## Funciones
- Registro e inicio de sesión con JWT y contraseñas cifradas (scrypt)
- Dos roles: cliente (ve solo sus tickets) y agente (ve todos y cambia estados)
- Comentarios por ticket
- Reporte con tickets por estado y horas promedio de cierre

## Tecnologías
Node.js, Express, PostgreSQL y JavaScript sin frameworks en la interfaz.

## Cómo ejecutarlo
Necesitas Node.js 22 o superior y PostgreSQL.

1. `npm install`
2. `docker compose up -d` para levantar la base, o créala tú con el nombre `mesa_ayuda`
3. `npm run configurar`, que crea el archivo `.env` con una clave secreta aleatoria
4. `npm run seed`
5. `npm start` y abre http://localhost:3000

Usuarios de prueba: `agente@ejemplo.com` y `cliente@ejemplo.com`, contraseña `demo1234`. Son solo para uso local.

## Pruebas
Crea una base `mesa_ayuda_test` y ejecuta `npm test` con `DATABASE_URL` apuntando a ella y `JWT_SECRET` definido. Las pruebas borran las tablas de esa base.

## API
| Método | Ruta | Quién |
|---|---|---|
| POST | /api/registro, /api/login | Cualquiera |
| GET, POST | /api/tickets | Con sesión |
| GET | /api/tickets/:id | Dueño o agente |
| POST | /api/tickets/:id/comentarios | Dueño o agente |
| PATCH | /api/tickets/:id | Agente |
| GET | /api/reportes | Agente |
