import {
  Award, Clock3, Code2, Crown, Flame, Gem, Hourglass,
  Medal, ShieldCheck, Sparkles, Star, Target, Trophy, Zap,
  type LucideIcon,
} from "lucide-react";
import { type SavedProgress } from "./curriculum";

export type Achievement = {
  name: string;
  detail: string;
  earned: boolean;
  icon: LucideIcon;
};

export function learnerAchievements(progress: SavedProgress): Achievement[] {
	const earned = new Set(progress.achievements);

  return [
    { name: "First Steps", detail: "Complete your first task", earned: earned.has("first-task"), icon: Zap },
    { name: "First Submit", detail: "Make your first submission", earned: false, icon: Sparkles },
    { name: "Streak Starter", detail: "Keep a 3-day streak", earned: false, icon: Flame },
    { name: "Streak 7", detail: "Reach a 7-day streak", earned: false, icon: Target },
    { name: "Monthly Flame", detail: "Hold a 30-day streak", earned: false, icon: Trophy },
    { name: "Persistent", detail: "Make 10 submissions", earned: false, icon: Medal },
    { name: "Code Runner", detail: "Make 50 submissions", earned: false, icon: Code2 },
    { name: "Project Builder", detail: "Complete 5 projects", earned: earned.has("five-tasks"), icon: Award },
    { name: "Project Lead", detail: "Complete 10 projects", earned: false, icon: Crown },
    { name: "Audit Ready", detail: "Pass your first task audit", earned: earned.has("first-audit"), icon: ShieldCheck },
    { name: "Shell Starter", detail: "Finish your first special task", earned: false, icon: Star },
    { name: "Hour of Power", detail: "Code for 1 hour in the playground", earned: false, icon: Clock3 },
    { name: "Deep Work", detail: "Code for 10 hours in the playground", earned: false, icon: Hourglass },
    { name: "XP Hunter", detail: "Earn 1,000 XP", earned: false, icon: Gem },
  ];
}
