# SusejingIA

Asistente de chat con IA para Kino, por Susejing.

## Motores
- **Kilo**: la IA de texto de Kino (gratis, con el permiso «Dejar que use la IA de texto»).
- **Mistral** · **Groq** · **OpenRouter**: con tu propia API key. La llave se queda en tu aparato, nunca sale del plugin hacia otros lados que no sea el proveedor que elijas.

En modo **Automático** el plugin prueba tus llaves configuradas en orden y, si ninguna funciona, usa Kilo como respaldo.

## Para otros plugins
SusejingIA expone el protocolo de IA de Kino (`provides.ai`): `models`, `ask` y `askJson`. Otros plugins pueden usarlo como motor con `engine`/`model` = `kilo`, `mistral`, `groq` u `openrouter`.

## Verificación de Telegram

SusejingIA usa la verificación oficial de Kino: para usarlo hay que estar verificado en el [grupo de Telegram de Kino](https://t.me/Kinoapptv). Al instalar o actualizar, Kino te invita a unirte y vincular tu cuenta de Telegram (una sola vez por aparato); la primera vez que abras SusejingIA verás un candado con un botón **«Verificar ahora»** y otro para unirte al grupo.

- La verificación vale ~24 horas y Kino la re-chequea sola con su bóveda: si sales del grupo de Telegram, SusejingIA vuelve a cerrarse en máximo un día. También se repite si reinstalas o apagas «Dejar que sepa mi usuario de Telegram» en Ajustes.
- Kino le da al plugin un identificador estable de tu Telegram (un pseudónimo), nunca tu nombre ni tu número.


## Instalación
Busca **SusejingIA** en la tienda de plugins de Kino.
Repositorio: `Susejing/SusejingIA`
