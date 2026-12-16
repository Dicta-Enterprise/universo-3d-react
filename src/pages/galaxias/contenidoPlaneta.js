// ============================================================================================
// TEXTOS, IMÁGENES Y ACCIONES DE LA PÁGINA INTERNA DE UN PLANETA (PlanetaInterior.jsx)
//
// Aquí se editan los mensajes. No hace falta tocar el componente.
//   - CONTENIDO_BASE: lo que usan TODOS los planetas que no tengan contenido propio (textos genéricos).
//   - CONTENIDO_PLANETAS: contenido propio de un planeta; solo hay que poner lo que cambia (el resto se hereda de CONTENIDO_BASE).
//     La clave es el último tramo de la URL del planeta (planetUrl en data.js): '/ninos/peligros_digitales/planeta_2' -> 'planeta_2'.
//   - En cualquier texto, {planeta} se reemplaza por el nombre del planeta ("Vítreo") y {riesgo} por el nombre del riesgo ("Grooming", de data.js).
//   - RECURSOS: rutas de las imágenes de Frutia. Si el archivo no existe, la página muestra un recuadro con el nombre esperado;
//     al copiar el archivo en esa ruta aparece solo.
//   - Las ilustraciones de la historia se buscan en public/assets/planeta-interior/<clave del planeta>/<archivo>
//     (por ejemplo public/assets/planeta-interior/planeta_2/historia-1.png).
//
// Todos los textos actuales son REFERENCIALES.
// ============================================================================================

// Imágenes de botones (carpeta public/assets/): Boton_flecha.png (flecha < ; se gira para ↑ ↓) y Boton-Proteger.png (el botón "QUIERO PROTEGERME AHORA", con su texto dentro de la imagen)
export const RECURSOS = {
    frutiaAvatar: '/assets/planeta-interior/frutia-avatar.png',         // cara de Frutia (el marco verde lo pone el CSS)
    frutiaAsomada: '/assets/planeta-interior/frutia-asomada.png',       // Frutia saludando, asomada sobre una caja azul
    frutiaFlotando: '/assets/planeta-interior/frutia-flotando.png',     // astronauta flotando junto a los globos de la historia
    frutiaCaminando: '/assets/planeta-interior/frutia-caminando.png',   // astronauta caminando sobre el planeta (fase 3, mientras salen los globos)
    frutiaSaludando: '/assets/planeta-interior/frutia-saludando.png',   // astronauta parada saludando (fase 3, cuando salieron todos los globos)
    satelite: '/assets/planeta-interior/satelite.png',                  // decoración de la fase 3 (izquierda)
    asteroide: '/assets/planeta-interior/asteroide.png',                // decoración de la fase 3 (derecha)
    botonFlecha: '/assets/Boton_flecha.png',                            // botón de flecha (apunta a la izquierda; el CSS lo gira)
    botonProteger: '/assets/Boton-Proteger.png',                        // botón del llamado a la acción
    estrella: '/assets/estrella.png',                                   // estrella de las tarjetas de la fase 5 (la del proyecto; el número lo pone el CSS)
    frutiaCapa: '/assets/planeta-interior/frutia-capa.png',             // astronauta con capa (fase 5)
    bandera: '/assets/planeta-interior/bandera.png',                    // bandera del final del camino (fase 4)
};

// ---- Llamado a la acción: botón "QUIERO PROTEGERME AHORA" (fase 4; también se usará en la fase 7) ----
// Lleva a la landing page hecha por otra persona. Hay que elegir UNA forma:
//   modo: 'redirigir' -> el botón lleva a `url` (en la misma pestaña, o en una nueva si nuevaPestana es true)
//   modo: 'popup'     -> el botón abre una ventana emergente con la landing dentro (iframe de `url`)
//   modo: 'ninguno'   -> el botón no hace nada (mientras no esté lista la landing)
export const LLAMADO_A_ACCION = {
    modo: 'ninguno',
    url: '',                // ← aquí va la dirección de la landing cuando esté lista
    nuevaPestana: false,    // solo para modo 'redirigir'
};

// ---- Contenido genérico (cualquier planeta sin contenido propio) ----
export const CONTENIDO_BASE = {
    // Fase 1: entrada (Figma "iPhone 14 & 15 Pro - 8")
    entrada: {
        bienvenida: '¡Bienvenido al planeta {planeta} ---- ! Debes tener cuidado, aquí no todo es lo que parece.',
        caja: 'Soy Frutia, y vengo a acompañarte y recordarte que este planeta ha sido atacado por un peligro. Sigue leyendo y descubrirás cual es.',
        desliza: 'Desliza para seguir ↓',
    },
    // Fase 2: historia (Figma frames 21, 20, 23, 22, 25). Bloques en orden, de arriba abajo:
    //   { tipo: 'etiqueta', texto }                                     texto verde que abre un tramo de la historia
    //   { tipo: 'globo', texto, lado: 'izq' | 'der', frutia: 'izq' | 'der' }   globo de diálogo; `frutia` (opcional) pone al astronauta a ese lado
    //   { tipo: 'ilustracion', archivo, descripcion }                  imagen enmarcada; `descripcion` solo se ve mientras falta la imagen
    historia: {
        bloques: [
            { tipo: 'globo', texto: 'Aquí va la historia del planeta {planeta}.', lado: 'izq', frutia: 'der' },
        ],
        cierre: 'Aquí va el mensaje que explica cuál es el peligro de este planeta.',
    },
    // Fase 3: "El curso te dará" (Figma frames 35, 44, 45, 46, 47, 48). Los globos salen de a uno al hacer scroll.
    //   - El ORDEN DE LA LISTA es la posición en pantalla, de arriba hacia abajo (la de cada lugar está en PlanetaInterior.css:
    //     .pi-curso-globo--1 ... --5; si hay más de 5, hay que añadir su posición allí).
    //   - `orden` (opcional) es el paso en que sale cada globo (1 = el primero en salir). Según el Figma salen de abajo hacia arriba.
    //     Un globo escrito solo como texto sale en el paso que le corresponde por su lugar en la lista (1.º, 2.º...).
    //   Ejemplo: { texto: 'Saber en qué momento estás en peligro', orden: 1 }
    // Fase 4: llamado a la acción (Figma frame 51). Lo que hace el botón se configura arriba, en LLAMADO_A_ACCION.
    llamado: {
        texto: 'Son 6 módulos en 20 minutos. Donde cada módulo es una misión espacial y cada misión te hace más fuerte. ¡Haz click para protegerte ahora!',
        boton: 'QUIERO PROTEGERME AHORA',
    },
    // Fase 5: "Pero no es todo" + las estrellas (Figma frames 12, 26, 30, 31, 32 y 39). Frutia salta de estrella en estrella con las flechas (o con el scroll).
    //   tarjetas: una por estrella, en orden. `imagen` se busca en public/assets/planeta-interior/<clave del planeta>/<archivo>; `descripcion` solo se ve mientras falta la imagen.
    estrellas: {
        titulo: 'PERO NO ES TODO',
        subtitulo: 'al final del curso serás',
        ayuda: 'Usa los botones para que Frutia avance y descubrirlo ↓',
        tarjetas: [
            { titulo: 'Aquí va lo primero que logrará la persona', texto: 'Aquí va su descripción', archivo: 'estrella-1.png', descripcion: 'Imagen por definir' },
        ],
        final: '¡SIGAMOOOS!',
    },
    // Fase 7: cierre (Figma frame 42). `ofertas` es una lista de viñetas; el botón es el mismo del llamado a la acción (LLAMADO_A_ACCION).
    // El carrusel de planetas muestra los OTROS planetas de la misma galaxia (salen de data.js).
    cierre: {
        pizza: 'Por menos de lo que cuesta una pizza, aprenderás a protegerte para toda la vida.',
        viaje: 'Tu viaje apenas comienza ¿Listo para seguir explorando?',
        ofertas: ['Oferta por tiempo limitado', 'Funciona en celular, tablet y computador'],
        titulo: '¡Excelente!',
        texto: 'Has completado este recorrido. Pero el universo digital es enorme. ¿Quieres conocer más peligros?',
    },
    // Fase 6: el cohete (Figma frames 39, 14 y 29): da vueltas solo alrededor del planeta y pide un último scroll para terminar
    viaje: {
        desliza: 'Desliza para terminar ↓',
    },
    curso: {
        intro: 'Cuando esto pasó, yo no tenía herramientas para protegerme, pero tú sí puedes tenerlas.',
        titulo: 'Por eso el curso de {riesgo} te dará:',
        globos: [
            'Aquí va lo primero que aprenderá la persona con este curso.',
        ],
    },
};

// ---- Contenido propio de cada planeta ----
export const CONTENIDO_PLANETAS = {
    // Planeta Vítreo (Peligros Digitales - Grooming)
    planeta_2: {
        historia: {
            bloques: [
                { tipo: 'globo', texto: 'Primero, tengo que contarte algo', lado: 'izq', frutia: 'der' },
                { tipo: 'etiqueta', texto: 'Todo empezó como un juego...' },
                { tipo: 'globo', texto: 'Hace un tiempo viví algo que me dolió mucho. Pero hoy quiero contártelo, porque tú mereces estar seguro.', lado: 'izq' },
                { tipo: 'globo', texto: 'Conocí a un chico por una red social.', lado: 'izq', frutia: 'izq' },
                { tipo: 'globo', texto: 'Me hablaba bonito. Me preguntaba: “¿cómo estás? ¿qué haces? ¿que te gusta?”', lado: 'der' },
                { tipo: 'ilustracion', archivo: 'historia-1.png', descripcion: 'Frutia en su cuarto, sonriendo con una tablet' },

                { tipo: 'etiqueta', texto: 'Pero las cosas empezaron a cambiar...' },
                { tipo: 'globo', texto: '“Un día me pidió que le contara sobre mi familia. Que le mandara videos y fotos casuales: cuando estaba en el colegio, estudiando en casa, haciendo cosas privadas...', lado: 'izq', frutia: 'der' },
                { tipo: 'globo', texto: 'Fue muy extraño', lado: 'izq' },
                { tipo: 'globo', texto: 'Y luego de la nada, solo desapareció por un tiempo', lado: 'der' },
                { tipo: 'ilustracion', archivo: 'historia-2.png', descripcion: 'Frutia asustada mirando su tablet' },
                { tipo: 'globo', texto: 'Estaba desesperada buscándolo por la red... hasta que apareció otra vez.', lado: 'der', frutia: 'izq' },
                { tipo: 'globo', texto: 'Me dijo que quería contarme algo, pero que nadie lo debía saber. Yo le prometí guardarlo.', lado: 'der' },
                { tipo: 'globo', texto: 'Me confesó que no tenía 12 años, sino 19. Y yo le dije que no importaba, que me gustaría conocerlo', lado: 'izq' },
                { tipo: 'globo', texto: 'Porque eramos amigos', lado: 'izq', frutia: 'der' },
                { tipo: 'globo', texto: 'Entonces me pidió mi dirección y me dijo que vendría a mi casa', lado: 'izq' },
                { tipo: 'ilustracion', archivo: 'historia-3.png', descripcion: 'Frutia abrazando su tablet, con miedo' },

                { tipo: 'etiqueta', texto: 'Ese día...' },
                { tipo: 'globo', texto: 'Pero ese día me enfermé y le escribí que no podíamos vernos', lado: 'der', frutia: 'izq' },
                { tipo: 'globo', texto: 'Se puso furioso. Me amenazó: “Si no nos encontramos, voy a publicar todas nuestras conversaciones, videos e imágenes a tus padres”', lado: 'der' },
                { tipo: 'globo', texto: 'Desde ese día, he tenido mucho miedo y toda mi vida cambió', lado: 'izq' },
                { tipo: 'ilustracion', archivo: 'historia-4.png', descripcion: 'Frutia abrazada a sus rodillas en su cuarto, con la tablet apagada en el suelo' },
            ],
            cierre: 'Así es, el peligro se llama grooming y ocurre cuando una persona adulta a través de internet se gana la confianza de niños como nosotros, pero con malas intenciones.',
        },
        estrellas: {
            tarjetas: [
                { titulo: 'Un detector de peligros', texto: 'Sabrás cuándo alguien no es de fiar', archivo: 'estrella-1.png', descripcion: 'Imagen por definir (en el Figma está vacía)' },
                { titulo: 'Un experto en identidades', texto: 'Distinguirás humanos de bots', archivo: 'estrella-2.png', descripcion: 'Frutia mirando una tablet con mensajes de usuarios' },
                { titulo: 'Un estratega digital', texto: 'Tendrás herramientas psicológicas y técnicas', archivo: 'estrella-3.png', descripcion: 'Frutia en una sala con globos: privacidad, datos personales, mensajes sospechosos, bloquear y denunciar, pedir ayuda' },
                { titulo: 'Un héroe de tu propia historia', texto: 'No serás víctima, serás protagonista', archivo: 'estrella-4.png', descripcion: 'Frutia celebrando con un oso azul de pelo blanco' },
            ],
        },
        curso: {
            globos: [
                { texto: 'Saber qué buscan los acosadores sexuales', orden: 4 },
                { texto: 'Herramientas digitales y psicológicas para protegerte', orden: 3 },
                { texto: 'Identificar si es una persona real o un bot', orden: 2 },
                { texto: 'Saber en qué momento estás en peligro', orden: 1 },
                { texto: 'Conocer cómo actúan los acosadores', orden: 5 },
            ],
        },
    },
};

// Reemplaza {planeta} y {riesgo} en textos, listas y objetos anidados
const aplicar = (valor, nombre, riesgo) => {
    if (typeof valor === 'string') return valor.replace(/\{planeta\}/g, nombre).replace(/\{riesgo\}/g, riesgo);
    if (Array.isArray(valor)) return valor.map((v) => aplicar(v, nombre, riesgo));
    if (valor && typeof valor === 'object') {
        const copia = {};
        Object.keys(valor).forEach((k) => { copia[k] = aplicar(valor[k], nombre, riesgo); });
        return copia;
    }
    return valor;
};

// Devuelve el contenido del planeta ya mezclado con la base y con {planeta} y {riesgo} reemplazados
export const obtenerContenido = (clavePlaneta, nombre, riesgo = '') => {
    const propio = CONTENIDO_PLANETAS[clavePlaneta] || {};
    const resultado = {};
    Object.keys(CONTENIDO_BASE).forEach((fase) => {
        resultado[fase] = {};
        Object.keys(CONTENIDO_BASE[fase]).forEach((campo) => {
            const valor = (propio[fase] && propio[fase][campo] !== undefined) ? propio[fase][campo] : CONTENIDO_BASE[fase][campo];
            resultado[fase][campo] = aplicar(valor, nombre, riesgo);
        });
    });
    return resultado;
};