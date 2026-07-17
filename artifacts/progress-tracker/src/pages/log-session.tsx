import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useListActivities, useCreateSession, getGetDashboardSummaryQueryKey, getListSessionsQueryKey, getGetActivityStatsQueryKey, getGetProfileQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Check, Sparkles, ChevronUp } from "lucide-react";
import { format } from "date-fns";

const sessionSchema = z.object({
  activityId: z.string().min(1, "Activity is required"),
  value: z.coerce.number().positive("Must be greater than 0"),
  durationMinutes: z.coerce.number().positive("Must be greater than 0"),
  notes: z.string().optional(),
  date: z.string().min(1, "Date is required"),
});

export default function LogSession() {
  const [, setLocation] = useLocation();
  const { data: activities, isLoading: activitiesLoading } = useListActivities();
  const createSession = useCreateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [resultOverlay, setResultOverlay] = useState<any>(null);

  const form = useForm<z.infer<typeof sessionSchema>>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      activityId: "",
      value: undefined,
      durationMinutes: undefined,
      notes: "",
      date: format(new Date(), 'yyyy-MM-dd'),
    },
  });

  const selectedActivityId = form.watch("activityId");
  const selectedActivity = activities?.find(a => a.id.toString() === selectedActivityId);

  const onSubmit = (data: z.infer<typeof sessionSchema>) => {
    createSession.mutate({
      data: {
        activityId: parseInt(data.activityId, 10),
        value: data.value,
        durationMinutes: data.durationMinutes,
        notes: data.notes,
        date: data.date,
      }
    }, {
      onSuccess: (result) => {
        // Invalidate queries so dash/profile updates
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetActivityStatsQueryKey(parseInt(data.activityId, 10)) });
        
        setResultOverlay(result);
        
        // After 3 seconds, close overlay and go to dashboard
        setTimeout(() => {
          setLocation("/");
        }, 3500);
      },
      onError: (err) => {
        toast({
          title: "Error logging session",
          description: "Something went wrong. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  if (resultOverlay) {
    return (
      <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col items-center justify-center p-4 animate-in fade-in zoom-in duration-300">
        <div className="max-w-md w-full text-center space-y-8">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/20 text-primary text-4xl mb-4 animate-bounce">
            <Check className="w-12 h-12" />
          </div>
          
          <h2 className="text-4xl font-black tracking-tight text-primary animate-in slide-in-from-bottom-8 duration-700 delay-150 fill-mode-both">
            +{resultOverlay.xpEarned} XP
          </h2>
          <p className="text-xl text-muted-foreground animate-in slide-in-from-bottom-8 duration-700 delay-300 fill-mode-both">
            Session logged successfully!
          </p>

          {resultOverlay.leveledUp && (
            <div className="mt-8 p-6 bg-accent/20 border border-accent/50 rounded-xl animate-in zoom-in duration-700 delay-500 fill-mode-both">
              <div className="flex justify-center mb-4 text-accent">
                <ChevronUp className="w-12 h-12" />
              </div>
              <h3 className="text-2xl font-bold text-accent mb-2">Level Up!</h3>
              <p className="text-lg">You reached Level {resultOverlay.newLevel}</p>
            </div>
          )}

          {resultOverlay.newAchievements?.length > 0 && (
            <div className="space-y-4 mt-8">
              {resultOverlay.newAchievements.map((ach: any, idx: number) => (
                <div 
                  key={ach.id} 
                  className="flex items-center gap-4 bg-card border border-border p-4 rounded-lg text-left animate-in slide-in-from-right-8 duration-500 fill-mode-both"
                  style={{ animationDelay: `${700 + (idx * 200)}ms` }}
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
            <div className="animate-pulse space-y-4 h-64 bg-secondary/50 rounded"></div>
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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                        <FormLabel>Amount {selectedActivity ? `(${selectedActivity.unit})` : ""}</FormLabel>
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
                  className="w-full h-14 text-lg font-bold tracking-wide mt-8" 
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
