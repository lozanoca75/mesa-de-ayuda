import { app } from './app.js';
import { crearTablas } from './db.js';

if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET, ejecuta npm run configurar');

await crearTablas();
const puerto = process.env.PORT || 3000;
app.listen(puerto, () => console.log(`Mesa de ayuda en http://localhost:${puerto}`));
