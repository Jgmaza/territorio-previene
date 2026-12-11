"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { PITCH_SLIDES, PITCH_QA_BACKUP, type PitchEntity, type PitchSlide } from "@/lib/pitchSlides";

function EntityChip({
  name,
  icon,
  strong,
  float,
  delayMs = 0,
}: {
  name: string;
  icon: string;
  strong?: boolean;
  float?: boolean;
  delayMs?: number;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 border px-3 py-2 text-sm font-medium ${
        strong ? "border-ink bg-ink text-canvas" : "border-hairline bg-canvas text-ink"
      } ${float ? "animate-[pitch-float_3.2s_ease-in-out_infinite]" : ""}`}
      style={float ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      <Icon name={icon} size={18} />
      {name}
    </span>
  );
}

function PipelineBody({ steps }: { steps: NonNullable<PitchSlide["pipeline"]> }) {
  return (
    <ol className="mt-10 grid gap-3 sm:grid-cols-3">
      {steps.map((s, i) => (
        <li key={s.step} className="relative border border-hairline bg-canvas px-5 py-6">
          {i < steps.length - 1 && (
            <Icon
              name="arrow_forward"
              size={20}
              className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-mute sm:block"
            />
          )}
          <Icon name={s.icon} size={28} className="text-ink" />
          <p className="mt-4 font-display text-xl tracking-tight text-ink">{s.step}</p>
          <p className="mt-2 text-sm leading-relaxed text-body">{s.detail}</p>
          {i < steps.length - 1 && <p className="mt-3 text-xs text-mute sm:hidden">↓</p>}
        </li>
      ))}
    </ol>
  );
}

function ValorBody({ items }: { items: NonNullable<PitchSlide["valor"]> }) {
  return (
    <ul className="mt-10 grid gap-3 lg:grid-cols-3">
      {items.map((v) => (
        <li
          key={v.name}
          className={`border px-5 py-6 ${
            v.highlight ? "border-ink bg-ink text-canvas" : "border-hairline bg-canvas text-ink"
          }`}
        >
          <Icon name={v.icon} size={28} className={v.highlight ? "text-canvas" : "text-ink"} />
          <p className="mt-4 font-display text-xl tracking-tight">{v.name}</p>
          <p className={`mt-3 text-sm leading-relaxed ${v.highlight ? "text-canvas/85" : "text-body"}`}>{v.line}</p>
        </li>
      ))}
    </ul>
  );
}

function EntitiesBody({
  now,
  next,
  revealed,
  onReveal,
}: {
  now: PitchEntity[];
  next: PitchEntity[];
  revealed: boolean;
  onReveal: () => void;
}) {
  return (
    <div className="mt-8 space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Hoy · tiempo (casi) real</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {now.map((e, i) => (
            <EntityChip key={e.name} name={e.name} icon={e.icon} float delayMs={i * 400} />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-hairline" />
        {!revealed ? (
          <Button type="button" size="sm" onClick={onReveal}>
            Mostrar escala
          </Button>
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Se suman</span>
        )}
        <div className="h-px flex-1 bg-hairline" />
      </div>

      <div
        className={`transition-all duration-700 ease-out ${
          revealed ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
        aria-hidden={!revealed}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Investigación → más precisión</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {next.map((e, i) => (
            <span
              key={e.name}
              className={`transition-all duration-500 ease-out ${
                revealed ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
              }`}
              style={{ transitionDelay: revealed ? `${150 + i * 120}ms` : "0ms" }}
            >
              <EntityChip name={e.name} icon={e.icon} strong />
            </span>
          ))}
        </div>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-body">
          Misma fórmula. Más entidades oficiales = priorización más justa, sin reescribir la app.
        </p>
      </div>
    </div>
  );
}

function SlideBody({
  slide,
  entitiesRevealed,
  onRevealEntities,
}: {
  slide: PitchSlide;
  entitiesRevealed: boolean;
  onRevealEntities: () => void;
}) {
  if (slide.layout === "pain") {
    return (
      <>
        <div className="mt-6 flex flex-wrap items-end gap-x-5 gap-y-1">
          <span className="font-display text-[4.5rem] leading-none tracking-[-0.05em] text-ink sm:text-[6.5rem] lg:text-[7.5rem]">
            {slide.painYear ?? "2022"}
          </span>
          <span className="pb-2 font-display text-3xl tracking-tight text-negative sm:text-4xl lg:text-5xl">
            {slide.painPlace ?? "LA MANGA"}
          </span>
        </div>
        {slide.bullets && (
          <ul className="mt-8 max-w-2xl space-y-2.5 border-y border-hairline py-5 text-base text-body sm:text-lg">
            {slide.bullets.map((b) => (
              <li key={b} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        )}
        {slide.quote && (
          <blockquote className="mt-6 max-w-2xl border-l-[3px] border-negative pl-5 text-base text-ink sm:text-lg">
            {slide.quote}
          </blockquote>
        )}
      </>
    );
  }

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

  if (slide.layout === "pipeline" && slide.pipeline) {
    return <PipelineBody steps={slide.pipeline} />;
  }

  if (slide.layout === "valor" && slide.valor) {
    return <ValorBody items={slide.valor} />;
  }

  if (slide.layout === "entities" && slide.entitiesNow && slide.entitiesNext) {
    return (
      <EntitiesBody
        now={slide.entitiesNow}
        next={slide.entitiesNext}
        revealed={entitiesRevealed}
        onReveal={onRevealEntities}
      />
    );
  }

  if (slide.layout === "roles" && slide.roles) {
    return (
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {slide.roles.map((r) => (
          <div key={r.name} className="border border-hairline bg-canvas px-5 py-6">
            <p className="font-display text-2xl tracking-tight text-ink">{r.name}</p>
            <p className="mt-3 text-sm leading-relaxed text-body">{r.line}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {slide.bullets && slide.bullets.length > 0 && (
        <ul className="mt-8 max-w-2xl space-y-3 border-y border-hairline py-6 text-base leading-relaxed text-body sm:text-lg">
          {slide.bullets.map((b) => (
            <li key={b} className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {slide.quote && (
        <blockquote className="mt-8 max-w-2xl border-l-[3px] border-ink pl-5 text-base text-ink sm:text-lg">{slide.quote}</blockquote>
      )}
    </>
  );
}

function SlideCard({
  slide,
  index,
  total,
  entitiesRevealed,
  onRevealEntities,
}: {
  slide: PitchSlide;
  index: number;
  total: number;
  entitiesRevealed: boolean;
  onRevealEntities: () => void;
}) {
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

        <div className="flex flex-1 flex-col justify-center py-6 lg:py-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">{slide.eyebrow}</p>
          <h1 className="mt-3 max-w-4xl font-display text-[1.85rem] leading-[1.05] tracking-[-0.035em] text-ink sm:text-4xl lg:text-[2.6rem]">
            {slide.title}
          </h1>
          <SlideBody slide={slide} entitiesRevealed={entitiesRevealed} onRevealEntities={onRevealEntities} />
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
  const [entitiesRevealed, setEntitiesRevealed] = useState(false);
  const slides = showQa ? PITCH_QA_BACKUP : PITCH_SLIDES;
  const total = slides.length;
  const current = slides[i];
  const onEntitiesSlide = !showQa && current?.layout === "entities";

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
    const onScroll = () => setI(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [showQa]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        if (onEntitiesSlide && !entitiesRevealed && (e.key === " " || e.key === "ArrowRight")) {
          setEntitiesRevealed(true);
          return;
        }
        go(i + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(i - 1);
      } else if (e.key === "e" || e.key === "E") {
        if (onEntitiesSlide) setEntitiesRevealed(true);
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "End") {
        e.preventDefault();
        go(total - 1);
      } else if (e.key === "q" || e.key === "Q") {
        setShowQa((v) => !v);
      } else if (e.key === "d" || e.key === "D") {
        window.location.href = "/";
      } else if (e.key === "f" || e.key === "F") {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i, total, onEntitiesSlide, entitiesRevealed]);

  useEffect(() => {
    setI(0);
    setEntitiesRevealed(false);
    scroller.current?.scrollTo({ left: 0 });
  }, [showQa]);

  useEffect(() => {
    if (current?.layout !== "entities") setEntitiesRevealed(false);
  }, [current?.id, current?.layout]);

  return (
    <div className="tema-bn relative h-dvh overflow-hidden bg-canvas-soft text-ink">
      <style>{`
        @keyframes pitch-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
      `}</style>
      <div
        ref={scroller}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, idx) => (
          <SlideCard
            key={s.id}
            slide={s}
            index={idx}
            total={total}
            entitiesRevealed={entitiesRevealed}
            onRevealEntities={() => setEntitiesRevealed(true)}
          />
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
          {onEntitiesSlide && !entitiesRevealed && (
            <Button type="button" size="sm" className="ml-1 h-8" onClick={() => setEntitiesRevealed(true)}>
              Escala
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="ml-1 hidden h-8 sm:inline-flex" onClick={() => setShowQa((v) => !v)}>
            {showQa ? "Pitch" : "Q&A"}
          </Button>
          <Button asChild variant="outline" size="sm" className="h-8">
            <Link href="/">Demo</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
