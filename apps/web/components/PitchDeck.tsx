"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { PITCH_SLIDES, PITCH_QA_BACKUP, type PitchSlide } from "@/lib/pitchSlides";

function SlideBody({ slide }: { slide: PitchSlide }) {
  if (slide.layout === "stats" && slide.stats) {
    return (
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {slide.stats.map((s) => (
          <div key={s.label} className="border border-hairline bg-canvas px-5 py-6">
            <p className="font-display text-4xl tracking-tight text-ink sm:text-5xl">{s.value}</p>
            <p className="mt-3 text-sm leading-snug text-body">{s.label}</p>
            {s.source && <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-mute">{s.source}</p>}
          </div>
        ))}
      </div>
    );
  }

  if (slide.layout === "flow" && slide.flow) {
    return (
      <div className="mt-10 grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <div className="flex flex-wrap gap-2">
          {slide.flow.from.map((e) => (
            <span key={e} className="border border-hairline bg-canvas px-3 py-2 text-sm font-medium text-ink">
              {e}
            </span>
          ))}
        </div>
        <div className="hidden text-center lg:block">
          <p className="font-display text-lg text-ink">{slide.flow.mid}</p>
          <Icon name="arrow_forward" size={22} className="mx-auto mt-2 text-mute" />
        </div>
        <p className="border border-hairline bg-canvas px-4 py-3 text-sm text-body lg:hidden">{slide.flow.mid}</p>
        <div className="flex flex-col gap-2">
          {slide.flow.to.map((t) => (
            <span key={t} className="border border-ink bg-ink px-3 py-2.5 text-sm font-medium text-canvas">
              {t}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (slide.layout === "roles" && slide.roles) {
    return (
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {slide.roles.map((r) => (
          <div key={r.name} className="flex flex-col border border-hairline bg-canvas px-5 py-6">
            <p className="font-display text-2xl tracking-tight text-ink">{r.name}</p>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-body">{r.line}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {slide.bullets && slide.bullets.length > 0 && (
        <ul
          className={`mt-8 max-w-2xl space-y-3 text-base leading-relaxed text-body sm:text-lg ${
            slide.layout === "pain" || slide.layout === "hero" ? "border-y border-hairline py-6" : ""
          }`}
        >
          {slide.bullets.map((b) => (
            <li key={b} className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {slide.quote && (
        <blockquote
          className={`mt-8 max-w-2xl border-l-[3px] pl-5 text-base leading-relaxed sm:text-lg ${
            slide.layout === "pain" ? "border-negative text-ink" : "border-ink text-ink"
          }`}
        >
          {slide.quote}
        </blockquote>
      )}
    </>
  );
}

function SlideCard({ slide, index, total }: { slide: PitchSlide; index: number; total: number }) {
  return (
    <section
      id={`slide-${slide.id}`}
      className="flex h-dvh w-dvw shrink-0 snap-center snap-always flex-col bg-canvas-soft text-ink"
      aria-label={`Diapositiva ${index + 1} de ${total}: ${slide.title}`}
    >
      <div className="mx-auto flex h-full w-full max-w-5xl flex-col px-6 py-8 sm:px-10 lg:px-14 lg:py-12">
        <header className="flex items-center justify-between gap-4 border-b border-hairline pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo className="size-7 shrink-0" />
            <span className="truncate font-display text-sm tracking-tight">Ceiba</span>
          </div>
          <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">
            {index + 1} / {total}
          </p>
        </header>

        <div className="flex flex-1 flex-col justify-center py-8 lg:py-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">{slide.eyebrow}</p>
          <h1 className="mt-4 max-w-4xl font-display text-[2rem] leading-[1.05] tracking-[-0.035em] text-ink sm:text-4xl lg:text-[2.75rem]">
            {slide.title}
          </h1>
          <SlideBody slide={slide} />
        </div>

        <footer className="border-t border-hairline pt-4 text-sm text-mute">
          <p>{slide.footer ?? "\u00a0"}</p>
        </footer>
      </div>
    </section>
  );
}

export function PitchDeck() {
  const scroller = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [showQa, setShowQa] = useState(false);
  const slides = showQa ? PITCH_QA_BACKUP : PITCH_SLIDES;
  const total = slides.length;

  const go = useCallback(
    (next: number) => {
      const el = scroller.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(total - 1, next));
      setI(clamped);
      el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
    },
    [total],
  );

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      const idx = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
      setI(idx);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [showQa]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        go(i + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(i - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "End") {
        e.preventDefault();
        go(total - 1);
      } else if (e.key === "q" || e.key === "Q") {
        setShowQa((v) => !v);
      } else if (e.key === "d" || e.key === "D") {
        window.location.href = "/app";
      } else if (e.key === "f" || e.key === "F") {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i, total]);

  useEffect(() => {
    setI(0);
    scroller.current?.scrollTo({ left: 0 });
  }, [showQa]);

  return (
    <div className="tema-bn relative h-dvh overflow-hidden bg-canvas-soft text-ink">
      <div
        ref={scroller}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, idx) => (
          <SlideCard key={s.id} slide={s} index={idx} total={total} />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1.5 border border-hairline bg-canvas/95 px-2 py-1.5 backdrop-blur-sm">
          <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => go(i - 1)} aria-label="Anterior">
            <Icon name="arrow_back" size={18} />
          </Button>
          <div className="flex gap-1 px-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                className={`h-1.5 w-1.5 rounded-full ${idx === i ? "bg-ink" : "bg-hairline-strong"}`}
                onClick={() => go(idx)}
                aria-label={`Ir a ${idx + 1}`}
              />
            ))}
          </div>
          <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => go(i + 1)} aria-label="Siguiente">
            <Icon name="arrow_forward" size={18} />
          </Button>
          <span className="mx-1 hidden h-4 w-px bg-hairline sm:block" aria-hidden />
          <Button type="button" variant="ghost" size="sm" className="hidden h-8 sm:inline-flex" onClick={() => setShowQa((v) => !v)}>
            {showQa ? "Pitch" : "Q&A"}
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8">
            <Link href="/app">Demo</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
