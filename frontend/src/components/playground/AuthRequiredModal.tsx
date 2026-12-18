import { motion, AnimatePresence } from "framer-motion";
import { Lock, Sparkles, X, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

interface AuthRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  returnTo?: string;
  description?: string;
}

export function AuthRequiredModal({
  isOpen,
  onClose,
  returnTo,
  title = "AI Guide Requires Login",
  description = "Get personalized hints, error explanations, and solution improvements by logging in to your Gauntlex account."
}: AuthRequiredModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-md overflow-hidden rounded-2xl bg-[#11121B] text-white border border-white/10 shadow-2xl p-6"
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6A30FF]/20 text-[#6A30FF] border border-[#6A30FF]/30">
              <Sparkles size={28} />
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#BDFB47] text-[#11121B]">
                <Lock size={12} strokeWidth={2.5} />
              </div>
            </div>

            <span className="rounded-full bg-[#6A30FF]/20 px-3 py-1 text-[11px] font-bold text-[#BDFB47] uppercase tracking-wider mb-2">
              {returnTo ? "Gauntlex Playground" : "Gauntlex AI Feature"}
            </span>

            <h3 className="text-xl font-extrabold text-white mb-2">{title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed max-w-sm mb-6">
              {description}
            </p>

            <div className="w-full flex flex-col gap-2.5">
              <Link
                to={returnTo ? `/sign-in?redirect_url=${encodeURIComponent(returnTo)}` : "/sign-in"}
                onClick={onClose}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#6A30FF] px-5 py-3 text-xs font-bold text-white hover:bg-[#6332F6] transition-all shadow-md"
              >
                Log In to Continue <ArrowRight size={14} />
              </Link>
              <Link
                to="/sign-up"
                onClick={onClose}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-all"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
