CREATE TABLE IF NOT EXISTS usuarios (
  id             SERIAL PRIMARY KEY,
  nombre         VARCHAR(80)  NOT NULL,
  correo         VARCHAR(120) NOT NULL UNIQUE,
  clave_hash     TEXT         NOT NULL,
  rol            VARCHAR(10)  NOT NULL DEFAULT 'cliente' CHECK (rol IN ('cliente','agente'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id             SERIAL PRIMARY KEY,
  titulo         VARCHAR(120) NOT NULL,
  descripcion    TEXT         NOT NULL,
  prioridad      VARCHAR(5)   NOT NULL DEFAULT 'media' CHECK (prioridad IN ('baja','media','alta')),
  estado         VARCHAR(10)  NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','en_proceso','cerrado')),
  creado_por     INT          NOT NULL REFERENCES usuarios(id),
  asignado_a     INT          REFERENCES usuarios(id),
  creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  cerrado_en     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS comentarios (
  id             SERIAL PRIMARY KEY,
  ticket_id      INT          NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  autor_id       INT          NOT NULL REFERENCES usuarios(id),
  texto          TEXT         NOT NULL,
  creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tickets_estado     ON tickets(estado);
CREATE INDEX IF NOT EXISTS idx_tickets_creado_por ON tickets(creado_por);
CREATE INDEX IF NOT EXISTS idx_comentarios_ticket ON comentarios(ticket_id);
