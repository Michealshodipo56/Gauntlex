import { ArrowRight, BrainCircuit, CheckCircle2, Code2, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Footer } from "../components/landing/Footer";
import { Header } from "../components/landing/Header";

const PRINCIPLES = [
  {
    icon: Code2,
    number: "01",
    title: "Build real things",
    description: "Learn through practical projects that turn concepts into skills you can use beyond the lesson.",
    color: "bg-[#E9FFC1] text-[#11121B]",
  },
  {
    icon: BrainCircuit,
    number: "02",
    title: "Think with guidance",
    description: "Get helpful prompts, explanations, and direction while keeping the important problem-solving work yours.",
    color: "bg-[#EEE9FF] text-[#6A30FF]",
  },
  {
    icon: ShieldCheck,
    number: "03",
    title: "Prove understanding",
    description: "Complete an AI-guided audit after each project so progress reflects what you truly understand.",
    color: "bg-[#FFF1B8] text-[#11121B]",
  },
] as const;

const JOURNEY = ["Learn", "Build", "Run", "Audit", "Progress"] as const;

export function AboutPage() {
  return (
    <div className="min-h-screen overflow-hidden bg-[#F8F8FA] text-[#11121B]">
      <Header />

      <main>
        <section className="relative border-b border-slate-200/80 px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8 lg:pt-24">
          <div className="pointer-events-none absolute left-[-8rem] top-14 h-72 w-72 rounded-full bg-[#BDFB47]/20 blur-3xl" />
          <div className="pointer-events-none absolute right-[-6rem] top-8 h-80 w-80 rounded-full bg-[#6A30FF]/15 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.08fr_.92fr] lg:gap-16">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#6A30FF]/15 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-[0.16em] text-[#6A30FF] shadow-sm">
                <Sparkles size={15} /> About Gauntlex
              </div>
              <h1 className="max-w-4xl text-5xl font-black leading-[.96] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
                Learn by building.
                <span className="mt-2 block w-fit rounded-xl bg-[#BDFB47] px-3 py-1">Grow by proving.</span>
              </h1>
              <p className="mt-7 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
                Gauntlex is an AI-guided, project-based learning platform designed to help ambitious learners turn practice into real, measurable skill.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link to="/sign-up" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6A30FF] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-[#5723E8]">
                  Start building <ArrowRight size={17} />
                </Link>
                <Link to="/playground" className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold transition hover:-translate-y-0.5 hover:border-slate-400">
                  Explore the playground
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -inset-4 rotate-3 rounded-[2rem] bg-[#BDFB47]" />
              <div className="relative overflow-hidden rounded-[2rem] bg-[#11131D] p-7 text-white shadow-2xl sm:p-10">
                <p className="font-mono text-xs uppercase tracking-[.22em] text-[#BDFB47]">Our mission</p>
                <p className="mt-5 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                  Make rigorous technical learning feel clear, practical, and possible.
                </p>
                <div className="mt-9 grid grid-cols-2 gap-3">
                  {["Real projects", "Helpful AI", "Skill audits", "Visible progress"].map((item) => (
                    <div key={item} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs font-semibold text-slate-200 sm:text-sm">
                      <CheckCircle2 size={16} className="shrink-0 text-[#BDFB47]" /> {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#6A30FF]">How we think</p>
              <h2 className="mt-3 text-4xl font-black tracking-[-.045em] sm:text-5xl">A better way to learn technical skills.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">Less passive watching. More deliberate practice, thoughtful guidance, and evidence that the skill is really yours.</p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {PRINCIPLES.map(({ icon: Icon, number, title, description, color }) => (
                <article key={number} className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-7">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}><Icon size={23} /></div>
                    <span className="font-mono text-sm font-bold text-slate-300">{number}</span>
                  </div>
                  <h3 className="mt-8 text-2xl font-black tracking-tight">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6 sm:pb-24 lg:px-8">
          <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#11131D] px-6 py-12 text-white sm:px-10 sm:py-16 lg:px-14">
            <div className="grid items-center gap-12 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#BDFB47]">The Gauntlex loop</p>
                <h2 className="mt-3 text-4xl font-black tracking-[-.04em]">Every step moves you forward.</h2>
                <p className="mt-4 max-w-lg text-sm leading-7 text-slate-300">Projects unlock in sequence. The AI Guide helps you think, automated checks validate your work, and the AI Auditor confirms your understanding before you advance.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {JOURNEY.map((step, index) => (
                  <div key={step} className={`relative rounded-2xl border p-4 ${index === JOURNEY.length - 1 ? "border-[#BDFB47] bg-[#BDFB47] text-[#11121B]" : "border-white/10 bg-white/5"}`}>
                    <span className={`font-mono text-[10px] ${index === JOURNEY.length - 1 ? "text-black/50" : "text-slate-500"}`}>0{index + 1}</span>
                    <p className="mt-7 text-sm font-extrabold">{step}</p>
                    {index < JOURNEY.length - 1 && <ArrowRight size={14} className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 text-[#BDFB47] sm:block" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 pb-24 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-[2rem] border border-[#6A30FF]/10 bg-gradient-to-br from-[#F1ECFF] to-white p-8 sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[.2em] text-[#6A30FF]">Ready when you are</p>
              <h2 className="mt-3 text-3xl font-black tracking-[-.04em] sm:text-4xl">Your next skill starts with one real project.</h2>
            </div>
            <Link to="/sign-up" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#BDFB47] px-6 py-3.5 text-sm font-extrabold text-[#11121B] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#ACED30]">
              Join Gauntlex <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
