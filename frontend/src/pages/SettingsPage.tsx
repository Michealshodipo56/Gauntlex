import { useEffect, useRef, useState, type ReactNode } from "react";
import { authClient, authResultData, useAuthActions, useUser } from "../lib/auth";
import {
  Bell, ChevronRight, Download, Eye,
  KeyRound, Lock, LogOut, Plus, RotateCcw,
  Settings, Shield, Trash2, Trophy, User,
} from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { calculateStreak } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useApi } from "../lib/useApi";
import { accountKeys, accountStorageKey } from "../lib/accountStorage";
import { Dialog } from "../components/platform/Dialog";
import { getProfileImage } from "../lib/userProfile";
import { mergeNotebookNotes, type NotebookNote } from "../lib/notebookDrafts";

type Theme = "light" | "dark" | "system";
type Preferences = {
  displayName: string; username: string; bio: string; theme: Theme;
  learning: boolean; assignments: boolean; mentions: boolean; updates: boolean;
  publicProfile: boolean; showProgress: boolean;
};

const defaults: Preferences = { displayName: "", username: "", bio: "Learning. Building. Getting better.", theme: "light", learning: true, assignments: true, mentions: true, updates: false, publicProfile: true, showProgress: true };

function loadSettings(userId: string) {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(accountStorageKey(userId, "settings")) || "{}") } as Preferences; }
  catch { return defaults; }
}

function PreferenceToggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={onChange} className={`h-6 w-11 rounded-full p-1 transition ${checked ? "bg-violet-bright" : "bg-slate-300"}`}><span className={`block h-4 w-4 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`}/></button>;
}

function SettingsCard({ icon: Icon, title, detail, children }: { icon: typeof User; title: string; detail: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-soft text-violet-strong">
          <Icon size={18} />
        </span>
        <div>
          <h2 className="text-lg font-black">{title}</h2>
          <p className="text-xs text-slate-500">{detail}</p>
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  const { user } = useUser();
  if (!user) return null;
  return <SettingsBody key={user.id} userId={user.id}/>;
}
function SettingsBody({ userId }: { userId: string }) {
  const { user } = useUser();
  const { signOut } = useAuthActions();
  const progress = useCurriculumProgress();
  const api = useApi();
  const [prefs, setPrefs] = useState<Preferences>(()=>loadSettings(userId));
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [saveError, setSaveError] = useState("");
  const editVersion = useRef(0);
  const hasUnsavedEdits = useRef(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const profileImage = getProfileImage(user);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const version = editVersion.current;
    Promise.all([
      api<{displayName:string;username:string;bio:string;publicProfile:boolean;showProgress:boolean}>("/api/me/profile"),
      api<{theme:Theme;learningNotifications:boolean;assignmentNotifications:boolean;mentionNotifications:boolean;productNotifications:boolean}>("/api/me/preferences"),
    ]).then(([profile, preferences]) => setPrefs(current => cancelled || hasUnsavedEdits.current || version !== editVersion.current ? current : ({ ...current,
      displayName: profile.displayName || user.fullName || user.firstName || "",
      username: profile.username || "",
      bio: profile.bio ?? current.bio, publicProfile: profile.publicProfile, showProgress: profile.showProgress,
      theme: preferences.theme, learning: preferences.learningNotifications, assignments: preferences.assignmentNotifications,
      mentions: preferences.mentionNotifications, updates: preferences.productNotifications,
    }))).catch(() => { if (!cancelled) setSaveError("Could not load account settings. Your edits will stay here while you reconnect."); setPrefs(current => cancelled || hasUnsavedEdits.current || version !== editVersion.current ? current : ({ ...current, displayName: current.displayName || user.fullName || user.firstName || "", username: current.username || "" })); });
    return () => { cancelled = true; };
  }, [api, user]);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => { hasUnsavedEdits.current = true; editVersion.current += 1; setSaved(false); setPrefs(valueNow => ({ ...valueNow, [key]: value })); };
  const save = async () => {
    if (saving) return;
    setSaving(true); setSaveError("");
    const version = editVersion.current;
    try {
    await Promise.all([
      api("/api/me/profile", { method: "PUT", body: JSON.stringify({ displayName: prefs.displayName, username: prefs.username, bio: prefs.bio, email: user?.primaryEmailAddress?.emailAddress || "", avatarUrl: profileImage, publicProfile: prefs.publicProfile, showProgress: prefs.showProgress }) }),
      api("/api/me/preferences", { method: "PUT", body: JSON.stringify({ theme: prefs.theme, learningNotifications: prefs.learning, assignmentNotifications: prefs.assignments, mentionNotifications: prefs.mentions, productNotifications: prefs.updates, learningPreferences: {} }) }),
    ]);
    localStorage.setItem(accountStorageKey(userId, "settings"), JSON.stringify(prefs)); document.documentElement.dataset.gauntlexTheme = prefs.theme;
    if (user && prefs.displayName.trim() && prefs.displayName.trim() !== user.fullName) {
      const parts = prefs.displayName.trim().split(/\s+/);
      await user.update({ firstName: parts[0], lastName: parts.slice(1).join(" ") || undefined }).catch(() => undefined);
    }
    window.dispatchEvent(new Event("gauntlex-profile-changed"));
    setSaved(version === editVersion.current);
    if (version === editVersion.current) hasUnsavedEdits.current = false;
    } catch (error) { setSaveError(error instanceof Error ? error.message : "Changes could not be saved. Please try again."); }
    finally { setSaving(false); }
  };
  const exportData = async () => {
    if (exporting) return;
    setExporting(true); setExportError("");
    try {
      const serverData = await api<{notes: NotebookNote[]; [key:string]: unknown}>("/api/me/export");
      let localNotes: NotebookNote[] = [];
      let taskNotes: {key:string; content:string|null}[] = [];
      try {
        const cached = JSON.parse(localStorage.getItem(`gauntlex.notebook.${userId}`) || "[]");
        if (Array.isArray(cached)) localNotes = cached.filter(note => typeof note?.id === "string" && typeof note?.content === "string");
        taskNotes = accountKeys(localStorage,userId,"task-note").map(key => ({key, content:localStorage.getItem(key)}));
      } catch { /* Storage may be disabled; the server export is still complete. */ }
      const payload = { ...serverData, notes: mergeNotebookNotes(localNotes, serverData.notes), taskNotes };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "gauntlex-data.json"; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Data could not be exported. Please retry.");
    } finally { setExporting(false); }
  };
  const changePhoto = async (file?: File) => {
    if (!user || !file) return;
    setUploadingPhoto(true);
    try {
      const avatarUrl = await user.setProfileImage({ file });
      await api("/api/me/profile", { method: "PUT", body: JSON.stringify({ displayName: prefs.displayName, username: prefs.username, bio: prefs.bio, email: user.primaryEmailAddress?.emailAddress || "", avatarUrl, publicProfile: prefs.publicProfile, showProgress: prefs.showProgress }) }).catch(() => undefined);
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };
  const clearLocalTaskDrafts = () => {
    for (const kind of ["task-files", "task-code", "focused-code"]) {
      for (const key of accountKeys(localStorage,userId,kind)) localStorage.removeItem(key);
    }
    // Shell workspaces were already user-scoped in the earlier release.
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`gauntlex:shell:${userId}:`)) localStorage.removeItem(key);
    }
  };
  const resetProgress = async () => {
    if (resetText !== "RESET") return;
    setResetting(true);
    setResetError("");
    try {
      await api("/api/me/progress/reset", { method: "POST" });
      clearLocalTaskDrafts();
      window.dispatchEvent(new Event("gauntlex-progress"));
      window.dispatchEvent(new Event("gauntlex-notifications-changed"));
      window.location.assign("/dashboard");
    } catch (error) {
      setResetError(error instanceof Error ? error.message : "Progress could not be reset. Please try again.");
    } finally {
      setResetting(false);
    }
  };
  const deleteAccount = async () => {
    if (!user || deleteText !== "DELETE") return;
    setDeleting(true);
    try { await api("/api/me", { method: "DELETE" }); await user.delete(); window.location.assign("/"); }
    finally { setDeleting(false); }
  };
  const changePassword = async () => {
    setPasswordError("");
    if (newPassword.length < 8) return setPasswordError("Use at least 8 characters for the new password.");
    setChangingPassword(true);
    try {
      authResultData(await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }));
      setPasswordOpen(false);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : "Your password could not be changed.");
    } finally {
      setChangingPassword(false);
    }
  };

  const xp = progress.xp;
  const streak = calculateStreak(progress);

  return <AppShell><main className="gauntlex-page mx-auto max-w-[1500px] px-4 py-6 sm:px-7">
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-violet-strong">Settings</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Make it yours.</h1>
            <p className="mt-2 text-slate-500">Manage your account, preferences, and everything Gauntlex.</p>
          </div>
          <button disabled={saving} onClick={() => void save()} className="rounded-xl bg-violet-bright px-4 py-2.5 text-xs font-bold text-white">{saving ? "Saving…" : saved ? "✓ Saved" : "Save Changes"}</button>
        </div>

        {saveError && <p role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">{saveError}</p>}
        <div className="mt-7 space-y-5">
          <SettingsCard icon={User} title="Profile" detail="This is how you appear on Gauntlex.">
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="relative h-24 w-24 shrink-0">
                {profileImage ? <img src={profileImage} alt="Profile" referrerPolicy="no-referrer" className="h-24 w-24 rounded-full bg-violet-soft object-cover ring-4 ring-violet-soft"/> : <span className="grid h-24 w-24 place-items-center rounded-full bg-violet-soft text-3xl font-black text-violet-strong ring-4 ring-violet-soft">{(prefs.displayName || "L").charAt(0).toUpperCase()}</span>}
                <input ref={photoInputRef} type="file" accept="image/*" className="sr-only" onChange={event => void changePhoto(event.target.files?.[0])}/>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  aria-label="Change profile picture"
                  className="absolute -right-1 -bottom-1 grid h-8 w-8 place-items-center rounded-full bg-violet-bright text-white shadow-md ring-2 ring-white transition hover:bg-violet-strong disabled:opacity-60"
                >
                  <Plus size={16} strokeWidth={2.75} />
                </button>
              </div>
              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-700 sm:col-span-2">Display Name<input value={prefs.displayName} onChange={event => set("displayName", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-400"/></label>
                <label className="text-xs font-bold text-slate-700">Username<input value={prefs.username} onChange={event => set("username", event.target.value.replace(/\s/g,""))} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-400"/></label>
                <label className="text-xs font-bold text-slate-700">Email Address<input readOnly value={user?.primaryEmailAddress?.emailAddress || ""} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal text-slate-500 outline-none"/></label>
                <label className="text-xs font-bold text-slate-700 sm:col-span-2">Bio<textarea maxLength={160} value={prefs.bio} onChange={event => set("bio", event.target.value)} className="mt-2 h-24 w-full resize-none rounded-xl border border-slate-200 p-4 font-normal outline-none focus:border-violet-400"/><span className="float-right mt-1 text-[10px] text-slate-400">{prefs.bio.length}/160</span></label>
              </div>
            </div>
          </SettingsCard>

          <SettingsCard icon={Settings} title="Account" detail="Password, email, and other account security settings.">
            <div className="space-y-3">
              <button onClick={() => setPasswordOpen(true)} className="flex w-full items-center rounded-2xl border border-slate-200 p-4 text-left">
                <Lock className="mr-3 text-violet-strong" size={18}/>
                <div className="flex-1"><b className="text-sm">Change password</b><p className="text-xs text-slate-400">Update the password used for email sign-in.</p></div>
                <ChevronRight size={16} className="text-slate-400"/>
              </button>
              {exportError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{exportError}</p>}
              <button disabled={exporting} onClick={() => void exportData()} className="flex w-full items-center rounded-2xl border border-slate-200 p-4 text-left disabled:opacity-60">
                <Download className="mr-3 text-violet-strong" size={18}/>
                <div className="flex-1"><b className="text-sm">{exporting ? "Exporting data…" : "Download my data"}</b><p className="text-xs text-slate-400">Export your saved profile, all enrolled courses, and notes as JSON.</p></div>
                <ChevronRight size={16} className="text-slate-400"/>
              </button>
              <button onClick={() => signOut()} className="flex w-full items-center rounded-2xl border border-slate-200 p-4 text-left">
                <LogOut className="mr-3 text-violet-strong" size={18}/>
                <div className="flex-1"><b className="text-sm">Log out</b><p className="text-xs text-slate-400">Sign out of Gauntlex on this device.</p></div>
                <ChevronRight size={16} className="text-slate-400"/>
              </button>
            </div>
          </SettingsCard>

          <SettingsCard icon={Bell} title="Notifications" detail="Choose what you want to be notified about.">
            <div className="divide-y divide-slate-100">
              {([["learning","Learning progress","Updates when you complete a module or task."],["assignments","Assignments","Deadlines, submissions, and audit feedback."],["mentions","Mentions","When another learner mentions you."],["updates","Product updates","New features and improvements."]] as const).map(([key,title,detail]) => (
                <div key={key} className="flex items-center gap-4 py-4">
                  <Bell size={17} className="text-slate-500"/>
                  <div className="flex-1"><p className="text-sm font-bold">{title}</p><p className="text-[11px] text-slate-400">{detail}</p></div>
                  <PreferenceToggle label={title} checked={prefs[key]} onChange={() => set(key, !prefs[key])}/>
                </div>
              ))}
            </div>
          </SettingsCard>

          <SettingsCard icon={Shield} title="Privacy & Security" detail="Control what other learners can see.">
            <div className="space-y-3">
              <div className="flex items-center rounded-2xl border border-slate-200 p-4">
                <Eye className="mr-3 text-violet-strong"/>
                <div className="flex-1"><b className="text-sm">Public profile</b><p className="text-xs text-slate-400">Allow learners to view your profile.</p></div>
                <PreferenceToggle label="Public profile" checked={prefs.publicProfile} onChange={() => set("publicProfile", !prefs.publicProfile)}/>
              </div>
              <div className="flex items-center rounded-2xl border border-slate-200 p-4">
                <Trophy className="mr-3 text-violet-strong"/>
                <div className="flex-1"><b className="text-sm">Show progress</b><p className="text-xs text-slate-400">Display achievements and streak publicly.</p></div>
                <PreferenceToggle label="Show progress" checked={prefs.showProgress} onChange={() => set("showProgress", !prefs.showProgress)}/>
              </div>
            </div>
          </SettingsCard>

          <SettingsCard icon={RotateCcw} title="Learning progress" detail="Start the curriculum again from the first task.">
            <p className="text-sm leading-6 text-slate-500">This resets completed tasks, XP, streak, submissions, and audits. Your account, notes, and playground stay. You will begin again on the first unlocked task.</p>
            {resetError && <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">{resetError}</p>}
            <button type="button" onClick={() => { setResetOpen(true); setResetError(""); }} className="mt-5 rounded-xl border border-violet-200 bg-violet-soft px-5 py-3 text-sm font-bold text-violet-strong">Restart learning path</button>
          </SettingsCard>

          <SettingsCard icon={Trash2} title="Delete Account" detail="Permanently delete your account, progress, and profile.">
            <p className="text-sm leading-6 text-slate-500">This action cannot be undone. All of your Gauntlex data will be removed.</p>
            <button onClick={() => setDeleteOpen(true)} className="mt-5 rounded-xl bg-red-500 px-5 py-3 text-sm font-bold text-white">Delete My Account</button>
          </SettingsCard>
        </div>
      </section>

      <aside className="space-y-5"><section className="rounded-3xl bg-gradient-to-br from-lime-soft to-white p-6"><KeyRound className="text-violet-strong" size={32}/><h2 className="mt-4 text-xl font-black">A better you every day.</h2><p className="mt-2 text-sm text-slate-500">Customize your experience and stay in control.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Account Overview</h2><div className="mt-4 divide-y divide-slate-100 text-xs"><p className="flex justify-between py-3"><span>Member since</span><b>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined,{month:"short",year:"numeric"}) : "—"}</b></p><p className="flex justify-between py-3"><span>Plan</span><b>Free</b></p><p className="flex justify-between py-3"><span>XP</span><b>{xp} XP</b></p><p className="flex justify-between py-3"><span>Projects completed</span><b>{progress.completed.length}</b></p><p className="flex justify-between py-3"><span>Current streak</span><b>{streak} days</b></p></div></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Quick Actions</h2><div className="mt-4 space-y-2"><button onClick={() => setPasswordOpen(true)} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs"><Lock className="mr-3" size={16}/>Change Password<ChevronRight className="ml-auto" size={15}/></button><button disabled={exporting} onClick={() => void exportData()} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs disabled:opacity-60"><Download className="mr-3" size={16}/>{exporting ? "Exporting data…" : "Download My Data"}<ChevronRight className="ml-auto" size={15}/></button><button onClick={() => signOut()} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs"><LogOut className="mr-3" size={16}/>Log Out<ChevronRight className="ml-auto" size={15}/></button></div></section></aside>
    </div>
    {resetOpen && <Dialog label="Reset learning progress" onClose={() => { if (!resetting) { setResetOpen(false); setResetText(""); } }}><div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-soft text-violet-strong"><RotateCcw/></div><h2 className="mt-5 text-xl font-black">Restart all enrolled courses?</h2><p className="mt-2 text-sm leading-6 text-slate-500">This clears completed tasks, XP, streak, submissions, and audits across all your courses. Enrollments, notes, and your account stay. Type <b>RESET</b> to confirm.</p><input value={resetText} onChange={event => setResetText(event.target.value)} className="mt-5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-400" placeholder="Type RESET" aria-label="Type RESET to confirm"/><div className="mt-5 flex gap-3"><button type="button" onClick={() => { if (!resetting) { setResetOpen(false); setResetText(""); } }} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold">Cancel</button><button type="button" disabled={resetText !== "RESET" || resetting} onClick={() => void resetProgress()} className="flex-1 rounded-xl bg-violet-bright py-3 text-sm font-bold text-white disabled:opacity-40">{resetting ? "Resetting…" : "Restart path"}</button></div></div></Dialog>}
    {deleteOpen && <Dialog label="Delete account" onClose={() => { if (!deleting) setDeleteOpen(false); }}><div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-600"><Trash2/></div><h2 className="mt-5 text-xl font-black">Delete your account?</h2><p className="mt-2 text-sm leading-6 text-slate-500">This permanently removes your Gauntlex account. Type <b>DELETE</b> to confirm.</p><input value={deleteText} onChange={event => setDeleteText(event.target.value)} className="mt-5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-400" placeholder="Type DELETE"/><div className="mt-5 flex gap-3"><button onClick={() => {setDeleteOpen(false);setDeleteText("");}} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold">Cancel</button><button disabled={deleteText !== "DELETE" || deleting} onClick={() => void deleteAccount()} className="flex-1 rounded-xl bg-red-500 py-3 text-sm font-bold text-white disabled:opacity-40">{deleting ? "Deleting…" : "Delete account"}</button></div></div></Dialog>}
    {passwordOpen && <Dialog label="Change password" onClose={() => { if (!changingPassword) setPasswordOpen(false); }}><div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-soft text-violet-strong"><Lock/></div><h2 className="mt-5 text-xl font-black">Change your password</h2><p className="mt-2 text-sm leading-6 text-slate-500">This applies to email-and-password sign-in. Social sign-in accounts continue through their provider.</p><div className="mt-5 space-y-3"><input type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-400" aria-label="Current password" placeholder="Current password"/><input type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-400" aria-label="New password" placeholder="New password"/>{passwordError && <p className="text-xs text-red-500">{passwordError}</p>}</div><div className="mt-5 flex gap-3"><button onClick={() => {setPasswordOpen(false);setCurrentPassword("");setNewPassword("");setPasswordError("");}} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold">Cancel</button><button disabled={!currentPassword || !newPassword || changingPassword} onClick={() => void changePassword()} className="flex-1 rounded-xl bg-violet-bright py-3 text-sm font-bold text-white disabled:opacity-40">{changingPassword ? "Updating…" : "Update password"}</button></div></div></Dialog>}
  </main></AppShell>;
}
