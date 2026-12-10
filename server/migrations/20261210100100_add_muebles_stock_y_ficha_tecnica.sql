-- Soporte para stock multi-unidad y ficha técnica real por mueble
ALTER TABLE muebles
  ADD COLUMN IF NOT EXISTS stock integer NOT NULL DEFAULT 1 CHECK (stock >= 0),
  ADD COLUMN IF NOT EXISTS material text,
  ADD COLUMN IF NOT EXISTS epoca text,
  ADD COLUMN IF NOT EXISTS medidas text;
