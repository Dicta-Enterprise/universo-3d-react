import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export default function PersonajeTarjeta3D({
    modelo = '/assets/demo/hijoMD.glb',
    animacion = 'Wave',
    zoom = 1,
     encuadreY = 0,
    desplazamientoY = 0,
    escalaMovil = 1,
        escalaTablet = 1,
            anchoX = 1,
}) {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const contenedor = canvas?.parentElement;

        if (!canvas || !contenedor) return;

        let activo = true;
        let animationId = null;
        let personaje = null;
        let mixer = null;

        const escena = new THREE.Scene();

        const camara = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

        const renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
        });

        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // Iluminación
        // Iluminación
                escena.add(new THREE.AmbientLight(0xffffff, 1.8));

                // Luz principal frontal
                const luzPrincipal = new THREE.DirectionalLight(0xffffff, 2.2);
                luzPrincipal.position.set(2, 3, 4);
                escena.add(luzPrincipal);

                // Luz de relleno
                const luzSecundaria = new THREE.DirectionalLight(0xffffff, 1.0);
                luzSecundaria.position.set(-2, 1, -2);
                escena.add(luzSecundaria);

                // Luz superior para iluminar mejor el traje
                const luzSuperior = new THREE.HemisphereLight(0xffffff, 0xaaaaaa, 0.8);
                escena.add(luzSuperior);

        // Ajusta el canvas al tamaño disponible en la tarjeta.
        function ajustarTamano() {
            const ancho = contenedor.clientWidth || 1;
            const alto = contenedor.clientHeight || 1;

            renderer.setSize(ancho, alto, false);

            camara.aspect = ancho / alto;
            camara.updateProjectionMatrix();

            if (personaje) {
              const distancia = calcularDistancia(personaje);

camara.position.set(0, encuadreY, distancia);
camara.lookAt(0, encuadreY, 0);
            }
        }

        function calcularDistancia(modelo3D) {
        const caja = new THREE.Box3().setFromObject(modelo3D);
        const dimensiones = caja.getSize(new THREE.Vector3());

        const campoVision = THREE.MathUtils.degToRad(camara.fov);
        const distanciaAltura =
            2.35 / (2 * Math.tan(campoVision / 2) * 0.82);

        const distanciaAncho =
            dimensiones.x /
            (2 * Math.tan(campoVision / 2) * camara.aspect * 0.85);

        // Aleja ligeramente la cámara solo en celular.
        const factorCelular = window.innerWidth <= 600 ? 1.10 : 1;

       return (Math.max(distanciaAltura, distanciaAncho, 3) * factorCelular) / zoom;
    }

        const observer = new ResizeObserver(ajustarTamano);
        observer.observe(contenedor);
        ajustarTamano();

        // Carga del modelo GLB.
        new GLTFLoader().load(
            modelo,
            (gltf) => {
                if (!activo) {
                    liberarModelo(gltf.scene);
                    return;
                }

                personaje = gltf.scene;
                
                personaje.traverse((objeto) => {
    if (!objeto.isMesh) return;

    const materiales = Array.isArray(objeto.material)
        ? objeto.material
        : [objeto.material];
});
                // Centra el modelo y ajusta su altura.
                personaje.updateMatrixWorld(true);

                const caja = new THREE.Box3().setFromObject(personaje);
                const dimensiones = caja.getSize(new THREE.Vector3());
                const centro = caja.getCenter(new THREE.Vector3());

       if (dimensiones.y > 0) {
    const escalaBase = 1.00 / dimensiones.y;
    const anchoPantalla = window.innerWidth;

const factorEscala = anchoPantalla <= 600
    ? escalaMovil
    : anchoPantalla <= 1024
        ? escalaTablet
        : 1;
    const escala = escalaBase * factorEscala;

    personaje.scale.set(
    escala * anchoX,
    escala,
    escala
);

    const posicionYOriginal = -centro.y * escalaBase - 0.30 + desplazamientoY;
    const posicionY = posicionYOriginal + caja.min.y * escalaBase * (1 - factorEscala);

    personaje.position.set(
        -centro.x * escala * anchoX,
        posicionY,
        -centro.z * escala
    );
}

                escena.add(personaje);

                // Reproduce la animación solicitada.
                const clip = gltf.animations.find(
                    (anim) => anim.name === animacion
                );

                if (clip) {
                    mixer = new THREE.AnimationMixer(personaje);
                    mixer.clipAction(clip).reset().play();
                } else {
                    console.warn(
                        `No se encontró la animación "${animacion}" en ${modelo}`,
                        gltf.animations.map((anim) => anim.name)
                    );
                }

                ajustarTamano();
            },
            undefined,
            (error) => {
                console.error('Error al cargar el personaje 3D:', error);
            }
        );

        const reloj = new THREE.Clock();

        function animar() {
            if (!activo) return;

            animationId = requestAnimationFrame(animar);

            if (mixer) {
                mixer.update(Math.min(reloj.getDelta(), 0.1));
            }

            renderer.render(escena, camara);
        }

        animar();

        // Limpieza al desmontar el componente.
        return () => {
            activo = false;

            if (animationId !== null) {
                cancelAnimationFrame(animationId);
            }

            observer.disconnect();

            if (mixer) {
                mixer.stopAllAction();
                mixer.uncacheRoot(personaje);
            }

            if (personaje) {
                escena.remove(personaje);
                liberarModelo(personaje);
            }

            renderer.dispose();
        };
}, [modelo, animacion, zoom, encuadreY, desplazamientoY, escalaMovil, escalaTablet, anchoX]);

    return (
        <canvas
            ref={canvasRef}
            className="personaje-tarjeta-3d"
            aria-label="Astronauta animado"
        />
    );
}