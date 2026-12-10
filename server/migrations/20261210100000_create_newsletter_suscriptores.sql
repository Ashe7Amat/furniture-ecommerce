-- Tabla de suscriptores a la newsletter del footer (solo acceso desde el servidor con service_role)
CREATE TABLE IF NOT EXISTS newsletter_suscriptores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE newsletter_suscriptores ENABLE ROW LEVEL SECURITY;
