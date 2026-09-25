import {
  Award, Clock3, Code2, Crown, Flame, Gem, Hourglass,
  Medal, ShieldCheck, Sparkles, Star, Target, Trophy, Zap,
  type LucideIcon,
} from "lucide-react";
import { calculateStreak, specialTasks, type SavedProgress } from "./curriculum";

export type Achievement = {
  name: string;
  detail: string;
  earned: boolean;
  icon: LucideIcon;
};

export function learnerAchievements(progress: SavedProgress): Achievement[] {
  const streak = calculateStreak(progress);
  const attempts = Object.values(progress.attempts).reduce((sum, value) => sum + value, 0);
  const shellDone = progress.completed.filter(slug => specialTasks.some(task => task.slug === slug)).length;
  const hoursCoded = progress.codingSeconds / 3600;
  const xp = progress.completed.length * 150 + progress.auditPassed.length * 50;

  return [
    { name: "First Steps", detail: "Complete your first task", earned: progress.completed.length >= 1, icon: Zap },
    { name: "First Submit", detail: "Make your first submission", earned: attempts >= 1, icon: Sparkles },
    { name: "Streak Starter", detail: "Keep a 3-day streak", earned: streak >= 3, icon: Flame },
    { name: "Streak 7", detail: "Reach a 7-day streak", earned: streak >= 7, icon: Target },
    { name: "Monthly Flame", detail: "Hold a 30-day streak", earned: streak >= 30, icon: Trophy },
    { name: "Persistent", detail: "Make 10 submissions", earned: attempts >= 10, icon: Medal },
    { name: "Code Runner", detail: "Make 50 submissions", earned: attempts >= 50, icon: Code2 },
    { name: "Project Builder", detail: "Complete 5 projects", earned: progress.completed.length >= 5, icon: Award },
    { name: "Project Lead", detail: "Complete 10 projects", earned: progress.completed.length >= 10, icon: Crown },
    { name: "Auditor", detail: "Pass 3 task audits", earned: progress.auditPassed.length >= 3, icon: ShieldCheck },
    { name: "Shell Starter", detail: "Finish your first special task", earned: shellDone >= 1, icon: Star },
    { name: "Hour of Power", detail: "Code for 1 hour in the playground", earned: hoursCoded >= 1, icon: Clock3 },
    { name: "Deep Work", detail: "Code for 10 hours in the playground", earned: hoursCoded >= 10, icon: Hourglass },
    { name: "XP Hunter", detail: "Earn 1,000 XP", earned: xp >= 1000, icon: Gem },
  ];
}
