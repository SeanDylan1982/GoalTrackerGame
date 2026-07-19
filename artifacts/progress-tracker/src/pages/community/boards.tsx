import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import {
  useListBoards,
  useCreateBoard,
  useJoinBoard,
  useLeaveBoard,
  getListBoardsQueryKey,
} from '@workspace/api-client-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Clipboard, Plus, Users, LogIn, LogOut } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Boards() {
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [icon, setIcon] = useState('📋');

  const { data: boards = [], isLoading } = useListBoards();
  const create = useCreateBoard({
    mutation: {
      onSuccess: () => {
        setOpen(false); setName(''); setDesc(''); setIcon('📋');
        qc.invalidateQueries({ queryKey: getListBoardsQueryKey() });
      },
    },
  });
  const join = useJoinBoard({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getListBoardsQueryKey() }) } });
  const leave = useLeaveBoard({ mutation: { onSuccess: () => qc.invalidateQueries({ queryKey: getListBoardsQueryKey() }) } });

  const ICONS = ['📋', '🏋️', '🏃', '📚', '🎨', '🎮', '🧘', '💼', '🌍', '🎯'];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Clipboard className="w-6 h-6 text-cyan-400" />
          <h1 className="text-2xl font-bold text-white font-['Outfit']">Notice Boards</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-cyan-600 hover:bg-cyan-500 text-white">
              <Plus className="w-4 h-4 mr-1" /> Create Board
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-gray-900 border-gray-800">
            <DialogHeader>
              <DialogTitle className="text-white">New Notice Board</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label className="text-gray-400">Icon</Label>
                <div className="flex gap-2 flex-wrap mt-1">
                  {ICONS.map((i) => (
                    <button
                      key={i}
                      onClick={() => setIcon(i)}
                      className={`text-xl p-1.5 rounded border transition-colors ${icon === i ? 'border-cyan-500 bg-cyan-900/40' : 'border-gray-700 hover:border-gray-600'}`}
                    >
                      {i}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label className="text-gray-400">Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Board name" className="bg-gray-800 border-gray-700 text-white mt-1" />
              </div>
              <div>
                <Label className="text-gray-400">Description (optional)</Label>
                <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What's this board for?" className="bg-gray-800 border-gray-700 text-white mt-1" />
              </div>
              <Button
                onClick={() => create.mutate({ data: { name, description: desc, icon, isPublic: true } })}
                disabled={!name.trim() || create.isPending}
                className="w-full bg-cyan-600 hover:bg-cyan-500 text-white"
              >
                Create Board
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center text-gray-500 py-12">Loading boards…</div>
      ) : boards.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <p className="text-lg mb-2">No boards yet</p>
          <p className="text-sm">Create the first notice board!</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {boards.map((board) => (
            <Card
              key={board.id}
              className="bg-gray-900 border-gray-800 p-4 hover:border-gray-700 transition-colors cursor-pointer"
              onClick={() => navigate(`/community/boards/${board.id}`)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{board.icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-white">{board.name}</h3>
                      {board.isMember && <Badge className="bg-cyan-900 text-cyan-300 text-xs">Joined</Badge>}
                    </div>
                    {board.description && <p className="text-sm text-gray-500 mt-0.5">{board.description}</p>}
                    <div className="flex items-center gap-2 mt-1">
                      <Users className="w-3 h-3 text-gray-600" />
                      <span className="text-xs text-gray-500">{board.memberCount} member{board.memberCount !== 1 ? 's' : ''}</span>
                      <span className="text-xs text-gray-600">·</span>
                      <span className="text-xs text-gray-600">{formatDistanceToNow(new Date(board.createdAt), { addSuffix: true })}</span>
                    </div>
                  </div>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  {board.isMember ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => leave.mutate({ id: board.id })}
                      className="text-gray-500 hover:text-red-400 h-8 text-xs"
                    >
                      <LogOut className="w-3 h-3 mr-1" /> Leave
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => join.mutate({ id: board.id })}
                      className="bg-cyan-900 hover:bg-cyan-800 text-cyan-300 h-8 text-xs border border-cyan-700"
                    >
                      <LogIn className="w-3 h-3 mr-1" /> Join
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
