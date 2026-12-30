# Recursos gráficos y sonoros

Todo es original, está hecho con código y no depende de archivos externos, salvo las tipografías.

| Recurso | Archivo | Formato y lienzo | Notas para reemplazar |
|---|---|---|---|
| Personaje base | `cliente/src/arte/avatar.ts` | SVG 200 × 230, cabeza en (100, 104) | Función `avatarSvg(avatar, ánimo)`; debe devolver texto SVG |
| 11 estados de ánimo | mismo archivo | capas: ojos, cejas, boca, brazos, signo | neutral, pensando, escribiendo, confirmado, esperando, dormido, sorprendido, confundido, enojado, coincidencia, victoria |
| 12 colores | `compartido/avatares.ts` | hexadecimal | Sombras y luces se calculan solas |
| 6 ojos, 6 bocas | `avatar.ts` | ojos en (73, 112) y (127, 112); boca en (100, 145) | |
| 5 anteojos | `avatar.ts` | ancho útil 38 a 162 | |
| 13 accesorios de cabeza (gorras, peinados, corona…) | `avatar.ts` | borde inferior en y ≈ 60 a 84 | Pueden subir hasta y = -20 |
| 5 vellos faciales, 8 accesorios, 3 marcos, 3 fondos especiales | `avatar.ts` | mismo lienzo | |
| Logotipo | `cliente/src/arte/logo.ts` | SVG de trazos, unos 700 × 130 | Letras propias; la O contiene la onda animada |
| Ícono de la app | `cliente/public/icono.svg` | SVG 128 × 128 | Pendiente: PNG de 180, 192 y 512 px para la pantalla de inicio de iOS |
| 30 ilustraciones del modo Visual | `cliente/src/arte/ilustraciones.ts` | SVG 120 × 120, contorno #241D3F de 4 | Los nombres van en `compartido/ilustraciones.ts` |
| 12 glifos de modalidades | `cliente/src/componentes/Glifo.tsx` | SVG 48 × 48, un color | |
| Íconos de interfaz | `cliente/src/componentes/basicos.tsx` | SVG 24 × 24, trazo 2.4 | |
| Ondas | `cliente/src/componentes/Ondas.tsx` | Canvas, 5 formas | suave, doble, pulso, sierra, latido |
| Festejos | `cliente/src/componentes/Festejo.tsx` | Canvas, 4 tipos | confeti, estrellas, anillos, fuegos |
| Tarjetas para compartir | `cliente/src/tarjeta.ts` | PNG 1080 × 1920, 1350 y 1080 | Márgenes seguros de 230, 76 y 58 px |
| Tipografías | Fredoka y Nunito, variables | WOFF2 desde npm | Licencia SIL Open Font |
| Música y efectos | `cliente/src/sonido.ts` | Web Audio | Para usar archivos, reemplazá las funciones de `EFECTOS` |

Paleta: #15152B, #1D1D38, #292747, #FF739D, #63DFFF, #A98BFF, #FFD76B, #72F5BB, #FF925B, #F9F8FF, #B8B7D0.
