import { useState } from 'react';
import { useParams } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetBoard,
  useGetBoardPosts,
  useCreateBoardPost,
  useDeleteBoardPost,
  useJoinBoard,
  getGetBoardQueryKey,
  getGetBoardPostsQueryKey,
} from '@workspace/api-client-react';
import { useAuth } from '@workspace/replit-auth-web';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Plus, Trash2, Users } from 'lucide-react';
import { useLocation } from 'wouter';
import { formatDistanceToNow } from 'date-fns';

export default function BoardDetail() {
  const { id } = useParams<{ id: string }>();
  const boardId = parseInt(id ?? '0', 10);
  const { user } = useAuth();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [composing, setComposing] = useState(false);

  const { data: board } = useGetBoard(boardId);
  const { data: posts = [], isLoading } = useGetBoardPosts(boardId);
  const join = useJoinBoard({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetBoardQueryKey(boardId) }) } });
  const createPost = useCreateBoardPost({
    mutation: {
      onSuccess: () => {
        setTitle(''); setContent(''); setComposing(false);
        qc.invalidateQueries({ queryKey: getGetBoardPostsQueryKey(boardId) });
      },
    },
  });
  const deletePost = useDeleteBoardPost({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getGetBoardPostsQueryKey(boardId) }) } });

  function initials(u: any) {
    if (u?.firstName && u?.lastName) return (u.firstName[0] + u.lastName[0]).toUpperCase();
    return (u?.displayName ?? '??').slice(0, 2).toUpperCase();
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <button onClick={() => navigate('/community/boards')} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm">
        <ArrowLeft className="w-4 h-4" /> Back to boards
      </button>

      {board ? (
        <>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{board.icon}</span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-white font-['Outfit']">{board.name}</h1>
                  {board.isMember && <Badge className="bg-cyan-900 text-cyan-300">Member</Badge>}
                </div>
                {board.description && <p className="text-gray-500 text-sm">{board.description}</p>}
                <div className="flex items-center gap-1 mt-1 text-xs text-gray-600">
                  <Users className="w-3 h-3" />
                  <span>{board.memberCount} member{board.memberCount !== 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>
            {!board.isMember && (
              <Button onClick={() => join.mutate({ id: boardId })} className="bg-cyan-700 hover:bg-cyan-600 text-white">Join</Button>
            )}
          </div>

          {/* Post composer */}
          {board.isMember && (
            <Card className="bg-gray-900 border-gray-800 p-4">
              {!composing ? (
                <Button variant="ghost" onClick={() => setComposing(true)} className="w-full text-gray-500 hover:text-white border border-gray-800 hover:border-gray-700">
                  <Plus className="w-4 h-4 mr-2" /> Write a post…
                </Button>
              ) : (
                <div className="space-y-3">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="bg-gray-800 border-gray-700 text-white font-semibold" />
                  <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="What's on your mind?" className="bg-gray-800 border-gray-700 text-white min-h-[100px] resize-none" />
                  <div className="flex gap-2 justify-end">
                    <Button variant="ghost" onClick={() => setComposing(false)} className="text-gray-400">Cancel</Button>
                    <Button
                      onClick={() => createPost.mutate({ id: boardId, data: { title, content } })}
                      disabled={!title.trim() || !content.trim() || createPost.isPending}
                      className="bg-cyan-600 hover:bg-cyan-500 text-white"
                    >
                      Post
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Posts */}
          {isLoading ? (
            <div className="text-center text-gray-500 py-12">Loading posts…</div>
          ) : posts.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              <p className="text-lg mb-2">No posts yet</p>
              {board.isMember && <p className="text-sm">Be the first to post!</p>}
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <Card key={post.id} className="bg-gray-900 border-gray-800 p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={(post.user as any)?.profileImageUrl ?? undefined} />
                        <AvatarFallback className="bg-cyan-900 text-cyan-300 text-xs">{initials(post.user)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-white text-sm">{(post.user as any)?.displayName ?? 'Unknown'}</p>
                        <p className="text-xs text-gray-500">{formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</p>
                      </div>
                    </div>
                    {post.userId === user?.id && (
                      <button onClick={() => deletePost.mutate({ id: boardId, postId: post.id })} className="text-gray-600 hover:text-red-400 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <h3 className="font-bold text-white">{post.title}</h3>
                  <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{post.content}</p>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="text-center text-gray-500 py-12">Board not found</div>
      )}
    </div>
  );
}
