import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetFeed,
  useCreateFeedPost,
  useReactToPost,
  useDeleteFeedPost,
  getGetFeedQueryKey,
} from '@workspace/api-client-react';
import { useAuth } from '@workspace/replit-auth-web';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Rss, Trash2, Plus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const REACTIONS = ['👍', '🔥', '💪', '🎉', '⚡'];

export default function Feed() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);

  const { data: posts = [], isLoading } = useGetFeed();
  const createPost = useCreateFeedPost({
    mutation: { onSuccess: () => { setText(''); setPosting(false); qc.invalidateQueries({ queryKey: getGetFeedQueryKey() }); } },
  });
  const react = useReactToPost({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetFeedQueryKey() }) },
  });
  const deletePost = useDeleteFeedPost({
    mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetFeedQueryKey() }) },
  });

  function handlePost() {
    if (!text.trim()) return;
    setPosting(true);
    createPost.mutate({ data: { content: text.trim() } });
  }

  function handleReact(postId: number, reaction: string) {
    react.mutate({ id: postId, data: { reaction } });
  }

  function initials(u: { firstName?: string | null; lastName?: string | null; displayName: string }) {
    if (u.firstName && u.lastName) return (u.firstName[0] + u.lastName[0]).toUpperCase();
    return u.displayName.slice(0, 2).toUpperCase();
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <Rss className="w-6 h-6 text-emerald-400" />
        <h1 className="text-2xl font-bold text-white font-['Outfit']">Social Feed</h1>
      </div>

      {/* Compose */}
      <Card className="bg-gray-900 border-gray-800 p-4 space-y-3">
        <Textarea
          placeholder="Share your progress, a win, or a challenge…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="bg-gray-800 border-gray-700 text-white min-h-[80px] resize-none"
          maxLength={500}
        />
        <div className="flex justify-between items-center">
          <span className="text-xs text-gray-500">{text.length}/500</span>
          <Button onClick={handlePost} disabled={!text.trim() || posting} className="bg-emerald-500 hover:bg-emerald-600 text-black font-semibold">
            <Plus className="w-4 h-4 mr-1" /> Post
          </Button>
        </div>
      </Card>

      {/* Feed */}
      {isLoading ? (
        <div className="text-center text-gray-500 py-12">Loading feed…</div>
      ) : posts.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <p className="text-lg mb-2">No posts yet</p>
          <p className="text-sm">Add friends to see their updates, or post something yourself!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <Card key={post.id} className="bg-gray-900 border-gray-800 p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="w-9 h-9">
                    <AvatarImage src={post.user?.profileImageUrl ?? undefined} />
                    <AvatarFallback className="bg-emerald-900 text-emerald-300 text-xs">
                      {post.user ? initials(post.user) : '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-white text-sm">{post.user?.displayName ?? 'Unknown'}</p>
                    <p className="text-xs text-gray-500">
                      Lv.{post.user?.level ?? 1} · {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                {post.userId === user?.id && (
                  <button
                    onClick={() => deletePost.mutate({ id: post.id })}
                    className="text-gray-600 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-wrap">{post.content}</p>

              {/* Reactions */}
              <div className="flex items-center gap-1 flex-wrap">
                {REACTIONS.map((emoji) => {
                  const existing = post.reactions?.find((r) => r.reaction === emoji);
                  return (
                    <button
                      key={emoji}
                      onClick={() => handleReact(post.id, emoji)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-colors ${
                        existing?.reacted
                          ? 'bg-emerald-900/60 border border-emerald-600 text-emerald-300'
                          : 'bg-gray-800 border border-gray-700 text-gray-400 hover:border-gray-600'
                      }`}
                    >
                      {emoji}
                      {existing && existing.count > 0 && <span>{existing.count}</span>}
                    </button>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
