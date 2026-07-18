import { useState } from "react";
import {
  useListGoalTemplates,
  useListGoals,
  useAdoptGoal,
  useDeleteGoal,
} from "@workspace/api-client-react";
import type { GoalTemplate } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListGoalsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  Target,
  CheckCircle2,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Plus,
  Flame,
  Zap,
  Hash,
  Info,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// ── Constants ──────────────────────────────────────────────────────────────

const PERIOD_LABELS: Record<string, string> = {
  weekly: "This week",
  monthly: "This month",
  all_time: "All time",
};

const TARGET_UNIT: Record<string, string> = {
  streak_days: "day streak",
  total_sessions: "sessions",
  total_xp: "XP",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  intermediate: "text-amber-400 bg-amber-400/10 border-amber-400/20",
  advanced: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

const CATEGORY_LABELS: Record<string, string> = {
  consistency: "Consistency",
  volume: "Volume",
  dedication: "Dedication",
};

const ICON_OPTIONS = [
  "🎯","🔥","⚡","💪","🏆","🌟","🚀","💎","🎖️","🌱",
  "⚔️","🛡️","🧠","📈","🎮","🏅","💡","🌊","🦁","🐉",
  "🏋️","🧘","🎸","📚","🎨","⏱️","🌙","☀️","🎯","🧩",
];

// ── Target type definitions ────────────────────────────────────────────────

type TargetType = "streak_days" | "total_sessions" | "total_xp";
type Period = "weekly" | "monthly" | "all_time";

interface TargetTypeDef {
  value: TargetType;
  label: string;
  icon: React.ReactNode;
  tagline: string;
  howItWorks: string;
  tip: string;
  presets: Record<Period, number[]>;
  unit: string;
}

const TARGET_TYPES: TargetTypeDef[] = [
  {
    value: "streak_days",
    label: "Daily Streak",
    icon: <Flame className="w-5 h-5" />,
    tagline: "Log every day without breaking the chain",
    howItWorks:
      "Your streak grows by 1 each day you log at least one session. Miss a day and it resets. This measures raw consistency.",
    tip: "Streaks are the most powerful habit signal. Start small — even 3 days builds momentum.",
    presets: {
      weekly: [3, 5, 7],
      monthly: [14, 21, 30],
      all_time: [7, 14, 30],
    },
    unit: "day streak",
  },
  {
    value: "total_sessions",
    label: "Session Count",
    icon: <Hash className="w-5 h-5" />,
    tagline: "Hit a target number of logged sessions",
    howItWorks:
      "Every time you log a session it counts toward this goal. Weekly and monthly goals reset at the start of each period.",
    tip: "Session goals are forgiving — you can log multiple sessions in one day to catch up.",
    presets: {
      weekly: [3, 5, 7],
      monthly: [10, 20, 30],
      all_time: [10, 50, 100],
    },
    unit: "sessions",
  },
  {
    value: "total_xp",
    label: "XP Earned",
    icon: <Zap className="w-5 h-5" />,
    tagline: "Accumulate XP across all your activities",
    howItWorks:
      "XP is awarded per session based on duration and value logged. Longer, more intensive sessions earn more XP.",
    tip: "XP goals reward effort, not just frequency. A single focused session can be worth more than several quick ones.",
    presets: {
      weekly: [100, 200, 500],
      monthly: [300, 750, 1500],
      all_time: [500, 2000, 5000],
    },
    unit: "XP",
  },
];

// ── Custom goal form state ─────────────────────────────────────────────────

interface CustomGoalForm {
  title: string;
  icon: string;
  targetType: TargetType;
  targetValue: number | "";
  period: Period;
}

const DEFAULT_FORM: CustomGoalForm = {
  title: "",
  icon: "🎯",
  targetType: "streak_days",
  targetValue: 7,
  period: "all_time",
};

function generateDescription(form: CustomGoalForm): string {
  const { targetType, targetValue, period } = form;
  const periodStr =
    period === "weekly" ? "this week" : period === "monthly" ? "this month" : "";

  if (targetType === "streak_days") {
    const val = Number(targetValue);
    if (val <= 3) return `Build momentum with ${val} consecutive days of practice${periodStr ? " " + periodStr : ""}.`;
    if (val <= 7) return `Stay consistent for ${val} days in a row. A week of discipline is where habits are born.`;
    if (val <= 14) return `Prove your consistency with a ${val}-day streak. No excuses, no breaks.`;
    return `A ${val}-day streak is a serious commitment. Only the dedicated make it here.`;
  }
  if (targetType === "total_sessions") {
    const val = Number(targetValue);
    const periodPhrase = periodStr ? ` ${periodStr}` : " total";
    if (val <= 5) return `Log ${val} sessions${periodPhrase} and get your routine locked in.`;
    if (val <= 20) return `Complete ${val} sessions${periodPhrase}. Repetition is the mother of skill.`;
    return `${val} sessions${periodPhrase}. That's elite-level volume. You've got this.`;
  }
  if (targetType === "total_xp") {
    const val = Number(targetValue);
    const periodPhrase = periodStr ? ` ${periodStr}` : " total";
    if (val <= 200) return `Earn ${val} XP${periodPhrase} by putting in quality sessions.`;
    if (val <= 1000) return `Stack ${val} XP${periodPhrase}. Every session counts toward the total.`;
    return `${val} XP${periodPhrase} — a goal that rewards sustained, high-quality effort.`;
  }
  return "";
}

// ── Sub-components ─────────────────────────────────────────────────────────

function ProgressBar({ value, completed }: { value: number; completed?: boolean }) {
  const pct = Math.round(value * 100);
  return (
    <div className="relative h-2 bg-secondary rounded-full overflow-hidden">
      <div
        className={cn(
          "h-full rounded-full transition-all duration-700",
          completed || pct >= 100 ? "bg-emerald-400" : "bg-primary"
        )}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

function GoalPreviewCard({ form }: { form: CustomGoalForm }) {
  const description = generateDescription(form);
  const val = Number(form.targetValue) || 0;

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
      <p className="text-xs font-bold uppercase tracking-widest text-primary/60 mb-2">Preview</p>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{form.icon}</span>
          <div>
            <p className="font-bold leading-tight text-sm">
              {form.title || <span className="text-muted-foreground italic">Your goal title…</span>}
            </p>
            <p className="text-xs text-muted-foreground">{PERIOD_LABELS[form.period]}</p>
          </div>
        </div>
        <span className="text-xs font-mono text-primary/70 shrink-0">
          0 / {val} {TARGET_UNIT[form.targetType]}
        </span>
      </div>
      <ProgressBar value={0} />
      {description && (
        <p className="text-xs text-muted-foreground leading-snug">{description}</p>
      )}
    </div>
  );
}

// ── Custom Goal Dialog ──────────────────────────────────────────────────────

function CustomGoalDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (form: CustomGoalForm) => void;
  isPending: boolean;
}) {
  const [form, setForm] = useState<CustomGoalForm>(DEFAULT_FORM);
  const [showIconPicker, setShowIconPicker] = useState(false);

  const selectedType = TARGET_TYPES.find((t) => t.value === form.targetType)!;
  const presets = selectedType.presets[form.period];

  function patch(updates: Partial<CustomGoalForm>) {
    setForm((f) => ({ ...f, ...updates }));
  }

  function handleTargetTypeChange(type: TargetType) {
    const def = TARGET_TYPES.find((t) => t.value === type)!;
    const preset = def.presets[form.period][1]; // middle preset as default
    patch({ targetType: type, targetValue: preset });
  }

  function handlePeriodChange(period: Period) {
    const def = TARGET_TYPES.find((t) => t.value === form.targetType)!;
    const preset = def.presets[period][1];
    patch({ period, targetValue: preset });
  }

  function handleClose() {
    setForm(DEFAULT_FORM);
    setShowIconPicker(false);
    onOpenChange(false);
  }

  function handleSubmit() {
    if (!form.title.trim() || !form.targetValue) return;
    onSubmit(form);
    setForm(DEFAULT_FORM);
    setShowIconPicker(false);
  }

  const isValid = form.title.trim().length > 0 && Number(form.targetValue) > 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">Create Custom Goal</DialogTitle>
          <DialogDescription>
            Define what you want to achieve and we'll track it automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">

          {/* ── Step 1: What to track ── */}
          <div className="space-y-3">
            <Label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              1. What are you tracking?
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {TARGET_TYPES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => handleTargetTypeChange(t.value)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-3 rounded-lg border text-center transition-all",
                    form.targetType === t.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                  )}
                >
                  {t.icon}
                  <span className="text-xs font-bold leading-tight">{t.label}</span>
                </button>
              ))}
            </div>

            {/* Gamification context */}
            <div className="rounded-md border border-border bg-secondary/40 p-3 space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-primary shrink-0" />
                {selectedType.tagline}
              </p>
              <p className="text-xs text-muted-foreground leading-snug">{selectedType.howItWorks}</p>
              <p className="text-xs text-primary/80 font-medium leading-snug">
                💡 {selectedType.tip}
              </p>
            </div>
          </div>

          {/* ── Step 2: Period ── */}
          <div className="space-y-3">
            <Label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              2. Time period
            </Label>
            <div className="flex gap-2">
              {(["weekly", "monthly", "all_time"] as Period[]).map((p) => (
                <button
                  key={p}
                  onClick={() => handlePeriodChange(p)}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-sm font-semibold border transition-all",
                    form.period === p
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                  )}
                >
                  {p === "all_time" ? "All Time" : p === "weekly" ? "Weekly" : "Monthly"}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {form.period === "weekly" && "Resets every Monday. Push yourself this week."}
              {form.period === "monthly" && "Resets on the 1st. Make this month count."}
              {form.period === "all_time" && "No reset — accumulates forever. A true milestone."}
            </p>
          </div>

          {/* ── Step 3: Target value ── */}
          <div className="space-y-3">
            <Label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              3. Target value
            </Label>
            <div className="flex gap-2 flex-wrap">
              {presets.map((p) => (
                <button
                  key={p}
                  onClick={() => patch({ targetValue: p })}
                  className={cn(
                    "px-3 py-1 rounded-md text-sm font-mono font-bold border transition-all",
                    form.targetValue === p
                      ? "bg-primary/20 border-primary text-primary"
                      : "border-border text-muted-foreground hover:border-foreground"
                  )}
                >
                  {p}
                </button>
              ))}
              <span className="text-xs text-muted-foreground self-center pl-1">or type your own:</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={1}
                value={form.targetValue}
                onChange={(e) =>
                  patch({ targetValue: e.target.value === "" ? "" : parseInt(e.target.value, 10) })
                }
                className="w-32 font-mono"
              />
              <span className="text-sm text-muted-foreground">{selectedType.unit}</span>
            </div>
          </div>

          {/* ── Step 4: Title + icon ── */}
          <div className="space-y-3">
            <Label className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              4. Name &amp; icon
            </Label>
            <div className="flex gap-2">
              {/* Icon picker trigger */}
              <button
                onClick={() => setShowIconPicker(!showIconPicker)}
                className="w-12 h-10 text-xl rounded-md border border-border hover:border-primary transition-colors flex items-center justify-center shrink-0"
                title="Pick icon"
              >
                {form.icon}
              </button>
              <Input
                placeholder="e.g. Become a Morning Person"
                value={form.title}
                onChange={(e) => patch({ title: e.target.value })}
                className="flex-1"
                maxLength={60}
              />
            </div>

            {/* Icon grid */}
            {showIconPicker && (
              <div className="grid grid-cols-10 gap-1 p-3 rounded-md border border-border bg-card">
                {ICON_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      patch({ icon: emoji });
                      setShowIconPicker(false);
                    }}
                    className={cn(
                      "w-8 h-8 text-lg rounded hover:bg-secondary transition-colors flex items-center justify-center",
                      form.icon === emoji && "bg-primary/20 ring-1 ring-primary"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Live preview ── */}
          <GoalPreviewCard form={form} />

          {/* ── Actions ── */}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={!isValid || isPending}
              onClick={handleSubmit}
            >
              {isPending ? "Creating…" : "Create Goal"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────

export default function Goals() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: templates, isLoading: loadingTemplates } = useListGoalTemplates();
  const { data: goals, isLoading: loadingGoals } = useListGoals();

  const adoptMutation = useAdoptGoal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
        setDialogOpen(false);
        toast({ title: "Goal created!", description: "It's now tracking in My Active Goals." });
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error ?? "Could not create goal.";
        toast({ title: "Error", description: msg, variant: "destructive" });
      },
    },
  });

  const deleteMutation = useDeleteGoal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
        toast({ title: "Goal removed." });
      },
    },
  });

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [showCompleted, setShowCompleted] = useState(false);

  const activeGoals = goals?.filter((g) => g.status === "active") ?? [];
  const completedGoals = goals?.filter((g) => g.status === "completed") ?? [];
  const adoptedTitles = new Set(activeGoals.map((g) => g.title));
  const categories = ["all", "consistency", "volume", "dedication"];

  const filteredTemplates =
    templates?.filter((t) => activeCategory === "all" || t.category === activeCategory) ?? [];

  function handleAdoptTemplate(t: GoalTemplate) {
    adoptMutation.mutate({
      data: {
        title: t.title,
        description: t.description,
        icon: t.icon,
        targetType: t.targetType,
        targetValue: t.targetValue,
        period: t.period,
      },
    });
  }

  function handleCustomSubmit(form: CustomGoalForm) {
    adoptMutation.mutate({
      data: {
        title: form.title,
        description: generateDescription(form),
        icon: form.icon,
        targetType: form.targetType,
        targetValue: Number(form.targetValue),
        period: form.period,
      },
    });
  }

  const isLoading = loadingTemplates || loadingGoals;

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-8">
        <div className="h-8 w-48 bg-secondary rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-40 bg-secondary rounded-lg" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 md:pb-0 animate-in fade-in duration-500">

      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Target className="w-8 h-8 text-primary" />
            Goals
          </h1>
          <p className="text-muted-foreground mt-1">
            Pick a challenge or define your own — we'll track progress automatically.
          </p>
        </div>
        <Button className="gap-2 shrink-0" onClick={() => setDialogOpen(true)}>
          <Plus className="w-4 h-4" />
          Custom Goal
        </Button>
      </header>

      {/* My Active Goals */}
      {activeGoals.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
            My Active Goals
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeGoals.map((goal) => {
              const pct = Math.round(goal.progress * 100);
              return (
                <Card key={goal.id} className="border-primary/20 bg-card">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{goal.icon}</span>
                        <div>
                          <p className="font-bold leading-tight">{goal.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {PERIOD_LABELS[goal.period] ?? goal.period}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => deleteMutation.mutate({ id: goal.id })}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded shrink-0"
                        title="Remove goal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <ProgressBar value={goal.progress} />
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        {goal.current} / {goal.targetValue}{" "}
                        <span className="text-xs">{TARGET_UNIT[goal.targetType] ?? ""}</span>
                      </span>
                      <span className={cn("font-mono font-bold", pct >= 100 ? "text-emerald-400" : "text-primary")}>
                        {pct}%
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty state when no active goals */}
      {activeGoals.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-10 text-center space-y-3">
          <Target className="w-10 h-10 text-muted-foreground mx-auto" />
          <p className="font-semibold text-muted-foreground">No active goals yet</p>
          <p className="text-sm text-muted-foreground">
            Adopt a suggested goal below or create your own.
          </p>
          <Button variant="outline" className="gap-2 mt-2" onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Custom Goal
          </Button>
        </div>
      )}

      {/* Completed goals */}
      {completedGoals.length > 0 && (
        <section className="space-y-3">
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Completed ({completedGoals.length})
            {showCompleted ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showCompleted && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {completedGoals.map((goal) => (
                <Card key={goal.id} className="border-emerald-400/20 bg-emerald-400/5">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{goal.icon}</span>
                        <div>
                          <p className="font-bold leading-tight flex items-center gap-2">
                            {goal.title}
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {goal.targetValue} {TARGET_UNIT[goal.targetType] ?? ""} · {PERIOD_LABELS[goal.period]}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => deleteMutation.mutate({ id: goal.id })}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Divider */}
      <div className="border-t border-border" />

      {/* Suggested templates */}
      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold tracking-tight">Suggested Goals</h2>
        </div>

        <div className="flex gap-2 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-4 py-1.5 rounded-full text-sm font-semibold border transition-all",
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
              )}
            >
              {cat === "all" ? "All" : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((template) => {
            const alreadyAdopted = adoptedTitles.has(template.title);
            return (
              <Card
                key={template.title}
                className={cn(
                  "transition-all duration-200",
                  alreadyAdopted ? "opacity-50 border-border" : "hover:border-primary/40"
                )}
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <span className="text-3xl">{template.icon}</span>
                    <div className="flex flex-col items-end gap-1">
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border",
                        DIFFICULTY_COLORS[template.difficulty] ?? "text-muted-foreground"
                      )}>
                        {template.difficulty}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono uppercase">
                        {PERIOD_LABELS[template.period] ?? template.period}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="font-bold text-base leading-tight">{template.title}</p>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">{template.description}</p>
                  </div>
                  <p className="text-xs font-mono text-primary/80">
                    Target: {template.targetValue} {TARGET_UNIT[template.targetType] ?? ""}
                  </p>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={alreadyAdopted || adoptMutation.isPending}
                    onClick={() => handleAdoptTemplate(template)}
                    variant={alreadyAdopted ? "outline" : "default"}
                  >
                    {alreadyAdopted ? "Already Active" : "Adopt Goal"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Custom goal dialog */}
      <CustomGoalDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleCustomSubmit}
        isPending={adoptMutation.isPending}
      />
    </div>
  );
}
