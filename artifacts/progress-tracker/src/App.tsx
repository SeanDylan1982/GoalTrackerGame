import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { ThemeProvider } from '@/components/theme-provider';
import { Layout } from '@/components/layout';
import { AuthGate } from '@/components/auth-gate';

// Pages
import Dashboard from '@/pages/dashboard';
import Activities from '@/pages/activities';
import ActivityDetail from '@/pages/activity-detail';
import LogSession from '@/pages/log-session';
import Achievements from '@/pages/achievements';
import Goals from '@/pages/goals';
import Profile from '@/pages/profile';
import NotFound from '@/pages/not-found';

// Community pages
import Feed from '@/pages/community/feed';
import Friends from '@/pages/community/friends';
import Boards from '@/pages/community/boards';
import BoardDetail from '@/pages/community/board-detail';
import Messages from '@/pages/community/messages';
import Conversation from '@/pages/community/conversation';

const queryClient = new QueryClient();

function Router() {
  return (
    <AuthGate>
      <Layout>
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/activities" component={Activities} />
          <Route path="/activities/:id" component={ActivityDetail} />
          <Route path="/log" component={LogSession} />
          <Route path="/achievements" component={Achievements} />
          <Route path="/goals" component={Goals} />
          <Route path="/profile" component={Profile} />
          {/* Community */}
          <Route path="/community/feed" component={Feed} />
          <Route path="/community/friends" component={Friends} />
          <Route path="/community/boards" component={Boards} />
          <Route path="/community/boards/:id" component={BoardDetail} />
          <Route path="/community/messages" component={Messages} />
          <Route path="/community/messages/:userId" component={Conversation} />
          <Route component={NotFound} />
        </Switch>
      </Layout>
    </AuthGate>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="dark">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
