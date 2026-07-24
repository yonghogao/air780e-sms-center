import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Check, Copy, MessageSquare, MoreVertical, RefreshCw, Search, Send, Trash2, User, X} from 'lucide-react';
import {toast} from 'sonner';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {clearMessages, deleteConversation, deleteMessage, getConversationMessages, getConversations} from '../api/messages';
import {sendSMS} from '../api/serial';
import type {Conversation, TextMessage} from '@/api/types';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu';

function formatTime(timestamp: number) {
    const date = new Date(timestamp);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return date.toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit'});
    return `${date.toLocaleDateString('zh-CN', {month: '2-digit', day: '2-digit'})} ${date.toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit'})}`;
}

function smsMetrics(text: string) {
    const isUnicode = [...text].some(character => character.charCodeAt(0) > 127);
    const single = isUnicode ? 70 : 160;
    const multi = isUnicode ? 67 : 153;
    return {count: text.length, segments: text.length <= single ? 1 : Math.ceil(text.length / multi), encoding: isUnicode ? 'Unicode' : 'GSM'};
}

export default function Messages() {
    const queryClient = useQueryClient();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [selectedPeer, setSelectedPeer] = useState<string | null>(null);
    const [inputText, setInputText] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const {data: conversations = [], isLoading, refetch, isFetching} = useQuery<Conversation[]>({
        queryKey: ['conversations'],
        queryFn: getConversations,
        refetchInterval: 5000,
    });
    const {data: currentMessages = []} = useQuery<TextMessage[]>({
        queryKey: ['conversation-messages', selectedPeer],
        queryFn: () => selectedPeer ? getConversationMessages(selectedPeer) : Promise.resolve([]),
        enabled: !!selectedPeer,
        refetchInterval: 5000,
    });

    const sendMutation = useMutation({
        mutationFn: (data: {to: string; content: string}) => sendSMS(data),
        onSuccess: () => {
            setInputText('');
            queryClient.invalidateQueries({queryKey: ['conversations']});
            queryClient.invalidateQueries({queryKey: ['conversation-messages']});
            toast.success('短信已提交发送');
        },
        onError: (error) => { console.error(error); toast.error('发送失败'); },
    });
    const clearMutation = useMutation({
        mutationFn: clearMessages,
        onSuccess: () => {
            setSelectedPeer(null);
            queryClient.invalidateQueries({queryKey: ['conversations']});
            queryClient.invalidateQueries({queryKey: ['conversation-messages']});
            toast.success('所有短信已清空');
        },
        onError: () => toast.error('清空失败'),
    });
    const deleteConversationMutation = useMutation({
        mutationFn: deleteConversation,
        onSuccess: (_, peer) => {
            if (selectedPeer === peer) setSelectedPeer(null);
            queryClient.invalidateQueries({queryKey: ['conversations']});
            toast.success('会话已删除');
        },
        onError: () => toast.error('删除会话失败'),
    });
    const deleteMessageMutation = useMutation({
        mutationFn: deleteMessage,
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['conversations']});
            queryClient.invalidateQueries({queryKey: ['conversation-messages']});
            toast.success('消息已删除');
        },
        onError: () => toast.error('删除消息失败'),
    });

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({behavior: 'smooth'});
    }, [currentMessages, selectedPeer]);

    const filtered = conversations.filter(({peer, lastMessage}) =>
        peer.toLowerCase().includes(searchQuery.toLowerCase()) || lastMessage.content.toLowerCase().includes(searchQuery.toLowerCase()));
    const active = conversations.find(item => item.peer === selectedPeer);
    const metrics = smsMetrics(inputText);

    const copyMessage = async (message: TextMessage) => {
        await navigator.clipboard.writeText(message.content);
        setCopiedId(message.id);
        toast.success('内容已复制');
        setTimeout(() => setCopiedId(null), 1500);
    };

    if (isLoading) return <div className="flex h-[60vh] items-center justify-center"><div className="size-9 animate-spin rounded-full border-2 border-primary/20 border-t-primary"/></div>;

    return (
        <div className="flex h-[calc(100dvh-7rem)] min-h-[560px] flex-col gap-4">
            <div className="flex items-end justify-between gap-3">
                <div><h1 className="text-2xl font-semibold tracking-tight text-foreground">消息中心</h1><p className="mt-1 text-sm text-muted-foreground">会话每 5 秒自动同步</p></div>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={`size-4 sm:mr-2 ${isFetching ? 'animate-spin' : ''}`}/><span className="hidden sm:inline">刷新</span></Button>
                    <Button variant="outline" size="sm" onClick={() => confirm('确定清空所有短信？此操作不可恢复。') && clearMutation.mutate()} className="text-destructive hover:text-destructive"><Trash2 className="size-4 sm:mr-2"/><span className="hidden sm:inline">清空</span></Button>
                </div>
            </div>

            <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <aside className={`${selectedPeer ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-border md:w-80`}>
                    <div className="border-b border-border p-3">
                        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="搜索号码或消息" className="bg-muted/40 pl-9"/></div>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        {!filtered.length ? <div className="flex h-full flex-col items-center justify-center text-muted-foreground"><User className="mb-3 size-10 opacity-30"/><p className="text-sm">暂无会话</p></div> :
                            filtered.map(conv => (
                                <button key={conv.peer} onClick={() => setSelectedPeer(conv.peer)} className={`w-full border-b border-border/60 p-4 text-left transition-colors hover:bg-muted/50 ${selectedPeer === conv.peer ? 'bg-primary/5' : ''}`}>
                                    <div className="flex items-start gap-3">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{conv.peer.slice(-2)}</div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2"><span className="truncate text-sm font-medium text-foreground">{conv.peer}</span><span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{formatTime(conv.lastMessage.createdAt)}</span></div>
                                            <div className="mt-1 flex items-center gap-2"><p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{conv.lastMessage.type === 'outgoing' ? '我：' : ''}{conv.lastMessage.content}</p>{conv.unreadCount > 0 && <span className="flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{conv.unreadCount > 99 ? '99+' : conv.unreadCount}</span>}</div>
                                        </div>
                                    </div>
                                </button>
                            ))}
                    </div>
                </aside>

                <section className={`${selectedPeer ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col bg-muted/20`}>
                    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-3 sm:px-5">
                        {selectedPeer ? <>
                            <div className="flex min-w-0 items-center gap-3"><Button variant="ghost" size="sm" className="md:hidden" onClick={() => setSelectedPeer(null)}><ArrowLeft className="size-5"/></Button><div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{selectedPeer.slice(-2)}</div><div className="min-w-0"><h2 className="truncate text-sm font-semibold text-foreground">{selectedPeer}</h2><p className="text-xs text-muted-foreground">{active?.messageCount ?? 0} 条消息</p></div></div>
                            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><MoreVertical className="size-4"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem className="text-destructive" onClick={() => confirm(`删除与 ${selectedPeer} 的全部消息？`) && deleteConversationMutation.mutate(selectedPeer)}><Trash2 className="mr-2 size-4"/>删除会话</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
                        </> : <span className="text-sm text-muted-foreground">请选择会话</span>}
                    </header>

                    <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-6">
                        {currentMessages.length ? currentMessages.map(msg => (
                            <div key={msg.id} className={`group flex ${msg.type === 'outgoing' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[88%] sm:max-w-[72%] ${msg.type === 'outgoing' ? 'items-end' : 'items-start'} flex flex-col`}>
                                    <div className={`relative rounded-2xl px-4 py-2.5 text-sm shadow-sm ${msg.type === 'outgoing' ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border border-border bg-card text-foreground'}`}>
                                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                                        <div className={`absolute -top-3 ${msg.type === 'outgoing' ? 'left-0 -translate-x-full pr-1' : 'right-0 translate-x-full pl-1'} flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100`}>
                                            <button title="复制内容" onClick={() => copyMessage(msg)} className="rounded-full border border-border bg-card p-1.5 text-muted-foreground shadow-sm hover:text-foreground">{copiedId === msg.id ? <Check className="size-3"/> : <Copy className="size-3"/>}</button>
                                            <button title="删除消息" onClick={() => confirm('确定删除这条消息？') && deleteMessageMutation.mutate(msg.id)} className="ml-1 rounded-full border border-border bg-card p-1.5 text-destructive shadow-sm"><X className="size-3"/></button>
                                        </div>
                                    </div>
                                    <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-muted-foreground"><span>{formatTime(msg.createdAt)}</span>{msg.simId != null && <span className="rounded bg-muted px-1.5 py-0.5">SIM {msg.simId === 1 ? 'B' : 'A'}</span>}{msg.type === 'outgoing' && <span className={msg.status === 'failed' ? 'text-destructive' : ''}>{msg.status === 'sent' ? '已发送' : msg.status === 'failed' ? '发送失败' : '发送中'}</span>}</div>
                                </div>
                            </div>
                        )) : <div className="flex h-full flex-col items-center justify-center text-muted-foreground"><MessageSquare className="mb-3 size-12 opacity-20"/><p className="text-sm">{selectedPeer ? '暂无消息' : '选择会话开始通信'}</p></div>}
                        <div ref={messagesEndRef}/>
                    </div>

                    <footer className="shrink-0 border-t border-border bg-card p-3 sm:p-4">
                        <form onSubmit={e => {e.preventDefault(); if (selectedPeer && inputText.trim()) sendMutation.mutate({to: selectedPeer, content: inputText.trim()});}} className="flex items-end gap-2">
                            <div className="min-w-0 flex-1"><Input value={inputText} onChange={e => setInputText(e.target.value)} disabled={!selectedPeer || sendMutation.isPending} placeholder={selectedPeer ? '输入短信内容…' : '请先选择会话'} className="bg-muted/30"/><p className="mt-1.5 px-1 text-[11px] text-muted-foreground">{metrics.count} 字符 · 预计 {metrics.segments} 条短信 · {metrics.encoding}</p></div>
                            <Button type="submit" disabled={!selectedPeer || !inputText.trim() || sendMutation.isPending} className="h-9 shrink-0 px-3 sm:px-5"><Send className="size-4 sm:mr-2"/><span className="hidden sm:inline">{sendMutation.isPending ? '发送中' : '发送'}</span></Button>
                        </form>
                    </footer>
                </section>
            </div>
        </div>
    );
}
