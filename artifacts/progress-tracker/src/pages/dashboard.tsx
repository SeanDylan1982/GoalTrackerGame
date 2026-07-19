import {
  useGetDashboardSummary,
  getGetDashboardSummaryQueryKey,
  useDeleteSession,
  getGetActivityStatsQueryKey,
  getGetProfileQueryKey,
  getListGoalsQueryKey,
} from "@workspace/api-client-react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Flame, Trophy, TrendingUp, Activity as ActivityIcon,
  MoreVertical, Trash2, RotateCcw, AlertTriangle, Target,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { format } from "date-fns";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, Tooltip as RechartsTooltip,
} from "recharts";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { data: summary, isLoading, error } = useGetDashboardSummary();
  const deleteSession = useDeleteSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-8">
        <div className="h-32 bg-secondary rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-64 bg-secondary rounded-lg" />
          <div className="h-64 bg-secondary rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return <div className="text-destructive">Failed to load dashboard data.</div>;
  }

  const { profile, recentSessions, topActivities, dailyXp, activeGoalsCount, todayHasSession } = summary;

  const progressPercent = profile.xpToNextLevel > 0
    ? (profile.xpInCurrentLevel / profile.xpToNextLevel) * 100
    : 100;

  // Chart data from real daily breakdown
  const chartData = (dailyXp ?? []).map((d) => ({
    name: format(new Date(d.date + "T12:00:00"), "EEE"),
    xp: d.xp,
  }));

  const streakInDanger = profile.currentStreak > 0 && !todayHasSession;

  const onDeleteSession = (sessionId: number) => {
    if (!confirm("Delete this session? XP will be removed.")) return;
    deleteSession.mutate({ id: sessionId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        toast({ title: "Session deleted" });
      },
    });
  };

  const onRelogSession = (session: typeof recentSessions[0]) => {
    const params = new URLSearchParams({
      activityId: String(session.activityId),
      value: String(session.value),
      duration: String(session.durationMinutes),
    });
    setLocation(`/log?${params.toString()}`);
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0 animate-in fade-in zoom-in-95 duration-500">

      {/* ── Streak danger banner ── */}
      {streakInDanger && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-400">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-semibold flex-1">
            Your {profile.currentStreak}-day streak ends at midnight — log a session to keep it alive!
          </p>
          <Link href="/log">
            <Button size="sm" variant="outline" className="border-orange-500/40 text-orange-400 hover:bg-orange-500/10 shrink-0">
              Log Now
            </Button>
          </Link>
        </div>
      )}

      <header>
        <h1 className="text-3xl font-bold tracking-tight">Dojo</h1>
        <p className="text-muted-foreground font-mono mt-1">Welcome back, {profile.displayName}</p>
      </header>

      {/* ── Level & XP card ── */}
      <Card className="border-primary/20 bg-card/50 backdrop-blur">
        <CardContent className="p-6">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-primary/10 border-2 border-primary flex flex-col items-center justify-center shrink-0">
              <span className="text-xs font-bold text-primary tracking-widest uppercase">Level</span>
              <span className="text-4xl font-black font-mono text-foreground leading-none">{profile.level}</span>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex justify-between items-end">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Flame className={cn("w-4 h-4", profile.currentStreak > 0 ? "text-orange-500" : "text-muted-foreground")} />
                    {profile.currentStreak} Day Streak
                    {profile.currentStreak >= 7 && (
                      <span className="text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400">
                        {profile.currentStreak >= 30 ? "2×" : profile.currentStreak >= 14 ? "1.5×" : "1.25×"} XP
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right font-mono text-sm">
                  <span className="text-primary font-bold">{profile.xpInCurrentLevel}</span>
                  <span className="text-muted-foreground"> / {profile.xpToNextLevel} XP</span>
                </div>
              </div>
              <Progress value={progressPercent} className="h-3 bg-secondary" indicatorClassName="bg-primary" />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Weekly chart ── */}
        <Card className="col-span-1 lg:col-span-2 bg-card">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Weekly Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip
                    cursor={{ fill: "rgba(255,255,255,0.05)" }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      borderColor: "hsl(var(--border))",
                      color: "hsl(var(--foreground))",
                    }}
                    formatter={(v: number) => [`${v} XP`, "XP"]}
                  />
                  <Bar dataKey="xp" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* ── Top Activities ── */}
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-accent" />
              Top Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topActivities.length > 0 ? (
              <div className="space-y-4">
                {topActivities.map((act) => (
                  <Link key={act.id} href={`/activities/${act.id}`}>
                    <div className="flex items-center justify-between p-3 rounded-md hover:bg-secondary/50 transition-colors group cursor-pointer border border-transparent hover:border-border">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
                          style={{ backgroundColor: `${act.color}20`, color: act.color }}
                        >
                          {act.icon}
                        </div>
                        <div>
                          <div className="font-semibold group-hover:text-primary transition-colors">{act.name}</div>
                          <div className="text-xs text-muted-foreground">{act.totalSessions} sessions</div>
                        </div>
                      </div>
                      <div className="font-mono font-bold text-sm">{act.totalXpEarned} XP</div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground flex flex-col items-center">
                <ActivityIcon className="w-8 h-8 mb-2 opacity-50" />
                <p>No activities yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Active Goals mini-widget ── */}
      {activeGoalsCount > 0 && (
        <Link href="/goals">
          <Card className="bg-card border-primary/10 hover:border-primary/30 transition-colors cursor-pointer">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Target className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-sm">Active Goals</p>
                  <p className="text-xs text-muted-foreground">
                    {activeGoalsCount} goal{activeGoalsCount !== 1 ? "s" : ""} in progress
                  </p>
                </div>
              </div>
              <span className="text-sm text-primary font-semibold">View →</span>
            </CardContent>
          </Card>
        </Link>
      )}

      {/* ── Recent Sessions ── */}
      <div>
        <h2 className="text-xl font-bold tracking-tight mb-4">Recent Training</h2>
        {recentSessions.length > 0 ? (
          <div className="space-y-3">
            {recentSessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between p-4 bg-card rounded-lg border border-border"
              >
                <div className="flex items-center gap-4">
                  <div
                    className="w-12 h-12 rounded bg-secondary flex items-center justify-center text-2xl"
                    style={{ backgroundColor: `${session.activityColor}20` }}
                  >
                    {session.activityIcon}
                  </div>
                  <div>
                    <h4 className="font-bold">{session.activityName}</h4>
                    <p className="text-sm text-muted-foreground">
                      {session.value} {session.activityUnit} • {session.durationMinutes} mins
                    </p>
                  </div>
                </div>
                <div className="text-right flex items-center gap-2">
                  <div>
                    <div className="font-mono font-bold text-primary">+{session.xpEarned} XP</div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(session.date + "T12:00:00"), "MMM d")}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onRelogSession(session)}>
                        <RotateCcw className="w-4 h-4 mr-2" /> Repeat Session
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => onDeleteSession(session.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Card className="bg-secondary/20 border-dashed">
            <CardContent className="p-8 text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mb-4">
                <ActivityIcon className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-bold text-lg mb-2">No sessions logged</h3>
              <p className="text-muted-foreground mb-4 max-w-sm">
                Your journey begins with a single step. Log your first session to start earning XP.
              </p>
              <Link href="/log">
                <Button>Log First Session</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
