import { useLocation } from 'wouter';
import { useListMessageThreads } from '@workspace/api-client-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Messages() {
  const [, navigate] = useLocation();
  const { data: threads = [], isLoading } = useListMessageThreads();

  function initials(u: any) {
    if (u?.firstName && u?.lastName) return (u.firstName[0] + u.lastName[0]).toUpperCase();
    return (u?.displayName ?? '??').slice(0, 2).toUpperCase();
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <MessageSquare className="w-6 h-6 text-blue-400" />
        <h1 className="text-2xl font-bold text-white font-['Outfit']">Messages</h1>
        {threads.filter((t) => t.unreadCount > 0).length > 0 && (
          <Badge className="bg-blue-900 text-blue-300">{threads.reduce((s, t) => s + t.unreadCount, 0)}</Badge>
        )}
      </div>

      {isLoading ? (
        <div className="text-center text-gray-500 py-12">Loading…</div>
      ) : threads.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <p className="text-lg mb-2">No messages yet</p>
          <p className="text-sm">Go to a friend's profile to start a conversation.</p>
        </div>
      ) : (
        <Card className="bg-gray-900 border-gray-800 divide-y divide-gray-800">
          {threads.map((thread) => (
            <button
              key={thread.userId}
              onClick={() => navigate(`/community/messages/${thread.userId}`)}
              className="w-full flex items-center gap-3 p-4 hover:bg-gray-800/60 transition-colors text-left"
            >
              <Avatar className="w-10 h-10 flex-shrink-0">
                <AvatarImage src={thread.user?.profileImageUrl ?? undefined} />
                <AvatarFallback className="bg-blue-900 text-blue-300 text-sm">{initials(thread.user)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white text-sm">{thread.user?.displayName ?? 'Unknown'}</p>
                  {thread.lastMessage && (
                    <p className="text-xs text-gray-600">{formatDistanceToNow(new Date(thread.lastMessage.createdAt), { addSuffix: true })}</p>
                  )}
                </div>
                <p className="text-sm text-gray-500 truncate">{thread.lastMessage?.content ?? '…'}</p>
              </div>
              {thread.unreadCount > 0 && (
                <Badge className="bg-blue-500 text-white text-xs flex-shrink-0">{thread.unreadCount}</Badge>
              )}
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
