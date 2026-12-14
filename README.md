# SusejingIA

Asistente de chat con IA para Kino, por Susejing.

## Motores
- **Kilo**: la IA de texto de Kino (gratis, con el permiso «Dejar que use la IA de texto»).
- **Mistral** · **Groq** · **OpenRouter**: con tu propia API key. La llave se queda en tu aparato, nunca sale del plugin hacia otros lados que no sea el proveedor que elijas.

En modo **Automático** el plugin prueba tus llaves configuradas en orden y, si ninguna funciona, usa Kilo como respaldo.

## Para otros plugins
SusejingIA expone el protocolo de IA de Kino (`provides.ai`): `models`, `ask` y `askJson`. Otros plugins pueden usarlo como motor con `engine`/`model` = `kilo`, `mistral`, `groq` u `openrouter`.

## Instalación
Busca **SusejingIA** en la tienda de plugins de Kino.
Repositorio: `Susejing/SusejingIA`
