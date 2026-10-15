import { useRef, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Pause,
  Play,
  Plus,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Header } from "./Header";
import { useUser } from "../../lib/auth";
import { curriculum } from "../../lib/curriculum";
import { experimentGreeting } from "../../lib/landingExperiment";
import "./experience.css";

const chapters = [
  {
    title: "Make something.",
    label: "Build",
    text: "A real task. A blank editor. An idea that only becomes yours when you bring it to life.",
    detail: "Start small. Write it. Break it. Try again.",
    code: [
      "func greet(name string) string {",
      '  return "Hello, " + name',
      "}",
    ],
  },
  {
    title: "Find your ‘aha’.",
    label: "Understand",
    text: "Stuck is part of the process. Your AI Guide gives you a nudge, a better question, a different way to look at it.",
    detail: "Guidance that leaves the discovery to you.",
    code: [
      "Why return a value",
      "instead of printing it?",
      "Where else could you use it?",
    ],
  },
  {
    title: "Own what you know.",
    label: "Prove",
    text: "Passing the tests is only the beginning. Explain your decisions in an AI audit, then move forward with understanding.",
    detail: "Build. Test. Explain. Unlock the next challenge.",
    code: [
      "01  Submit your implementation",
      "02  Pass the task tests",
      "03  Explain your reasoning",
    ],
  },
];
const goTasks = curriculum
  .filter((task) => task.track === "Go Piscine")
  .slice(0, 5);

function Reveal({
  children,
  enabled,
  className = "",
}: {
  children: ReactNode;
  enabled: boolean;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={enabled ? { opacity: 0, y: 48 } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: enabled ? 0.8 : 0, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function LandingExperience() {
  const { isSignedIn } = useUser();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [name, setName] = useState("world");
  const [upper, setUpper] = useState(false);
  const moving = !reduced && !paused;
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: hero,
    offset: ["start start", "end start"],
  });
  const sculptureY = useTransform(scrollYProgress, [0, 1], [0, 110]);
  const sculptureRotate = useTransform(scrollYProgress, [0, 1], [0, 9]);
  const destination = isSignedIn ? "/dashboard" : "/sign-up";
  const greeting = experimentGreeting(name, upper);

  return (
    <main className="gx-landing" data-motion={moving ? "on" : "off"}>
      <Header />
      <section ref={hero} className="gx-hero gx-wrap">
        <div className="gx-hero-top">
          <span className="gx-eyebrow">
            <i /> A place for becoming.
          </span>
          <button
            className="gx-motion"
            onClick={() => setPaused(!paused)}
            aria-pressed={paused}
            disabled={!!reduced}
          >
            {moving ? <Pause size={13} /> : <Play size={13} />}
            {reduced
              ? "Reduced motion"
              : paused
                ? "Motion paused"
                : "Pause motion"}
          </button>
        </div>
        <div className="gx-hero-grid">
          <div className="gx-hero-copy">
            <h1>
              <span className="gx-word">
                <span>Less watching.</span>
              </span>
              <span className="gx-word">
                <span>
                  More <em>making.</em>
                </span>
              </span>
            </h1>
            <p>
              You don’t learn to build by standing still.
              <br />
              Real projects. A little guidance.
              <br />
              That very good feeling of figuring it out.
            </p>
            <div className="gx-actions">
              <Link className="gx-button" to={destination}>
                {isSignedIn ? "Keep building" : "Start your first task"}
                <ArrowUpRight size={21} />
              </Link>
              <a className="gx-text-link" href="#how-it-works">
                Take a look around <ArrowDown size={17} />
              </a>
            </div>
            <div className="gx-hero-foot">
              <span>Built on 01-edu.</span>
              <span>Powered by your curiosity.</span>
            </div>
          </div>
          <motion.div
            className="gx-sculpture"
            style={
              moving ? { y: sculptureY, rotate: sculptureRotate } : undefined
            }
            aria-hidden="true"
          >
            <div className="gx-orbit gx-orbit-one" />
            <div className="gx-orbit gx-orbit-two" />
            <div className="gx-core">
              <span>
                what if<span className="gx-cursor">_</span>
              </span>
              <small>is a good place to start.</small>
            </div>
            <div className="gx-code-slab">
              <div>
                <Terminal size={14} />
                <span>your-next-idea.go</span>
                <i />
              </div>
              <pre>
                <span>// A small beginning.</span>
                {"\n\n"}
                <b>func</b>
                {" build() {\n  "}
                <strong>try</strong>
                {"()\n  "}
                <strong>learn</strong>
                {"()\n  "}
                <strong>repeat</strong>
                {"()\n}"}
              </pre>
            </div>
            <div className="gx-spark">✳</div>
            <div className="gx-sculpture-label">
              A little messy.
              <br />
              <em>Entirely yours.</em>
            </div>
            <span className="gx-coordinate">IDEAS → REAL THINGS</span>
          </motion.div>
        </div>
        <div className="gx-section-foot">
          <span>01 / THE START OF SOMETHING</span>
          <a href="#how-it-works">
            Keep your curiosity moving <ArrowDown size={15} />
          </a>
        </div>
      </section>
      <div className="gx-ticker" aria-label="Build. Break. Understand. Repeat.">
        <div className="gx-ticker-track" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>
              BUILD <i>✳</i> BREAK <i>↗</i> UNDERSTAND <i>✳</i> REPEAT{" "}
              <i>↗</i>
            </span>
          ))}
        </div>
      </div>
      <section id="how-it-works" className="gx-method">
        <div className="gx-wrap">
          <Reveal enabled={moving} className="gx-section-heading">
            <span className="gx-eyebrow">02 / NOT ANOTHER WATCHLIST</span>
            <h2>
              The work is yours.
              <br />
              <em>The breakthrough, too.</em>
            </h2>
            <p>
              No shortcut around the good part.
              <br />
              Just the right support to get you there.
            </p>
          </Reveal>
          <div className="gx-method-grid">
            <div
              className="gx-chapters"
              role="tablist"
              aria-label="How learning works"
            >
              {chapters.map((item, index) => (
                <button
                  key={item.label}
                  id={`chapter-${index}`}
                  role="tab"
                  aria-selected={chapter === index}
                  aria-controls="chapter-content"
                  tabIndex={chapter === index ? 0 : -1}
                  onClick={() => setChapter(index)}
                  onKeyDown={(event) => {
                    const next =
                      event.key === "ArrowDown" || event.key === "ArrowRight"
                        ? (index + 1) % 3
                        : event.key === "ArrowUp" || event.key === "ArrowLeft"
                          ? (index + 2) % 3
                          : event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? 2
                              : null;
                    if (next !== null) {
                      event.preventDefault();
                      setChapter(next);
                      document.getElementById(`chapter-${next}`)?.focus();
                    }
                  }}
                >
                  <span>0{index + 1}</span>
                  <div>
                    <h3>{item.label}</h3>
                    <p>{item.detail}</p>
                  </div>
                  <ArrowUpRight />
                </button>
              ))}
            </div>
            <div
              id="chapter-content"
              role="tabpanel"
              aria-labelledby={`chapter-${chapter}`}
              className="gx-chapter-panel"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={chapter}
                  initial={moving ? { opacity: 0, y: 20 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: moving ? 0.28 : 0 }}
                >
                  <div className="gx-chapter-art" data-chapter={chapter}>
                    <span className="gx-art-number">0{chapter + 1}</span>
                    <div className="gx-art-code">
                      {chapters[chapter].code.map((line, index) => (
                        <motion.p
                          key={line}
                          initial={moving ? { opacity: 0, x: 15 } : false}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: moving ? index * 0.15 : 0 }}
                        >
                          {line}
                        </motion.p>
                      ))}
                    </div>
                    <span className="gx-art-symbol">
                      {chapter === 0 ? "{ }" : chapter === 1 ? "?" : "↗"}
                    </span>
                  </div>
                  <span className="gx-demo-label">
                    Illustration of the learning process
                  </span>
                  <h3>{chapters[chapter].title}</h3>
                  <p>{chapters[chapter].text}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>
      <section id="playground" className="gx-lab gx-wrap">
        <Reveal enabled={moving} className="gx-lab-copy">
          <span className="gx-eyebrow">03 / FOLLOW THE “WHAT IF?”</span>
          <h2>
            A little change.
            <br />
            <em>A new possibility.</em>
          </h2>
          <p>
            Pull on a thread. Change a value. See what happens. There’s room to
            experiment before you know exactly what you’re doing.
          </p>
          <Link className="gx-text-link" to="/playground">
            Find your playground <ArrowUpRight size={21} />
          </Link>
          <span className="gx-hand-note">Go on. Make it yours. ↗</span>
        </Reveal>
        <Reveal enabled={moving} className="gx-experiment">
          <div className="gx-experiment-top">
            <span>
              <i /> THE TINY EXPERIMENT
            </span>
            <Sparkles size={18} />
          </div>
          <div className="gx-input-area">
            <label htmlFor="hello-name">Who are we saying hello to?</label>
            <div className="gx-name-field">
              <span>“</span>
              <input
                id="hello-name"
                value={name}
                maxLength={28}
                onChange={(event) => setName(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <span>”</span>
            </div>
            <button
              className="gx-switch"
              onClick={() => setUpper(!upper)}
              aria-pressed={upper}
            >
              <span>{upper && <Check size={12} />}</span>Say it a little louder
            </button>
          </div>
          <div className="gx-live-output" role="status" aria-live="polite">
            <span>
              THE RESULT <i>LIVE</i>
            </span>
            <AnimatePresence mode="wait">
              <motion.p
                key={`${name}-${upper}`}
                initial={moving ? { opacity: 0, y: 9 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                {greeting}
                <span className="gx-cursor">▌</span>
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="gx-demo-label">
            A live text experiment, not a code execution sandbox.
          </p>
        </Reveal>
      </section>
      <section id="curriculum" className="gx-path-section">
        <div className="gx-wrap">
          <Reveal enabled={moving} className="gx-path-heading">
            <div>
              <span className="gx-eyebrow">
                04 / ONE STEP BECOMES A JOURNEY
              </span>
              <h2>
                Start with hello.
                <br />
                <em>See where you go.</em>
              </h2>
            </div>
            <div>
              <p>
                A structured path through real tasks. Build your foundations in
                Go, then explore the rest of the curriculum.
              </p>
              <Link className="gx-text-link" to="/curriculum">
                Explore the full curriculum <ArrowUpRight size={20} />
              </Link>
            </div>
          </Reveal>
          <div className="gx-task-path">
            <div className="gx-path-line" />
            {goTasks.map((task, index) => (
              <Reveal key={task.slug} enabled={moving} className="gx-path-stop">
                <span className="gx-path-dot">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <span>GO PISCINE</span>
                  <h3>{task.title}</h3>
                  <ArrowRight size={22} />
                </div>
              </Reveal>
            ))}
          </div>
          <p className="gx-path-caption">
            The beginning of the curriculum · Preview, not your personal
            progress
          </p>
          <div className="gx-next-path">
            <span>Then, keep going.</span>
            <span>
              JavaScript <Plus size={14} /> Projects <Plus size={14} /> New ways
              to think <ArrowUpRight size={18} />
            </span>
          </div>
        </div>
      </section>
      <section className="gx-finale">
        <div className="gx-wrap">
          <Reveal enabled={moving}>
            <span className="gx-eyebrow">YOUR NEXT CHAPTER IS UNWRITTEN.</span>
            <h2>
              Make something
              <br />
              <em>of your curiosity.</em>
              <span className="gx-finale-spark" aria-hidden="true">
                ✳
              </span>
            </h2>
            <Link className="gx-button" to={destination}>
              {isSignedIn ? "Back to building" : "Let’s build something"}
              <ArrowUpRight size={23} />
            </Link>
          </Reveal>
          <div className="gx-finale-bottom">
            <span>No perfect start required.</span>
            <span>Build. Learn. Prove.</span>
          </div>
        </div>
      </section>
      <footer className="gx-footer gx-wrap">
        <div>
          <Link to="/">
            Gauntlex<span>↗</span>
          </Link>
          <p>A little further, every day.</p>
        </div>
        <nav aria-label="Footer">
          <Link to="/curriculum">Curriculum</Link>
          <Link to="/playground">Playground</Link>
          <Link to="/about">About</Link>
          <a
            href="#top"
            onClick={(event) => {
              event.preventDefault();
              window.scrollTo({
                top: 0,
                behavior: moving ? "smooth" : "instant",
              });
            }}
          >
            Back to top ↑
          </a>
        </nav>
      </footer>
    </main>
  );
}
