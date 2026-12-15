-- 15 dic 2026: responder desde el panel a los mensajes del formulario de contacto. Cada respuesta que
-- sale por email desde el panel queda aquí, unida a su mensaje. Solo la usa el servidor (service role):
-- RLS activado y sin políticas, como mensajes_contacto. La versión es una previsión: el archivo se
-- renombra con la versión real al aplicarla.
CREATE TABLE public.mensajes_respuestas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mensaje_id uuid NOT NULL REFERENCES public.mensajes_contacto(id) ON DELETE CASCADE,
  texto text NOT NULL,
  enviado_por text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mensajes_respuestas_mensaje_id_idx ON public.mensajes_respuestas (mensaje_id, created_at);
ALTER TABLE public.mensajes_respuestas ENABLE ROW LEVEL SECURITY;
