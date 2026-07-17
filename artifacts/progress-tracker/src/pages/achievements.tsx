import { useListAchievements } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { Trophy, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Achievements() {
  const { data: achievements, isLoading } = useListAchievements();

  if (isLoading) {
    return <div className="animate-pulse space-y-8">
      <div className="h-8 w-48 bg-secondary rounded"></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-32 bg-secondary rounded-lg"></div>
        ))}
      </div>
    </div>;
  }

  if (!achievements) return null;

  return (
    <div className="space-y-8 pb-20 md:pb-0 animate-in fade-in duration-500">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Trophy Room</h1>
        <p className="text-muted-foreground mt-1">
          {achievements.filter(a => a.unlockedAt).length} / {achievements.length} Unlocked
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {achievements.map((achievement) => {
          const isUnlocked = !!achievement.unlockedAt;

          return (
            <Card 
              key={achievement.id} 
              className={cn(
                "relative overflow-hidden transition-all duration-300",
                isUnlocked ? "bg-card border-primary/20" : "bg-card/50 border-border opacity-70 grayscale"
              )}
            >
              {!isUnlocked && (
                <div className="absolute inset-0 bg-background/50 backdrop-blur-[2px] z-10 flex items-center justify-center flex-col gap-2">
                  <Lock className="w-8 h-8 text-muted-foreground" />
                  <span className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Locked</span>
                </div>
              )}
              
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-full bg-accent/20 text-accent flex items-center justify-center text-2xl shadow-inner shadow-black/20">
                    {isUnlocked ? achievement.icon : "❔"}
                  </div>
                  <div className="font-mono text-sm font-bold text-primary px-2 py-1 rounded bg-primary/10">
                    {achievement.xpReward} XP
                  </div>
                </div>
                
                <h3 className="font-bold text-lg leading-tight mb-1">{achievement.name}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{achievement.description}</p>
                
                {isUnlocked && achievement.unlockedAt && (
                  <div className="mt-4 text-xs font-mono text-muted-foreground pt-4 border-t border-border">
                    Unlocked on {format(new Date(achievement.unlockedAt), 'MMM d, yyyy')}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
