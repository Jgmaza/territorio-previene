/**
 * Google Maps (teselas 2D) para Leaflet.
 * Variable: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (Map Tiles API habilitada en GCP).
 * Sin clave o si createSession falla → el mapa usa OSM.
 */

export function claveGoogleMaps(env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim();
}

/** POST createSession — https://developers.google.com/maps/documentation/tile/session_tokens */
export function urlCrearSesionTiles(key: string): string {
  return `https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(key)}`;
}

export const CUERPO_SESION_TILES = {
  mapType: "roadmap",
  language: "es",
  region: "CO",
} as const;

export function urlTeselaGoogle(key: string, session: string): string {
  return (
    `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}` +
    `?session=${encodeURIComponent(session)}&key=${encodeURIComponent(key)}`
  );
}

export type SesionTiles = { session: string; expiry?: string };

export async function crearSesionTiles(
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SesionTiles | null> {
  if (!key) return null;
  try {
    const res = await fetchImpl(urlCrearSesionTiles(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(CUERPO_SESION_TILES),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { session?: string; expiry?: string };
    return data.session ? { session: data.session, expiry: data.expiry } : null;
  } catch {
    return null;
  }
}

/** URL del script oficial Maps JavaScript API (fallback si Map Tiles API no está habilitada). */
export function urlScriptMapsJs(key: string): string {
  return (
    `https://maps.googleapis.com/maps/api/js` +
    `?key=${encodeURIComponent(key)}&v=weekly&language=es&region=CO`
  );
}

declare global {
  interface Window {
    google?: { maps?: object };
  }
}

/** Carga el JS de Google Maps una sola vez en el navegador. */
export function cargarMapsJs(
  key: string,
  doc: Pick<Document, "querySelector" | "createElement" | "head"> = typeof document !== "undefined"
    ? document
    : (null as never),
): Promise<void> {
  if (!key) return Promise.reject(new Error("sin_key"));
  if (typeof window !== "undefined" && window.google?.maps) return Promise.resolve();
  if (!doc) return Promise.reject(new Error("sin_document"));

  const prev = doc.querySelector<HTMLScriptElement>("script[data-tp-gmaps]");
  if (prev) {
    return new Promise((resolve, reject) => {
      if (window.google?.maps) return resolve();
      prev.addEventListener("load", () => resolve(), { once: true });
      prev.addEventListener("error", () => reject(new Error("gmaps_script")), { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const s = doc.createElement("script") as HTMLScriptElement;
    s.src = urlScriptMapsJs(key);
    s.async = true;
    s.dataset.tpGmaps = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("gmaps_script"));
    doc.head.appendChild(s);
  });
}
