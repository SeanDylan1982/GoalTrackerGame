import { useGetDashboardSummary, getGetDashboardSummaryQueryKey, useDeleteSession, getGetActivityStatsQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Flame, Trophy, TrendingUp, Activity as ActivityIcon, MoreVertical, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip as RechartsTooltip, YAxis } from "recharts";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const { data: summary, isLoading, error } = useGetDashboardSummary();
  const deleteSession = useDeleteSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  if (isLoading) {
    return <div className="animate-pulse space-y-8">
      <div className="h-32 bg-secondary rounded-lg"></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-64 bg-secondary rounded-lg"></div>
        <div className="h-64 bg-secondary rounded-lg"></div>
      </div>
    </div>;
  }

  if (error || !summary) {
    return <div className="text-destructive">Failed to load dashboard data.</div>;
  }

  const { profile, recentSessions, topActivities, weeklyXp } = summary;
  const progressPercent = profile.xpToNextLevel > 0 
    ? (profile.xpInCurrentLevel / profile.xpToNextLevel) * 100 
    : 100;

  // Mock chart data for weekly XP (since API doesn't provide daily breakdown, we'll just show the total or mock the days)
  // Wait, if API doesn't provide daily breakdown, maybe we just display the weeklyXp number prominently.
  // Actually, let's create a faux chart from recentSessions if they exist in the last 7 days.
  const chartData = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dayStr = format(d, 'EEE');
    const dayDate = format(d, 'yyyy-MM-dd');
    const xp = recentSessions
      .filter(s => s.date.startsWith(dayDate))
      .reduce((sum, s) => sum + s.xpEarned, 0);
    return { name: dayStr, xp };
  });

  const onDeleteSession = (sessionId: number) => {
    if (!confirm("Delete this session? XP will be removed.")) return;
    deleteSession.mutate({ id: sessionId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        toast({ title: "Session deleted" });
      }
    });
  };

  return (
    <div className="space-y-8 pb-20 md:pb-0 animate-in fade-in zoom-in-95 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dojo</h1>
          <p className="text-muted-foreground font-mono mt-1">Welcome back, {profile.displayName}</p>
        </div>
      </header>

      {/* Level & XP Card */}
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
                    <Flame className="w-4 h-4 text-orange-500" />
                    {profile.currentStreak} Day Streak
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
        {/* Weekly Stats */}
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
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                  />
                  <Bar dataKey="xp" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Activities */}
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
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg" style={{ backgroundColor: `${act.color}20`, color: act.color }}>
                          {act.icon}
                        </div>
                        <div>
                          <div className="font-semibold group-hover:text-primary transition-colors">{act.name}</div>
                          <div className="text-xs text-muted-foreground">{act.totalSessions} sessions</div>
                        </div>
                      </div>
                      <div className="font-mono font-bold text-sm">
                        {act.totalXpEarned} XP
                      </div>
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

      {/* Recent Sessions */}
      <div>
        <h2 className="text-xl font-bold tracking-tight mb-4">Recent Training</h2>
        {recentSessions.length > 0 ? (
          <div className="space-y-3">
            {recentSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between p-4 bg-card rounded-lg border border-border">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded bg-secondary flex items-center justify-center text-2xl" style={{ backgroundColor: `${session.activityColor}20` }}>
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
                    <div className="text-xs text-muted-foreground">{format(new Date(session.date), 'MMM d')}</div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onDeleteSession(session.id)} className="text-destructive">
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
                <div className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-bold ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2">
                  Log First Session
                </div>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
