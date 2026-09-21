import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
  const location = useLocation();
  const requestedDestination = new URLSearchParams(location.search).get("redirect_url");
  const destination = requestedDestination?.startsWith("/") && !requestedDestination.startsWith("//") ? requestedDestination : "/dashboard";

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
  const [verificationCode, setVerificationCode] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      if (isSignIn) {
        if (isSignInLoaded && signIn) {
          const result = await signIn.create({
            identifier: email,
            password,
          });

          if (result.status === "complete") {
            await setSignInActive({ session: result.createdSessionId });
            navigate(destination);
            return;
          } else {
            setErrorMsg("Additional verification step required.");
            return;
          }
        }
        setErrorMsg("Authentication is still loading. Please try again.");
      } else {
        if (isSignUpLoaded && signUp) {
          const result = await signUp.create({
            emailAddress: email,
            password,
            firstName: name.split(" ")[0] || name,
            lastName: name.split(" ").slice(1).join(" ") || "",
          });

          if (result.status === "complete") {
            await setSignUpActive({ session: result.createdSessionId });
            navigate(destination);
            return;
          } else {
            try {
              await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
              setNeedsVerification(true);
              setErrorMsg("");
            } catch { setErrorMsg("We could not send the verification code. Please try again."); }
            return;
          }
        }
        setErrorMsg("Authentication is still loading. Please try again.");
      }
    } catch (err: any) {
      console.error("Authentication note:", err);
      const msg = err.errors?.[0]?.message || err.message || "Authentication failed.";
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp || !isSignUpLoaded) return;
    setIsSubmitting(true); setErrorMsg("");
    try {
      const result = await signUp.attemptEmailAddressVerification({ code: verificationCode });
      if (result.status === "complete") {
        await setSignUpActive({ session: result.createdSessionId });
        navigate(destination);
      } else setErrorMsg("More verification is required before your account can be opened.");
    } catch (err: any) {
      setErrorMsg(err.errors?.[0]?.message || "That verification code could not be confirmed.");
    } finally { setIsSubmitting(false); }
  };

  // OAuth Handler
  const handleOAuth = async (strategy: "oauth_github" | "oauth_google") => {
    try {
      if (isSignIn && isSignInLoaded && signIn) {
        await signIn.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: destination,
        });
      } else if (!isSignIn && isSignUpLoaded && signUp) {
        await signUp.authenticateWithRedirect({
          strategy,
          redirectUrl: "/sso-callback",
          redirectUrlComplete: destination,
        });
      } else setErrorMsg("Authentication is still loading. Please try again.");
    } catch (err: any) {
      console.error("OAuth note:", err);
      setErrorMsg(err.errors?.[0]?.message || "Social sign-in could not be started.");
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#EAE8F4] flex items-center justify-center px-3 py-3 sm:px-6 sm:py-5 lg:px-8 lg:py-5 font-sans relative overflow-hidden select-none">
      {/* BACKGROUND CORNER DECORATIVE SHAPES */}
      {/* Top Right Corner Accents (Lime green slice + purple blob) */}
      <div className="absolute top-0 right-0 w-[450px] h-[300px] pointer-events-none z-0">
        <svg viewBox="0 0 450 300" fill="none" className="w-full h-full">
          {/* Purple Blob underneath */}
          <path
            d="M150 0 C250 80, 320 200, 450 180 L450 0 Z"
            fill="#6A30FF"
          />
          {/* Lime Green Top Strip */}
          <path
            d="M260 0 L450 0 L450 140 Z"
            fill="#BDFB47"
          />
        </svg>
      </div>

      {/* Bottom Left Corner Accents (Lime green & Purple blobs) */}
      <div className="absolute bottom-0 left-0 w-[350px] h-[250px] pointer-events-none z-0">
        <svg viewBox="0 0 350 250" fill="none" className="w-full h-full">
          {/* Lime Green Bottom-Left Blob */}
          <path
            d="M0 80 C80 120, 160 200, 120 250 L0 250 Z"
            fill="#BDFB47"
          />
          {/* Purple Blob Overlay */}
          <path
            d="M0 140 C100 180, 200 220, 220 250 L0 250 Z"
            fill="#6A30FF"
          />
        </svg>
      </div>

      {/* MAIN CONTAINER CARD */}
      <div className="relative z-10 w-full max-w-[1380px] rounded-[32px] bg-white shadow-2xl flex flex-col lg:flex-row overflow-hidden min-h-[640px] p-2.5 sm:p-3 lg:p-3 border border-white/60">
        {/* LEFT COLUMN: Branding & Illustration (Hidden on Mobile) */}
        <div className="hidden lg:flex flex-1 p-8 sm:p-10 lg:p-12 flex-col justify-between relative bg-white overflow-hidden min-h-[580px]">
          {/* Top Logo */}
          <div className="flex items-center justify-between z-20">
            <Link to="/" className="inline-block">
              <Logo size={36} showWordmark showTagline />
            </Link>
          </div>

          {/* Main Headline & Description & Features */}
          <div className="py-4 z-20 space-y-4 max-w-lg">
            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl font-black text-[#11121B] tracking-tight leading-[1.10]">
              A harder
              <br />
              path for a
              <br />
              <span className="relative inline-block mr-2.5">
                <span className="rounded-xl bg-[#BDFB47] px-4 py-0.5 text-[#11121B] font-black shadow-xs transform -rotate-1 inline-block">
                  brighter
                </span>
                <svg
                  className="absolute -bottom-2 left-0 w-full h-3 text-[#6A30FF] pointer-events-none"
                  viewBox="0 0 140 14"
                  fill="none"
                >
                  <path
                    d="M4 10 C 35 2, 70 14, 105 4 C 120 0, 130 8, 136 6"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              you.
            </h1>

            {/* Description */}
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-md pt-1">
              Project-based learning, built on the 01-edu curriculum. Real problems. Real progress.
            </p>

            {/* 3 Feature Pills */}
            <div className="space-y-3.5 pt-2 max-w-sm">
              {/* Feature 1 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECE7FF] text-[#6A30FF] font-black text-xs shadow-2xs">
                  01
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-[#11121B]">01-edu curriculum</h4>
                  <p className="text-[11px] text-slate-500 font-medium">The same project-based model used by 01-style schools.</p>
                </div>
              </div>

              {/* Feature 2 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9FFC1] text-emerald-950 font-black text-lg shadow-2xs">
                  🧠
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-[#11121B]">AI Guide & Auditor</h4>
                  <p className="text-[11px] text-slate-500 font-medium">Get unstuck. Prove you understand.</p>
                </div>
              </div>

              {/* Feature 3 */}
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F1EDFF] text-[#6A30FF] font-black text-xs shadow-2xs font-mono">
                  &lt;/&gt;
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-[#11121B]">Practice anytime</h4>
                  <p className="text-[11px] text-slate-500 font-medium">Use the Gauntlex Playground in any language.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Left Doodle */}
          <div className="z-20 pt-2 hidden sm:block">
            <div className="font-hand text-xs font-bold text-slate-800 leading-tight select-none">
              <p className="rotate-[-4deg]">Build</p>
              <p className="rotate-[-2deg] pl-2">Think</p>
              <p className="rotate-[1deg] pl-4">Prove</p>
              <p className="rotate-[3deg] pl-6">Repeat</p>
              <div className="flex items-center gap-2 pt-1">
                <svg className="w-16 h-8 text-slate-800 ml-4" viewBox="0 0 60 30" fill="none">
                  <path d="M5 10 Q 30 25, 50 12 M45 8 L52 13 L45 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {/* 3 purple dots */}
                <div className="flex gap-1 text-[#6A30FF] font-extrabold text-sm">
                  <span>.</span><span>.</span><span>.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Boy Illustration Image Asset (Positioned bottom right) */}
          <img
            src={boyImg}
            alt="Gauntlex Boy Developer"
            className="absolute bottom-0 right-0 w-[360px] sm:w-[400px] lg:w-[460px] pointer-events-none select-none z-10 object-contain max-h-[92%] opacity-90"
          />
        </div>

        {/* RIGHT COLUMN: Dark Card Login / Sign Up Form */}
        <div className="w-full lg:w-[460px] shrink-0 bg-[#0E1017] p-8 sm:p-10 flex flex-col justify-between text-white relative rounded-[32px] overflow-hidden m-0 lg:m-2.5 shadow-xl border border-white/5">
          {/* Abstract Subtle Dark Corner Accents */}
          <div className="absolute -top-20 -right-20 w-72 h-72 bg-white/[0.03] rounded-full pointer-events-none" />
          <div className="space-y-6 my-auto relative z-10">
            {/* Mobile-Only Logo Header */}
            <div className="flex justify-center pb-2 lg:hidden">
              <Link to="/" className="inline-block">
                <Logo size={34} showWordmark showTagline dark />
              </Link>
            </div>

            {/* Header Title & Subtitle */}
            <div className="text-center space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center justify-center gap-2">
                {isSignIn ? "Welcome back" : "Join Gauntlex"}{" "}
                <span className="text-2xl">🖐️</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 font-medium">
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
            <form onSubmit={needsVerification ? verifyEmail : handleSubmit} className="space-y-4">
              {needsVerification && <div className="space-y-2"><p className="text-center text-xs text-slate-300">We sent a verification code to {email}.</p><div className="rounded-xl border border-slate-700/80 bg-[#151722] px-4 py-3.5"><input required inputMode="numeric" autoComplete="one-time-code" placeholder="Verification code" value={verificationCode} onChange={e => setVerificationCode(e.target.value)} className="w-full bg-transparent text-center tracking-[.35em] text-white outline-none placeholder:tracking-normal placeholder:text-slate-500" /></div></div>}
              {/* Name Input (For Sign Up) */}
              {!isSignIn && !needsVerification && (
                <div className="space-y-1">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#151722] px-4 py-3.5 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                    <User size={18} className="text-slate-400 shrink-0" />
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
              {!needsVerification && <div className="space-y-1">
                <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#151722] px-4 py-3.5 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                  <Mail size={18} className="text-slate-400 shrink-0" />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent outline-none placeholder:text-slate-500 text-xs sm:text-sm text-white"
                  />
                </div>
              </div>}

              {/* Password Input */}
              {!needsVerification && <div className="space-y-1">
                <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-[#151722] px-4 py-3.5 text-sm text-white focus-within:border-[#BDFB47] transition-colors">
                  <Lock size={18} className="text-slate-400 shrink-0" />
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
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>}

              {/* Remember me & Forgot Password Bar */}
              {isSignIn && !needsVerification && (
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
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#BDFB47] py-3.5 text-xs sm:text-sm font-extrabold text-[#11121B] shadow-md hover:bg-[#aef130] transition-all disabled:opacity-60 cursor-pointer mt-2"
              >
                <span>{isSubmitting ? "Processing..." : needsVerification ? "Verify email →" : isSignIn ? "Log in →" : "Sign up →"}</span>
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6 flex items-center justify-center">
              <div className="w-full border-t border-slate-800" />
              <span className="absolute bg-[#0E1017] px-3 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                OR
              </span>
            </div>

            {/* Social Authentication Buttons */}
            <div className="space-y-3">
              {/* GitHub */}
              <button
                type="button"
                onClick={() => handleOAuth("oauth_github")}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-700/80 bg-[#151722] py-3 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SiGithub size={18} />
                <span>Continue with GitHub</span>
              </button>

              {/* Google */}
              <button
                type="button"
                onClick={() => handleOAuth("oauth_google")}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-700/80 bg-[#151722] py-3 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <FcGoogle size={19} />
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
