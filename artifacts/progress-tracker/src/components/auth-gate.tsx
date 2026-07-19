import { useAuth } from '@workspace/replit-auth-web';
import { Sword } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AuthGateProps {
  children: React.ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const { isLoading, isAuthenticated, login } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-emerald-400 animate-pulse">
          <Sword className="w-8 h-8" />
          <span className="text-xl font-bold font-['Outfit']">Loading QuestLog…</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="text-center max-w-md space-y-6">
          <div className="flex items-center justify-center gap-3 mb-2">
            <Sword className="w-12 h-12 text-emerald-400" />
            <h1 className="text-4xl font-bold font-['Outfit'] text-white">QuestLog</h1>
          </div>
          <p className="text-gray-400 text-lg">
            Track your real-life quests. Earn XP. Level up.
          </p>
          <p className="text-gray-500 text-sm">
            Connect with friends, share achievements, and conquer your goals together.
          </p>
          <Button
            onClick={login}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-black font-bold py-3 text-lg"
          >
            Sign In to Play
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
