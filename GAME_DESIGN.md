# Diseño de juego

## La idea
Dos palabras en pantalla. Cada persona escribe, sin hablar, una tercera que las una. La gracia es pensar *exactamente* lo mismo, por eso no hay sinónimos ni inteligencia artificial decidiendo.

## Dos mecánicas para doce modalidades
- **Cadena**: si no coinciden, lo que escribieron pasa a ser el próximo par.
- **Puntos**: par nuevo en cada ronda; 100 puntos por cada otra persona con tu misma respuesta.

| Modalidad | Jugadores | Mecánica | Termina |
|---|---|---|---|
| Clásico | 2 | Cadena | Al completar los desafíos |
| Fiesta | 3 a 12 | Puntos (palabras o preguntas) | Por rondas |
| Todos en sintonía | 3 a 12 | Cadena, deben coincidir todos | Por desafíos |
| Parejas | 4 a 12, par | Cadena por pareja, en paralelo | Por desafíos |
| Contrarreloj | 2 a 12 | Cadena de a dos o en equipo; puntos de a tres o más | Por tiempo |
| Presión | 2 a 12 | Cadena en equipo; puntos en competencia | Sin vidas, o queda uno |
| Pareja | 2 | Misma pregunta, con equivalencia aceptada por ambos | Por preguntas |
| Categorías, Visual, Personalizado | 2 a 12 | Como Contrarreloj, sin reloj total | Por rondas |
| Supervivencia | 2 a 12 | Cadena, 5 intentos, vidas compartidas | Sin vidas |
| Desafío diario | 2 a 12 | Cadena, 5 pares fijos por fecha | Al completar los cinco |

## Puntajes
Parejas: 500, 400, 300, 200, 100 y 50 desde el sexto intento; empate por tiempo de escritura. Contrarreloj en cadena: 300, 200, 150, 100. Fiesta desempata por rondas con coincidencia, después por mayor grupo, y si sigue igual la victoria es compartida.

## Decisiones donde el pedido dejaba lugar
- **«Sin límite de intentos» y «hasta coincidir»** son lo mismo, así que hay una sola opción.
- **Pasar de desafío**: desde el tercer intento, si todos los conectados votan, saltan a otro par. Evita que un desafío sin límite trabe la partida.
- **Presión con mínimo de 3 s**: la escala sigue 5, 4, 3.
- **Desafío diario**: se juega con otra persona, porque sin otra mente no hay coincidencia. Tiene un tope de 10 intentos por desafío.
- **Categorías** permite varias palabras por defecto: «Estados Unidos» o «Harry Potter» serían imposibles de otro modo.
- **Plurales** (modo flexible): el diccionario se generó con las reglas regulares del español sobre las palabras del banco, con excepciones listadas a mano.
- **Sincronización final**: de a dos y en Parejas, rondas coincidentes sobre rondas jugadas; en grupo, promedio de cada ronda.
- **Racha y coincidencias del perfil**: un desafío resuelto (cadena) o una ronda en la que alguien coincidió con vos (puntos).
- **Perder la conexión no cuesta vidas** durante el minuto de reserva.
- **Al desconectarse alguien en Parejas** de forma definitiva, su compañero queda mirando.
- **WAITING** es un estado de cada persona (ya confirmó), no de toda la sala.

## Máquina de estados
`LOBBY → COUNTDOWN → PRESENTING → ANSWERING (WAITING) → REVEALING → ROUND_RESULTS → NEXT_ROUND → … → GAME_FINISHED`

El servidor manda. A cada persona le llega sólo lo que puede ver: antes de `REVEALING`, de los demás sólo sabe quién piensa, escribe o confirmó. Los relojes son horas de cierre absolutas del servidor y cada cliente corrige su diferencia.

## Progresión
20 puntos por partida, 10 por coincidencia, 15 si es al primer intento, 30 por ganar. Ocho niveles y trece logros desbloquean accesorios, ondas, marcos, fondos y festejos. No hay compras.

## Tono visual
Noche azul, cerebros con volumen y ondas de color. Las dos palabras son siempre lo más grande de la pantalla. Rosa y celeste son «vos y yo»; amarillo es logro. Además del color, cada jugador se distingue por nombre, estado escrito y un número si hay nombres iguales.
