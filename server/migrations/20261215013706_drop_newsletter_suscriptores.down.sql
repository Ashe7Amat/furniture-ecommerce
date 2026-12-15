-- Vuelve a crear la tabla vacía (los emails borrados no se recuperan).
CREATE TABLE IF NOT EXISTS public.newsletter_suscriptores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.newsletter_suscriptores ENABLE ROW LEVEL SECURITY;
