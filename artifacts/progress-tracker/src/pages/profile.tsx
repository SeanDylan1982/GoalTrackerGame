import { useGetProfile, useUpdateProfile, getGetProfileQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Trophy, Flame, Activity, Star } from "lucide-react";

export default function Profile() {
  const { data: profile, isLoading } = useGetProfile();
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
    }
  }, [profile]);

  if (isLoading) {
    return <div className="animate-pulse space-y-8">
      <div className="h-64 bg-secondary rounded-lg"></div>
    </div>;
  }

  if (!profile) return null;

  const handleSave = () => {
    if (!displayName.trim()) return;
    updateProfile.mutate({ data: { displayName } }, {
      onSuccess: (updatedProfile) => {
        setIsEditing(false);
        queryClient.setQueryData(getGetProfileQueryKey(), updatedProfile);
        toast({
          title: "Profile updated",
          description: "Your display name has been saved.",
        });
      }
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-20 md:pb-0 animate-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Operator Profile</h1>
      </header>

      {/* Main Profile Card */}
      <Card className="bg-card overflow-hidden border-primary/20 relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>
        <CardContent className="p-8">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="w-32 h-32 rounded-full bg-secondary border-4 border-primary flex items-center justify-center text-4xl shadow-[0_0_30px_hsl(var(--primary)/0.3)]">
              🥷
            </div>
            
            <div className="flex-1 w-full space-y-4">
              {isEditing ? (
                <div className="flex gap-2 w-full">
                  <Input 
                    value={displayName} 
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="text-xl font-bold bg-background"
                  />
                  <Button onClick={handleSave} disabled={updateProfile.isPending}>Save</Button>
                  <Button variant="ghost" onClick={() => { setIsEditing(false); setDisplayName(profile.displayName); }}>Cancel</Button>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-bold">{profile.displayName}</h2>
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Edit</Button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-background/50 p-3 rounded flex items-center gap-3">
                  <Star className="w-5 h-5 text-primary" />
                  <div>
                    <div className="text-xs text-muted-foreground uppercase font-bold tracking-widest">Level</div>
                    <div className="font-mono text-xl font-black">{profile.level}</div>
                  </div>
                </div>
                <div className="bg-background/50 p-3 rounded flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-accent" />
                  <div>
                    <div className="text-xs text-muted-foreground uppercase font-bold tracking-widest">Total XP</div>
                    <div className="font-mono text-xl font-black">{profile.totalXp}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lifetime Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card">
          <CardContent className="p-6 text-center">
            <Activity className="w-6 h-6 mx-auto mb-2 text-muted-foreground" />
            <div className="text-3xl font-mono font-black">{profile.totalSessions}</div>
            <div className="text-sm text-muted-foreground mt-1 uppercase tracking-wider font-bold">Total Sessions</div>
          </CardContent>
        </Card>
        
        <Card className="bg-card">
          <CardContent className="p-6 text-center">
            <Flame className="w-6 h-6 mx-auto mb-2 text-orange-500" />
            <div className="text-3xl font-mono font-black">{profile.currentStreak}</div>
            <div className="text-sm text-muted-foreground mt-1 uppercase tracking-wider font-bold">Current Streak</div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="p-6 text-center">
            <Trophy className="w-6 h-6 mx-auto mb-2 text-yellow-500" />
            <div className="text-3xl font-mono font-black">{profile.longestStreak}</div>
            <div className="text-sm text-muted-foreground mt-1 uppercase tracking-wider font-bold">Longest Streak</div>
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
