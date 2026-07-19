import { useState, useEffect, useRef } from 'react';
import { useParams } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetConversation,
  useSendMessage,
  useMarkMessagesRead,
  getGetConversationQueryKey,
  getListMessageThreadsQueryKey,
} from '@workspace/api-client-react';
import { useAuth } from '@workspace/replit-auth-web';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Send } from 'lucide-react';
import { useLocation } from 'wouter';
import { formatDistanceToNow } from 'date-fns';

export default function Conversation() {
  const { userId: partnerId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const { data: messages = [] } = useGetConversation(partnerId!, {
    query: { refetchInterval: 3000, enabled: !!partnerId },
  });

  const send = useSendMessage({
    mutation: {
      onSuccess: () => {
        setText('');
        qc.invalidateQueries({ queryKey: getGetConversationQueryKey(partnerId!) });
        qc.invalidateQueries({ queryKey: getListMessageThreadsQueryKey() });
      },
    },
  });

  const markRead = useMarkMessagesRead();
  useEffect(() => {
    if (partnerId && messages.some((m) => m.receiverId === user?.id && !m.readAt)) {
      markRead.mutate({ userId: partnerId });
    }
  }, [messages, partnerId, user?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSend() {
    if (!text.trim() || !partnerId) return;
    send.mutate({ userId: partnerId, data: { content: text.trim() } });
  }

  const partnerMsg = messages.find((m) => m.senderId === partnerId);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-2xl mx-auto space-y-4">
      <button onClick={() => navigate('/community/messages')} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm self-start">
        <ArrowLeft className="w-4 h-4" /> Back to messages
      </button>

      <div className="flex items-center gap-2">
        <MessageSquareIcon className="w-5 h-5 text-blue-400" />
        <h1 className="text-xl font-bold text-white font-['Outfit']">
          Conversation
        </h1>
      </div>

      {/* Messages */}
      <Card className="bg-gray-900 border-gray-800 flex-1 overflow-y-auto p-4 space-y-3 flex flex-col">
        {messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">
            No messages yet. Say hello!
          </div>
        )}
        {messages.map((msg) => {
          const isMe = msg.senderId === user?.id;
          return (
            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${isMe ? 'bg-emerald-700 text-white rounded-br-sm' : 'bg-gray-800 text-gray-100 rounded-bl-sm'}`}>
                <p className="text-sm">{msg.content}</p>
                <p className={`text-xs mt-1 ${isMe ? 'text-emerald-200' : 'text-gray-500'}`}>
                  {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </Card>

      {/* Input */}
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          placeholder="Type a message…"
          className="flex-1 bg-gray-900 border-gray-700 text-white"
          maxLength={1000}
        />
        <Button
          onClick={handleSend}
          disabled={!text.trim() || send.isPending}
          className="bg-blue-600 hover:bg-blue-500 text-white px-4"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

function MessageSquareIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
