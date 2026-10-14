import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowRight, Code2, Lightbulb, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { previewCanPlay, previewKeyboardChapter } from "../../lib/heroPreview";

const CHAPTERS = [
  { name: "Build", title: "It starts with a little curiosity." },
  { name: "Understand", title: "Then comes the “oh, I get it.”" },
  { name: "Grow", title: "One breakthrough leads to another." },
];

function BuildScene({ reduced }: { reduced: boolean }) {
  const lines = [
    <><span className="code-comment">// A small beginning.</span></>,
    <>&nbsp;</>,
    <><span className="code-purple">func</span> <span className="code-blue">greet</span>() <span className="code-lime">string</span> {"{"}</>,
    <>  <span className="code-purple">return</span> <span className="code-gold">"Hello, Gauntlex!"</span></>,
    <>{"}"}</>,
    <>&nbsp;</>,
    <><span className="code-comment">// Now make it yours.</span></>,
  ];
  return <div className="hero-code-scene">
    <div className="hero-code-header"><span><Code2 size={14}/>hello.go</span><span>Go</span></div>
    <div className="hero-code-lines" aria-label="Example Go greeting function">
      {lines.map((line, index) => <motion.div className={`hero-code-line ${index === 3 ? "hero-code-focus" : ""}`} key={index} initial={{ opacity: reduced ? 1 : 0, x: reduced ? 0 : 9 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduced ? 0 : .13 * index + .1, duration: .3 }}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><code>{line}</code></motion.div>)}
    </div>
    <div className="hero-code-footer" aria-hidden="true"><span className="hero-code-caret"/></div>
  </div>;
}

function UnderstandScene({ reduced }: { reduced: boolean }) {
  const [hint, setHint] = useState(false);
  return <div className="hero-guide-scene">
    <div className="hero-guide-identity"><span><Sparkles size={17}/></span><div><strong>A guide, not an answer sheet.</strong><small>Example conversation</small></div></div>
    <motion.div initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15 }} className="hero-guide-question">Why return the greeting instead of printing it?</motion.div>
    <motion.div initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .4 }} className="hero-guide-response"><Lightbulb size={17}/><p>Imagine using that greeting on a web page instead of in a terminal. What would the caller need?</p></motion.div>
    <button className="hero-hint-button" aria-expanded={hint} onClick={() => setHint(value => !value)}>{hint ? "Hide the hint" : "Give me a small hint"}<ArrowRight size={14}/></button>
    <AnimatePresence initial={false}>{hint && <motion.p className="hero-hint" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>Think about separating the value you create from where it’s displayed.</motion.p>}</AnimatePresence>
  </div>;
}

function GrowScene({ reduced }: { reduced: boolean }) {
  return <div className="hero-grow-scene">
    <svg viewBox="0 0 420 220" fill="none" className="hero-growth-path" aria-hidden="true">
      <path d="M55 176 C115 176 100 110 178 110 S267 42 356 42" stroke="#dcd9e4" strokeWidth="2" strokeDasharray="4 7"/>
      <motion.path d="M55 176 C115 176 100 110 178 110 S267 42 356 42" stroke="#6a30ff" strokeWidth="2.5" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, delay: .1, ease: "easeInOut" }}/>
      {[{x:55,y:176,n:"01",label:"Build"},{x:178,y:110,n:"02",label:"Understand"},{x:356,y:42,n:"03",label:"Go further"}].map((node,index) => <motion.g key={node.n} initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : index * .55 }}>
        <circle cx={node.x} cy={node.y} r="24" fill={index===2?"#bdfb47":index===1?"#6a30ff":"#11121b"}/>
        <text x={node.x} y={node.y+4} textAnchor="middle" fill={index===2?"#11121b":"#fff"} fontFamily="monospace" fontSize="12">{node.n}</text>
        <text x={node.x} y={node.y+43} textAnchor="middle" fill="#666778" fontSize="11">{node.label}</text>
      </motion.g>)}
    </svg>
    <div className="hero-grow-footer"><span>Small steps. Real momentum.</span><Link to="/curriculum" aria-label="Explore the curriculum"><ArrowRight size={18}/></Link></div>
  </div>;
}

/** A pausable product illustration, not an execution or progression simulator. */
export function HeroArt() {
  const [chapter, setChapter] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const reduced = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const visible = useInView(root, { amount: .35 });
  const progress = useMotionValue(0);
  const rotateX = useSpring(0, { stiffness: 120, damping: 24 });
  const rotateY = useSpring(0, { stiffness: 120, damping: 24 });
  const id = useId();
  const active = previewCanPlay({ playing, visible, pageVisible, focused, reduced });
  useEffect(() => {
    const change = () => setPageVisible(document.visibilityState === "visible");
    change(); document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    if (!active) return;
    const controls = animate(progress, 1, { duration: 7 * (1 - progress.get()), ease: "linear", onComplete: () => { progress.set(0); setChapter(value => (value + 1) % CHAPTERS.length); } });
    return () => controls.stop();
  }, [active, chapter, cycle, progress]);
  const choose = (index: number) => { setPlaying(false); progress.set(1); setChapter(index); };

  return <motion.div ref={root} className="hero-art" initial={{ opacity: 0, y: reduced ? 0 : 30, rotate: reduced ? 0 : 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: .95, delay: .25, ease: [.22,1,.36,1] }}>
    <svg className="hero-orbit-line" viewBox="0 0 600 600" aria-hidden="true" fill="none"><motion.path d="M520 72 C650 250 568 545 319 553 C126 559 10 447 43 298 C64 209 109 178 166 182" stroke="#6a30ff" strokeOpacity=".18" strokeWidth="1" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay: .5 }}/></svg>
    <motion.div className="hero-canvas" style={{ rotateX, rotateY, transformPerspective: 1200 }}
      onPointerMove={event => { if (reduced || event.pointerType !== "mouse") return; const rect = event.currentTarget.getBoundingClientRect(); rotateX.set(-((event.clientY-rect.top)/rect.height-.5)*3); rotateY.set(((event.clientX-rect.left)/rect.width-.5)*3); }}
      onPointerLeave={() => { rotateX.set(0); rotateY.set(0); }}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="hero-canvas-top"><span><span className="hero-canvas-dot"/>The making of a developer</span><div>
        <button aria-label="Restart preview" onClick={() => { setChapter(0); setCycle(value => value + 1); progress.set(0); setFocused(false); setPlaying(true); }}><RotateCcw size={13}/></button>
        {!reduced && <button aria-label={playing ? "Pause preview" : "Play preview"} onClick={() => { if (progress.get() >= 1) progress.set(0); setFocused(false); setPlaying(value => !value); }}>{playing ? <Pause size={13}/> : <Play size={13}/>}</button>}
      </div></div>
      <div className="hero-chapter-title"><span aria-hidden="true">0{chapter+1}</span><AnimatePresence mode="wait" initial={false}><motion.h2 key={chapter} initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -6 }} transition={{ duration: .2 }}>{CHAPTERS[chapter].title}</motion.h2></AnimatePresence></div>
      <div className="hero-scene-window" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${chapter}`}>
        <AnimatePresence mode="wait" initial={false}><motion.div key={`${chapter}-${cycle}`} className="hero-scene" initial={{ opacity: 0, x: reduced ? 0 : 18, filter: reduced ? "none" : "blur(3px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: reduced ? 0 : -12 }} transition={{ duration: .3, ease: [.22,1,.36,1] }}>
          {chapter===0 ? <BuildScene reduced={reduced}/> : chapter===1 ? <UnderstandScene reduced={reduced}/> : <GrowScene reduced={reduced}/>}
        </motion.div></AnimatePresence>
      </div>
      <div className="hero-chapter-tabs" role="tablist" aria-label="Learning preview chapters">
        {CHAPTERS.map((item,index) => <button key={item.name} ref={element => { tabs.current[index] = element; }} id={`${id}-tab-${index}`} role="tab" aria-selected={chapter===index} aria-controls={`${id}-panel`} tabIndex={chapter===index?0:-1} onClick={() => choose(index)} onKeyDown={event => {
          const next = previewKeyboardChapter(event.key, index, CHAPTERS.length);
          if (next!==null) { event.preventDefault(); choose(next); tabs.current[next]?.focus(); }
        }}><span className="hero-tab-track">{chapter===index && <motion.span className="hero-tab-fill" style={{ scaleX: reduced ? 1 : progress }}/>}</span><span><small>0{index+1}</small>{item.name}</span></button>)}
      </div>
    </motion.div>
    <div className="hero-art-note"><span className="font-hand">A little further, every day.</span><span>Interactive preview · not a live session</span></div>
  </motion.div>;
}
