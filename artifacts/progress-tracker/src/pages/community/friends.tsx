import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useListFriends,
  useListFriendRequests,
  useSearchUsers,
  useSendFriendRequest,
  useAcceptFriendRequest,
  useDeclineFriendRequest,
  useUnfriend,
  getListFriendsQueryKey,
  getListFriendRequestsQueryKey,
} from '@workspace/api-client-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Users, UserPlus, Check, X, Search } from 'lucide-react';

function initials(u: { firstName?: string | null; lastName?: string | null; displayName: string }) {
  if (u.firstName && u.lastName) return (u.firstName[0] + u.lastName[0]).toUpperCase();
  return u.displayName.slice(0, 2).toUpperCase();
}

function UserCard({ user, action }: { user: any; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between p-3">
      <div className="flex items-center gap-3">
        <Avatar className="w-9 h-9">
          <AvatarImage src={user.profileImageUrl ?? undefined} />
          <AvatarFallback className="bg-purple-900 text-purple-300 text-xs">{initials(user)}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold text-white text-sm">{user.displayName}</p>
          <p className="text-xs text-gray-500">Lv.{user.level} · {user.totalXp.toLocaleString()} XP</p>
        </div>
      </div>
      {action}
    </div>
  );
}

export default function Friends() {
  const qc = useQueryClient();
  const [query, setQuery] = useState('');

  const { data: friends = [] } = useListFriends();
  const { data: requests = [] } = useListFriendRequests();
  const { data: searchResults = [] } = useSearchUsers(
    { q: query },
    { query: { enabled: query.trim().length >= 2 } }
  );

  const friendIds = new Set(friends.map((f) => f.id));

  const sendRequest = useSendFriendRequest({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getListFriendsQueryKey() }) },
  });
  const accept = useAcceptFriendRequest({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListFriendsQueryKey() });
        qc.invalidateQueries({ queryKey: getListFriendRequestsQueryKey() });
      },
    },
  });
  const decline = useDeclineFriendRequest({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getListFriendRequestsQueryKey() }) },
  });
  const unfriend = useUnfriend({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getListFriendsQueryKey() }) },
  });

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <Users className="w-6 h-6 text-purple-400" />
        <h1 className="text-2xl font-bold text-white font-['Outfit']">Friends</h1>
        {friends.length > 0 && <Badge className="bg-purple-900 text-purple-300">{friends.length}</Badge>}
      </div>

      {/* Incoming requests */}
      {requests.length > 0 && (
        <Card className="bg-gray-900 border-gray-800">
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
              Friend Requests ({requests.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-800">
            {requests.map((req) => (
              <UserCard
                key={req.id}
                user={req.requester}
                action={
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => accept.mutate({ id: req.id })}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white h-8"
                    >
                      <Check className="w-3 h-3 mr-1" /> Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => decline.mutate({ id: req.id })}
                      className="text-gray-400 hover:text-red-400 h-8"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                }
              />
            ))}
          </div>
        </Card>
      )}

      {/* Search */}
      <Card className="bg-gray-900 border-gray-800 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Find Players</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <Input
            placeholder="Search by name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 bg-gray-800 border-gray-700 text-white"
          />
        </div>
        {query.trim().length >= 2 && (
          <div className="divide-y divide-gray-800">
            {searchResults.length === 0 ? (
              <p className="text-sm text-gray-500 py-3 text-center">No players found</p>
            ) : (
              searchResults.map((u) => (
                <UserCard
                  key={u.id}
                  user={u}
                  action={
                    friendIds.has(u.id) ? (
                      <Badge variant="outline" className="border-emerald-700 text-emerald-400 text-xs">Friends</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => sendRequest.mutate({ data: { userId: u.id } })}
                        className="border-purple-700 text-purple-300 hover:bg-purple-900 h-8"
                      >
                        <UserPlus className="w-3 h-3 mr-1" /> Add
                      </Button>
                    )
                  }
                />
              ))
            )}
          </div>
        )}
      </Card>

      {/* Friends list */}
      <Card className="bg-gray-900 border-gray-800">
        <div className="p-4 border-b border-gray-800">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
            {friends.length === 0 ? 'No friends yet' : `Friends (${friends.length})`}
          </h2>
        </div>
        {friends.length === 0 ? (
          <p className="text-sm text-gray-500 p-6 text-center">
            Search for players above and send a friend request!
          </p>
        ) : (
          <div className="divide-y divide-gray-800">
            {friends.map((f) => (
              <UserCard
                key={f.id}
                user={f}
                action={
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => unfriend.mutate({ userId: f.id })}
                    className="text-gray-600 hover:text-red-400 h-8 text-xs"
                  >
                    Remove
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
