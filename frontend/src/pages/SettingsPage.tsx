import { useEffect, useState } from "react";
import { useClerk, useUser } from "@clerk/clerk-react";
import {
  Bell, ChevronRight, Download, Eye,
  KeyRound, Lock, LogOut,
  Settings, Shield, Trash2, Trophy, User,
} from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { calculateStreak } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useApi } from "../lib/useApi";
import { getProfileImage } from "../lib/userProfile";

type Theme = "light" | "dark" | "system";
type Preferences = {
  displayName: string; username: string; bio: string; theme: Theme;
  learning: boolean; assignments: boolean; mentions: boolean; updates: boolean;
  publicProfile: boolean; showProgress: boolean;
};

const SETTINGS_KEY = "gauntlex-settings-v1";
const defaults: Preferences = { displayName: "", username: "", bio: "Learning. Building. Getting better.", theme: "light", learning: true, assignments: true, mentions: true, updates: false, publicProfile: true, showProgress: true };

function loadSettings() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") } as Preferences; }
  catch { return defaults; }
}

function PreferenceToggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <button type="button" role="switch" aria-checked={checked} onClick={onChange} className={`h-6 w-11 rounded-full p-1 transition ${checked ? "bg-violet-bright" : "bg-slate-300"}`}><span className={`block h-4 w-4 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`}/></button>;
}

export function SettingsPage() {
  const { user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const progress = useCurriculumProgress();
  const api = useApi();
  const [prefs, setPrefs] = useState<Preferences>(loadSettings);
  const [active, setActive] = useState("profile");
  const [saved, setSaved] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const profileImage = getProfileImage(user);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      api<{displayName:string;username:string;bio:string;publicProfile:boolean;showProgress:boolean}>("/api/me/profile"),
      api<{theme:Theme;learningNotifications:boolean;assignmentNotifications:boolean;mentionNotifications:boolean;productNotifications:boolean}>("/api/me/preferences"),
    ]).then(([profile, preferences]) => setPrefs(current => ({ ...current,
      displayName: profile.displayName || user.fullName || user.firstName || "",
      username: profile.username || user.username || user.primaryEmailAddress?.emailAddress.split("@")[0] || "",
      bio: profile.bio || current.bio, publicProfile: profile.publicProfile, showProgress: profile.showProgress,
      theme: preferences.theme, learning: preferences.learningNotifications, assignments: preferences.assignmentNotifications,
      mentions: preferences.mentionNotifications, updates: preferences.productNotifications,
    }))).catch(() => setPrefs(current => ({ ...current, displayName: current.displayName || user.fullName || user.firstName || "", username: current.username || user.username || user.primaryEmailAddress?.emailAddress.split("@")[0] || "" })));
  }, [api, user]);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPrefs(valueNow => ({ ...valueNow, [key]: value }));
  const save = async () => {
    await Promise.all([
      api("/api/me/profile", { method: "PUT", body: JSON.stringify({ displayName: prefs.displayName, username: prefs.username, bio: prefs.bio, email: user?.primaryEmailAddress?.emailAddress || "", avatarUrl: profileImage, publicProfile: prefs.publicProfile, showProgress: prefs.showProgress }) }),
      api("/api/me/preferences", { method: "PUT", body: JSON.stringify({ theme: prefs.theme, learningNotifications: prefs.learning, assignmentNotifications: prefs.assignments, mentionNotifications: prefs.mentions, productNotifications: prefs.updates, learningPreferences: {} }) }),
    ]);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(prefs)); document.documentElement.dataset.gauntlexTheme = prefs.theme;
    if (user && prefs.displayName.trim() && prefs.displayName.trim() !== user.fullName) {
      const parts = prefs.displayName.trim().split(/\s+/);
      await user.update({ firstName: parts[0], lastName: parts.slice(1).join(" ") || undefined }).catch(() => undefined);
    }
    setSaved(true); window.setTimeout(() => setSaved(false), 1800);
  };
  const exportData = () => {
    const payload = { exportedAt: new Date().toISOString(), profile: prefs, progress, notes: Object.keys(localStorage).filter(key => key.startsWith("gauntlex-notes-")).map(key => ({ key, content: localStorage.getItem(key) })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "gauntlex-data.json"; anchor.click(); URL.revokeObjectURL(url);
  };
  const deleteAccount = async () => {
    if (!user || deleteText !== "DELETE") return;
    setDeleting(true);
    try { await api("/api/me", { method: "DELETE" }); await user.delete(); window.location.assign("/"); }
    finally { setDeleting(false); }
  };

  const xp = progress.completed.length * 150 + progress.auditPassed.length * 50;
  const streak = calculateStreak(progress);
  const menu = [
    ["profile", "Profile", User], ["account", "Account", Settings],
    ["notifications", "Notifications", Bell], ["privacy", "Privacy & Security", Shield],
    ["delete", "Delete Account", Trash2],
  ] as const;
  return <AppShell><main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7">
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0">
        <div><p className="text-[11px] font-bold uppercase tracking-[0.25em] text-violet-strong">Settings</p><h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Make it yours.</h1><p className="mt-2 text-slate-500">Manage your account, preferences, and everything Gauntlex.</p></div>
        <div className="mt-7 grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="border-b border-slate-200 bg-[#fbfbfd] p-3 lg:border-b-0 lg:border-r"><nav className="space-y-1">{menu.map(([id,label,Icon]) => <button key={id} onClick={() => setActive(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${active === id ? "border-l-2 border-violet-bright bg-violet-soft text-violet-strong" : id === "delete" ? "text-red-500 hover:bg-red-50" : "text-slate-600 hover:bg-slate-100"}`}><Icon size={16}/>{label}</button>)}</nav></aside>
          <div className="p-5 sm:p-6">
            {active === "profile" && <div><div className="flex items-start justify-between"><div><h2 className="text-lg font-black">Profile Information</h2><p className="text-xs text-slate-500">This is how you appear on Gauntlex.</p></div><button onClick={() => void save()} className="rounded-xl bg-violet-bright px-4 py-2.5 text-xs font-bold text-white">{saved ? "✓ Saved" : "Save Changes"}</button></div><div className="mt-6 flex flex-col gap-6 sm:flex-row"><div className="shrink-0">{profileImage ? <img src={profileImage} alt="Profile" referrerPolicy="no-referrer" className="h-24 w-24 rounded-full bg-violet-soft object-cover ring-4 ring-violet-soft"/> : <span className="grid h-24 w-24 place-items-center rounded-full bg-violet-soft text-3xl font-black text-violet-strong ring-4 ring-violet-soft">{(prefs.displayName || "L").charAt(0).toUpperCase()}</span>}</div><div className="grid flex-1 gap-4 sm:grid-cols-2"><label className="text-xs font-bold text-slate-700 sm:col-span-2">Display Name<input value={prefs.displayName} onChange={event => set("displayName", event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-400"/></label><label className="text-xs font-bold text-slate-700">Username<input value={prefs.username} onChange={event => set("username", event.target.value.replace(/\s/g,""))} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-violet-400"/></label><label className="text-xs font-bold text-slate-700">Email Address<input readOnly value={user?.primaryEmailAddress?.emailAddress || ""} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal text-slate-500 outline-none"/></label><label className="text-xs font-bold text-slate-700 sm:col-span-2">Bio<textarea maxLength={160} value={prefs.bio} onChange={event => set("bio", event.target.value)} className="mt-2 h-24 w-full resize-none rounded-xl border border-slate-200 p-4 font-normal outline-none focus:border-violet-400"/><span className="float-right mt-1 text-[10px] text-slate-400">{prefs.bio.length}/160</span></label></div></div></div>}
            {active === "notifications" && <div><h2 className="text-lg font-black">Notifications</h2><p className="text-xs text-slate-500">Choose what you want to be notified about.</p><div className="mt-5 divide-y divide-slate-100">{[["learning","Learning progress","Updates when you complete a module or task."],["assignments","Assignments","Deadlines, submissions, and audit feedback."],["mentions","Mentions","When another learner mentions you."],["updates","Product updates","New features and improvements."]].map(([key,title,detail]) => { const setting = key as "learning" | "assignments" | "mentions" | "updates"; return <div key={key} className="flex items-center gap-4 py-4"><Bell size={17} className="text-slate-500"/><div className="flex-1"><p className="text-sm font-bold">{title}</p><p className="text-[11px] text-slate-400">{detail}</p></div><PreferenceToggle checked={prefs[setting]} onChange={() => set(setting, !prefs[setting])}/></div>; })}</div><button onClick={() => void save()} className="mt-5 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Save preferences</button></div>}
            {active === "privacy" && <div><h2 className="text-lg font-black">Privacy & Security</h2><p className="text-xs text-slate-500">Control what other learners can see.</p><div className="mt-5 space-y-3"><div className="flex items-center rounded-2xl border border-slate-200 p-4"><Eye className="mr-3 text-violet-strong"/><div className="flex-1"><b className="text-sm">Public profile</b><p className="text-xs text-slate-400">Allow learners to view your profile.</p></div><PreferenceToggle checked={prefs.publicProfile} onChange={() => set("publicProfile", !prefs.publicProfile)}/></div><div className="flex items-center rounded-2xl border border-slate-200 p-4"><Trophy className="mr-3 text-violet-strong"/><div className="flex-1"><b className="text-sm">Show progress</b><p className="text-xs text-slate-400">Display achievements and streak publicly.</p></div><PreferenceToggle checked={prefs.showProgress} onChange={() => set("showProgress", !prefs.showProgress)}/></div></div><button onClick={() => void save()} className="mt-5 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Save privacy settings</button></div>}
            {active === "delete" && <div><Trash2 className="text-red-500" size={32}/><h2 className="mt-4 text-lg font-black text-red-700">Delete Account</h2><p className="mt-2 text-sm leading-6 text-slate-500">Permanently delete your account, progress, and profile. This action cannot be undone.</p><button onClick={() => setDeleteOpen(true)} className="mt-6 rounded-xl bg-red-500 px-5 py-3 text-sm font-bold text-white">Delete My Account</button></div>}
            {!["profile","notifications","privacy","delete"].includes(active) && <div className="grid min-h-72 place-items-center text-center"><div><Settings className="mx-auto text-violet-300" size={38}/><h2 className="mt-4 text-lg font-black">{menu.find(item => item[0] === active)?.[1]}</h2><p className="mt-2 text-sm text-slate-500">These settings are managed securely through your Gauntlex account.</p>{active === "account" && <button onClick={() => openUserProfile()} className="mt-5 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Open account manager</button>}</div></div>}
          </div>
        </div>
      </section>

      <aside className="space-y-5"><section className="rounded-3xl bg-gradient-to-br from-lime-soft to-white p-6"><KeyRound className="text-violet-strong" size={32}/><h2 className="mt-4 text-xl font-black">A better you every day.</h2><p className="mt-2 text-sm text-slate-500">Customize your experience and stay in control.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Account Overview</h2><div className="mt-4 divide-y divide-slate-100 text-xs"><p className="flex justify-between py-3"><span>Member since</span><b>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined,{month:"short",year:"numeric"}) : "—"}</b></p><p className="flex justify-between py-3"><span>Plan</span><b>Free</b></p><p className="flex justify-between py-3"><span>XP</span><b>{xp} XP</b></p><p className="flex justify-between py-3"><span>Projects completed</span><b>{progress.completed.length}</b></p><p className="flex justify-between py-3"><span>Current streak</span><b>{streak} days</b></p></div></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Quick Actions</h2><div className="mt-4 space-y-2"><button onClick={() => openUserProfile()} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs"><Lock className="mr-3" size={16}/>Change Password<ChevronRight className="ml-auto" size={15}/></button><button onClick={exportData} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs"><Download className="mr-3" size={16}/>Download My Data<ChevronRight className="ml-auto" size={15}/></button><button onClick={() => signOut()} className="flex w-full items-center rounded-xl border border-slate-200 p-3 text-xs"><LogOut className="mr-3" size={16}/>Log Out<ChevronRight className="ml-auto" size={15}/></button></div></section><section className="rounded-3xl bg-red-50 p-5"><h2 className="font-black text-red-700">Danger Zone</h2><p className="mt-2 text-xs text-red-600">Once you delete your account, there’s no going back.</p><button onClick={() => setDeleteOpen(true)} className="mt-4 flex items-center gap-2 rounded-xl bg-red-500 px-4 py-3 text-xs font-bold text-white"><Trash2 size={15}/>Delete My Account</button></section></aside>
    </div>
    {deleteOpen && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-600"><Trash2/></div><h2 className="mt-5 text-xl font-black">Delete your account?</h2><p className="mt-2 text-sm leading-6 text-slate-500">This permanently removes your Gauntlex account. Type <b>DELETE</b> to confirm.</p><input value={deleteText} onChange={event => setDeleteText(event.target.value)} className="mt-5 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-400" placeholder="Type DELETE"/><div className="mt-5 flex gap-3"><button onClick={() => {setDeleteOpen(false);setDeleteText("");}} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold">Cancel</button><button disabled={deleteText !== "DELETE" || deleting} onClick={() => void deleteAccount()} className="flex-1 rounded-xl bg-red-500 py-3 text-sm font-bold text-white disabled:opacity-40">{deleting ? "Deleting…" : "Delete account"}</button></div></div></div>}
  </main></AppShell>;
}
