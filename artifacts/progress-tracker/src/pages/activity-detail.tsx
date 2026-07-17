import { useParams, Link, useLocation } from "wouter";
import { useGetActivity, useGetActivityStats, useUpdateActivity, useDeleteActivity, useDeleteSession, getGetActivityStatsQueryKey, getGetActivityQueryKey, getListActivitiesQueryKey, getGetDashboardSummaryQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Flame, Target, TrendingUp, BarChart2, Trash2, Settings, MoreVertical } from "lucide-react";
import { format } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

const updateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  icon: z.string().min(1, "Icon is required"),
  unit: z.string().min(1, "Unit is required"),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, "Must be a valid hex color"),
});

export default function ActivityDetail() {
  const { id } = useParams();
  const activityId = Number(id);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [isEditOpen, setIsEditOpen] = useState(false);

  const { data: activity, isLoading: activityLoading } = useGetActivity(activityId, {
    query: { enabled: !!activityId, queryKey: getGetActivityQueryKey(activityId) }
  });

  const { data: stats, isLoading: statsLoading } = useGetActivityStats(activityId, {
    query: { enabled: !!activityId, queryKey: getGetActivityStatsQueryKey(activityId) }
  });

  const updateActivity = useUpdateActivity();
  const deleteActivity = useDeleteActivity();
  const deleteSession = useDeleteSession();

  const form = useForm<z.infer<typeof updateSchema>>({
    resolver: zodResolver(updateSchema),
    defaultValues: { name: "", icon: "", unit: "", color: "" },
  });

  useEffect(() => {
    if (activity) {
      form.reset({
        name: activity.name,
        icon: activity.icon,
        unit: activity.unit,
        color: activity.color,
      });
    }
  }, [activity, form]);

  const onUpdate = (data: z.infer<typeof updateSchema>) => {
    updateActivity.mutate({ id: activityId, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetActivityQueryKey(activityId) });
        queryClient.invalidateQueries({ queryKey: getListActivitiesQueryKey() });
        setIsEditOpen(false);
        toast({ title: "Activity updated" });
      }
    });
  };

  const onDeleteActivity = () => {
    if (!confirm("Are you sure you want to delete this activity and all its sessions?")) return;
    deleteActivity.mutate({ id: activityId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListActivitiesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        toast({ title: "Activity deleted" });
        setLocation("/activities");
      }
    });
  };

  const onDeleteSession = (sessionId: number) => {
    if (!confirm("Delete this session? XP will be removed.")) return;
    deleteSession.mutate({ id: sessionId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetActivityStatsQueryKey(activityId) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        toast({ title: "Session deleted" });
      }
    });
  };

  if (activityLoading || statsLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-8 w-24 bg-secondary rounded"></div>
      <div className="h-32 bg-secondary rounded-lg"></div>
    </div>;
  }

  if (!activity || !stats) {
    return <div className="text-destructive">Activity not found.</div>;
  }

  return (
    <div className="space-y-8 pb-20 md:pb-0 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/activities" className="p-2 bg-secondary rounded-full hover:bg-secondary/80 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xl" style={{ backgroundColor: `${activity.color}20`, color: activity.color }}>
              {activity.icon}
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{activity.name}</h1>
          </div>
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="w-5 h-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
              <Settings className="w-4 h-4 mr-2" /> Edit Activity
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDeleteActivity} className="text-destructive focus:bg-destructive/10">
              <Trash2 className="w-4 h-4 mr-2" /> Delete Activity
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Activity</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onUpdate)} className="space-y-4 pt-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="icon"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Icon (Emoji)</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="color"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Theme Color (Hex)</FormLabel>
                      <div className="flex gap-2">
                        <FormControl>
                          <Input type="color" className="w-14 p-1 h-10" {...field} />
                        </FormControl>
                        <FormControl>
                          <Input className="flex-1 font-mono uppercase" {...field} />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter className="pt-4">
                  <Button type="submit" disabled={updateActivity.isPending}>
                    {updateActivity.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Target className="w-4 h-4" />
              <span className="text-sm uppercase font-bold tracking-wider">Sessions</span>
            </div>
            <span className="text-3xl font-mono font-black">{stats.totalSessions}</span>
          </CardContent>
        </Card>
        
        <Card className="bg-card border-primary/20">
          <CardContent className="p-4 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-primary mb-2">
              <TrendingUp className="w-4 h-4" />
              <span className="text-sm uppercase font-bold tracking-wider">Total XP</span>
            </div>
            <span className="text-3xl font-mono font-black text-primary">{stats.totalXpEarned}</span>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-orange-500 mb-2">
              <Flame className="w-4 h-4" />
              <span className="text-sm uppercase font-bold tracking-wider">Cur. Streak</span>
            </div>
            <span className="text-3xl font-mono font-black">{stats.currentStreak}</span>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <BarChart2 className="w-4 h-4" />
              <span className="text-sm uppercase font-bold tracking-wider">Avg / Session</span>
            </div>
            <span className="text-3xl font-mono font-black">
              {stats.averageValue.toFixed(1)} <span className="text-lg text-muted-foreground">{activity.unit}</span>
            </span>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-xl font-bold tracking-tight mb-4">Session History</h2>
        {stats.recentSessions.length > 0 ? (
          <div className="space-y-3">
            {stats.recentSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between p-4 bg-card rounded-lg border border-border">
                <div>
                  <div className="font-bold text-lg font-mono">
                    {session.value} <span className="text-sm text-muted-foreground font-sans">{activity.unit}</span>
                  </div>
                  <div className="text-sm text-muted-foreground flex gap-3 mt-1">
                    <span>{session.durationMinutes} mins</span>
                    {session.notes && (
                      <>
                        <span className="text-border">•</span>
                        <span className="italic">"{session.notes}"</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-primary">+{session.xpEarned} XP</div>
                  <div className="text-xs text-muted-foreground">{format(new Date(session.date), 'MMM d, yyyy')}</div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 ml-2">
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
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-muted-foreground bg-secondary/20 rounded-lg border border-dashed">
            No sessions logged yet. Get out there!
          </div>
        )}
      </div>
    </div>
  );
}
