# Reproductor de ambientación — Los Pares 84×88

Registro de lo construido entre el 18 y el 28 de noviembre de 2026. Funcionando al 100% según Arturo, 28-nov-2026.

## Qué es

Una página web a pantalla completa en la compu de música que pone videos de YouTube (cuenta Premium) en las pantallas, con el logo de Los Pares y las promos encima. Todo se controla desde el celular.

| Qué | Dirección |
|---|---|
| Pantalla (compu de música, Chrome) | https://sistemas.lospares.com/ambientacion/pantalla.html |
| Control (celular de Arturo y Carla) | https://sistemas.lospares.com/ambientacion/ (también tarjeta "Ambientación" en el hub sistemas.lospares.com) |
| Guía de uso para el día a día | https://claude.ai/artifact/5TQKmLFgnmiMimzGYGaZfR |

## Listas cargadas

Desayuno Los Pares (36), Comida Los Pares (34) y Cena Los Pares (32), guardadas como IDs de video, con cambio automático por horario prendido (28-nov-2026). Detalle de canciones: `/mnt/project-files/ambientacion/listas-youtube-por-horario.md`.

## Dónde vive el código

- Repo **Arpaco07/sistemas** (GitHub Pages, dominio sistemas.lospares.com por el archivo CNAME). Rama `main` se publica sola en 1–2 minutos.
- Carpeta `ambientacion/`:
  - `pantalla.html`: el reproductor (YouTube IFrame API + capa de logo y promos).
  - `index.html`: el control del celular (pestañas Música, Promos, Logo).
  - `logo-los-pares.png`: logo "P 84×88" sin fondo (sacado de `icon-512.png` del hub).
  - `logo-los-pares-letra.png`: logo "Los Pares" en letra, sin fondo (sacado de la carta digital, repo Arpaco07/menu).
- La tarjeta del hub está en `index.html` de la raíz del repo, dentro de `<nav class="grid">`.

## Base de datos (Supabase, proyecto SistemaSoft `nkpzjnfazuqlbvctyqzg`)

| Tabla | Para qué |
|---|---|
| `amb_estado` | Una sola fila (id=1): lista actual, cambio por horario, volumen, logo (cuál, esquina, tamaño, transparencia, visible), promos (visible, cada cuántos minutos, cuántos segundos, tamaño, esquina) y lo que suena ahora (lo escribe la pantalla). |
| `amb_lista` | Listas de YouTube guardadas: nombre, id de la lista, franja (desayuno/comida/cena), revolver sí/no. |
| `amb_promo` | Imágenes de promos: url, activa, orden. |
| `amb_comando` | Órdenes del celular a la pantalla (siguiente, anterior, pausa, play, volumen, pedida_ya, lista, promo_ahora, promo_quitar, recargar). La pantalla las marca `hecho`. Las de más de 3 minutos se ignoran. |
| `amb_pedida` | Canciones pedidas: video_id, título, estado (espera, sonando, hecha, quitada). |

- Bucket público de Storage `ambientacion` para las imágenes (carpetas `promos/` y `logo/`).
- RLS activado con una política abierta para anon (`amb_todo`), igual que el resto de la nube del negocio: cualquiera con la llave pública puede escribir.
- Tiempo real (supabase_realtime) en las 5 tablas. Además la pantalla revisa órdenes cada 4 s y todo cada 2 min por si se cae la conexión.
- El SQL de creación está en `/mnt/project-files/ambientacion/tablas-supabase.sql`. Arturo lo corrió a mano en el SQL Editor el 28-nov-2026 porque el aviso de permiso del conector de Supabase no le aparece.

## Cómo funciona cada cosa

- **Arranque:** al abrir la pantalla hay que tocar "Toca aquí para empezar" (Chrome no deja sonar sin un clic). Con dos monitores, el botón "Empezar en la otra pantalla (TV)" abre el video a pantalla completa en la TV (Chrome pide una vez el permiso "administrar ventanas"). Si no, Windows + Shift + flecha mueve la ventana.
- **Listas:** se pega el link de una lista de YouTube en Música → + Agregar lista. Se revuelven por defecto. "Cambiar sola por horario" usa desayuno hasta la 1 PM, comida hasta las 7 PM y cena después, y cambia al terminar la canción.
- **Pedidas:** se pega el link del video en "Pedir una canción". "Va ahora" corta con fundido de 2.5 s; "Después de esta" espera. Al acabar las pedidas regresa a la lista donde iba. Si se pega ahí un link de lista o Mix, se guarda como lista y se pone.
- **Lista que va sonando (celular):** en Música se ven las 3 que ya sonaron (atenuadas, con "Otra vez"), la que suena marcada en dorado "▶ Sonando ahora" (o "Aquí va la lista" si suena una pedida) y las próximas 15. "Poner" la pone ya; "Brincar" la quita de esa lista para siempre (se guarda en la compu de la pantalla) y "Regresar las brincadas" las devuelve. "🔁 Repetir esta canción" la vuelve a poner una vez al terminar. La pantalla escribe la cola en `amb_estado.cola` (jsonb) y `repetir_una`.
- **Listas con IDs:** `amb_lista.youtube_lista` acepta un id de lista de YouTube o varios IDs de video separados por coma; con IDs se revuelven en la pantalla.
- **🎂 Mañanitas:** botón en Música que se activa **manteniéndolo apretado 2 s** (dedo en el celular o clic sostenido en la compu; un toque no hace nada). Pone `ambientacion/videos/mananitas.mp4` (video propio de Arturo, el logo de encima se esconde). Mientras suena, el celular muestra "⏹ Cortar Las Mañanitas" (manda `siguiente`). Al terminar regresa a la misma canción en el mismo segundo. Opción 2 (6-dic-2026): "Feliz Cumpleaños de Los Pares", canción propia de Arturo (MP3 de Suno, 52 s) convertida a `ambientacion/videos/feliz-cumpleanos-los-pares.mp4` con una pantalla fija de Los Pares; se escoge en "¿Cuál va?" debajo del botón (por defecto las de siempre). Opción 3 (6-dic-2026): "Cumpleaños niños (Yupi)", canción infantil de Arturo (Suno, 53 s, reemplaza la de Cepillín) con pantalla infantil aprobada, `ambientacion/videos/cumpleanos-ninos-yupi.mp4`. Opción 4 (6-dic-2026): "Aniversario (Que viva el amor)", bolero de Arturo (Suno, 1:29) con pantalla café y dorado aprobada, `ambientacion/videos/aniversario-que-viva-el-amor.mp4`. Hay versiones de YouTube listas pero apagadas (comentadas en la lista `MANANITAS` de `index.html`, orden `mananitas_yt`) hasta que Arturo apruebe cuáles; al activar más de una aparece el selector con "Sorpresa".
- **Corte antes del final:** cada video se corta 6 s antes de terminar con fundido, para que no salgan las sugerencias de YouTube. Los videos de menos de 30 s no se cortan. Valor `ANTES_DE_TERMINAR` en `pantalla.html`.
- **Videos que no se dejan poner:** YouTube bloquea algunos fuera de su página (errores 100/101/150). La pantalla los salta sola.
- **Logo:** por defecto "P 84×88" abajo a la derecha. En la pestaña Logo se elige "P 84×88" o "Los Pares", la esquina, el color (Automático: blanco con orilla oscura, por defecto; Blanco; Negro para videos de fondo blanco, columna `amb_estado.logo_color`), el tamaño y la transparencia, o se sube otro. El de letra se ensancha solo para verse del mismo tamaño que la P.
- **Promos:** se suben desde la galería en la pestaña Promos (imágenes o videos mp4/webm/mov de hasta 50 MB; los videos salen completos, sin sonido, y la música sigue; lo ideal es horizontal 1920×1080). Por defecto salen a pantalla completa cada 4 minutos por 15 segundos. Las horizontales llenan la pantalla de orilla a orilla; las verticales se ven completas con fondo difuminado. "Ya" la saca al momento. Si el logo y la promo caen en la misma esquina, la promo se mueve.
- **Subtítulos:** la pantalla los apaga en cada video. Si siguen saliendo, se quita "Mostrar siempre los subtítulos" en youtube.com/account_playback en esa Chrome.
- **Volumen:** el del celular es solo el de YouTube; las bocinas siguen en la consola.

## Límites conocidos

- Los **Mix** automáticos de YouTube (listas que empiezan con RD) a veces no se dejan poner fuera de YouTube. Si en 12 s no arranca, el celular muestra "⚠ La lista no se pudo poner". La solución es guardar esas canciones en una lista normal.
- La letra **pegada en la imagen** (lyric videos) no se puede quitar.
- No hay buscador de canciones: se pega el link (no hay llave de la API de YouTube).
- No hay PIN en el control: quien tenga el link puede mover la pantalla.
- Los anuncios no salen porque la Chrome de la compu está dentro de YouTube con la cuenta Premium. Si salen, revisar esa sesión.

## Cómo hacerle cambios

1. Clonar Arpaco07/sistemas, editar `ambientacion/pantalla.html` o `ambientacion/index.html`, y subir a `main` (se publica solo).
2. La llave pública de Supabase y la url van al inicio del `<script>` de cada página (las mismas de `costeo.html`).
3. Después de cambiar la pantalla, Arturo tiene que recargarla (F5) en la compu. Los ajustes guardados en `amb_estado` llegan solos sin recargar.
4. Para cambios de tablas, darle a Arturo el SQL para pegar en el SQL Editor de Supabase.
