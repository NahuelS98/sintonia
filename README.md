# SINTONÍA

**¿Están en la misma frecuencia?** Juego de asociación mental para 2 a 12 personas. Cada una juega desde su celular, sin instalar nada ni registrarse.

## Arrancar

Hace falta [Node.js](https://nodejs.org) 22.13 o más nuevo. No hay que instalar base de datos ni servicios de pago.

```bash
npm install
npm run build
npm start
```

Abrí `http://localhost:3000`. La consola también muestra la dirección para los celulares de la misma red.

### Para desarrollar

```bash
npm run dev            # servidor (3000) y cliente (5173) juntos, con recarga automática
npm run dev:servidor   # sólo el servidor
npm run dev:cliente    # sólo el cliente
```

En desarrollo se entra por `http://localhost:5173`.

## Probar dos jugadores en la misma computadora

1. Abrí `http://localhost:3000` y creá una partida.
2. Abrí `http://localhost:3000/?jugador=2` en otra pestaña y entrá con el código.

`?jugador=2` usa un perfil aparte. También sirve una ventana de incógnito u otro navegador. Con `?jugador=3`, `4`, etc. sumás más.

## Jugar con dos celulares en la misma red wifi

1. Corré `npm run build` y `npm start` en la computadora.
2. Creá la partida desde la computadora y tocá **Invitar**: el QR ya usa la dirección de la red local. O escribí en los celulares la dirección «red local» de la consola.
3. Si no abre, permití conexiones entrantes a Node en el cortafuegos (en macOS: Ajustes del Sistema, Red, Firewall). Algunas redes de invitados bloquean la conexión entre dispositivos.

En `http://` sin candado los navegadores desactivan compartir, vibrar o mantener la pantalla encendida en algunos casos. Publicado con `https://` funcionan donde el dispositivo los admite.

## Publicar en internet

### Supabase y GitHub Pages (la versión en uso)

La página está en GitHub Pages (rama `gh-pages`) y las salas en Supabase, sin servidor propio. Usa el mismo motor: `servidor/nube.ts` guarda los eventos de cada sala y los vuelve a recorrer en cada pedido.

1. `supabase/migrations/001_inicio.sql` crea las tablas.
2. `npm run nube` arma `supabase/juego.js`, el código de la función `juego` (se publica sin verificación de JWT: cada jugador se identifica con su llave).
3. `.env.supabase` tiene la dirección y la clave pública del proyecto.
4. `npm run build:web` arma la página en `dist-web/`, que se sube a la rama `gh-pages`.

Los proyectos gratuitos de Supabase se pausan tras varios días sin uso y se reactivan desde su panel.

### Con un servidor propio

Hace falta un servicio que mantenga un proceso de Node corriendo y admita WebSockets. Un alojamiento de páginas estáticas no alcanza.

- **Render**: subí el proyecto a GitHub, creá un *Blueprint* y elegí el repositorio; `render.yaml` ya trae la configuración. En planes gratuitos el servicio suele dormirse sin uso y el disco no es permanente, así que las estadísticas se pueden perder. Revisá las condiciones vigentes.
- **Docker** (Fly.io, Railway, un VPS): `docker build -t sintonia . && docker run -p 3000:3000 -v sintonia:/datos sintonia`
- **VPS sin Docker**: los tres comandos de arriba detrás de Caddy o nginx con HTTPS y WebSockets habilitados.

Corré **una sola instancia**: las salas viven en la memoria del proceso. Si se reinicia, las partidas en curso se cortan; las estadísticas quedan en la base.

| Variable | Para qué | Por defecto |
|---|---|---|
| `PORT` | Puerto | `3000` |
| `BASE_DATOS` | Archivo SQLite, o `:memoria:` | `datos/sintonia.db` |
| `ZONA_HORARIA` | Cuándo cambia el desafío diario | `America/Montevideo` |

## Cambiar el contenido

**Sumar palabras, pares o preguntas.** Editá los archivos de `datos/fuente/` y corré `npm run banco`. El comando genera los JSON, ignora repetidos (también pares invertidos) y avisa los errores. Reiniciá el servidor.

```
[comidas]
facil: queso + pan, café + medialuna
dificil: menta + luna
```

Para sacar un elemento sin borrarlo, poné `"activo": false` en el JSON; la próxima vez que corras `npm run banco` se regenera, así que para algo definitivo borralo de la fuente. Las palabras sin plural van en `sin_plural.txt`.

**Crear una categoría.** Agregá su clave y nombre en `CATEGORIAS` (`compartido/modos.ts`) y una sección `[clave]` en `palabras.txt` y `pares.txt`, con al menos dos palabras por dificultad.

**Incorporar una modalidad.**
1. Sumá su identificador a `ModoId` en `compartido/tipos.ts`.
2. Agregá su ficha (límites, valores iniciales, ajustes, textos) en `compartido/modos.ts`.
3. Creá `servidor/modos/tu-modo.ts` con sus reglas y registralo en `servidor/modos/indice.ts`.
4. Dibujale un ícono en `cliente/src/componentes/Glifo.tsx`.

TypeScript marca lo que falte. El motor ya resuelve salas, relojes, revelación, historial y reconexión.

**Reemplazar gráficos.** Todo es SVG generado por código en `cliente/src/arte/`. Las especificaciones están en `ASSET_MANIFEST.md`.

**Personalizar personajes.** Las opciones y cómo se desbloquean están en `compartido/avatares.ts`; los dibujos, en `cliente/src/arte/avatar.ts`. Una opción nueva necesita las dos cosas y aparece sola en el editor.

**Conjuntos propios (CSV).** Columnas `tipo,texto_a,texto_b,categoria`; tipo es `par`, `palabra`, `pregunta` o `prohibida`. Hay uno listo en `ejemplo-conjunto.csv`. Se importan desde Crear partida, Personalizado.

## Pruebas

```bash
npm test                          # reglas, motor y partidas por red
npm run tipos                     # control de tipos
npx playwright install chromium   # una sola vez
npm run test:navegador            # sesiones reales de navegador
```

## Estructura

```
compartido/   reglas de texto, tipos, fichas de modos, catálogo de avatares
servidor/     salas, motor (partida.ts), puntaje, relojes, estadísticas, modos/
cliente/src/  pantallas/, componentes/, arte/, sonido, tarjetas para compartir
datos/        fuente/ (editable) y JSON generados
pruebas/      unitarias, por red y navegador/
```

El diseño del juego está en `GAME_DESIGN.md` y lo hecho y pendiente en `ROADMAP.md`.
