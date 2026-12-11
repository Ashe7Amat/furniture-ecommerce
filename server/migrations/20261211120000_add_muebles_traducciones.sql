-- Soporte para traducciones opcionales por mueble (CA / EN / FR)
ALTER TABLE muebles
  ADD COLUMN IF NOT EXISTS traducciones jsonb DEFAULT '{}'::jsonb;
