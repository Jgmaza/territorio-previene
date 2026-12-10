/**
 * Escena three.js del hero: maqueta en blanco y negro de Barranquilla con las zonas de amenaza.
 *
 * - Mapa base (calles, vías principales, agua, cauces de OSM) en líneas finas que se dibujan desde el centro.
 * - Cada zona: placa baja (amenaza media) y bloque (amenaza alta) cuya altura es su riesgo promedio y cuyo
 *   tono es su nivel ciudadano (negro = alto). Los cauces de inundación en negro.
 * - Cámara: entra una vez, sigue un poco al puntero y se inclina hacia vista de plano al bajar la página.
 * - Solo dibuja cuando algo cambia y solo mientras el hero está en pantalla.
 *
 * Coordenadas: x = este (km), z = −norte (km), y = arriba (km).
 */
import * as THREE from "three";
import { COLOR_CAUCE, COLOR_NIVEL, decodificarLinea, suavizar, type MapaBase, type Punto, type ZonaMapa } from "./datos";

export interface OpcionesEscena {
  contenedor: HTMLElement;
  reducirMovimiento: boolean;
  /** Fracción del ancho en que se corre el centro del mapa a la derecha (texto del hero a la izquierda). */
  desplazamiento: number;
  onHover: (zona: ZonaMapa | null, x: number, y: number) => void;
  onElegir: (zona: ZonaMapa) => void;
  onFallo: () => void;
}

export interface EscenaMapa {
  setBase(base: MapaBase): void;
  setZonas(zonas: ZonaMapa[]): void;
  /** 0 = hero entero en pantalla, 1 = hero fuera por arriba. */
  setScroll(p: number): void;
  setDesplazamiento(d: number): void;
  setActiva(activa: boolean): void;
  destruir(): void;
}

// Paleta del tema de la landing (globals.css): fondo canvas-soft, líneas en grises sage y los colores de
// riesgo de la landing para los bloques. Los cauces van en el azul del plano 2D.
const FONDO = 0xffffff;
const TONO_SIN_PLAN = 0xd4d4d4;
const TONO_PLACA = 0xe8e8e8;
const TONO_PLACA_ACTIVA = 0xd0d0d0;
const TONO_TINTA = 0x0a0a0a;

const facil = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

/** Polilíneas → segmentos ordenados del centro hacia afuera (para que la ciudad se dibuje desde el centro). */
function segmentosRadiales(lineas: Punto[][], y: number, centro: Punto): Float32Array {
  const segs: { d: number; v: number[] }[] = [];
  for (const l of lineas) {
    for (let i = 0; i + 1 < l.length; i++) {
      const [ax, ay] = l[i];
      const [bx, by] = l[i + 1];
      const mx = (ax + bx) / 2 - centro[0];
      const my = (ay + by) / 2 - centro[1];
      segs.push({ d: mx * mx + my * my, v: [ax, y, -ay, bx, y, -by] });
    }
  }
  segs.sort((a, b) => a.d - b.d);
  const out = new Float32Array(segs.length * 6);
  segs.forEach((s, i) => out.set(s.v, i * 6));
  return out;
}

function forma(anillo: Punto[]): THREE.Shape {
  const s = new THREE.Shape();
  anillo.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/** Extruye anillos (x este, y norte) hacia arriba: la profundidad del Extrude pasa a ser la altura. */
function bloque(anillos: Punto[][], alto: number, bisel = 0): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(
    anillos.map((a) => forma(suavizar(a))),
    bisel
      ? { depth: Math.max(alto - 2 * bisel, 0.01), bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.7, bevelSegments: 3, curveSegments: 4 }
      : { depth: alto, bevelEnabled: false, curveSegments: 4 },
  );
  g.rotateX(-Math.PI / 2);
  // Con bisel la base queda bajo el suelo: se sube lo que mide el bisel.
  if (bisel) g.translate(0, bisel, 0);
  return g;
}

/** Contorno de los anillos (suavizados) a una altura, para dibujar el borde de la zona media. */
function contorno(anillos: Punto[][], y: number): THREE.BufferGeometry {
  const v: number[] = [];
  for (const a of anillos) {
    const p = suavizar(a);
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[(i + 1) % p.length];
      v.push(ax, y, -ay, bx, y, -by);
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
}

export function crearEscena(o: OpcionesEscena): EscenaMapa {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const chico = Math.min(window.innerWidth, window.innerHeight) < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(FONDO, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "pan-y";
  o.contenedor.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FONDO, 13, 27);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdddddd, 2.3));
  const sol = new THREE.DirectionalLight(0xffffff, 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(chico ? 1024 : 2048, chico ? 1024 : 2048);
  sol.shadow.radius = 6;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  scene.add(sol, sol.target);

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.07 }));
  suelo.receiveShadow = true;
  scene.add(suelo);

  const base = new THREE.Group();
  const zonasGrupo = new THREE.Group();
  scene.add(base, zonasGrupo);

  // --- estado -------------------------------------------------------------------------------------------
  const timer = new THREE.Timer();
  timer.connect(document);
  let t = 0; // segundos desde que se creó la escena
  let inicioBase = -1; // t en que llegó el mapa base
  let inicioZonas = -1; // t en que llegaron las zonas
  let activa = false;
  let sucio = true;
  let destruida = false;
  let scroll = 0;
  let desplazamiento = o.desplazamiento;
  let centro: Punto = [0, -1];
  const lineasBase: { obj: THREE.LineSegments; total: number }[] = [];
  const bloques: { mesh: THREE.Mesh; zona: ZonaMapa; retraso: number; escala: number }[] = [];
  const placas: THREE.Mesh[] = [];
  const objetivoHover = new Set<THREE.Object3D>();
  let hover: ZonaMapa | null = null;
  const puntero = new THREE.Vector2(0, 0); // −1..1, para el paralaje
  const rig = { azimut: -0.5, elevacion: 0.7, radio: 21 }; // valores actuales (radianes, km)
  const entra = !o.reducirMovimiento;

  // --- mapa base ----------------------------------------------------------------------------------------
  function setBase(b: MapaBase) {
    const capas: { clave: keyof Pick<MapaBase, "calles" | "principales" | "cauces" | "agua">; color: number; y: number }[] = [
      { clave: "calles", color: 0xdcdcdc, y: 0.001 },
      { clave: "principales", color: 0x8f8f8f, y: 0.002 },
      { clave: "cauces", color: 0x6e6e6e, y: 0.003 },
      { clave: "agua", color: TONO_TINTA, y: 0.004 },
    ];
    for (const c of capas) {
      const pos = segmentosRadiales(b[c.clave].map(decodificarLinea), c.y, centro);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c.color, fog: true }));
      obj.frustumCulled = false;
      const total = pos.length / 3;
      g.setDrawRange(0, entra ? 0 : total);
      base.add(obj);
      lineasBase.push({ obj, total });
    }
    inicioBase = t;
    sucio = true;
  }

  // --- zonas --------------------------------------------------------------------------------------------
  function setZonas(zonas: ZonaMapa[]) {
    for (const hijo of [...zonasGrupo.children]) {
      zonasGrupo.remove(hijo);
      hijo.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((q) => q.dispose());
      });
    }
    bloques.length = 0;
    placas.length = 0;
    objetivoHover.clear();
    if (!zonas.length) return;

    // El centro de la cámara: el promedio de las zonas.
    centro = [zonas.reduce((s, z) => s + z.centro[0], 0) / zonas.length, zonas.reduce((s, z) => s + z.centro[1], 0) / zonas.length];

    const azul = new THREE.MeshBasicMaterial({ color: COLOR_CAUCE });
    const borde = new THREE.LineBasicMaterial({ color: TONO_TINTA, transparent: true, opacity: 0.28 });
    for (const z of zonas) {
      const grupo = new THREE.Group();
      grupo.userData.zona = z;

      if (z.borde.length) {
        // Amenaza media: lámina casi plana con un contorno fino, no un volumen.
        const placa = new THREE.Mesh(
          bloque(z.borde, 0.012),
          new THREE.MeshStandardMaterial({ color: TONO_PLACA, roughness: 1, metalness: 0, transparent: true, opacity: 0.85 }),
        );
        placa.receiveShadow = true;
        placa.userData.zona = z;
        placa.add(new THREE.LineSegments(contorno(z.borde, 0.014), borde));
        grupo.add(placa);
        placas.push(placa);
        objetivoHover.add(placa);
      }

      if (z.nucleo.length) {
        // La luz ya aclara la tapa: misma tinta en tapa y lados, la tapa un poco más lisa.
        const lado = new THREE.Color(z.nivel ? COLOR_NIVEL[z.nivel] : TONO_SIN_PLAN);
        const tapa = lado.clone();
        const mesh = new THREE.Mesh(bloque(z.nucleo, z.altura, Math.min(0.03, z.altura * 0.2)), [
          new THREE.MeshStandardMaterial({ color: tapa, roughness: 0.5, metalness: 0 }),
          new THREE.MeshStandardMaterial({ color: lado, roughness: 0.7, metalness: 0 }),
        ]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.zona = z;
        mesh.scale.y = entra ? 0.0001 : 1;
        grupo.add(mesh);
        objetivoHover.add(mesh);
        bloques.push({ mesh, zona: z, retraso: 0.35 + Math.min(z.orden - 1, 14) * 0.07, escala: mesh.scale.y });
      }

      for (const c of z.cauces) {
        if (c.length < 2) continue;
        const curva = new THREE.CatmullRomCurve3(c.map(([x, y]) => new THREE.Vector3(x, 0.03, -y)));
        const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, Math.max(16, c.length * 8), 0.014, 6, false), azul);
        grupo.add(tubo);
      }
      zonasGrupo.add(grupo);
    }
    inicioZonas = t;
    sucio = true;
  }

  // --- puntero ------------------------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let ultimoEvento: PointerEvent | null = null;

  function zonaBajo(e: PointerEvent): ZonaMapa | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects([...objetivoHover], false)[0];
    return (hit?.object.userData.zona as ZonaMapa | undefined) ?? null;
  }

  const alMover = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType !== "mouse") return; // en táctil el dedo hace scroll: sin paralaje ni hover
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    ultimoEvento = e;
    sucio = true;
  };
  const alSalir = () => {
    puntero.set(0, 0);
    ultimoEvento = null;
    if (hover) {
      hover = null;
      o.onHover(null, 0, 0);
    }
    sucio = true;
  };
  let abajo: { x: number; y: number } | null = null;
  const alBajar = (e: PointerEvent) => (abajo = { x: e.clientX, y: e.clientY });
  const alSoltar = (e: PointerEvent) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 8) return;
    abajo = null;
    const z = zonaBajo(e);
    if (z) o.onElegir(z);
  };
  canvas.addEventListener("pointermove", alMover);
  canvas.addEventListener("pointerleave", alSalir);
  canvas.addEventListener("pointerdown", alBajar);
  canvas.addEventListener("pointerup", alSoltar);

  const alPerder = (e: Event) => {
    e.preventDefault();
    o.onFallo();
  };
  canvas.addEventListener("webglcontextlost", alPerder);

  // --- tamaño -------------------------------------------------------------------------------------------
  let ancho = 1;
  let alto = 1;
  function medir() {
    ancho = Math.max(1, o.contenedor.clientWidth);
    alto = Math.max(1, o.contenedor.clientHeight);
    renderer.setSize(ancho, alto, false);
    camera.aspect = ancho / alto;
    aplicarDesplazamiento();
    sucio = true;
  }
  function aplicarDesplazamiento() {
    if (desplazamiento) camera.setViewOffset(ancho, alto, -ancho * desplazamiento, 0, ancho, alto);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(medir);
  ro.observe(o.contenedor);
  medir();

  // --- cuadro a cuadro ----------------------------------------------------------------------------------
  const mirar = new THREE.Vector3();
  function cuadro() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.25); // en equipos lentos la entrada no se arrastra
    t += dt;

    // Entrada de las calles (1,6 s, del centro hacia afuera).
    if (entra && inicioBase >= 0) {
      const k = facil((t - inicioBase) / 1.6);
      for (const l of lineasBase) {
        const n = Math.floor((l.total / 2) * k) * 2;
        if (l.obj.geometry.drawRange.count !== n) {
          l.obj.geometry.setDrawRange(0, n);
          sucio = true;
        }
      }
    }

    // Bloques: suben por prioridad del plan; el que está bajo el puntero se alza un poco.
    for (const b of bloques) {
      const subida = entra && inicioZonas >= 0 ? facil((t - inicioZonas - b.retraso) / 0.9) : 1;
      const meta = subida * (hover && b.zona.id_zona === hover.id_zona ? 1.12 : 1);
      const nueva = o.reducirMovimiento ? meta : THREE.MathUtils.damp(b.escala, meta, 10, dt);
      if (Math.abs(nueva - b.escala) > 1e-4) {
        b.escala = nueva;
        b.mesh.scale.y = Math.max(nueva, 0.0001);
        sucio = true;
      }
    }

    // Cámara: entrada + paralaje + inclinación por scroll.
    const kEntrada = entra ? facil(Math.max(t - Math.max(inicioBase, 0), 0) / 2.6) : 1;
    const ancho01 = Math.min(1, camera.aspect / 1.6);
    // Con el texto encima (escritorio) el mapa tiene menos ancho libre: la cámara se aleja en proporción.
    const radioBase = (21 * (1 + desplazamiento * 0.6)) / Math.max(0.74, ancho01) + (1 - kEntrada) * 9;
    const azimutBase = -0.5 + (1 - kEntrada) * -0.7 + (o.reducirMovimiento ? 0 : puntero.x * 0.12);
    const elevBase = 0.7 + (1 - kEntrada) * 0.45 + (o.reducirMovimiento ? 0 : -puntero.y * 0.05) + (o.reducirMovimiento ? 0 : scroll * 0.6);
    const radioMeta = radioBase * (1 - (o.reducirMovimiento ? 0 : scroll * 0.12));
    const directo = kEntrada < 1 || o.reducirMovimiento;
    const amort = (a: number, b: number) => (directo ? b : THREE.MathUtils.damp(a, b, 4, dt));
    const az = amort(rig.azimut, azimutBase);
    const el = amort(rig.elevacion, Math.min(elevBase, 1.35));
    const ra = amort(rig.radio, radioMeta);
    if (Math.max(Math.abs(az - rig.azimut), Math.abs(el - rig.elevacion), Math.abs(ra - rig.radio)) > 1e-5) sucio = true;
    rig.azimut = az;
    rig.elevacion = el;
    rig.radio = ra;

    if (sucio) {
      mirar.set(centro[0], 0, -centro[1]);
      const h = rig.radio * Math.cos(rig.elevacion);
      camera.position.set(mirar.x + h * Math.sin(rig.azimut), rig.radio * Math.sin(rig.elevacion), mirar.z + h * Math.cos(rig.azimut));
      camera.lookAt(mirar);
      const niebla = scene.fog as THREE.Fog;
      niebla.near = rig.radio * 0.95;
      niebla.far = rig.radio * 1.9;
      sol.position.set(mirar.x - 6, 14, mirar.z + 7);
      sol.target.position.copy(mirar);

      // Hover con el ratón, después de mover la cámara.
      if (ultimoEvento) {
        const z = zonaBajo(ultimoEvento);
        if (z?.id_zona !== hover?.id_zona) {
          hover = z;
          for (const p of placas) {
            (p.material as THREE.MeshStandardMaterial).color.setHex(
              hover && (p.userData.zona as ZonaMapa).id_zona === hover.id_zona ? TONO_PLACA_ACTIVA : TONO_PLACA,
            );
          }
          canvas.style.cursor = hover ? "pointer" : "";
        }
        if (hover) {
          const r = canvas.getBoundingClientRect();
          o.onHover(hover, ultimoEvento.clientX - r.left, ultimoEvento.clientY - r.top);
        } else o.onHover(null, 0, 0);
      }

      renderer.render(scene, camera);
      sucio = false;
    }
  }

  function setActiva(a: boolean) {
    if (destruida || a === activa) return;
    activa = a;
    sucio = true;
    renderer.setAnimationLoop(a ? cuadro : null);
  }

  return {
    setBase,
    setZonas,
    setScroll(p) {
      const v = Math.min(Math.max(p, 0), 1);
      if (Math.abs(v - scroll) > 1e-4) {
        scroll = v;
        sucio = true;
      }
    },
    setDesplazamiento(d) {
      if (d === desplazamiento) return;
      desplazamiento = d;
      aplicarDesplazamiento();
      sucio = true;
    },
    setActiva,
    destruir() {
      destruida = true;
      renderer.setAnimationLoop(null);
      ro.disconnect();
      timer.dispose();
      canvas.removeEventListener("pointermove", alMover);
      canvas.removeEventListener("pointerleave", alSalir);
      canvas.removeEventListener("pointerdown", alBajar);
      canvas.removeEventListener("pointerup", alSoltar);
      canvas.removeEventListener("webglcontextlost", alPerder);
      scene.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((q) => q.dispose());
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
