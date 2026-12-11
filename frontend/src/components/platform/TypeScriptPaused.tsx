import { Link } from "react-router-dom";

export function TypeScriptPaused() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-5 text-center text-white">
      <div className="max-w-md rounded-3xl border border-white/10 bg-[#101522] p-8">
        <p className="text-xs font-black uppercase tracking-[.2em] text-lime">Coming soon</p>
        <h1 className="mt-4 text-2xl font-black">TypeScript is temporarily closed</h1>
        <p className="mt-4 text-sm leading-6 text-slate-300">
          We’re finishing the checks that verify each task before it unlocks the next one.
          Your existing progress is saved. Choose another course while we complete this work.
        </p>
        <Link to="/learn" className="mt-6 inline-flex rounded-xl bg-lime px-5 py-3 text-sm font-bold text-slate-950">
          Explore available courses
        </Link>
      </div>
    </main>
  );
}
