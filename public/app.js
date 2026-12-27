const $app = document.getElementById('app');
const $sesion = document.getElementById('sesion');
let sesion = JSON.parse(sessionStorage.getItem('sesion') || 'null');
let filtro = '';

// Escapa el texto del usuario antes de ponerlo en el HTML (evita XSS)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function api(ruta, metodo = 'GET', datos) {
  const r = await fetch(`/api${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sesion?.token}` },
    body: datos && JSON.stringify(datos),
  });
  const cuerpo = await r.json();
  if (r.status === 401 && sesion) salir();
  if (!r.ok) throw new Error(cuerpo.error);
  return cuerpo;
}

function alEnviar(id, accion) {
  const form = document.getElementById(id);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await accion(Object.fromEntries(new FormData(form))); }
    catch (err) { form.querySelector('.error').textContent = err.message; }
  });
}

function salir() {
  sesion = null;
  sessionStorage.removeItem('sesion');
  vistaLogin();
}

function entrar(datos) {
  sesion = datos;
  sessionStorage.setItem('sesion', JSON.stringify(datos));
  vistaLista();
}

function vistaLogin() {
  $sesion.innerHTML = '';
  $app.innerHTML = `
    <div class="tarjeta"><h2>Iniciar sesión</h2>
      <form id="login">
        <input name="correo" type="email" placeholder="Correo" required>
        <input name="clave" type="password" placeholder="Contraseña" required>
        <button>Entrar</button><p class="error"></p>
      </form></div>
    <div class="tarjeta"><h2>Crear cuenta</h2>
      <form id="registro">
        <input name="nombre" placeholder="Nombre" required maxlength="80">
        <input name="correo" type="email" placeholder="Correo" required>
        <input name="clave" type="password" placeholder="Contraseña (mínimo 8)" required minlength="8">
        <button>Registrarme</button><p class="error"></p>
      </form></div>`;
  alEnviar('login', async (d) => entrar(await api('/login', 'POST', d)));
  alEnviar('registro', async (d) => entrar(await api('/registro', 'POST', d)));
}

async function vistaLista() {
  const esAgente = sesion.usuario.rol === 'agente';
  const tickets = await api(`/tickets?estado=${filtro}`);
  const reporte = esAgente ? await api('/reportes') : null;
  $sesion.innerHTML = `${esc(sesion.usuario.nombre)} <button class="suave" id="salir">Salir</button>`;
  document.getElementById('salir').onclick = salir;

  $app.innerHTML = `
    ${reporte ? `<div class="tarjeta fila">
      ${reporte.porEstado.map((r) => `<span>${esc(r.estado)}: <b>${r.total}</b></span>`).join('')}
      <span>Horas promedio de cierre: <b>${reporte.horasPromedioCierre ?? '-'}</b></span></div>` : `
    <div class="tarjeta"><h2>Nuevo ticket</h2>
      <form id="nuevo">
        <input name="titulo" placeholder="Título" required maxlength="120">
        <textarea name="descripcion" placeholder="Describe el problema" required maxlength="2000"></textarea>
        <select name="prioridad"><option>baja</option><option selected>media</option><option>alta</option></select>
        <button>Crear ticket</button><p class="error"></p>
      </form></div>`}
    <div class="fila"><h2>Tickets</h2>
      <select id="filtro">
        ${['', 'abierto', 'en_proceso', 'cerrado'].map((e) =>
          `<option value="${e}" ${e === filtro ? 'selected' : ''}>${e || 'todos'}</option>`).join('')}
      </select></div>
    ${tickets.map((t) => `
      <div class="tarjeta fila">
        <div><b>#${t.id} ${esc(t.titulo)}</b><br><small>${esc(t.autor)}</small></div>
        <div><span class="etiqueta ${t.prioridad}">${t.prioridad}</span>
          <span class="etiqueta">${t.estado}</span>
          <button class="suave" data-id="${t.id}">Ver</button></div>
      </div>`).join('') || '<p>No hay tickets.</p>'}`;

  document.getElementById('filtro').onchange = (e) => { filtro = e.target.value; vistaLista(); };
  $app.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => vistaDetalle(b.dataset.id); });
  if (!esAgente) alEnviar('nuevo', async (d) => { await api('/tickets', 'POST', d); vistaLista(); });
}

async function vistaDetalle(id) {
  const t = await api(`/tickets/${id}`);
  $app.innerHTML = `
    <button class="suave" id="volver">Volver</button>
    <div class="tarjeta"><h2>#${t.id} ${esc(t.titulo)}</h2><p>${esc(t.descripcion)}</p>
      ${sesion.usuario.rol === 'agente' ? `<div class="fila">Estado:
        <select id="estado">${['abierto', 'en_proceso', 'cerrado'].map((e) =>
          `<option ${e === t.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></div>`
      : `<span class="etiqueta">${t.estado}</span>`}
    </div>
    ${t.comentarios.map((c) => `<div class="tarjeta"><b>${esc(c.autor)}</b><p>${esc(c.texto)}</p></div>`).join('')}
    <form id="comentar" class="tarjeta">
      <textarea name="texto" placeholder="Escribe un comentario" required maxlength="1000"></textarea>
      <button>Comentar</button><p class="error"></p>
    </form>`;
  document.getElementById('volver').onclick = vistaLista;
  const estado = document.getElementById('estado');
  if (estado) estado.onchange = async () => { await api(`/tickets/${id}`, 'PATCH', { estado: estado.value }); vistaDetalle(id); };
  alEnviar('comentar', async (d) => { await api(`/tickets/${id}/comentarios`, 'POST', d); vistaDetalle(id); });
}

sesion ? vistaLista() : vistaLogin();
