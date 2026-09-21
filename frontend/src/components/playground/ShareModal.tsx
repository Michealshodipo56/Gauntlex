import { motion, AnimatePresence } from "framer-motion";
import { X, Copy, Check, Users, Link2, Send, ShieldCheck, Lock } from "lucide-react";
import { useState } from "react";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  code?: string;
}

export function ShareModal({ isOpen, onClose, fileName }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [role, setRole] = useState<"view" | "edit">("view");
  const [invitedUsers, setInvitedUsers] = useState<Array<{ name: string; role: string; time: string }>>([
    { name: "@alex", role: "Can view", time: "Owner" }
  ]);
  const [sendSuccess, setSendSuccess] = useState(false);

  if (!isOpen) return null;

  const shareableUrl = `${window.location.origin}/playground?shared=${encodeURIComponent(fileName)}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareableUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) return;

    setInvitedUsers((prev) => [
      ...prev,
      {
        name: recipient.trim().startsWith("@") ? recipient.trim() : `@${recipient.trim()}`,
        role: role === "view" ? "Can view" : "Can edit",
        time: "Just now"
      }
    ]);

    setSendSuccess(true);
    setRecipient("");
    setTimeout(() => setSendSuccess(false), 2500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-[#11121B] text-white border border-white/10 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6A30FF]/20 text-[#6A30FF]">
                <Link2 size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Share Solution</h3>
                <p className="text-xs text-slate-400">Share your {fileName} code with others</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Section 1: Copy Direct Link */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Share via link
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareableUrl}
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs text-slate-300 font-mono focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 flex items-center gap-1.5 rounded-xl bg-[#6A30FF] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#6332F6] transition-all shadow-sm"
                >
                  {copied ? (
                    <>
                      <Check size={14} /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy Link
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-1">
                <Lock size={11} /> Anyone with this link can view your code (read-only).
              </p>
            </div>

            <hr className="border-white/10" />

            {/* Section 2: Share to Specific User */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                <Users size={14} className="text-[#BDFB47]" /> Share with a specific user
              </label>
              <form onSubmit={handleSendInvite} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Enter @username or user email..."
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="flex-1 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#6A30FF]"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "view" | "edit")}
                  className="rounded-xl bg-white/10 border border-white/10 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="view" className="bg-[#11121B]">Can view</option>
                  <option value="edit" className="bg-[#11121B]">Can edit</option>
                </select>
                <button
                  type="submit"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#BDFB47] px-4 py-2 text-xs font-bold text-[#11121B] hover:bg-[#b8ff20] transition-all shadow-xs"
                >
                  <Send size={13} /> Invite
                </button>
              </form>

              {sendSuccess && (
                <p className="mt-2 text-xs text-[#BDFB47] flex items-center gap-1">
                  <ShieldCheck size={14} /> Invite sent successfully! User can now access your solution.
                </p>
              )}
            </div>

            {/* Section 3: Collaborators / Access List */}
            <div>
              <h4 className="text-xs font-semibold text-slate-400 mb-2.5">People with access</h4>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {invitedUsers.map((u, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/5 px-3.5 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-[#6A30FF]/30 text-[#BDFB47] flex items-center justify-center font-bold text-[10px]">
                        {u.name.substring(1, 3).toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-200">{u.name}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-slate-400">{u.time}</span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-slate-300">{u.role}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 bg-white/[0.02] px-6 py-3 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10 transition-colors"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
