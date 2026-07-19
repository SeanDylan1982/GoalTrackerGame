import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useListActivities,
  useCreateSession,
  getGetDashboardSummaryQueryKey,
  getListSessionsQueryKey,
  getGetActivityStatsQueryKey,
  getGetProfileQueryKey,
  getListGoalsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft, Check, Sparkles, ChevronUp, Timer, Square, RotateCcw,
  Zap, Flame,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

// ── Session timer ──────────────────────────────────────────────────────────

function SessionTimer({ onFill }: { onFill: (minutes: number) => void }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0); // seconds
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running]);

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const handleStop = () => {
    setRunning(false);
    const mins = Math.max(1, Math.round(elapsed / 60));
    onFill(mins);
  };

  const handleReset = () => {
    setRunning(false);
    setElapsed(0);
  };

  return (
    <div className="flex items-center gap-3 p-3 rounded-md bg-secondary/40 border border-border">
      <Timer className="w-4 h-4 text-muted-foreground shrink-0" />
      <span className="font-mono text-xl font-bold tabular-nums">
        {mm}:{ss}
      </span>
      <div className="flex gap-2 ml-auto">
        {!running ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setRunning(true)}
            className="gap-1.5"
          >
            <Timer className="w-3.5 h-3.5" />
            {elapsed === 0 ? "Start Timer" : "Resume"}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleStop}
            className="gap-1.5 border-primary/40 text-primary"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            Stop & Fill
          </Button>
        )}
        {elapsed > 0 && !running && (
          <Button type="button" size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

// ── XP preview ─────────────────────────────────────────────────────────────

function XpPreview({
  value,
  duration,
  streak,
}: {
  value: number | undefined;
  duration: number | undefined;
  streak: number;
}) {
  if (!value || !duration) return null;

  const base = 10;
  const durationBonus = Math.floor(duration / 5);
  const valueBonus = Math.min(Math.floor(value * 2), 50);
  const rawXp = base + durationBonus + valueBonus;

  const mult = streak >= 30 ? 2.0 : streak >= 14 ? 1.5 : streak >= 7 ? 1.25 : 1.0;
  const total = Math.round(rawXp * mult);

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-primary/5 border border-primary/20 text-sm">
      <Zap className="w-4 h-4 text-primary shrink-0" />
      <span className="text-muted-foreground">Estimated XP:</span>
      <span className="font-mono font-bold text-primary">+{total}</span>
      {mult > 1 && (
        <span className="text-xs text-orange-400 font-semibold flex items-center gap-1 ml-auto">
          <Flame className="w-3 h-3" />
          {mult}× streak bonus
        </span>
      )}
    </div>
  );
}

// ── Form schema ────────────────────────────────────────────────────────────

const sessionSchema = z.object({
  activityId: z.string().min(1, "Activity is required"),
  value: z.coerce.number().positive("Must be greater than 0"),
  durationMinutes: z.coerce.number().positive("Must be greater than 0"),
  notes: z.string().optional(),
  date: z.string().min(1, "Date is required"),
});

// ── Page ───────────────────────────────────────────────────────────────────

export default function LogSession() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);

  const { data: activities, isLoading: activitiesLoading } = useListActivities();
  const createSession = useCreateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [resultOverlay, setResultOverlay] = useState<any>(null);

  const form = useForm<z.infer<typeof sessionSchema>>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      activityId: params.get("activityId") ?? "",
      value: params.get("value") ? Number(params.get("value")) : undefined,
      durationMinutes: params.get("duration") ? Number(params.get("duration")) : undefined,
      notes: "",
      date: format(new Date(), "yyyy-MM-dd"),
    },
  });

  const selectedActivityId = form.watch("activityId");
  const watchedValue = form.watch("value");
  const watchedDuration = form.watch("durationMinutes");
  const selectedActivity = activities?.find((a) => a.id.toString() === selectedActivityId);

  // We need streak for the XP preview — pull from dashboard query cache if available
  const dashboardData = queryClient.getQueryData<any>(getGetDashboardSummaryQueryKey());
  const currentStreak: number = dashboardData?.profile?.currentStreak ?? 0;

  const onSubmit = (data: z.infer<typeof sessionSchema>) => {
    createSession.mutate(
      {
        data: {
          activityId: parseInt(data.activityId, 10),
          value: data.value,
          durationMinutes: data.durationMinutes,
          notes: data.notes,
          date: data.date,
        },
      },
      {
        onSuccess: (result) => {
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetActivityStatsQueryKey(parseInt(data.activityId, 10)) });
          queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
          setResultOverlay(result);
          setTimeout(() => setLocation("/"), 3500);
        },
        onError: () => {
          toast({
            title: "Error logging session",
            description: "Something went wrong. Please try again.",
            variant: "destructive",
          });
        },
      }
    );
  };

  if (resultOverlay) {
    const { xpEarned, baseXp, streakMultiplier: mult, comboBonus, leveledUp, newLevel, newAchievements } = resultOverlay;
    const hasBonus = mult > 1 || comboBonus > 0;

    return (
      <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 animate-in fade-in zoom-in duration-300">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/20 text-primary text-4xl mb-4 animate-bounce">
            <Check className="w-12 h-12" />
          </div>

          <h2 className="text-5xl font-black tracking-tight text-primary animate-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
            +{xpEarned} XP
          </h2>

          {/* Bonus breakdown */}
          {hasBonus && (
            <div className="flex flex-col gap-1.5 items-center text-sm animate-in slide-in-from-bottom-8 duration-700 delay-250 fill-mode-both">
              <span className="text-muted-foreground">Base: {baseXp} XP</span>
              {mult > 1 && (
                <span className="text-orange-400 font-semibold flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" /> {mult}× streak multiplier
                </span>
              )}
              {comboBonus > 0 && (
                <span className="text-cyan-400 font-semibold flex items-center gap-1">
                  🔀 Cross-trainer combo +{comboBonus} XP
                </span>
              )}
            </div>
          )}

          <p className="text-xl text-muted-foreground animate-in slide-in-from-bottom-8 duration-700 delay-300 fill-mode-both">
            Session logged!
          </p>

          {leveledUp && (
            <div className="p-6 bg-accent/20 border border-accent/50 rounded-xl animate-in zoom-in duration-700 delay-500 fill-mode-both">
              <ChevronUp className="w-12 h-12 mx-auto text-accent mb-2" />
              <h3 className="text-2xl font-bold text-accent mb-1">Level Up!</h3>
              <p className="text-lg">You reached Level {newLevel}</p>
            </div>
          )}

          {newAchievements?.length > 0 && (
            <div className="space-y-4 mt-4">
              {newAchievements.map((ach: any, idx: number) => (
                <div
                  key={ach.id}
                  className="flex items-center gap-4 bg-card border border-border p-4 rounded-lg text-left animate-in slide-in-from-right-8 duration-500 fill-mode-both"
                  style={{ animationDelay: `${700 + idx * 200}ms` }}
                >
                  <div className="w-12 h-12 bg-accent/20 rounded-full flex items-center justify-center text-2xl shrink-0">
                    {ach.icon}
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-widest text-accent font-bold mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Achievement Unlocked
                    </div>
                    <div className="font-bold">{ach.name}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto pb-20 md:pb-0 animate-in slide-in-from-bottom-8 duration-500">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">Log Session</h1>
      </div>

      <Card className="bg-card">
        <CardContent className="p-6">
          {activitiesLoading ? (
            <div className="animate-pulse space-y-4 h-64 bg-secondary/50 rounded" />
          ) : activities?.length === 0 ? (
            <div className="text-center py-8">
              <p className="mb-4">You need an activity to log a session.</p>
              <Button onClick={() => setLocation("/activities")}>Create Activity</Button>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="activityId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Activity</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-14 text-lg">
                            <SelectValue placeholder="Select an activity" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {activities?.map((act) => (
                            <SelectItem key={act.id} value={act.id.toString()} className="text-base py-3">
                              <div className="flex items-center gap-3">
                                <span>{act.icon}</span>
                                {act.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="value"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Amount {selectedActivity ? `(${selectedActivity.unit})` : ""}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="e.g. 5"
                            className="h-14 text-xl font-mono"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="durationMinutes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duration (mins)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="e.g. 30"
                            className="h-14 text-xl font-mono"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* ── Session timer ── */}
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Session Timer</p>
                  <SessionTimer
                    onFill={(mins) => form.setValue("durationMinutes", mins, { shouldValidate: true })}
                  />
                </div>

                {/* ── XP preview ── */}
                <XpPreview
                  value={watchedValue}
                  duration={watchedDuration}
                  streak={currentStreak}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl>
                        <Input type="date" className="h-12" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="How did it feel?"
                          className="resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full h-14 text-lg font-bold tracking-wide mt-4"
                  disabled={createSession.isPending}
                >
                  {createSession.isPending ? "LOGGING..." : "LOG IT"}
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
