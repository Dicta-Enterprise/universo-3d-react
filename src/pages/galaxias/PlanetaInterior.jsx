import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useNavigate } from 'react-router-dom';
import datagalaxia from '../data';                       // src/pages/data.js
import ControlesSuperiores from '../../components/ControlesSuperiores';
import BotonImagen from '../../components/BotonImagen';
import { LLAMADO_A_ACCION, RECURSOS, obtenerContenido } from './contenidoPlaneta';
import './PlanetaInterior.css';

// ============================================================================================
// PÁGINA INTERNA DE UN PLANETA: una sola plantilla para todos los planetas. Es una secuencia vertical que se recorre
// con el scroll (Figma "iPhone 14 & 15 Pro - 8" en adelante). Lo que cambia entre planetas (nombre, textura, textos)
// sale de data.js y de contenidoPlaneta.js.
//
// Uso (en App.jsx):
//   <Route path="/ninos/peligros_digitales/planeta_2" element={<PlanetaInterior etapa="ninos" galaxia="peligros_digitales" planeta="planeta_2" />} />
//
// FASES (se van agregando una a una):
//   1. Entrada ............ HECHA (título, planeta 3D con el cohete en órbita, Frutia y caja de bienvenida)
//   2. Historia ........... HECHA          5. Camino de estrellas ... HECHA    
//   3. "El curso te dará" . HECHA          6. Cohete ................ HECHA    
//   4. Llamado a la acción  HECHA           7. Cierre ................ HECHA    
// ============================================================================================

const FASES_PENDIENTES = [
];

const aSlug = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '_');
// Convierte el texto de data.js ("Clave: valor\n...") en un objeto
const leerFicha = (texto) => {
    const ficha = {};
    String(texto || '').split('\n').forEach((linea) => {
        const i = linea.indexOf(':');
        if (i > 0) ficha[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
    });
    return ficha;
};
// "Planeta VÍTREO" -> "Vítreo"
const nombreCorto = (nombre) => {
    const resto = nombre.replace(/^planeta\s+/i, '').toLowerCase();
    return `${resto.charAt(0).toUpperCase()}${resto.slice(1)}`;
};

// Imagen que, si todavía no existe el archivo, se muestra como un recuadro con el nombre esperado (y, si hay, una nota de qué va ahí)
function Recurso({ src, alt = '', className = '', nota }) {
    const [falta, setFalta] = useState(false);
    if (falta) {
        return (
            <div className={`${className} pi-marcador`} role="img" aria-label={alt || 'Imagen pendiente'}>
                <span>
                    {nota && <b>{nota}</b>}
                    {src.split('planeta-interior/')[1] || src.split('/').pop()}
                </span>
            </div>
        );
    }
    return <img className={className} src={src} alt={alt} draggable={false} onError={() => setFalta(true)} />;
}

// Aparece con un fundido suave cuando entra en pantalla al hacer scroll (sin animación si la persona pidió reducir el movimiento: ver CSS)
function Aparece({ className = '', children }) {
    const ref = useRef(null);
    const [visto, setVisto] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || visto) return undefined;
        if (!('IntersectionObserver' in window)) { setVisto(true); return undefined; }
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.15 });
        io.observe(el);
        return () => io.disconnect();
    }, [visto]);
    return <div ref={ref} className={`pi-aparece ${visto ? 'pi-aparece--visto' : ''} ${className}`}>{children}</div>;
}

// ---- Escena 3D de fondo (un solo canvas fijo detrás de todo el contenido) --------------------------------------
// Dibuja: el fondo largo (se desliza con el scroll), el planeta (sigue a su recuadro .pi-planeta mientras se hace scroll)
// y el cohete 3D que da vueltas al planeta (y se va cuando empieza el scroll hacia los diálogos). Todo lo demás (textos, botones, Frutia) es HTML encima.
const RUTA_FONDO = '/assets/fondo-md-extend.png';                  // el mismo fondo largo de ThreeScene.jsx
const FONDO_ASPECTO = 5692 / 25732;                                // ancho / alto reales del PNG
// El PNG solo trae dos tonos y sus olas se ven muy sutiles: se reasignan a otros con más separación (igual que en ThreeScene.jsx)
const FONDO_PNG_OSCURO = [32, 40, 103];
const FONDO_PNG_CLARO = [40, 49, 116];
const FONDO_NUEVO_OSCURO = [27, 35, 98];                           // #1b2362 (Figma)
const FONDO_NUEVO_CLARO = [46, 55, 126];

const RUTA_MODELO_COHETE = '/assets/cohete/Cohete-AlasRojas.glb';  // el mismo modelo de ThreeScene.jsx y llegadaCohete.js
const NODO_LLAMA = 'Rocket_Flame';
const ILUMINACION_COHETE = { BRILLO: 1.8, EMISIVO: 0.3 };          // igual que en llegadaCohete.js
// Órbita del cohete alrededor del planeta (medidas relativas al radio del planeta). Da vueltas mientras el planeta está solo en pantalla;
// cuando la persona empieza a hacer scroll hacia los diálogos, el cohete sigue recto en la dirección que llevaba, acelera y se va de la pantalla.
// Si se vuelve al inicio, reinicia: entra volando desde fuera de la pantalla (el movimiento de salida a la inversa) y se une a la órbita.
// Al abrir la página también entra así, en vez de aparecer de golpe.
const ORBITA = {
    RADIO: 1.32,            // distancia al centro del planeta (1 = su superficie)
    ALTO_COHETE: 0.30,      // alto del cohete = 30% del diámetro del planeta
    INCLINACION: 40,        // grados que se inclina la órbita (0 = de canto, 90 = de frente); así pasa por delante y por detrás del planeta
    GIRO: -20,              // grados que se gira la órbita sobre la pantalla
    VELOCIDAD: 0.7,         // radianes por segundo (0.7 = una vuelta cada ~9 s)
};
const SALIDA = {
    UMBRAL: 0.05,           // avance de la historia (0 a 1) a partir del cual el cohete se va (≈ cuando asoma el primer diálogo)
    ACELERACION: 3,         // cuánto acelera al irse (1 = velocidad constante; mayor = más rápido). Al volver, entra con el mismo movimiento a la inversa
};
const GRADOS = Math.PI / 180;

// El planeta de fondo durante la historia: se queda en el centro, detrás de los diálogos (como en el Figma "iPhone 14 & 15 Pro - 21"),
// algo más oscuro para no competir con ellos. Hacia el final de la historia empieza a BAJAR junto con el scroll, hasta quedar en la
// esquina inferior derecha (se ve solo ~1/4 de él, Figma "iPhone 14 & 15 Pro - 35"); ahí recupera su color y el título se desvanece.
const PLANETA_FONDO = {
    BRILLO: 0.38,       // 1 = color normal; menor = más oscuro (durante la historia)
    INICIO_BAJADA: 0.55,// en qué punto de la historia (0 a 1) empieza a bajar hacia la esquina
    RADIO_RINCON: 0.62, // radio del planeta en la esquina, como fracción del ancho de la columna (centro en la esquina inferior derecha)
};
// Fases 3 y 4 · GUION DEL SCROLL dentro de la sección #curso. Los valores están en alturas de pantalla de scroll (1 = 100dvh) contadas desde que
// el escenario queda fijo. La escena (título, planeta, satélite, asteroide) queda quieta y solo se mueven la astronauta y los globos; al terminar
// los diálogos "se meten hacia adentro", el planeta crece hasta el horizonte, sale el globo del llamado a la acción y se dibuja el camino.
//   DIALOGOS: del primer globo hasta que salieron todos y la astronauta saluda (los globos se reparten en ese tramo)
//   RETRAER:  los elementos de la fase 3 se achican y desaparecen    PLANETA: el planeta crece al horizonte grande de la fase 4
//   CTA:      aparece el globo con el botón                          CAMINO:  se va dibujando el camino hasta la bandera
// Fase 5 (frames 12, 26, 30, 31, 32 y 39): el globo del llamado se va y sale "PERO NO ES TODO"; luego cada estrella ocupa un tramo de scroll y Frutia salta
//   a la siguiente (con el scroll o con las flechas, que simplemente llevan el scroll al tramo siguiente); al final, "¡SIGAMOOOS!" con las estrellas ganadas.
//   FASE5: el globo del llamado se va y sale "PERO NO ES TODO"   PASO0: a dónde lleva la flecha ↓ para ver ese título completo
//   PASO_INICIO: salta a la 1.ª estrella   PASO_LARGO: scroll que ocupa cada estrella
//   El total de la sección depende de cuántas estrellas haya (totalCurso); al terminar, el resto de la secuencia sigue subiendo.
const CURSO = {
    DIALOGOS: [0.1, 2.1],
    RETRAER: [2.3, 2.7],
    PLANETA: [2.5, 3.0],
    CTA: [2.75, 2.95],
    CAMINO: [2.95, 3.75],
    FASE5: 3.95,
    PASO0: 4.2,
    PASO_INICIO: 4.4,
    PASO_LARGO: 0.7,
};
// Fase 6 (frames 39, 14 y 29): empieza al terminar el paso final de las estrellas. Los valores se cuentan desde ese punto, en alturas de pantalla de scroll.
// El cohete es UN solo modelo: el que está parado junto a la bandera. En el paso final (¡SIGAMOOOS!) despega y se queda volando en su sitio, entre el título y el planeta.
//   GIRO:    el cohete da la vuelta (nariz hacia abajo)     PAN: la "cámara" baja: el planeta sube hasta mostrar su borde inferior y el cohete cruza su cara
//   BAJA:    el cohete baja al espacio y se acerca a su órbita                  ENCOGER: el planeta se hace pequeño y queda en el centro
//   ORBITA:  desde aquí el cohete da vueltas SOLO (por tiempo, no por scroll) y sale "Desliza para terminar ↓"
//   MUNDO:   lo de la fase 5 se desvanece                                       FIN: scroll total de la fase 6
// El cierre (fase 7) entra por debajo SOLAPADO con el final de esta sección (margin-top negativo de .pi-cierre en el CSS, 0.6 pantallas): cuando su borde superior sube de
// CIERRE_DISPARO (fracción del alto de pantalla), el cohete deja su órbita y, en un mismo movimiento continuo, baja a posarse arriba del cierre y se va con él.
const CURSO6 = { GIRO: [0, 0.5], PAN: [0.3, 1.5], BAJA: [1.5, 2.7], ENCOGER: [1.7, 2.7], ORBITA: 2.7, MUNDO: [0, 0.6], FIN: 3.95 };
const CIERRE_DISPARO = 0.85;
const inicio6 = (nTarjetas) => CURSO.PASO_INICIO + (nTarjetas + 1) * CURSO.PASO_LARGO;
const totalCurso = (nTarjetas) => inicio6(nTarjetas) + CURSO6.FIN;
const tramo = (s, [a, b]) => Math.min(Math.max((s - a) / (b - a), 0), 1);
const suave = (t) => t * t * (3 - 2 * t);
// Avance de la fase 6 a partir del scroll dentro de ella (r6). El canvas lo usa suavizado para que las animaciones no se sientan "a saltos" con la rueda del mouse.
const calcularFase6 = (r6) => ({
    activa: r6 > 0.02,
    giro: suave(tramo(r6, CURSO6.GIRO)),
    pan: suave(tramo(r6, CURSO6.PAN)),
    baja: tramo(r6, CURSO6.BAJA),
    encoger: suave(tramo(r6, CURSO6.ENCOGER)),
    orbita: r6 >= CURSO6.ORBITA,
    mundo: suave(tramo(r6, CURSO6.MUNDO)),
});
// A partir del rectángulo de la sección, devuelve en qué punto del guion está cada cosa (0 a 1) y cuántos pasos de globos se muestran
const calcularCurso = (rect, alto, nGlobos, nTarjetas = 0) => {
    const s = Math.min(Math.max(-rect.top / alto, 0), totalCurso(nTarjetas));
    const [d0, d1] = CURSO.DIALOGOS;
    const paso = (d1 - d0) / Math.max(nGlobos, 1);                                    // scroll que ocupa cada globo
    const r6 = s - inicio6(nTarjetas);                                                  // scroll dentro de la fase 6 (negativo antes de empezar)
    const n = s < d0 ? 0 : Math.min(nGlobos + 1, Math.floor((s - d0) / paso) + 1);    // nGlobos + 1 = ya llegó y saluda
    const pLlegada = d0 + Math.max(nGlobos - 1, 1) * paso;                            // sale el último globo = la astronauta llega
    return {
        n,
        caminata: tramo(s, [d0, pLlegada]),
        retraer: suave(tramo(s, CURSO.RETRAER)),
        planeta: suave(tramo(s, CURSO.PLANETA)),
        cta: suave(tramo(s, CURSO.CTA)),
        camino: tramo(s, CURSO.CAMINO),
        fase5: s >= CURSO.FASE5,
        r6,
        f6: calcularFase6(r6),
        // fase 5: 0 = "PERO NO ES TODO"; 1..nTarjetas = cada estrella; nTarjetas + 1 = "¡SIGAMOOOS!"
        paso: s < CURSO.PASO_INICIO ? 0 : Math.min(nTarjetas + 1, Math.floor((s - CURSO.PASO_INICIO) / CURSO.PASO_LARGO) + 1),
    };
};
// Fase 4: el planeta crece hasta un horizonte grande (Figma frame 51). APICE: altura de la cima como fracción de la pantalla; RADIO: fracción del ancho de la columna
const PLANETA_HORIZONTE = { APICE: 0.43, RADIO: 1.2 };
// Fase 6 (frames 14 y 29): el planeta sube hasta mostrar su borde inferior (BORDE_Y), luego se hace pequeño en el centro (CENTRO_Y, RADIO_PLANETA) y el cohete le da
// vueltas a distancia RADIO_ORBITA. Todo como fracción del alto de pantalla o del ancho de la columna. El cohete sale de donde está parado (COHETE_BASE).
const VUELO = { BORDE_Y: 0.52, CENTRO_Y: 0.53, RADIO_PLANETA: 0.26, RADIO_ORBITA: 0.37, ALTO_COHETE: 0.3, VELOCIDAD: 0.8, HOVER_Y: 0.3 };   // HOVER_Y: altura (fracción de la pantalla) donde el cohete vuela en su sitio, entre ¡SIGAMOOOS! y el planeta
// Cuántos píxeles sube el "mundo" (planeta, cráteres, bandera, cohete parado) durante el PAN de la fase 6
const panDelta = (w, h) => {
    const colW = Math.min(w, ANCHO_COLUMNA);
    const rH = colW * PLANETA_HORIZONTE.RADIO;
    return (h * PLANETA_HORIZONTE.APICE + rH) - (h * VUELO.BORDE_Y - rH);
};
const AST_FINAL = { x: 0.53, y: 0.44 };   // dónde queda la astronauta (centro) al terminar la fase 4, de pie sobre el horizonte
// Fase 4: el cohete 3D parado junto a la bandera (Figma frame 51). x, y: centro como fracción del ancho de la columna / alto de la pantalla; alto: fracción del ancho de la columna
const COHETE_BASE = { x: 0.638, y: 0.85, alto: 0.33 };
// Fase 5: dónde está Frutia (centro, fracción de la pantalla) en cada paso: 0 = "PERO NO ES TODO", 1..4 = estrellas (frames 12, 26, 30, 31 y 32).
// Si hay más estrellas que posiciones, se repite la última. En el paso final (¡SIGAMOOOS!) Frutia no se ve (como en el frame 39).
const FRUTIA_PASOS = [
    { x: 0.516, y: 0.446 },
    { x: 0.28, y: 0.553 },
    { x: 0.6, y: 0.6 },
    { x: 0.41, y: 0.72 },
    { x: 0.38, y: 0.86 },
];
// Fase 4: cráteres que marcan el camino (centro como fracción de la pantalla; `umbral` = cuándo aparece, de 0 a 1 del camino dibujado)
const CRATERES = [
    { x: 0.236, y: 0.585, umbral: 0 },
    { x: 0.56, y: 0.625, umbral: 0.25 },
    { x: 0.517, y: 0.787, umbral: 0.6 },
    { x: 0.854, y: 0.919, umbral: 0.95 },   // más a la derecha que en el Figma (0.764), junto con su estrella, para que no los tape la flecha ">"
];

// Fase 3 · recorrido de la astronauta (Figma frames 35, 44, 45, 46, 47 y 48). Sirve de REFERENCIA para el modelo 3D:
// mientras se hace scroll por la sección, `p` (0 = empieza a caminar, 1 = llegó a la cima del planeta) recorre estos puntos.
//   x, y: posición del centro de la astronauta como fracción del ancho / alto de la pantalla; giro: grados de inclinación.
// El avance se publica como variables CSS en la sección #curso (--ast-x, --ast-y, --ast-giro y --caminata, que es `p`):
// el recuadro provisional las usa para moverse, y el modelo 3D puede leer las mismas variables (o esta constante) para seguir el mismo camino.
const CAMINO_ASTRONAUTA = [
    { p: 0, x: 0.27, y: 0.875, giro: -20 },   // frame 35: abajo a la izquierda, flotando
    { p: 0.25, x: 0.36, y: 0.81, giro: -15 }, // frame 44
    { p: 0.5, x: 0.37, y: 0.76, giro: -10 },  // frame 45
    { p: 0.75, x: 0.49, y: 0.74, giro: -5 },  // frame 46
    { p: 1, x: 0.46, y: 0.725, giro: 0 },     // frames 47 y 48: sobre la cima del planeta
];
const posicionAstronauta = (p) => {
    const k = CAMINO_ASTRONAUTA;
    for (let i = 1; i < k.length; i++) {
        if (p <= k[i].p) {
            const t = (p - k[i - 1].p) / (k[i].p - k[i - 1].p);
            return { x: k[i - 1].x + (k[i].x - k[i - 1].x) * t, y: k[i - 1].y + (k[i].y - k[i - 1].y) * t, giro: k[i - 1].giro + (k[i].giro - k[i - 1].giro) * t };
        }
    }
    return k[k.length - 1];
};
const ANCHO_COLUMNA = 520; // igual que el ancho máximo de .pi-fase en el CSS

let promesaModelo = null;
const cargarModelo = () => {
    if (!promesaModelo) promesaModelo = new Promise((resolve, reject) => new GLTFLoader().load(RUTA_MODELO_COHETE, resolve, undefined, reject));
    return promesaModelo;
};

function EscenaPlaneta({ textura, anclaRef, historiaRef, cursoRef, cierreRef, planetaCierreRef, secuenciaRef, nTarjetas }) {
    const montaje = useRef(null);
    useEffect(() => {
        const cont = montaje.current;
        const reducir = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x1b2362);
        Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
        cont.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000); // unidades = píxeles
        camera.position.z = 1000;
        scene.add(new THREE.AmbientLight(0xffffff, 0.85));
        const sol = new THREE.DirectionalLight(0xffffff, 1.7);
        sol.position.set(-400, 300, 800);
        scene.add(sol);

        // --- fondo largo: un plano del tamaño de la pantalla que recorre la imagen alta según el scroll ---
        const texFondo = new THREE.TextureLoader().load(RUTA_FONDO);
        if (THREE.SRGBColorSpace && 'colorSpace' in texFondo) texFondo.colorSpace = THREE.SRGBColorSpace;
        texFondo.wrapS = THREE.ClampToEdgeWrapping;
        texFondo.wrapT = THREE.ClampToEdgeWrapping;
        const matFondo = new THREE.MeshBasicMaterial({ map: texFondo, depthWrite: false });
        {
            const f3 = (a) => `vec3(${a.map((v) => (v / 255).toFixed(5)).join(', ')})`;
            const pendiente = FONDO_PNG_OSCURO.map((lo, i) => (FONDO_NUEVO_CLARO[i] - FONDO_NUEVO_OSCURO[i]) / (FONDO_PNG_CLARO[i] - lo));
            const desplaz = FONDO_PNG_OSCURO.map((lo, i) => (FONDO_NUEVO_OSCURO[i] - lo * pendiente[i]) / 255);
            matFondo.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader
                    .replace('void main() {', `const vec3 FONDO_S = ${f3(pendiente.map((v) => v * 255))};\nconst vec3 FONDO_T = ${f3(desplaz.map((v) => v * 255))};\nvoid main() {`)
                    .replace('#include <map_fragment>', '#include <map_fragment>\n    diffuseColor.rgb = clamp(diffuseColor.rgb * FONDO_S + FONDO_T, 0.0, 1.0);');
            };
        }
        const geoPlano = new THREE.PlaneGeometry(1, 1);
        const fondo = new THREE.Mesh(geoPlano, matFondo);
        fondo.position.z = -1500;
        fondo.renderOrder = -1;
        scene.add(fondo);

        // --- planeta ---
        const geoEsfera = new THREE.SphereGeometry(1, 64, 64);
        const texPlaneta = new THREE.TextureLoader().load(encodeURI(textura));
        if (THREE.SRGBColorSpace && 'colorSpace' in texPlaneta) texPlaneta.colorSpace = THREE.SRGBColorSpace;
        const matPlaneta = new THREE.MeshStandardMaterial({ map: texPlaneta, roughness: 1, metalness: 0 });
        const esfera = new THREE.Mesh(geoEsfera, matPlaneta);
        esfera.visible = false;
        scene.add(esfera);

        // --- cohete 3D (mismo tratamiento de materiales y llama que llegadaCohete.js) ---
        const grupoCohete = new THREE.Group();
        grupoCohete.visible = false;
        scene.add(grupoCohete);
        const grupoBase = new THREE.Group();               // segundo cohete: el que está parado junto a la bandera (fase 4)
        grupoBase.visible = false;
        scene.add(grupoBase);
        let modoVuelo = 'orbita';                          // fase 6: 'orbita' (da vueltas) o 'sigue' (viaja al cierre / vuelve a su órbita)
        let phiVuelo = Math.PI / 2;                        // ángulo del cohete en su órbita (π/2 = punto de abajo)
        let segX = 0;                                      // modo 'sigue': posición, velocidad (px/s) y ángulo del cohete (nombres distintos de sx/sy, que usa el planeta)
        let segY = 0;
        let segVX = 0;
        let segVY = 0;
        let angActual = 0;
        let hoverK = 0;                                    // 0 = parado junto a la bandera, 1 = volando en su sitio (despegó en ¡SIGAMOOOS!)
        let tHover = 0;
        let errorAvisado = false;
        let r6Suave = null;                                // avance suavizado de la fase 6
        let ultimoDy = '';
        let ultimoFade = '';
        const llama = { nodo: null, mats: [], reloj: 0, fase: Math.random() * 6 };
        const llamaBase = { nodo: null, mats: [], reloj: 0, fase: Math.random() * 6 };
        const materialesCohete = [];
        let altoModelo = 1;
        let altoBase = 1;
        let coheteListo = false;
        let liberado = false;
        // Arma una copia del modelo dentro de `grupo` (centrada, con los materiales de llegadaCohete.js) y devuelve su alto
        const armarCohete = (gltf, grupo, datosLlama) => {
            const cohete = gltf.scene.clone(true);
            cohete.rotation.y = Math.PI;
            cohete.updateMatrixWorld(true);
            const caja = new THREE.Box3().setFromObject(cohete);
            const alto = caja.getSize(new THREE.Vector3()).y || 1;
            cohete.position.sub(caja.getCenter(new THREE.Vector3()));  // centrado en su origen: gira sobre su centro
            let nodoLlama = cohete.getObjectByName(NODO_LLAMA);
            if (!nodoLlama) cohete.traverse((o) => { if (!nodoLlama && /flame|fire|llama|exhaust/i.test(o.name)) nodoLlama = o; });
            const dentroDeLlama = (obj) => { for (let q = obj; q; q = q.parent) if (q === nodoLlama) return true; return false; };
            cohete.traverse((hijo) => {
                if (!hijo.isMesh) return;
                const colorOriginal = hijo.material.color ? hijo.material.color.clone() : new THREE.Color(0xffffff);
                if (nodoLlama && dentroDeLlama(hijo)) {
                    hijo.material = new THREE.MeshBasicMaterial({ color: 0xffffff, map: hijo.material.map || null, vertexColors: !!hijo.material.vertexColors });
                    datosLlama.mats.push(hijo.material);
                } else {
                    const viejo = hijo.material;
                    const nuevo = new THREE.MeshLambertMaterial({ color: colorOriginal.clone().multiplyScalar(ILUMINACION_COHETE.BRILLO), map: viejo.map || null, vertexColors: !!viejo.vertexColors });
                    if (!viejo.vertexColors && ILUMINACION_COHETE.EMISIVO > 0) {
                        nuevo.emissive = colorOriginal.clone();
                        nuevo.emissiveIntensity = ILUMINACION_COHETE.EMISIVO;
                        if (viejo.map) nuevo.emissiveMap = viejo.map;
                    }
                    hijo.material = nuevo;
                }
                materialesCohete.push(hijo.material);
            });
            datosLlama.nodo = nodoLlama || null;
            grupo.add(cohete);
            return alto;
        };
        cargarModelo().then((gltf) => {
            if (liberado) return;
            altoModelo = armarCohete(gltf, grupoCohete, llama);
            altoBase = armarCohete(gltf, grupoBase, llamaBase);
            if (llamaBase.nodo) llamaBase.nodo.visible = false;    // el cohete parado no lleva fuego
            coheteListo = true;
        }).catch((error) => console.error('PlanetaInterior: no se pudo cargar', RUTA_MODELO_COHETE, error));

        const animarLlamaDe = (llama, dt) => {
            const f = llama.nodo;
            if (!f) return;
            const lerp = THREE.MathUtils.lerp;
            const i = 0.85;
            llama.reloj += dt * (1 + i * 1.3);
            const t = llama.reloj + llama.fase;
            const pulso = 0.5 + 0.5 * (Math.sin(t * 5.5) * 0.55 + Math.sin(t * 8.3 + 1.0) * 0.30 + Math.sin(t * 3.1 + 2.0) * 0.15);
            const flick = Math.sin(t * 23) * 0.5 + Math.sin(t * 31.7 + 0.6) * 0.5;
            const largo = lerp(lerp(0.55, 1.5, i), lerp(1.35, 2.3, i), pulso) * (1 + flick * 0.04 * (0.5 + i));
            const ancho = lerp(1.05, 0.9, pulso);
            f.scale.set(ancho * (1 + 0.03 * Math.sin(t * 13)), largo, ancho * (1 + 0.03 * Math.cos(t * 11.7)));
            const vaiven = lerp(0.02, 0.06, i);
            f.rotation.x = Math.cos(t * 7.3) * vaiven;
            f.rotation.z = Math.sin(t * 6.1 + 0.7) * vaiven;
            const brillo = 0.9 + 0.35 * pulso + 0.25 * i;
            for (let k = 0; k < llama.mats.length; k++) llama.mats[k].color.setScalar(brillo);
        };
        const animarLlama = (dt) => animarLlamaDe(llama, dt);

        // --- tamaño de pantalla ---
        let w = 0;
        let h = 0;
        const medir = () => {
            const nw = window.innerWidth;
            const nh = window.innerHeight;
            if (nw === w && nh === h) return;
            w = nw; h = nh;
            renderer.setSize(w, h, false);
            camera.left = -w / 2; camera.right = w / 2; camera.top = h / 2; camera.bottom = -h / 2;
            camera.updateProjectionMatrix();
            fondo.scale.set(w, h, 1);
            texFondo.repeat.set(1, Math.min(FONDO_ASPECTO / (w / h), 1));  // como "cover": se ve una franja de la imagen alta
        };

        // --- bucle ---
        let ultimoE = '';
        const THETA_ENTRADA = Math.PI / 2;               // punto de la órbita donde el cohete se une a ella (abajo, por delante del planeta)
        let theta = THETA_ENTRADA;                        // posición del cohete en su órbita
        let faseCohete = 'entrando';                      // 'entrando' (llega volando) -> 'orbita' -> 'saliendo' (se va)
        let tFase = 0;                                    // segundos en la fase actual
        let salida = null;                                // punto y dirección desde donde el cohete se va
        const sinI = Math.sin(ORBITA.INCLINACION * GRADOS);
        const cosI = Math.cos(ORBITA.INCLINACION * GRADOS);
        const sinG = Math.sin(ORBITA.GIRO * GRADOS);
        const cosG = Math.cos(ORBITA.GIRO * GRADOS);
        let ultimo = performance.now();
        let raf = 0;
        const bucle = () => {
            raf = requestAnimationFrame(bucle);
            try {
            const ahora = performance.now();
            const dt = Math.min((ahora - ultimo) / 1000, 0.1);
            ultimo = ahora;
            medir();

            // fondo: 0 = arriba de la imagen (inicio del scroll), 1 = abajo (final del scroll)
            const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
            const progreso = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
            texFondo.offset.y = (1 - texFondo.repeat.y) * (1 - progreso);

            // Avance por el scroll: sHist (0 -> 1) cuando asoma la historia, para oscurecer el planeta; gHist (0 -> 1) a lo largo de TODA la historia;
            // el planeta empieza a bajar en PLANETA_FONDO.INICIO_BAJADA; fin (0 -> 1) en el último tramo, para devolverle el color y desvanecer el título
            const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
            const rHist = historiaRef.current ? historiaRef.current.getBoundingClientRect() : null;
            const sHist = rHist ? clamp01((h * 0.9 - rHist.top) / (h * 0.6)) : 0;
            const gHist = rHist ? clamp01((h * 0.9 - rHist.top) / (rHist.height + h * 0.6)) : 0;
            const fin = clamp01((gHist - 0.7) / 0.3);
            const finE = fin * fin * (3 - 2 * fin);
            const tituloQ = suave(sHist).toFixed(3);                        // el título "Planeta ..." se desvanece cuando empiezan los diálogos (el CSS usa --pi-q)
            if (secuenciaRef.current && tituloQ !== ultimoE) {
                ultimoE = tituloQ;
                secuenciaRef.current.style.setProperty('--pi-q', ultimoE);
            }

            // planeta y cohete siguen al recuadro .pi-planeta del HTML (se ocultan si no está a la vista)
            const ancla = anclaRef.current;
            const rect = ancla ? ancla.getBoundingClientRect() : null;
            const rBase = rect ? rect.width / 2 : 0;
            const aLaVista = !!rect && rect.width > 0 && rect.bottom > -rBase && rect.top < h + rBase;
            const mostrar = aLaVista || gHist > 0;
            esfera.visible = mostrar;
            if (!mostrar) { grupoCohete.visible = false; grupoBase.visible = false; }
            if (mostrar) {
                // posición en pantalla: la del recuadro y, a medida que avanza la historia, baja hasta la esquina inferior derecha de la columna
                const e = clamp01((gHist - PLANETA_FONDO.INICIO_BAJADA) / (1 - PLANETA_FONDO.INICIO_BAJADA));   // 0 = en el centro, 1 = en la esquina
                const colW = Math.min(w, ANCHO_COLUMNA);
                const sx = rect ? rect.left + rect.width / 2 : w / 2;
                const sy = rect ? rect.top + rect.height / 2 : h / 2;
                const x1 = sx + (w / 2 + colW / 2 - sx) * e;
                const y1 = sy + (h - sy) * e;
                const r1 = rBase + (colW * PLANETA_FONDO.RADIO_RINCON - rBase) * e;
                // fase 3: el planeta se queda en la esquina (~1/4); fase 4: crece hasta el horizonte grande (ver CURSO.PLANETA)
                const rCurso = cursoRef.current ? cursoRef.current.getBoundingClientRect() : null;
                const cur = rCurso ? calcularCurso(rCurso, h, 1, nTarjetas) : null;
                const k = cur ? cur.planeta : 0;
                const ctaK = cur ? cur.cta : 0;
                const rH = colW * PLANETA_HORIZONTE.RADIO;
                let x = x1 + (w / 2 - x1) * k;
                let y = y1 + (h * PLANETA_HORIZONTE.APICE + rH - y1) * k;
                let r = r1 + (rH - r1) * k;
                // fase 6: la "cámara" baja (el planeta sube hasta mostrar su borde inferior) y luego el planeta se hace pequeño en el centro
                const dyPan = panDelta(w, h);
                if (cur) {                                                       // avance de la fase 6 suavizado (se acerca al valor real con un pequeño retardo)
                    if (r6Suave === null) r6Suave = cur.r6;
                    else r6Suave += (cur.r6 - r6Suave) * (1 - Math.exp(-dt * 9));
                }
                const f6 = cur ? calcularFase6(r6Suave) : null;
                if (f6 && cursoRef.current) {                                    // el "mundo" HTML (cráteres, bandera, estrellas) sube y se desvanece con ese mismo avance
                    const dyTxt = `${(f6.pan * dyPan).toFixed(1)}px`;
                    const fadeTxt = f6.mundo.toFixed(3);
                    if (dyTxt !== ultimoDy) { ultimoDy = dyTxt; cursoRef.current.style.setProperty('--f6-dy', dyTxt); }
                    if (fadeTxt !== ultimoFade) { ultimoFade = fadeTxt; cursoRef.current.style.setProperty('--f6-fade', fadeTxt); }
                }
                if (f6) {
                    y -= f6.pan * dyPan;
                    if (f6.encoger > 0) {
                        x += (w / 2 - x) * f6.encoger;
                        y += (h * VUELO.CENTRO_Y - y) * f6.encoger;
                        r += (colW * VUELO.RADIO_PLANETA - r) * f6.encoger;
                    }
                    // fase 7: el planeta (sin cambiar de tamaño) se queda donde está hasta que el hueco entre las dos tarjetas del cierre llega a él; ahí se acopla y sube con la página
                    if (f6.encoger >= 0.999 && planetaCierreRef.current) {
                        const rp = planetaCierreRef.current.getBoundingClientRect();
                        y = Math.min(y, rp.top + rp.height / 2);
                    }
                }
                const cx = x - w / 2;
                const cy = h / 2 - y;
                esfera.position.set(cx, cy, 0);
                esfera.scale.setScalar(r * 0.985);
                esfera.rotation.y += 0.003;
                // oscuro durante la historia (para que se lean los diálogos) y de nuevo con su color al irse a la esquina
                const atenuado = 1 + (PLANETA_FONDO.BRILLO - 1) * sHist;
                matPlaneta.color.setScalar(atenuado + (1 - atenuado) * finE);

                // El cohete 3D es UN solo modelo. Parado junto a la bandera (fases 4 y 5, sin fuego); en el paso final de las estrellas (¡SIGAMOOOS!) despega y se queda volando en su
                // sitio, entre el título y el planeta; en la fase 6 da la vuelta (nariz hacia abajo), baja con la cámara cruzando la cara del planeta (frame 14), pasa al espacio y da
                // vueltas SOLO alrededor del planeta pequeño (frame 29). Cuando entra el cierre (fase 7) deja la órbita y, en un mismo movimiento continuo, baja a posarse arriba del
                // cierre y se va con él al subir la página.
                if (coheteListo) {
                    grupoBase.visible = false;
                    if (ctaK > 0.02) {
                        const lerp = THREE.MathUtils.lerp;
                        const lerpAng = (a0, a1, t) => a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * t;   // interpola ángulos por el camino corto
                        const px0 = (w / 2 - colW / 2) + COHETE_BASE.x * colW;      // donde está parado (de la columna a coordenadas de pantalla)
                        const py0 = COHETE_BASE.y * h;
                        const hoverX = w / 2;
                        const hoverY = h * VUELO.HOVER_Y;
                        const cxO = w / 2;
                        const cyO = h * VUELO.CENTRO_Y;
                        const Rorb = colW * VUELO.RADIO_ORBITA;
                        const yb = cyO + Rorb;                                      // punto de abajo de la órbita
                        const v0 = Rorb * VUELO.VELOCIDAD;                          // px/s en la órbita
                        const escalaParado = (COHETE_BASE.alto * colW) / altoBase;
                        const escalaVuelo = (VUELO.ALTO_COHETE * colW) / altoBase;

                        // despegue: en el paso final sube desde la bandera hasta su sitio de vuelo y ahí se queda flotando (sube y baja un poco, con el fuego encendido)
                        hoverK += ((cur && cur.paso > nTarjetas ? 1 : 0) - hoverK) * (1 - Math.exp(-dt * 3.2));
                        tHover += dt;
                        const hk = suave(Math.min(Math.max(hoverK, 0), 1));
                        const bob = reducir ? 0 : Math.sin(tHover * 2.2) * 0.012 * h;
                        let px = lerp(px0, hoverX, hk);
                        let py = lerp(py0, hoverY, hk) + bob * hk;
                        let ang = reducir ? 0 : Math.sin(tHover * 1.5) * 0.05 * hk;     // un pequeño balanceo
                        let escala = lerp(escalaParado * (0.6 + 0.4 * suave(ctaK)), escalaVuelo, hk);
                        let fuego = hk > 0.05;
                        let hayCohete = true;

                        const rCierre = cierreRef.current ? cierreRef.current.getBoundingClientRect() : null;
                        const cierreCerca = !!rCierre && rCierre.top < CIERRE_DISPARO * h;   // el cierre ya asoma por abajo

                        if (f6 && f6.giro > 0) {
                            fuego = true;
                            ang = Math.PI * f6.giro;
                            escala = escalaVuelo;
                            if (!f6.orbita) {
                                modoVuelo = 'orbita'; phiVuelo = Math.PI / 2;
                                if (f6.baja <= 0) {                                 // sale de su sitio de vuelo y cruza la cara del planeta mientras la cámara baja
                                    px = lerp(hoverX, w / 2, f6.pan);
                                    py = lerp(hoverY + bob * (1 - f6.giro), 0.2 * h, f6.pan);
                                } else {                                            // baja al espacio y llega al punto de abajo de la órbita yendo hacia la izquierda
                                    const t = f6.baja;
                                    const u = 1 - t;
                                    const y0 = 0.2 * h;
                                    const xa = w / 2;
                                    const ya = y0 + 0.5 * (yb - y0);
                                    const xb = w / 2 + 0.12 * colW;
                                    px = u * u * u * w / 2 + 3 * u * u * t * xa + 3 * u * t * t * xb + t * t * t * cxO;
                                    py = u * u * u * y0 + 3 * u * u * t * ya + 3 * u * t * t * yb + t * t * t * yb;
                                    const hx = 3 * u * u * (xa - w / 2) + 6 * u * t * (xb - xa) + 3 * t * t * (cxO - xb);
                                    const hy = 3 * u * u * (ya - y0) + 6 * u * t * (yb - ya) + 3 * t * t * (yb - yb);
                                    ang = Math.atan2(-hx, -hy);
                                }
                            } else {
                                const enOrbita = (th) => ({ x: cxO + Rorb * Math.cos(th), y: cyO + Rorb * Math.sin(th), hx: -Math.sin(th), hy: Math.cos(th) });
                                if (modoVuelo === 'orbita') {                       // da vueltas (en el sentido de las agujas del reloj) por su cuenta
                                    if (!reducir) phiVuelo += dt * VUELO.VELOCIDAD;
                                    const o = enOrbita(phiVuelo);
                                    px = o.x; py = o.y; ang = Math.atan2(-o.hx, -o.hy);
                                    if (cierreCerca) { modoVuelo = 'sigue'; segX = o.x; segY = o.y; segVX = o.hx * v0; segVY = o.hy * v0; angActual = ang; }   // sigue con la velocidad que llevaba
                                }
                                if (modoVuelo === 'sigue') {
                                    if (!cierreCerca && !reducir) phiVuelo += dt * VUELO.VELOCIDAD;     // si el cierre se aleja, su "meta" vuelve a ser la órbita
                                    const o = enOrbita(phiVuelo);
                                    const tx = cierreCerca ? w / 2 : o.x;                                // meta: posarse arriba del cierre (que sube con la página) o volver a la órbita
                                    const ty = cierreCerca ? rCierre.top + 0.12 * h : o.y;
                                    if (reducir) { segX = tx; segY = ty; segVX = 0; segVY = 0; } else {
                                        const K = 16;                                                    // resorte críticamente amortiguado: mismo movimiento continuo, sin frenar de golpe
                                        const C = 2 * Math.sqrt(K);
                                        segVX += ((tx - segX) * K - segVX * C) * dt;
                                        segVY += ((ty - segY) * K - segVY * C) * dt;
                                        segX += segVX * dt;
                                        segY += segVY * dt;
                                    }
                                    px = segX; py = segY;
                                    const vel = Math.hypot(segVX, segVY);
                                    let aVel = vel > 40 ? Math.atan2(-segVX, -segVY) : angActual;            // la nariz apunta hacia donde avanza
                                    if (cierreCerca) aVel = lerpAng(aVel, Math.PI, suave(1 - Math.min(Math.hypot(tx - segX, ty - segY) / 250, 1)));   // al llegar, nariz hacia abajo
                                    angActual = aVel; ang = aVel;
                                    if (!cierreCerca && Math.hypot(o.x - segX, o.y - segY) < 12) modoVuelo = 'orbita';
                                }
                            }
                        }
                        if (py > h + 300 || py < -300 || px < -300 || px > w + 300) hayCohete = false;
                        grupoBase.visible = hayCohete;
                        if (hayCohete) {
                            grupoBase.position.set(px - w / 2, h / 2 - py, 800);    // por delante del planeta
                            grupoBase.rotation.z = ang;
                            grupoBase.scale.setScalar(escala);
                            if (llamaBase.nodo) {
                                llamaBase.nodo.visible = fuego;                     // parado no lleva fuego
                                if (fuego) animarLlamaDe(llamaBase, dt);
                            }
                        }
                    }
                }

                if (coheteListo) {
                    const R = r * ORBITA.RADIO;
                    const v0 = R * ORBITA.VELOCIDAD;                          // px/s: velocidad del cohete en su órbita
                    const A = SALIDA.ACELERACION;
                    const punto = (th) => {                                   // órbita circular inclinada y girada
                        const x0 = R * Math.cos(th);
                        const z0 = R * Math.sin(th);
                        const y1 = -z0 * sinI;
                        return { x: x0 * cosG - y1 * sinG, y: x0 * sinG + y1 * cosG, z: z0 * cosI };
                    };
                    const enOrbita = (th) => {                                // posición, ángulo de la nariz y tamaño en ese punto de la órbita
                        const p = punto(th);
                        const q = punto(th + 0.02);
                        return { x: cx + p.x, y: cy + p.y, z: p.z, ang: Math.atan2(-(q.x - p.x), q.y - p.y), esc: ((2 * r * ORBITA.ALTO_COHETE) / altoModelo) * (1 + 0.15 * (p.z / R)) };
                    };
                    const poner = (x, y, z, ang, esc) => {
                        grupoCohete.position.set(x, y, z);
                        grupoCohete.rotation.z = ang;
                        grupoCohete.scale.setScalar(esc);
                        grupoCohete.visible = true;
                    };
                    const recorrido = (t) => v0 * (t + (A * t * t) / 2);      // distancia recorrida t segundos después de empezar a irse

                    // vuelta arriba del todo: el cohete reinicia su animación (entra volando otra vez)
                    if (faseCohete === 'saliendo' && sHist < 0.01) { faseCohete = 'entrando'; tFase = 0; theta = THETA_ENTRADA; salida = null; }

                    if (faseCohete === 'entrando') {
                        const o = enOrbita(THETA_ENTRADA);
                        const T = (-1 + Math.sqrt(1 + (2 * A * (Math.max(w, h) * 1.2 + 3 * r)) / v0)) / A;   // lo que tarda en llegar desde fuera de la pantalla
                        tFase += dt;
                        if (sHist > SALIDA.UMBRAL) { faseCohete = 'saliendo'; salida = null; }   // (si la página se abrió ya con la historia a la vista)
                        else if (reducir || tFase >= T) { faseCohete = 'orbita'; theta = THETA_ENTRADA; }
                        else {
                            const d = recorrido(T - tFase);                   // el movimiento de salida, a la inversa: llega por su propia dirección de avance
                            poner(o.x + Math.sin(o.ang) * d, o.y - Math.cos(o.ang) * d, Math.max(o.z, 0.2 * r), o.ang, o.esc);
                            animarLlama(dt);
                        }
                    }
                    if (faseCohete === 'orbita') {
                        if (!reducir) theta += dt * ORBITA.VELOCIDAD;
                        const o = enOrbita(theta);
                        poner(o.x, o.y, o.z, o.ang, o.esc);
                        animarLlama(dt);
                        if (sHist > SALIDA.UMBRAL) {                           // empezó el scroll hacia los diálogos: el cohete se va
                            faseCohete = 'saliendo';
                            tFase = 0;
                            salida = o;
                        }
                    } else if (faseCohete === 'saliendo') {
                        if (!salida || reducir) {
                            grupoCohete.visible = false;                       // con "reducir movimiento" no hay vuelo: simplemente deja de verse
                        } else {
                            tFase += dt;
                            const d = recorrido(tFase);                        // sigue recto en la dirección que llevaba, cada vez más rápido
                            const x = salida.x - Math.sin(salida.ang) * d;
                            const y = salida.y + Math.cos(salida.ang) * d;
                            const fuera = Math.abs(x) > w / 2 + 3 * r || Math.abs(y) > h / 2 + 3 * r;   // x, y: coordenadas de pantalla con el 0 en el centro
                            if (fuera) grupoCohete.visible = false;
                            else { poner(x, y, Math.max(salida.z, 0.2 * r), salida.ang, salida.esc); animarLlama(dt); }
                        }
                    }
                }
            }
            } catch (error) {
                if (!errorAvisado) { errorAvisado = true; console.error('PlanetaInterior: error en la animación (se sigue dibujando)', error); }
            }
            renderer.render(scene, camera);
        };
        medir();
        bucle();

        return () => {
            liberado = true;
            cancelAnimationFrame(raf);
            geoPlano.dispose(); geoEsfera.dispose();
            matFondo.dispose(); matPlaneta.dispose(); texFondo.dispose(); texPlaneta.dispose();
            materialesCohete.forEach((m) => m.dispose());
            renderer.dispose();
            if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
        };
    }, [textura, anclaRef, nTarjetas]);
    return <div className="pi-escena" ref={montaje} aria-hidden="true" />;
}

// Carrusel de planetas del cierre (Figma frame 42): los OTROS planetas de la galaxia, con flechas. Planeta central = el elegido; al pulsarlo (o su nombre) se entra a ese planeta,
// igual que en GalaxiaInterior. Con 3 planetas o más el carrusel da la vuelta; con menos solo se ven los que hay. Cada planeta es un círculo con su textura de data.js.
function CarruselCierre({ planetas }) {
    const n = planetas.length;
    const [actual, setActual] = useState(0);
    if (n === 0) return null;
    const vecino = (d) => {
        if (n >= 3) return (actual + d + n) % n;
        const j = actual + d;
        return j >= 0 && j < n ? j : null;
    };
    const indices = [vecino(-1), actual, vecino(1)];
    const ir = (d) => { const j = vecino(d); if (j !== null) setActual(j); };
    const entrar = (planeta) => { window.location.href = planeta.planetUrl; };
    const flecha = (d, etiqueta, trazo) => (
        <button type="button" className={`pi-car__flecha pi-car__flecha--${d < 0 ? 'izq' : 'der'}`} aria-label={etiqueta} disabled={vecino(d) === null} onClick={() => ir(d)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={trazo} /></svg>
        </button>
    );
    return (
        <div className="pi-car">
            <div className="pi-car__fila">
                {indices.map((i, k) => (i === null ? <span key={`v${k}`} /> : (
                    <button
                        key={`${k}-${i}`}
                        type="button"
                        className={`pi-car__planeta ${k === 1 ? 'pi-car__planeta--centro' : ''}`}
                        style={{ backgroundImage: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.32), rgba(255,255,255,0) 45%), radial-gradient(circle at 72% 78%, rgba(0,0,0,0.5), rgba(0,0,0,0) 62%), url("${encodeURI(planetas[i].texture)}")` }}
                        onClick={k === 1 ? () => entrar(planetas[i]) : () => setActual(i)}
                        aria-label={`${k === 1 ? 'Ingresar a' : 'Elegir'} Planeta ${nombreCorto(planetas[i].name)}`}
                    />
                )))}
                {flecha(-1, 'Planeta anterior', 'M15 18l-6-6 6-6')}
                {flecha(1, 'Planeta siguiente', 'M9 18l6-6-6-6')}
            </div>
            <div className="pi-car__etiquetas">
                {indices.map((i, k) => (i === null ? <span key={`v${k}`} /> : (
                    <button
                        key={`${k}-${i}`}
                        type="button"
                        className={`pi-car__etiqueta ${k === 1 ? 'pi-car__etiqueta--centro' : ''}`}
                        onClick={k === 1 ? () => entrar(planetas[i]) : () => setActual(i)}
                    >
                        <span>Planeta</span>
                        <span>{nombreCorto(planetas[i].name)}</span>
                    </button>
                )))}
            </div>
        </div>
    );
}

// Ventana emergente con la landing hecha por otra persona (LLAMADO_A_ACCION.modo = 'popup'). Se cierra con la X, con Escape o pulsando fuera.
// Nota: si esa landing no permite mostrarse dentro de otra página (cabecera X-Frame-Options / frame-ancestors), el recuadro saldrá vacío:
// en ese caso hay que usar el modo 'redirigir'.
function PopupLanding({ url, onCerrar }) {
    const cerrarRef = useRef(null);
    useEffect(() => { if (cerrarRef.current) cerrarRef.current.focus(); }, []);
    return (
        <div className="pi-popup" role="dialog" aria-modal="true" aria-label="Protégete ahora" onClick={onCerrar}>
            <div className="pi-popup__caja" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="pi-popup__cerrar" ref={cerrarRef} aria-label="Cerrar" onClick={onCerrar}>×</button>
                <iframe className="pi-popup__marco" src={url} title="Protégete ahora" />
            </div>
        </div>
    );
}

export default function PlanetaInterior({ etapa = 'ninos', galaxia, planeta }) {
    const navigate = useNavigate();
    const secuenciaRef = useRef(null);
    const cursoRef = useRef(null);
    const cierreRef = useRef(null);
    const planetaCierreRef = useRef(null);
    const historiaRef = useRef(null);
    const anclaPlaneta = useRef(null);                  // recuadro del HTML donde se dibuja el planeta (la escena 3D lo sigue)
    const urlPlaneta = `/${etapa}/${galaxia}/${planeta}`;
    const planetaData = useMemo(() => {
        const g = datagalaxia.find((x) => aSlug(x.name) === galaxia);
        return g ? g.planetas.find((p) => p.planetUrl === urlPlaneta) : null;
    }, [galaxia, urlPlaneta]);

    // Fase 7: los otros planetas de la misma galaxia, para el carrusel del cierre
    const otrosPlanetas = useMemo(() => {
        const g = datagalaxia.find((x) => aSlug(x.name) === galaxia);
        return g ? g.planetas.filter((p) => p.activo !== false && p.planetUrl !== urlPlaneta) : [];
    }, [galaxia, urlPlaneta]);

    // Como GalaxiaInterior: la página fluye con el contenido y el fondo oficial es fijo
    useEffect(() => {
        const clases = ['pagina-flujo', 'pagina-planeta'];
        clases.forEach((c) => { document.documentElement.classList.add(c); document.body.classList.add(c); });
        window.scrollTo(0, 0);
        return () => clases.forEach((c) => { document.documentElement.classList.remove(c); document.body.classList.remove(c); });
    }, []);

    // "Volver a mundos": a la galaxia de este planeta, con este planeta ya seleccionado en el carrusel
    // Fases 3 y 4: guion del scroll dentro de la sección #curso (ver CURSO). Publica variables CSS en la sección (--caminata, --ast-x, --ast-y, --ast-giro,
    // --retraer, --cta, --camino) y solo cambia el estado de React cuando cambia algo "discreto" (cuántos globos hay, si el globo del llamado está activo...).
    const [reveladas, setReveladas] = useState(0);        // pasos de globos mostrados (nGlobos + 1 = también saluda la astronauta)
    const [ctaActiva, setCtaActiva] = useState(false);    // el globo del llamado a la acción ya salió
    const [ctaCerrada, setCtaCerrada] = useState(false);  // la persona lo cerró con la X
    const [fase3Fuera, setFase3Fuera] = useState(false);  // los elementos de la fase 3 ya se metieron del todo
    const [popup, setPopup] = useState(false);            // ventana emergente de la landing abierta
    const [fase5, setFase5] = useState(false);            // ya salió "PERO NO ES TODO" (el globo del llamado se fue)
    const [fase6, setFase6] = useState(false);          // empezó la fase 6 (el cohete): se ocultan las flechas
    const [orbitando, setOrbitando] = useState(false);    // fase 6: el cohete ya da vueltas solo (sale "Desliza para terminar")
    const [paso, setPaso] = useState(0);                  // fase 5: 0 = título, 1..n = estrellas, n + 1 = ¡SIGAMOOOS!
    const nGlobosCurso = (planetaData ? obtenerContenido(planeta, '', '').curso.globos.length : 0);
    const nTarjetas = (planetaData ? obtenerContenido(planeta, '', '').estrellas.tarjetas.length : 0);
    useEffect(() => {
        let raf = 0;
        const calcular = () => {
            raf = 0;
            const el = cursoRef.current;
            if (!el) return;
            const c = calcularCurso(el.getBoundingClientRect(), window.innerHeight, nGlobosCurso, nTarjetas);
            setReveladas(c.n);
            setCtaActiva(c.cta > 0.02);
            if (c.cta <= 0.02) setCtaCerrada(false);          // al volver atrás, el globo vuelve a salir
            setFase3Fuera(c.retraer >= 0.99);
            setFase5(c.fase5);
            setPaso(c.paso);
            setFase6(c.f6.activa);
            const rc = cierreRef.current ? cierreRef.current.getBoundingClientRect() : null;
            setOrbitando(c.f6.orbita && !(rc && rc.top < window.innerHeight * CIERRE_DISPARO));
            // la astronauta camina (fase 3) y, mientras crece el planeta, se coloca de pie sobre el horizonte (fase 4)
            const pos = posicionAstronauta(c.caminata);
            let x = pos.x + (AST_FINAL.x - pos.x) * c.planeta;
            let y = pos.y + (AST_FINAL.y - pos.y) * c.planeta;
            let giro = pos.giro * (1 - c.planeta);
            if (c.fase5) {                                       // fase 5: Frutia salta de estrella en estrella (posiciones fijas por paso)
                const f = FRUTIA_PASOS[Math.min(c.paso, FRUTIA_PASOS.length - 1)];
                x = f.x; y = f.y; giro = 0;
            }
            el.style.setProperty('--caminata', c.caminata.toFixed(3));
            el.style.setProperty('--ast-x', x.toFixed(4));
            el.style.setProperty('--ast-y', y.toFixed(4));
            el.style.setProperty('--ast-giro', `${giro.toFixed(1)}deg`);
            el.style.setProperty('--retraer', c.retraer.toFixed(3));
            el.style.setProperty('--cta', c.cta.toFixed(3));
            el.style.setProperty('--camino', c.camino.toFixed(3));
        };
        const pedir = () => { if (!raf) raf = requestAnimationFrame(calcular); };
        window.addEventListener('scroll', pedir, { passive: true });
        window.addEventListener('resize', pedir);
        pedir();
        return () => { window.removeEventListener('scroll', pedir); window.removeEventListener('resize', pedir); if (raf) cancelAnimationFrame(raf); };
    }, [nGlobosCurso, nTarjetas]);
    useEffect(() => {
        if (!popup) return undefined;
        const alTeclear = (e) => { if (e.key === 'Escape') setPopup(false); };
        window.addEventListener('keydown', alTeclear);
        return () => window.removeEventListener('keydown', alTeclear);
    }, [popup]);

    // Flechas ↑ ↓: llevan el scroll al tramo del paso siguiente / anterior (así el scroll sigue siendo la única fuente de verdad y Frutia salta sola).
    // Pasos: 0 = "PERO NO ES TODO", 1..nTarjetas = estrellas, nTarjetas + 1 = "¡SIGAMOOOS!". Antes de la fase 5, ↓ lleva al paso 0.
    const irAPaso = (destino) => {
        const el = cursoRef.current;
        if (!el) return;
        const inicioSeccion = window.scrollY + el.getBoundingClientRect().top;
        const s = destino <= 0 ? CURSO.PASO0 : CURSO.PASO_INICIO + (destino - 0.5) * CURSO.PASO_LARGO;   // a la mitad del tramo de ese paso
        window.scrollTo({ top: inicioSeccion + s * window.innerHeight, behavior: 'smooth' });
    };
    const avanzar = () => {
        if (!fase5) irAPaso(0);
        else if (paso <= nTarjetas) irAPaso(paso + 1);
        else window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' });
    };
    const retroceder = () => irAPaso(paso - 1);

    // Botón "Quiero protegerme ahora": hace lo que diga LLAMADO_A_ACCION (contenidoPlaneta.js)
    const accionLlamado = () => {
        const { modo, url, nuevaPestana } = LLAMADO_A_ACCION;
        if (!url || modo === 'ninguno') { console.info('PlanetaInterior: el llamado a la acción aún no está configurado (LLAMADO_A_ACCION en contenidoPlaneta.js)'); return; }
        if (modo === 'popup') setPopup(true);
        else if (nuevaPestana) window.open(url, '_blank', 'noopener');
        else window.location.href = url;
    };

    const volverAMundos = () => navigate(`/${etapa}/${galaxia}`, { state: { planetaUrl: urlPlaneta } });

    const cabecera = (
        <>
            <ControlesSuperiores />
            <div className="pi-cabecera">
                <BotonImagen className="pi-volver" src="/assets/Boton_VolverMundos.png" etiqueta="Volver a mundos" onClick={volverAMundos} />
            </div>
        </>
    );

    if (!planetaData) {
        return (
            <div className="pi-pantalla">
                {cabecera}
                <main className="pi-secuencia"><div className="pi-recorrido"><section className="pi-fase"><h1 className="pi-titulo">Planeta no encontrado</h1></section></div></main>
            </div>
        );
    }

    const nombre = nombreCorto(planetaData.name);
    const riesgo = leerFicha(planetaData.text)['Nombre del riesgo'] || '';
    const contenido = obtenerContenido(planeta, nombre, riesgo);
    const { entrada, historia, curso, llamado, estrellas, viaje, cierre } = contenido;
    const tarjeta = (paso >= 1 && paso <= estrellas.tarjetas.length) ? estrellas.tarjetas[paso - 1] : null;   // estrella que se muestra ahora (fase 5)
    // Cada globo: { texto, orden }. El lugar en la lista fija su posición en pantalla; `orden` es el paso en que sale (por defecto, su lugar en la lista)
    const globosCurso = curso.globos.map((g, i) => (typeof g === 'string' ? { texto: g, orden: i + 1 } : { orden: i + 1, ...g }));
    const cursoCompleto = reveladas > globosCurso.length;   // ya salieron todos los globos: la astronauta deja de caminar y saluda

    return (
        <div className="pi-pantalla">
            {cabecera}
            <EscenaPlaneta textura={planetaData.texture} anclaRef={anclaPlaneta} historiaRef={historiaRef} cursoRef={cursoRef} cierreRef={cierreRef} planetaCierreRef={planetaCierreRef} secuenciaRef={secuenciaRef} nTarjetas={nTarjetas} />

            <main className="pi-secuencia" ref={secuenciaRef}>
                {/* Fases 1 y 2: el título y el planeta quedan fijos (sticky) detrás mientras el resto del contenido sube por encima */}
                <div className="pi-recorrido">
                    <div className="pi-fijo">
                        <h1 className="pi-titulo">Planeta {nombre}</h1>
                        {/* Recuadro del planeta: solo reserva el espacio; el planeta 3D y el cohete en órbita los dibuja EscenaPlaneta */}
                        <div className="pi-planeta" ref={anclaPlaneta} />
                    </div>

                    {/* ===== FASE 1 · ENTRADA (Frutia y caja de bienvenida) ===== */}
                    <section className="pi-fase pi-fase--entrada" id="entrada" aria-label="Entrada al planeta">
                        <div className="pi-frutia-fila">
                            <Recurso className="pi-avatar" src={RECURSOS.frutiaAvatar} alt="Frutia" />
                            <p className="pi-globo">{entrada.bienvenida}</p>
                        </div>

                        <div className="pi-caja">
                            <p>{entrada.caja}</p>
                            <Recurso className="pi-frutia-asomada" src={RECURSOS.frutiaAsomada} alt="" />
                        </div>

                        <p className="pi-desliza">{entrada.desliza}</p>
                    </section>

                    {/* ===== FASE 2 · HISTORIA ===== */}
                    <section className="pi-fase pi-historia" id="historia" aria-label="Historia" ref={historiaRef}>
                        {historia.bloques.map((b, i) => {
                            if (b.tipo === 'etiqueta') {
                                return <Aparece key={i} className="pi-etiqueta-historia"><p>{b.texto}</p></Aparece>;
                            }
                            if (b.tipo === 'ilustracion') {
                                return (
                                    <Aparece key={i} className="pi-fila pi-fila--centro">
                                        <Recurso className="pi-ilustracion" src={`/assets/planeta-interior/${planeta}/${b.archivo}`} alt="" nota={b.descripcion} />
                                    </Aparece>
                                );
                            }
                            return (
                                <Aparece key={i} className={`pi-fila pi-fila--${b.lado === 'der' ? 'der' : 'izq'}`}>
                                    {b.frutia === 'izq' && <Recurso className="pi-frutia-flota" src={RECURSOS.frutiaFlotando} alt="" />}
                                    <p className={`pi-burbuja pi-burbuja--${b.lado === 'der' ? 'der' : 'izq'}`}>{b.texto}</p>
                                    {b.frutia === 'der' && <Recurso className="pi-frutia-flota" src={RECURSOS.frutiaFlotando} alt="" />}
                                </Aparece>
                            );
                        })}

                        <Aparece className="pi-caja pi-caja--cierre">
                            <p>{historia.cierre}</p>
                            <Recurso className="pi-frutia-asomada" src={RECURSOS.frutiaAsomada} alt="" />
                        </Aparece>
                    </section>

                    {/* Tramo final: mantiene el título y el planeta fijos hasta que el planeta llega a la esquina inferior derecha */}
                    <div className="pi-transicion" aria-hidden="true" />
                </div>

                {/* ===== FASES 3 y 4 · "EL CURSO TE DARÁ" + LLAMADO A LA ACCIÓN =====
                    Una sola sección alta con un escenario fijo (sticky). Al hacer scroll (guion en CURSO): salen los globos de a uno y la astronauta camina (fase 3);
                    luego todo se mete hacia adentro, el planeta crece, sale el globo con el botón y se dibuja el camino (fase 4). */}
                <section
                    className="pi-curso"
                    id="curso"
                    aria-label="El curso te dará"
                    ref={cursoRef}
                    style={{ height: `${(totalCurso(nTarjetas) + 1) * 100}dvh` }}
                >
                    <div className="pi-curso-escena">
                        <div className="pi-curso-col">
                            {/* ----- Fase 3: se achica hacia adentro y desaparece (--retraer) ----- */}
                            <div className={`pi-curso-fase3 ${fase3Fuera ? 'pi-curso-fase3--fuera' : ''}`}>
                                <div className="pi-frutia-fila pi-curso-intro">
                                    <Recurso className="pi-avatar" src={RECURSOS.frutiaAvatar} alt="Frutia" />
                                    <p className="pi-globo">{curso.intro}</p>
                                </div>
                                <h2 className="pi-titulo-curso">{curso.titulo}</h2>

                                {globosCurso.map((g, i) => (
                                    <p key={i} className={`pi-curso-globo pi-curso-globo--${i + 1} ${g.orden <= reveladas ? 'pi-curso-globo--visto' : ''}`}>{g.texto}</p>
                                ))}

                                <Recurso className="pi-deco pi-deco--satelite" src={RECURSOS.satelite} alt="" />
                                <Recurso className="pi-deco pi-deco--asteroide" src={RECURSOS.asteroide} alt="" />
                            </div>

                            {/* ----- Fase 4: cráteres, bandera, globo del llamado a la acción y botón para seguir bajando (el cohete es 3D: lo dibuja EscenaPlaneta) ----- */}
                            <div className="pi-mundo">
                                {CRATERES.map((c, i) => (
                                    <span key={i} className="pi-crater" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, '--umbral': c.umbral }} aria-hidden="true" />
                                ))}
                                <Recurso className="pi-bandera" src={RECURSOS.bandera} alt="" />
                            </div>

                            <div className={`pi-cta ${ctaActiva && !ctaCerrada && !fase5 ? 'pi-cta--activa' : ''}`} role="region" aria-label="Llamado a la acción">
                                <button type="button" className="pi-cta__cerrar" aria-label="Cerrar" onClick={() => setCtaCerrada(true)}>
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                                </button>
                                <p>{llamado.texto}</p>
                                <button type="button" className="pi-cta__boton" aria-label={llamado.boton} onClick={accionLlamado}>
                                    <img src={RECURSOS.botonProteger} alt="" draggable={false} />
                                </button>
                            </div>

                            {/* ----- Fase 5: "PERO NO ES TODO", tarjeta de la estrella actual, "¡SIGAMOOOS!" con las estrellas ganadas ----- */}
                            <div className={`pi-f5-intro ${fase5 && paso === 0 ? 'pi-f5-visto' : ''}`} aria-hidden={!(fase5 && paso === 0)}>
                                <p className="pi-f5-intro__titulo">{estrellas.titulo}</p>
                                <p className="pi-f5-intro__subtitulo">{estrellas.subtitulo}</p>
                                <p className="pi-f5-intro__ayuda">{estrellas.ayuda}</p>
                            </div>

                            <div className={`pi-tarjeta ${tarjeta ? 'pi-f5-visto' : ''}`} aria-live="polite">
                                {tarjeta && (
                                    <div key={paso} className="pi-tarjeta__cont">
                                        <div className="pi-tarjeta__estrella">
                                            <img src={RECURSOS.estrella} alt="" draggable={false} />
                                            <span>{paso}</span>
                                        </div>
                                        <Recurso className="pi-tarjeta__imagen" src={`/assets/planeta-interior/${planeta}/${tarjeta.archivo}`} alt="" nota={tarjeta.descripcion} />
                                        <p className="pi-tarjeta__titulo">{tarjeta.titulo}</p>
                                        <p className="pi-tarjeta__texto">{tarjeta.texto}</p>
                                    </div>
                                )}
                            </div>

                            <div className="pi-mundo">
                                <p className={`pi-f5-final ${fase5 && paso > estrellas.tarjetas.length ? 'pi-f5-visto' : ''}`}>{estrellas.final}</p>
                                {estrellas.tarjetas.slice(0, CRATERES.length).map((t, i) => (
                                    <div
                                        key={i}
                                        className={`pi-estrella-final ${fase5 && paso > estrellas.tarjetas.length ? 'pi-f5-visto' : ''}`}
                                        style={{ left: `${CRATERES[i].x * 100}%`, top: `${(CRATERES[i].y - 0.07) * 100}%`, transitionDelay: `${0.15 * i}s` }}
                                        aria-hidden="true"
                                    >
                                        <img src={RECURSOS.estrella} alt="" draggable={false} />
                                        <span>{i + 1}</span>
                                    </div>
                                ))}
                            </div>

                            {/* Flechas: ↓ siempre (desde el llamado a la acción); ↑ solo cuando hay un paso anterior */}
                            <button type="button" className={`pi-subir ${fase5 && paso >= 1 ? 'pi-subir--visto' : ''} ${fase6 ? 'pi-f6-oculto' : ''}`} aria-label="Estrella anterior" onClick={retroceder}>
                                <img src={RECURSOS.botonFlecha} alt="" draggable={false} />
                            </button>
                            <button type="button" className={`pi-bajar ${fase6 ? 'pi-f6-oculto' : ''}`} aria-label={fase5 ? 'Siguiente estrella' : 'Seguir bajando'} onClick={avanzar}>
                                <img src={RECURSOS.botonFlecha} alt="" draggable={false} />
                            </button>

                            {/* ----- Fase 6: el cohete 3D lo dibuja EscenaPlaneta; aquí solo el aviso para el último scroll ----- */}
                            <p className={`pi-f6-desliza ${orbitando ? 'pi-f6-visto' : ''}`}>{viaje.desliza}</p>

                            {/* ===== PUNTO DE ENGANCHE DEL MODELO 3D DE FRUTIA =====
                                Ahora es una imagen provisional (frutia-caminando.png / frutia-saludando.png) que sigue el recorrido de CAMINO_ASTRONAUTA
                                (fase 3) y luego se coloca de pie sobre el horizonte (fase 4, AST_FINAL).
                                Para poner el modelo 3D: reemplazar este <Recurso> por el componente del modelo, dentro de este mismo contenedor
                                (.pi-curso-col, que ocupa la pantalla). Datos que puede usar:
                                  - cursoCompleto (true = llegó y saluda; false = camina), fase5 y paso (fase 5: 0 = título, 1..n = estrella en la que está; salta al cambiar `paso`)
                                  - variables CSS --caminata (0 a 1), --ast-x, --ast-y (fracción de la pantalla) y --ast-giro, publicadas en #curso
                                Los globos NO dependen de la astronauta: salen por el avance del scroll (ver `reveladas`). */}
                            <div className={`pi-astro-pos ${fase5 ? 'pi-astro-pos--pasos' : ''} ${fase5 && paso > estrellas.tarjetas.length ? 'pi-astro-pos--oculta' : ''}`}>
                                <Recurso
                                    key={fase5 ? `capa-${paso}` : (cursoCompleto ? 'saluda' : 'camina')}
                                    className={`pi-astronauta ${fase5 ? 'pi-astronauta--salto' : (cursoCompleto ? '' : 'pi-astronauta--camina')}`}
                                    src={fase5 ? RECURSOS.frutiaCapa : (cursoCompleto ? RECURSOS.frutiaSaludando : RECURSOS.frutiaCaminando)}
                                    alt=""
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* ===== FASE 7 · CIERRE (Figma frame 42) =====
                    Sección normal (sube con el scroll). El cohete 3D se dibuja arriba de ella (lo hace EscenaPlaneta con la posición de esta sección). */}
                <section className="pi-cierre" id="cierre" aria-label="Cierre" ref={cierreRef}>
                    <div className="pi-cierre__col">
                        <div className="pi-frutia-fila pi-cierre__fila">
                            <Recurso className="pi-avatar" src={RECURSOS.frutiaAvatar} alt="Frutia" />
                            <p className="pi-globo">{cierre.pizza}</p>
                        </div>
                        <p className="pi-globo pi-cierre__viaje">{cierre.viaje}</p>

                        <div className="pi-cierre__oferta">
                            <button type="button" className="pi-cta__boton" aria-label={llamado.boton} onClick={accionLlamado}>
                                <img src={RECURSOS.botonProteger} alt="" draggable={false} />
                            </button>
                            <ul>
                                {cierre.ofertas.map((o) => <li key={o}>{o}</li>)}
                            </ul>
                        </div>

                        {/* Hueco del tamaño del planeta (sin cambiarlo): el planeta de fondo se acopla aquí, entre las dos tarjetas */}
                        <div className="pi-cierre__planeta" ref={planetaCierreRef} aria-hidden="true" />

                        <div className="pi-cierre__excelente">
                            <p className="pi-cierre__titulo">{cierre.titulo}</p>
                            <p className="pi-cierre__texto">{cierre.texto}</p>
                            <CarruselCierre planetas={otrosPlanetas} />
                        </div>
                    </div>
                </section>

                {popup && <PopupLanding url={LLAMADO_A_ACCION.url} onCerrar={() => setPopup(false)} />}

                {/* ===== FASES PENDIENTES: secciones vacías para que el scroll ya funcione (se reemplazan fase a fase) ===== */}
                {FASES_PENDIENTES.map((f) => (
                    <section key={f.id} className="pi-fase pi-fase--pendiente" id={f.id}>
                        <p className="pi-pendiente">{f.titulo} — pendiente</p>
                    </section>
                ))}
            </main>
        </div>
    );
}