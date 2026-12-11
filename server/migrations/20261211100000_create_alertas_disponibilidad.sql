-- Tabla de avisos puntuales de disponibilidad cuando una pieza alquilada vuelve a estar disponible (solo servidor)
CREATE TABLE IF NOT EXISTS public.alertas_disponibilidad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mueble_id uuid NOT NULL REFERENCES public.muebles(id) ON DELETE CASCADE,
  email text NOT NULL,
  notificado_en timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mueble_id, email)
);

CREATE INDEX IF NOT EXISTS idx_alertas_disponibilidad_mueble_pendientes
  ON public.alertas_disponibilidad (mueble_id)
  WHERE notificado_en IS NULL;

ALTER TABLE public.alertas_disponibilidad ENABLE ROW LEVEL SECURITY;
