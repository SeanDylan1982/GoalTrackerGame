import { useState } from "react";
import {
  useListGoalTemplates,
  useListGoals,
  useAdoptGoal,
  useDeleteGoal,
} from "@workspace/api-client-react";
import type { GoalTemplate } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListGoalsQueryKey, getListGoalTemplatesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Target, CheckCircle2, Trash2, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const CATEGORY_LABELS: Record<string, string> = {
  consistency: "Consistency",
  volume: "Volume",
  dedication: "Dedication",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  intermediate: "text-amber-400 bg-amber-400/10 border-amber-400/20",
  advanced: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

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

function ProgressBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="relative h-2 bg-secondary rounded-full overflow-hidden">
      <div
        className={cn(
          "h-full rounded-full transition-all duration-700",
          pct >= 100 ? "bg-emerald-400" : "bg-primary"
        )}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

export default function Goals() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: templates, isLoading: loadingTemplates } = useListGoalTemplates();
  const { data: goals, isLoading: loadingGoals } = useListGoals();

  const adoptMutation = useAdoptGoal({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
        toast({ title: "Goal adopted!", description: "It's now tracking in My Goals." });
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error ?? "Could not adopt goal.";
        toast({ title: "Already active", description: msg, variant: "destructive" });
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
    templates?.filter(
      (t) => activeCategory === "all" || t.category === activeCategory
    ) ?? [];

  function handleAdopt(t: GoalTemplate) {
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

  const isLoading = loadingTemplates || loadingGoals;

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-8">
        <div className="h-8 w-48 bg-secondary rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 bg-secondary rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 md:pb-0 animate-in fade-in duration-500">

      {/* Header */}
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Target className="w-8 h-8 text-primary" />
          Goals
        </h1>
        <p className="text-muted-foreground mt-1">
          Pick a challenge and track your progress in real time.
        </p>
      </header>

      {/* My Goals */}
      {activeGoals.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground text-sm">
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
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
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
                      <span
                        className={cn(
                          "font-mono font-bold",
                          pct >= 100 ? "text-emerald-400" : "text-primary"
                        )}
                      >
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

      {/* Completed goals (collapsible) */}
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
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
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

        {/* Category filter */}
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

        {/* Template grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((template) => {
            const alreadyAdopted = adoptedTitles.has(template.title);
            return (
              <Card
                key={template.title}
                className={cn(
                  "transition-all duration-200 group",
                  alreadyAdopted
                    ? "opacity-50 border-border"
                    : "hover:border-primary/40 cursor-pointer"
                )}
              >
                <CardContent className="p-5 space-y-4">
                  {/* Icon + badges */}
                  <div className="flex items-start justify-between">
                    <span className="text-3xl">{template.icon}</span>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border",
                          DIFFICULTY_COLORS[template.difficulty] ?? "text-muted-foreground"
                        )}
                      >
                        {template.difficulty}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono uppercase">
                        {PERIOD_LABELS[template.period] ?? template.period}
                      </span>
                    </div>
                  </div>

                  {/* Title + description */}
                  <div>
                    <p className="font-bold text-base leading-tight">{template.title}</p>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">
                      {template.description}
                    </p>
                  </div>

                  {/* Target */}
                  <p className="text-xs font-mono text-primary/80">
                    Target: {template.targetValue} {TARGET_UNIT[template.targetType] ?? ""}
                  </p>

                  {/* Adopt button */}
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={alreadyAdopted || adoptMutation.isPending}
                    onClick={() => handleAdopt(template)}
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
    </div>
  );
}
