-- ADVERTENCIA: borra la tabla y con ella el registro de TODAS las respuestas enviadas desde el panel. Los
-- emails ya enviados no se pierden (están en el buzón del cliente y en la copia oculta del equipo).
-- Antes hay que retirar el código que la usa: sin la tabla, el panel sigue listando los mensajes, pero
-- «Enviar respuesta» responde que no está activado.
DROP TABLE public.mensajes_respuestas;
