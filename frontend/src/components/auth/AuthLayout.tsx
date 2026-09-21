import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../landing/Logo";
import { useSignIn, useSignUp } from "@clerk/clerk-react";
import { Mail, Lock, Eye, EyeOff, User } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { SiGithub } from "react-icons/si";
import boyImg from "../../assets/boy.webp";

interface AuthLayoutProps {
  mode: "sign-in" | "sign-up";
}

export function AuthLayout({ mode }: AuthLayoutProps) {
  const isSignIn = mode === "sign-in";
  const navigate = useNavigate();

  const { signIn, isLoaded: isSignInLoaded, setActive: setSignInActive } = useSignIn();
  const { signUp, isLoaded: isSignUpLoaded, setActive: setSignUpActive } = useSignUp();

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      if (isSignIn) {
        if (!isSignInLoaded) return;
        const result = await signIn.create({
          identifier: email,
          password,
        });

        if (result.status === "complete") {
          await setSignInActive({ session: result.createdSessionId });
          navigate("/dashboard");
        } else {
          setErrorMsg("Additional verification required.");
        }
      } else {
        if (!isSignUpLoaded) return;
        const result = await signUp.create({
          emailAddress: email,
          password,
          firstName: name.split(" ")[0] || name,
          lastName: name.split(" ").slice(1).join(" ") || "",
        });

        if (result.status === "complete") {
          await setSignUpActive({ session: result.createdSessionId });
          navigate("/dashboard");
        } else {
          setErrorMsg("Account created! Please check your email to verify.");
        }
      }
    } catch (err: any) {
      const msg = err.errors?.[0]?.message || err.message || "Authentication failed. Please check your credentials.";
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // OAuth Handler
  const handleOAuth = async (strategy: "oauth_github" | "oauth_google") => {
    try {
      if (isSignIn && isSignInLoaded) {
        await signIn.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: "/dashboard",
        });
      } else if (!isSignIn && isSignUpLoaded) {
        await signUp.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: "/dashboard",
        });
      }
    } catch (err: any) {
      setErrorMsg(err.message || "OAuth redirect failed.");
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#EAE8F4] flex items-center justify-center p-3 sm:p-6 lg:p-10 font-sans relative overflow-hidden select-none">
      {/* CORNER BACKGROUND DECORATIVE SHAPES */}
      {/* Top-Right Lime Green + Purple Triangles */}
      <div className="absolute top-0 right-0 pointer-events-none z-0">
        {/* Purple circle blob */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#6A30FF] rounded-bl-full opacity-90" />
        {/* Lime green triangle banner cut */}
        <div
          className="absolute top-0 right-0 w-96 h-48 bg-[#BDFB47]"
          style={{ clipPath: "polygon(100% 0, 0 0, 100% 100%)" }}
        />
      </div>

      {/* Bottom-Left Lime Green + Purple Triangles */}
      <div className="absolute bottom-0 left-0 pointer-events-none z-0">
        {/* Purple circle blob */}
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#6A30FF] rounded-tr-full opacity-90" />
        {/* Lime green triangle banner cut */}
        <div
          className="absolute bottom-0 left-0 w-96 h-48 bg-[#BDFB47]"
          style={{ clipPath: "polygon(0 100%, 0 0, 100% 100%)" }}
        />
      </div>

      {/* MAIN CONTAINER CARD */}
      <div className="relative z-10 w-full max-w-6xl rounded-3xl sm:rounded-[36px] bg-white shadow-2xl flex flex-col lg:flex-row overflow-hidden min-h-[640px] border border-white/60">
        {/* LEFT COLUMN: Visuals & Features */}
        <div className="flex-1 p-6 sm:p-10 lg:p-11 flex flex-col justify-between relative bg-white overflow-hidden">
          {/* Top Logo */}
          <div className="flex items-center justify-between z-10">
            <Link to="/" className="inline-block">
              <Logo size={34} showWordmark showTagline />
            </Link>
          </div>

          {/* Main Content Area */}
          <div className="py-4 z-10 space-y-4">
            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#11121B] tracking-tight leading-[1.12]">
              A harder
              <br />
              path for a
              <br />
              <span className="relative inline-block mr-2.5">
                <span className="rounded-xl bg-[#BDFB47] px-3.5 py-0.5 text-slate-950 font-black shadow-2xs transform -rotate-1 inline-block">
                  brighter
                </span>
                <svg
                  className="absolute -bottom-2.5 left-0 w-full h-3 text-[#6A30FF] pointer-events-none"
                  viewBox="0 0 140 14"
                  fill="none"
                >
                  <path
                    d="M4 10 C 35 2, 70 14, 105 4 C 120 0, 130 8, 136 6"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              you.
            </h1>

            {/* Description */}
            <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-md leading-relaxed pt-1">
              Project-based learning, built on the 01-edu curriculum. Real problems. Real progress.
            </p>

            {/* 3 Feature Pills */}
            <div className="space-y-3 pt-2 max-w-sm">
              {/* Feature 1 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEE9FF] text-[#6A30FF] font-black text-xs shadow-2xs">
                  01
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">01-edu curriculum</h4>
                  <p className="text-[11px] text-slate-500 font-medium">The same project-based model used by 01-style schools.</p>
                </div>
              </div>

              {/* Feature 2 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E9FFC1] text-emerald-950 font-black text-sm shadow-2xs">
                  🧠
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">AI Guide & Auditor</h4>
                  <p className="text-[11px] text-slate-500 font-medium">Get unstuck. Prove you understand.</p>
                </div>
              </div>

              {/* Feature 3 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F0ECFF] text-[#6A30FF] font-black text-xs shadow-2xs font-mono">
                  &lt;/&gt;
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">Practice anytime</h4>
                  <p className="text-[11px] text-slate-500 font-medium">Use the Gauntlex Playground in any language.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Doodles & Illustration Corner */}
          <div className="relative mt-2 flex items-end justify-between min-h-[200px]">
            {/* Left Hand-drawn Doodle */}
            <div className="font-hand text-xs font-bold text-slate-800 leading-tight select-none pb-2 hidden sm:block z-10">
              <p className="rotate-[-4deg]">Build</p>
              <p className="rotate-[-2deg] pl-2">Think</p>
              <p className="rotate-[1deg] pl-4">Prove</p>
              <p className="rotate-[3deg] pl-6">Repeat</p>
              <svg className="w-16 h-8 text-slate-800 mt-1 ml-4" viewBox="0 0 60 30" fill="none">
                <path d="M5 10 Q 30 25, 50 12 M45 8 L52 13 L45 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {/* Accent purple dots */}
              <div className="flex gap-1 pl-12 pt-1 text-[#6A30FF]">
                <span>.</span><span>.</span><span>.</span>
              </div>
            </div>

            {/* Boy Illustration Area */}
            <div className="relative max-w-[320px] sm:max-w-[360px] ml-auto w-full">
              {/* Background Organic Purple Cloud/Blob */}
              <div className="absolute -top-10 left-4 w-72 h-64 bg-[#EEE9FF] rounded-full blur-xl opacity-70 -z-0" />

              {/* Rays / Sparkles Doodle */}
              <div className="absolute -top-12 left-20 z-10 font-mono text-purple-600 font-bold text-lg select-none rotate-[-15deg]">
                \\\
              </div>

              {/* Lime Sticky Note */}
              <div className="absolute -top-10 left-28 rotate-3 z-20 select-none">
                <div className="rounded-xl bg-[#BDFB47] p-2.5 shadow-md border border-lime-300 font-hand text-[11px] font-bold text-slate-950 leading-tight">
                  <p>Better</p>
                  <p>Developers</p>
                  <p>Brighter</p>
                  <p>Futures.</p>
                  <p className="pt-1 text-center font-sans text-[10px]">:-)</p>
                </div>
              </div>

              {/* Crown doodle above sticky note */}
              <div className="absolute -top-14 right-20 text-slate-900 text-xl z-20 select-none rotate-12">
                👑
              </div>

              {/* boy.webp Image Asset */}
              <img
                src={boyImg}
                alt="Gauntlex Boy Developer"
                className="relative z-10 w-full object-contain select-none pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Dark Login / Sign Up Form */}
        <div className="w-full lg:w-[480px] shrink-0 bg-[#0F111A] p-6 sm:p-10 flex flex-col justify-between text-white relative rounded-3xl lg:rounded-none lg:rounded-r-3xl overflow-hidden">
          {/* Subtle Dark Corner Overlay Blobs */}
          <div className="absolute -top-16 -right-16 w-60 h-60 bg-white/[0.03] rounded-full pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-60 h-60 bg-black/40 rounded-full pointer-events-none" />

          <div className="space-y-6 my-auto relative z-10">
            {/* Header Title & Subtitle */}
            <div className="text-center space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center justify-center gap-2">
                {isSignIn ? "Welcome back" : "Join Gauntlex"}{" "}
                <span className="inline-block p-1 rounded-md text-xl bg-emerald-500/20 text-[#BDFB47]">🖐️</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                {isSignIn
                  ? "Log in to continue your learning journey with Gauntlex."
                  : "Create an account to start your project-based learning journey."}
              </p>
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400 font-semibold text-center">
                {errorMsg}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name Input (For Sign Up) */}
              {!isSignIn && (
                <div className="space-y-1">
                  <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#171926]/60 px-4 py-3 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                    <User size={17} className="text-slate-400 shrink-0" />
                    <input
                      type="text"
                      required
                      placeholder="Full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-transparent outline-none placeholder:text-slate-500 text-xs sm:text-sm text-white"
                    />
                  </div>
                </div>
              )}

              {/* Email Input */}
              <div className="space-y-1">
                <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#171926]/60 px-4 py-3 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                  <Mail size={17} className="text-slate-400 shrink-0" />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent outline-none placeholder:text-slate-500 text-xs sm:text-sm text-white"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1">
                <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#171926]/60 px-4 py-3 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                  <Lock size={17} className="text-slate-400 shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent outline-none placeholder:text-slate-500 text-xs sm:text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-slate-400 hover:text-slate-200 transition-colors shrink-0"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* Remember me & Forgot Password Bar */}
              {isSignIn && (
                <div className="flex items-center justify-between text-xs pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-[#6A30FF] focus:ring-[#6A30FF] accent-[#6A30FF]"
                    />
                    <span>Remember me</span>
                  </label>

                  <a href="#forgot" className="font-semibold text-[#BDFB47] hover:underline">
                    Forgot password?
                  </a>
                </div>
              )}

              {/* Primary Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#BDFB47] py-3.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-md hover:bg-[#aef130] transition-all disabled:opacity-60 cursor-pointer mt-2"
              >
                <span>{isSubmitting ? "Processing..." : isSignIn ? "Log in →" : "Sign up →"}</span>
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-5 flex items-center justify-center">
              <div className="w-full border-t border-white/10" />
              <span className="absolute bg-[#0F111A] px-3 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                OR
              </span>
            </div>

            {/* Social Authentication Buttons */}
            <div className="space-y-2.5">
              {/* GitHub */}
              <button
                type="button"
                onClick={() => handleOAuth("oauth_github")}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-white/15 bg-[#171926]/40 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SiGithub size={17} />
                <span>Continue with GitHub</span>
              </button>

              {/* Google */}
              <button
                type="button"
                onClick={() => handleOAuth("oauth_google")}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-white/15 bg-[#171926]/40 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <FcGoogle size={18} />
                <span>Continue with Google</span>
              </button>
            </div>

            {/* Switcher Link */}
            <div className="text-center pt-2">
              <p className="text-xs text-slate-400">
                {isSignIn ? "Don't have an account? " : "Already have an account? "}
                <Link
                  to={isSignIn ? "/sign-up" : "/sign-in"}
                  className="font-bold text-[#BDFB47] hover:underline"
                >
                  {isSignIn ? "Sign up" : "Log in"}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
