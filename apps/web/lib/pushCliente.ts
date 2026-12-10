/**
 * Avisos push en el NAVEGADOR (#68): soporte, suscripción y baja. Habla con /api/push*.
 * La zona suscrita se recuerda en localStorage solo para pintar el estado; la verdad está en el servidor.
 */

export type EstadoPush =
  | { tipo: "no_disponible" } // el servidor no tiene push configurado
  | { tipo: "no_soportado" } // navegador sin Push API
  | { tipo: "instalar_ios" } // iPhone/iPad: solo funciona con la app agregada a la pantalla de inicio
  | { tipo: "bloqueado" } // el usuario negó el permiso de notificaciones
  | { tipo: "inactivo" }
  | { tipo: "activo"; idZona: string | null };

const LS_ZONA = "tp_push_zona";

function esIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function soportaPush(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function claveABytes(b64u: string): Uint8Array<ArrayBuffer> {
  const b64 = (b64u + "=".repeat((4 - (b64u.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function clavePublica(): Promise<string | null> {
  try {
    const r = await fetch("/api/push", { cache: "no-store" });
    const j = (await r.json()) as { disponible?: boolean; clave?: string | null };
    return j.disponible && j.clave ? j.clave : null;
  } catch {
    return null;
  }
}

async function suscripcionActual(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function estadoPush(): Promise<EstadoPush> {
  if (!soportaPush()) return { tipo: esIos() ? "instalar_ios" : "no_soportado" };
  if (!(await clavePublica())) return { tipo: "no_disponible" };
  if (Notification.permission === "denied") return { tipo: "bloqueado" };
  const sub = await suscripcionActual();
  if (!sub) return { tipo: "inactivo" };
  return { tipo: "activo", idZona: localStorage.getItem(LS_ZONA) };
}

/** Pide permiso, suscribe el navegador y registra la zona en el servidor. Debe llamarse desde un clic. */
export async function activarPush(idZona: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const clave = await clavePublica();
  if (!clave) return { ok: false, error: "Los avisos no están disponibles en este momento." };
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return { ok: false, error: "Sin permiso de notificaciones no podemos avisarte." };

  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // Si la suscripción se creó con otra clave VAPID (claves rotadas), hay que rehacerla.
  const actual = sub?.options.applicationServerKey;
  if (sub && actual && btoa(String.fromCharCode(...new Uint8Array(actual))) !== btoa(String.fromCharCode(...claveABytes(clave)))) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(clave) });

  const r = await fetch("/api/push/suscripcion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ suscripcion: sub.toJSON(), id_zona: idZona, consentimiento: true }),
  });
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: j.error ?? "No se pudo activar los avisos." };
  }
  localStorage.setItem(LS_ZONA, idZona);
  return { ok: true };
}

export async function desactivarPush(): Promise<void> {
  const sub = await suscripcionActual();
  if (sub) {
    await fetch("/api/push/suscripcion", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
    await sub.unsubscribe();
  }
  localStorage.removeItem(LS_ZONA);
}
