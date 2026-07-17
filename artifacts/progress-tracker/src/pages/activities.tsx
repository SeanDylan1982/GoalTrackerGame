import { useListActivities, useCreateActivity, getListActivitiesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { Link } from "wouter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

const createSchema = z.object({
  name: z.string().min(1, "Name is required"),
  icon: z.string().min(1, "Icon is required"),
  unit: z.string().min(1, "Unit is required"),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, "Must be a valid hex color"),
});

export default function Activities() {
  const { data: activities, isLoading } = useListActivities();
  const createActivity = useCreateActivity();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      name: "",
      icon: "🏃",
      unit: "km",
      color: "#00FFA3",
    },
  });

  const onSubmit = (data: z.infer<typeof createSchema>) => {
    createActivity.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListActivitiesQueryKey() });
        setIsDialogOpen(false);
        form.reset();
      }
    });
  };

  if (isLoading) {
    return <div className="animate-pulse space-y-4">
      <div className="h-10 w-48 bg-secondary rounded"></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="h-32 bg-secondary rounded-lg"></div>
        <div className="h-32 bg-secondary rounded-lg"></div>
        <div className="h-32 bg-secondary rounded-lg"></div>
      </div>
    </div>;
  }

  return (
    <div className="space-y-8 pb-20 md:pb-0 animate-in fade-in zoom-in-95 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Activities</h1>
          <p className="text-muted-foreground mt-1">Your training disciplines.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              New Activity
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Activity</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl><Input placeholder="e.g. Running" {...field} /></FormControl>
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
                        <FormControl><Input placeholder="🏃" {...field} /></FormControl>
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
                        <FormControl><Input placeholder="km" {...field} /></FormControl>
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
                  <Button type="submit" disabled={createActivity.isPending}>
                    {createActivity.isPending ? "Creating..." : "Create Activity"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </header>

      {activities && activities.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activities.map((act) => (
            <Link key={act.id} href={`/activities/${act.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer group bg-card hover:bg-secondary/20">
                <CardContent className="p-6 flex flex-col items-center text-center">
                  <div 
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-4 group-hover:scale-110 transition-transform shadow-inner shadow-black/50" 
                    style={{ backgroundColor: `${act.color}20`, color: act.color }}
                  >
                    {act.icon}
                  </div>
                  <h3 className="font-bold text-lg">{act.name}</h3>
                  <div className="mt-4 flex gap-4 text-sm w-full justify-center text-muted-foreground">
                    <div className="flex flex-col items-center">
                      <span className="font-mono text-foreground font-semibold">{act.totalSessions}</span>
                      <span className="text-xs uppercase tracking-wider">Sessions</span>
                    </div>
                    <div className="w-px h-8 bg-border"></div>
                    <div className="flex flex-col items-center">
                      <span className="font-mono text-primary font-semibold">{act.totalXpEarned}</span>
                      <span className="text-xs uppercase tracking-wider">Total XP</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-card rounded-lg border border-dashed">
          <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mx-auto mb-4">
            <Plus className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-bold">No activities created</h3>
          <p className="text-muted-foreground max-w-sm mx-auto mt-2">
            Create your first activity to start tracking your progress and earning XP.
          </p>
        </div>
      )}
    </div>
  );
}
