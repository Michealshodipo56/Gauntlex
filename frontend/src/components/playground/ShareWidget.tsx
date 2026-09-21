import { useState } from "react";
import { Link2, Copy, Check, Users } from "lucide-react";

interface ShareWidgetProps {
  onOpenShareModal: () => void;
  fileName: string;
}

export function ShareWidget({ onOpenShareModal, fileName }: ShareWidgetProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/playground?shared=${encodeURIComponent(fileName)}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-xs transition-all font-sans">
      <div className="flex items-center gap-3 mb-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEE9FF] text-[#6A30FF]">
          <Link2 size={18} />
        </div>
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm">Share Your Solution</h3>
          <p className="text-xs text-slate-500">Share your code with friends or the community.</p>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-surface py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-2xs"
        >
          {copied ? (
            <>
              <Check size={14} className="text-[#6A30FF]" /> Copied to Clipboard!
            </>
          ) : (
            <>
              Copy Link <Copy size={13} className="text-slate-500" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenShareModal}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#6A30FF]/10 py-2 text-xs font-bold text-[#6A30FF] hover:bg-[#6A30FF]/15 transition-all"
        >
          <Users size={13} /> Share with a specific user
        </button>
      </div>

      <p className="mt-3 text-[11px] text-slate-400 text-center">
        Anyone with the link can view your code (read-only).
      </p>
    </div>
  );
}
