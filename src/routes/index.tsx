// Page content and input controls. Scroll rules live in stages.ts; this file only requests a stage.
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { bouquets } from "../data/bouquets";
import {
  consumeWheel,
  clampStage,
  createDirector,
  createWheelGesture,
  LAST_STAGE,
  startTransition,
  type Director,
} from "../florist/stages";

const FloristScene = lazy(() => import("../components/florist/FloristScene"));

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { stage?: number } => {
    const value = Number(search["stage"]);
    return Number.isInteger(value) && value >= 1 && value <= LAST_STAGE ? { stage: value } : {};
  },
  head: () => ({
    meta: [
      { title: "Billet Doux — Every bouquet is a letter" },
      {
        name: "description",
        content:
          "A florist where six bouquets are written like letters: dear you, I’m sorry, thank you, well done, I miss you and yours, always.",
      },
      { property: "og:title", content: "Billet Doux — Every bouquet is a letter" },
      { property: "og:description", content: "Six bouquets, each written for one thing you mean to say." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500;1,600&display=swap",
      },
    ],
  }),
  component: Florist,
});

const stageNames = [
  "The ranunculus",
  ...bouquets.map((b) => b.salutation.replace(/,$/, "")),
  "Six letters",
  "Choose your letter",
];

function Florist() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [stage, setStage] = useState(() => clampStage(search.stage ?? 0));
  const [delay, setDelay] = useState(0.2);
  const [sceneReady, setSceneReady] = useState(false);
  const directorRef = useRef<Director | null>(null);
  if (!directorRef.current) directorRef.current = createDirector(stage);
  const director = directorRef.current;
  const wheelGesture = useRef(createWheelGesture());
  const touchY = useRef<number | null>(null);

  const go = useCallback(
    (target: number) => {
      if (!startTransition(director, target)) return;
      setDelay(director.duration * 0.55);
      setStage(director.to);
      void navigate({ search: director.to === 0 ? {} : { stage: director.to }, replace: true });
    },
    [director, navigate],
  );

  useEffect(() => {
    director.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) event.preventDefault();
      const direction = consumeWheel(wheelGesture.current, {
        now: performance.now(),
        deltaY: event.deltaY,
        deltaX: event.deltaX,
        deltaMode: event.deltaMode,
        busy: director.active,
        ctrlKey: event.ctrlKey,
      });
      if (direction) go(director.to + direction);
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("button, a") &&
        (event.key === " " || event.key === "Enter")
      )
        return;
      if (["ArrowDown", "PageDown", " ", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        go(director.to + 1);
      } else if (["ArrowUp", "PageUp", "ArrowLeft"].includes(event.key)) {
        event.preventDefault();
        go(director.to - 1);
      } else if (event.key === "Home") go(0);
      else if (event.key === "End") go(LAST_STAGE);
    };
    const onTouchStart = (event: TouchEvent) => {
      touchY.current = event.touches[0]?.clientY ?? null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const end = event.changedTouches[0]?.clientY;
      if (touchY.current === null || end === undefined) return;
      const dy = touchY.current - end;
      touchY.current = null;
      if (Math.abs(dy) > 40) go(director.to + (dy > 0 ? 1 : -1));
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    if (import.meta.env.DEV) {
      // Dev hook: __florist.go(n) jumps to a stage, __florist.finish() ends the running transition.
      (window as unknown as Record<string, unknown>)["__florist"] = {
        go,
        director,
        finish: () => {
          if (director.active) director.t = 0.9999;
          director.intro = 1;
        },
      };
    }
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [director, go]);

  const bouquet = stage >= 1 && stage <= 6 ? bouquets[stage - 1] : undefined;
  const rootStyle = {
    "--fl-bg": bouquet?.bg ?? (stage === 0 ? "#f4efe8" : "#f3ebe1"),
    "--fl-ink": bouquet?.dark ? "#f6efe2" : "#2c1c20",
    "--fl-accent": bouquet?.accent ?? "#b24a5f",
  } as CSSProperties;
  const panelStyle = { animationDelay: `${delay}s` } as CSSProperties;

  return (
    <div
      className="fl-root"
      style={rootStyle}
      data-stage={stage}
      data-scene-ready={sceneReady ? "" : undefined}
    >
      {bouquet && (
        <div key={bouquet.id} className="fl-ghost" style={panelStyle} aria-hidden="true">
          {bouquet.word}
        </div>
      )}

      <main className="fl-main" aria-live="polite">
        {stage === 0 && (
          <section key="hero" className="fl-panel fl-hero" style={panelStyle}>
            <h1>
              Billet <em>Doux</em>
            </h1>
            <p className="fl-kicker">Every bouquet is a letter</p>
            <button className="fl-cue" onClick={() => go(1)}>
              Open the first letter <ArrowDown size={14} />
            </button>
          </section>
        )}
        {bouquet && (
          <section key={bouquet.id} className="fl-panel" style={panelStyle}>
            <div className="fl-left">
              <span className="fl-kicker">
                <b>N° {String(stage).padStart(2, "0")}</b>
                <i />
                {bouquet.name}
              </span>
              <h2>
                {bouquet.title[0]}
                <br />
                {bouquet.title[1]}
                <br />
                <em>{bouquet.title[2]}</em>
              </h2>
              <p>{bouquet.line}</p>
              <p className="fl-send">
                <span>{bouquet.salutation.replace(/,$/, "")} · hand-tied from</span>
                <em>{bouquet.price}</em>
              </p>
            </div>
            <dl className="fl-right">
              <div>
                <dt>In the letter</dt>
                <dd>{bouquet.stems}</dd>
              </div>
              <div>
                <dt>Send it for</dt>
                <dd>{bouquet.sendFor}</dd>
              </div>
              <div>
                <dt>The card reads</dt>
                <dd>
                  <em>{bouquet.card}</em>
                </dd>
              </div>
            </dl>
          </section>
        )}
        {stage === 7 && (
          <section key="lineup" className="fl-panel fl-finale" style={panelStyle}>
            <h2>
              Six letters,
              <br />
              <em>one garden.</em>
            </h2>
            <p>Everything you have been meaning to say, side by side.</p>
            <button className="fl-cta" onClick={() => go(8)}>
              Choose your letter <ArrowRight size={16} />
            </button>
          </section>
        )}
        {stage === 8 && (
          <section key="choose" className="fl-panel fl-finale" style={panelStyle}>
            <h2>
              Which one
              <br />
              <em>is yours?</em>
            </h2>
            <p>Pick the words first. The flowers follow.</p>
            <div className="fl-choices">
              {bouquets.map((b, i) => (
                <button key={b.id} onClick={() => go(i + 1)}>
                  <span>{b.salutation}</span>
                  <small>{b.price}</small>
                </button>
              ))}
            </div>
            <button className="fl-link" onClick={() => go(0)}>
              Read it again from the top
            </button>
          </section>
        )}
      </main>

      <div className="fl-canvas" aria-hidden="true">
        <ClientOnly fallback={null}>
          <Suspense fallback={null}>
            <FloristScene director={director} onReady={() => setSceneReady(true)} />
          </Suspense>
        </ClientOnly>
      </div>

      <header className="fl-top">
        <button className="fl-brand" onClick={() => go(0)} aria-label="Billet Doux, back to the start">
          Billet <em>Doux</em>
        </button>
        <nav aria-label="Sections">
          <button onClick={() => go(1)}>Letters</button>
          <button onClick={() => go(7)}>All six</button>
          <button onClick={() => go(8)}>Choose yours</button>
        </nav>
      </header>

      {bouquet && (
        <p className="fl-count" aria-hidden="true">
          N° <b>{String(stage).padStart(2, "0")}</b> / 06
        </p>
      )}
      <nav className="fl-progress" aria-label="Letters">
        <button
          className="fl-arrow"
          aria-label="Previous"
          disabled={stage === 0}
          onClick={() => go(stage - 1)}
        >
          <ArrowLeft size={16} />
        </button>
        {stageNames.map((name, i) => (
          <button
            key={name}
            className="fl-dash"
            aria-label={`Go to: ${name}`}
            aria-current={i === stage ? "step" : undefined}
            onClick={() => go(i)}
          />
        ))}
        <button
          className="fl-arrow"
          aria-label="Next"
          disabled={stage === LAST_STAGE}
          onClick={() => go(stage + 1)}
        >
          <ArrowRight size={16} />
        </button>
      </nav>
      <svg className="fl-stamp" viewBox="0 0 100 100" aria-hidden="true">
        <rect x="3" y="3" width="94" height="94" fill="none" stroke="currentColor" />
        <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeDasharray="1.5 2.5" />
        <path id="fl-stamp-ring" d="M50 50 m-33 0 a33 33 0 1 1 66 0 a33 33 0 1 1 -66 0" fill="none" />
        <text>
          <textPath href="#fl-stamp-ring">BILLET DOUX · HAND TIED · WRITTEN IN PETALS ·</textPath>
        </text>
        <path d="M38 46 l12 9 l12 -9 M38 46 h24 v14 h-24 z" fill="none" stroke="currentColor" />
      </svg>
    </div>
  );
}
