# Fundación Construyendo Futuro · Web nueva (propuesta B)

Sitio institucional de la **Fundación Construyendo Futuro ONG** (Bogotá, desde 2009), hecho desde cero con HTML, CSS y JavaScript, sin dependencias y sin paso de build.

> **Estado: en revisión · versión 1.12 (28 de diciembre de 2026).** Es una propuesta de diseño para que la fundación la compare con su web actual corregida. Las páginas llevan `noindex` y `robots.txt` bloquea a los buscadores. Los recuadros naranja punteados son datos y fotos que la fundación todavía debe entregar.

Se puede ver en https://gaelserranoaven.github.io/Proyecto-FCF/

## A quién le habla
A la comunidad, a otras fundaciones, a entidades públicas y privadas, y a familiares. Las personas mayores que acompaña la fundación no llegan por la web: llegan directamente a las sedes. Por eso el sitio busca dos cosas: sensibilizar y dar confianza.

## Páginas
| Archivo | Contenido |
|---|---|
| `index.html` | Inicio: accesos según quién visita, quiénes somos, los dos programas, espacio para una historia, modelo de atención, cómo ayudar y sedes |
| `quienes-somos.html` | Historia de la fundación, equipo y datos legales |
| `programas.html` | Índice de los dos programas |
| `programa-jovenes.html` | Jóvenes con discapacidad cognitiva |
| `programa-personas-mayores.html` | Personas mayores en situación de calle: cómo llegan, día a día, centros de cuidado, equipo y registro del cuidado |
| `como-ayudar.html` | Alianzas, voluntariado, trabaja con nosotros y donaciones |
| `sedes.html` | Samper Mendoza y La Favorita, con enlace a Google Maps |
| `transparencia.html` | Informes de gestión y política de datos personales |
| `contacto.html` | Formulario de contacto |
| `trabaja-con-nosotros.html` | Formulario para enviar la hoja de vida |
| `donaciones.html` | Donaciones en dinero, en especie y en tiempo |
| `certificados.html` | Solicitud de certificados laborales en tres pasos: datos, código que llega al correo y certificado listo |
| `404.html` | Página que se muestra cuando una dirección no existe |

## Archivos
| Carpeta | Contenido |
|---|---|
| `assets/css/styles.css` | Todos los estilos. Los colores y medidas están como variables al inicio |
| `assets/js/main.js` | Menú, animación de entrada, formularios y donaciones |
| `assets/js/certificados.js` | Solicitud de certificados: valida los datos, pide el código, muestra la pista del correo registrado y el certificado. Habla con el flujo de n8n cuya dirección está en `data-api` |
| `assets/css/fondo-lava.css` y `assets/js/fondo-lava.js` | Fondo de lámpara de lava (todas las páginas) y entrada líquida del logo (solo la portada) |
| `assets/fonts/` | La fuente Sofia Sans, alojada en el propio sitio |
| `assets/img/` | Logo, íconos del navegador e imagen para compartir (`compartir.png`) |

El sitio no carga nada de otros servidores: ni fuentes, ni mapas, ni programas de seguimiento. La única excepción es la solicitud de certificados, que se comunica con `n8n.auraproject.com.co` para enviar el código y generar el PDF.

Los `.html` se generan con un script que no está en este repositorio. Si editas una página a mano, avisa para llevar el cambio al generador; de lo contrario se pierde en la siguiente versión.

## Ver el sitio en tu computador
Abre `index.html` en el navegador. Los enlaces son relativos, así que funciona en cualquier carpeta o subcarpeta.

Para publicarlo en GitHub Pages: Settings → Pages → rama `main`, carpeta `/ (root)`.

## Cómo funciona hoy cada parte
- **Fondo de lámpara de lava:** está en todas las páginas, detrás del contenido. El botón "Pausar fondo" (arriba a la derecha) lo detiene, y la pausa se recuerda al pasar de una página a otra. La lámpara sigue donde iba al cambiar de página. Antes de empezar mide el equipo y elige su resolución para ir fluido; si el equipo no puede, queda quieto. Para ver los cuadros por segundo reales: añadir `?fps=1` a la dirección.
- **Entrada de la portada:** al entrar aparece el logo, se derrite, los colores se funden en una espiral y caen para formar el fondo. Se ve una vez por visita y se puede saltar con el botón, con una tecla o desplazando. Quien pidió menos movimiento o más contraste en su equipo no ve la entrada. Si el navegador no puede dibujarla, o el archivo no carga, la página se ve igual, con el fondo crema. Para volver a verla: `index.html?intro=1`. Los ajustes (tiempos, colores, cuánto se funden, cuánto se aclara detrás del texto, fluidez) están al inicio de `assets/js/fondo-lava.js`.
- **Formularios de contacto y trabajo:** validan los datos y muestran el mensaje de "gracias", pero **no envían nada**. Se conectan pegando la dirección del webhook de n8n en el atributo `data-webhook` de cada `<form>`.
- **Certificados:** ya se conecta con n8n. Lo maneja `assets/js/certificados.js` (no `main.js`) y la dirección del flujo está en el atributo `data-api` de la tarjeta. Son tres pasos: la persona escribe documento, fecha de expedición y correo; recibe un código de 6 números; al confirmarlo, el PDF le llega al correo y lo puede abrir desde la página. La página nunca dice si un dato está mal: así nadie puede averiguar quién trabaja en la fundación. No guarda datos personales en el navegador. El código solo llega si el correo escrito es el que la persona tiene registrado en la fundación; quien no lo recuerde puede pulsar "No recuerdo qué correo di" en el paso del código y ver una pista (por ejemplo `aur•••••@gmail.com`), que llega lista del flujo (`fcf-cert2-pista`) y la página solo muestra. La página deja pedir 3 códigos por hora por cada correo; el flujo mantiene sus propios límites. El flujo bloquea 24 horas a quien hace 5 intentos con datos equivocados: la página lo advierte con dos avisos fijos y, desde la quinta solicitud con el mismo documento en una visita, con un aviso más. Los avisos son iguales para todos: nunca dicen cuántos intentos quedan ni que alguien está bloqueado, porque eso confirmaría que el documento existe. El correo registrado no se cambia desde la página: el recuadro de la pista pide escribir a la fundación.
- **Contacto:** hay que elegir un motivo y dejar un correo o un teléfono; con uno de los dos basta. El enlace `contacto.html?motivo=familiar` (o `ayudar`, `entidad`, `otro`) abre el formulario con ese motivo ya marcado. `?motivo=empleo` lleva a la página de trabajo.
- **Trabaja con nosotros:** formulario de un solo paso (nombre y celular; correo, área y hoja de vida opcionales). La hoja de vida puede ser PDF, Word o foto, hasta 5 MB. Como lleva un archivo, se envía como `multipart/form-data`, no como JSON. En celular aparece un botón fijo abajo cuando el formulario no está a la vista. Igual que los demás, **no envía nada** hasta pegar el webhook en `data-webhook`.
- **Donaciones:** todavía no hay pasarela de pagos. El botón "Quiero aportar" explica cómo hacerlo por transferencia y lleva a los datos de la cuenta.
- **Fotos:** todas son marcadores. Solo se publican fotos de personas con autorización firmada (Ley 1581 de 2012).
- **Datos pendientes:** hay 67 (25 fotos y 42 datos). Se encuentran buscando `class="pendiente"` en los `.html`.

## Antes de publicar de verdad
1. Quitar `<meta name="robots" content="noindex, nofollow">` de cada página y cambiar `robots.txt`.
2. Cambiar la dirección `https://gaelserranoaven.github.io/Proyecto-FCF/` por el dominio definitivo. Aparece en las etiquetas `og:url` y `og:image` de cada página y en los datos estructurados de `index.html`. Sin ese cambio, la imagen al compartir por WhatsApp seguirá apuntando a GitHub.
3. Reemplazar los datos y las fotos pendientes por los confirmados.
4. Conectar los formularios y definir la pasarela de pagos.

## Accesibilidad
Contraste mínimo de 4,5:1 en todo el texto, áreas táctiles de 44 px, foco visible, navegación completa con teclado, un solo título principal por página y texto que escala hasta el 200 %. Responde a `prefers-reduced-motion`, `prefers-contrast` y `forced-colors`. Al imprimir o guardar como PDF se ven todas las secciones.

## Versiones
| Versión | Fecha | Qué cambió |
|---|---|---|
| 1.12 | 28 dic 2026 | Certificados: avisos sobre los 5 intentos con datos equivocados y la espera de 24 horas, y texto con el correo de la fundación para quien ya no usa el correo registrado |
| 1.11 | 28 dic 2026 | Certificados: pista del correo registrado en el paso del código, textos que aclaran que el código solo llega al correo registrado y límite de 3 códigos por hora contado por correo |
| 1.10 | 26 dic 2026 | Solicitud de certificados en tres pasos con código al correo, conectada al flujo de n8n; se quitan nombre, sede y las menciones a la nómina |
| 1.9 | 26 dic 2026 | Al pasar de una página a otra el fondo ya no desaparece un instante: se dibuja antes del primer cuadro y la medida del equipo se hace una sola vez por visita |
| 1.8 | 26 dic 2026 | Página "Trabaja con nosotros" con formulario para enviar la hoja de vida; el botón oscuro del menú lleva allá y "Contacto" queda como enlace |
| 1.7 | 26 dic 2026 | Fondo de lámpara de lava en todas las páginas y animación más fluida |
| 1.6 | 26 dic 2026 | Entrada líquida y fondo de lámpara de lava en la portada |
| 1.5 | 25 nov 2026 | Revisión completa: la página de personas mayores le habla a la comunidad y a las familias; accesos según quién visita; página Quiénes somos; botón Donar en el menú; donaciones y contacto rehechos; fuente alojada en el sitio; página 404 |
| 1.4 | 24 nov 2026 | Se quitó "Administración y finanzas"; pestañas con flecha animada; galería de jóvenes centrada en celular |
| 1.3 | 22 nov 2026 | Datos de las sedes confirmados |
| 1.2 | 22 nov 2026 | Auditoría de accesibilidad |
