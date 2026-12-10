"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Cifra que sube desde cero cuando entra en pantalla. El HTML del servidor ya trae el valor final (sin JS,
 * lectores de pantalla y movimiento reducido lo ven tal cual); solo se anima si la cifra aún no se ve.
 */
export function Contador({ valor, className }: { valor: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [mostrado, setMostrado] = useState(valor);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    let raf = 0;
    setMostrado(0);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const inicio = performance.now();
        const paso = (t: number) => {
          const k = Math.min(1, (t - inicio) / 1100);
          setMostrado(Math.round(valor * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(paso);
        };
        raf = requestAnimationFrame(paso);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [valor]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{mostrado.toLocaleString("es-CO")}</span>
      <span className="sr-only">{valor.toLocaleString("es-CO")}</span>
    </span>
  );
}
