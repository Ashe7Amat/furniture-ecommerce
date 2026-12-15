-- 15 dic 2026: el cliente pidió quitar la newsletter. Se borra la tabla y los emails que tenía
-- (RGPD: no se guardan datos que ya no tienen finalidad). Aplicar solo con OK escrito de Ashe.
DROP TABLE IF EXISTS public.newsletter_suscriptores;
