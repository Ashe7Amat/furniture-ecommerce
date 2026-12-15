-- 15 dic 2026: el cliente pidió quitar la newsletter. Se borra la tabla y los emails que tenía
-- (RGPD: no se guardan datos que ya no tienen finalidad). Aplicada en producción el 15 dic 2026 con OK escrito de Ashe (versión 20261215013706).
DROP TABLE IF EXISTS public.newsletter_suscriptores;
