# Devil Race

Juego 3D de motocross con pilotos demonio, pensado para iPad (Safari). Hecho con Three.js; las motos, los pueblos, las texturas y el sonido se generan por código.

## Jugar en el iPad
1. En GitHub: *Settings → Pages → Deploy from a branch*, elige la rama y la carpeta `/ (root)`.
2. Abre la dirección que aparece en Safari y pulsa *Compartir → Añadir a pantalla de inicio*. Se abre a pantalla completa y funciona sin conexión.

En un ordenador: `npm start` y abre http://localhost:8000.

## Controles
| Acción | iPad | Teclado | Mando |
|---|---|---|---|
| Girar | Joystick ←→ | ← → / A D | Stick izq. |
| Echar el cuerpo atrás/adelante (mortales) | Joystick ↓ ↑ | K / I | Stick izq. |
| Gas / Freno | Botones | ↑ ↓ / W S | R2 / L2 |
| Furia (turbo) | Botón | Mayús | R1 |
| Truco en el aire | Botón | Espacio | Triángulo / Y |

## Código
- `js/tracks.js`: pueblos, trazados, saltos y relieve · `js/physics.js`: física y rivales
- `js/rider.js`: moto y demonio · `js/village.js`, `js/world.js`, `js/themes.js`: escenarios
- `js/catalog.js`: vestuario, motos, precios y niveles · `js/main.js`: carrera y menús

`npm test` simula todos los circuitos sin gráficos y comprueba que se pueden completar.

## Bagh-Chal
Otro juego, independiente del anterior: cabras contra tigres, en un solo archivo (`bagh-chal/index.html`) que se abre directamente en el navegador. La lógica está en `<script id="logica">`, separada de la interfaz; sus pruebas se ejecutan con `node --test test/bagh-chal.test.mjs`.
