/** Dibuja una `Ficha` (lib/pdfFicha.ts) en un PDF A4 con pdf-lib. Solo plantilla: no hay IA ni red. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Bloque, Ficha } from "./pdfFicha.ts";

const W = 595.28, H = 841.89, M = 48, ANCHO = W - 2 * M;
const TEAL = rgb(0.06, 0.37, 0.35), GRIS = rgb(0.4, 0.4, 0.4), LINEA = rgb(0.8, 0.8, 0.78), TEXTO = rgb(0.1, 0.1, 0.1);
const ROJO = rgb(0.7, 0.1, 0.1);

/** Inter (OFL) embebida, subconjunto latino: acentos, ñ, ¿¡ y puntuación tipográfica. Lo que no cubra se reemplaza para no romper el PDF. */
const leerFuente = (n: string) => readFile(join(/*turbopackIgnore: true*/ process.cwd(), "lib", "fonts", n));

const SOPORTADOS = new WeakMap<PDFFont, Set<number>>();
function seguro(s: string, f: PDFFont): string {
  let cubiertos = SOPORTADOS.get(f);
  if (!cubiertos) SOPORTADOS.set(f, cubiertos = new Set(f.getCharacterSet()));
  let out = "";
  for (const ch of s.replace(/\s+/g, " ").replace(/[–—]/g, "-")) out += cubiertos.has(ch.codePointAt(0)!) ? ch : "?";
  return out;
}

function partir(texto: string, f: PDFFont, size: number, ancho: number): string[] {
  const lineas: string[] = [];
  let actual = "";
  for (const palabra of seguro(texto, f).split(" ")) {
    let w = palabra;
    while (f.widthOfTextAtSize(w, size) > ancho) { // palabra más larga que la columna
      let k = w.length;
      while (k > 1 && f.widthOfTextAtSize(w.slice(0, k), size) > ancho) k--;
      if (actual) { lineas.push(actual); actual = ""; }
      lineas.push(w.slice(0, k));
      w = w.slice(k);
    }
    const prueba = actual ? `${actual} ${w}` : w;
    if (f.widthOfTextAtSize(prueba, size) <= ancho) actual = prueba;
    else { lineas.push(actual); actual = w; }
  }
  if (actual) lineas.push(actual);
  return lineas.length ? lineas : [""];
}

export async function renderizarPdf(ficha: Ficha): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(ficha.titulo);
  doc.setAuthor("Territorio Previene");
  doc.setCreator("Territorio Previene (plantilla)");
  doc.registerFontkit(fontkit);
  const f = await doc.embedFont(await leerFuente("inter-latin-400-normal.woff"), { subset: true });
  const b = await doc.embedFont(await leerFuente("inter-latin-700-normal.woff"), { subset: true });

  let page: PDFPage;
  let y = 0;
  const nueva = () => { page = doc.addPage([W, H]); y = H - M; };
  const hay = (h: number) => { if (y - h < M + 28 + 9 * 7) nueva(); }; // deja sitio al pie fijo
  const texto = (s: string, x: number, yy: number, size = 9.5, fuente = f, color = TEXTO) =>
    page.drawText(seguro(s, fuente), { x, y: yy, size, font: fuente, color });

  nueva();
  page!.drawRectangle({ x: 0, y: H - 70, width: W, height: 70, color: TEAL });
  texto("TERRITORIO PREVIENE", M, H - 30, 9, b, rgb(0.8, 0.95, 0.92));
  partir(ficha.titulo, b, 17, ANCHO).slice(0, 2).forEach((l, i) => texto(l, M, H - 50 - i * 20, 17, b, rgb(1, 1, 1)));
  y = H - 70 - 20;
  for (const l of partir(ficha.subtitulo, f, 10.5, ANCHO)) { texto(l, M, y, 10.5, f, GRIS); y -= 14; }
  y -= 8;

  const titulo = (t: string) => {
    hay(40);
    texto(t.toUpperCase(), M, y, 9, b, TEAL);
    page.drawLine({ start: { x: M, y: y - 4 }, end: { x: W - M, y: y - 4 }, thickness: 0.8, color: TEAL });
    y -= 20;
  };

  const dibujar = (bl: Bloque) => {
    if (bl.t === "firmas") {
      hay(70);
      y -= 24;
      const w = (ANCHO - 30) / bl.etiquetas.length;
      bl.etiquetas.forEach((e, i) => {
        const x = M + i * (w + 30);
        page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.7, color: GRIS });
        texto(e, x, y - 12, 8.5, f, GRIS);
      });
      y -= 30;
      return;
    }
    titulo(bl.titulo);
    if (bl.t === "pares") {
      for (const [k, v] of bl.filas) {
        const ls = partir(v, f, 9.5, ANCHO - 170);
        hay(ls.length * 12 + 6);
        texto(k, M, y, 9, b, GRIS);
        ls.forEach((l, i) => texto(l, M + 170, y - i * 12));
        y -= ls.length * 12 + 4;
      }
    } else if (bl.t === "texto") {
      for (const p of bl.parrafos) {
        for (const l of partir(p, f, 9.5, ANCHO)) { hay(14); texto(l, M, y); y -= 12.5; }
        y -= 4;
      }
    } else if (bl.t === "tabla") {
      const xs = bl.anchos.map((_, i) => M + bl.anchos.slice(0, i).reduce((a, c) => a + c, 0) * ANCHO);
      hay(30);
      bl.cols.forEach((c, i) => texto(c, xs[i], y, 8.5, b, GRIS));
      y -= 6;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINEA });
      y -= 12;
      for (const fila of bl.filas) {
        const celdas = fila.map((c, i) => partir(c, f, 9, bl.anchos[i] * ANCHO - 8));
        const alto = Math.max(...celdas.map((c) => c.length)) * 11.5;
        hay(alto + 6);
        celdas.forEach((ls, i) => ls.forEach((l, k) => texto(l, xs[i], y - k * 11.5, 9)));
        y -= alto + 3;
        page.drawLine({ start: { x: M, y: y + 1 }, end: { x: W - M, y: y + 1 }, thickness: 0.3, color: LINEA });
        y -= 7;
      }
    } else if (bl.t === "checklist") {
      for (const it of bl.items) {
        const ls = partir(it.label, f, 9.5, ANCHO - 100);
        hay(ls.length * 12 + 10);
        page.drawRectangle({ x: M, y: y - 2, width: 10, height: 10, borderColor: GRIS, borderWidth: 0.8 });
        if (it.estado === "ok") {
          page.drawLine({ start: { x: M + 2, y: y + 3 }, end: { x: M + 4.5, y: y }, thickness: 1.4, color: TEAL });
          page.drawLine({ start: { x: M + 4.5, y }, end: { x: M + 8.5, y: y + 6.5 }, thickness: 1.4, color: TEAL });
        } else if (it.estado === "problema") {
          page.drawLine({ start: { x: M + 2, y: y - 0 }, end: { x: M + 8, y: y + 6 }, thickness: 1.4, color: ROJO });
          page.drawLine({ start: { x: M + 2, y: y + 6 }, end: { x: M + 8, y }, thickness: 1.4, color: ROJO });
        }
        ls.forEach((l, i) => texto(l, M + 18, y - i * 12));
        if (it.estado !== "sin") texto(it.estado === "ok" ? "cumple" : "PROBLEMA", W - M - 60, y, 8.5, b, it.estado === "ok" ? TEAL : ROJO);
        y -= ls.length * 12 + 6;
      }
    } else if (bl.t === "lineas") {
      for (let i = 0; i < bl.n; i++) {
        hay(20);
        page.drawLine({ start: { x: M, y: y - 4 }, end: { x: W - M, y: y - 4 }, thickness: 0.4, color: LINEA });
        y -= 20;
      }
    }
    y -= 8;
  };

  ficha.bloques.forEach(dibujar);

  // Pie fijo al fondo de cada página + numeración.
  const pie = ficha.pie.flatMap((p) => partir(p, f, 7.5, ANCHO - 45));
  const paginas = doc.getPages();
  paginas.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 24 + pie.length * 9 + 6 }, end: { x: W - M, y: 24 + pie.length * 9 + 6 }, thickness: 0.4, color: LINEA });
    pie.forEach((l, k) => p.drawText(l, { x: M, y: 24 + (pie.length - 1 - k) * 9, size: 7.5, font: f, color: GRIS }));
    p.drawText(`${i + 1} / ${paginas.length}`, { x: W - M - 30, y: 24, size: 8, font: f, color: GRIS });
  });
  return doc.save();
}
