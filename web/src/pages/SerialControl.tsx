import {useState} from 'react';
import {Activity, Check, Copy, CreditCard, Plane, RefreshCw, RotateCcw, Send, Signal, Smartphone} from 'lucide-react';
import {toast} from 'sonner';
import {useMutation, useQuery} from '@tanstack/react-query';
import * as serialApi from '../api/serial';
import type {DeviceStatus} from '@/api/types';
import {formatUptime} from '@/utils/utils';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';

const simLabel = (id?: number) => id === 1 ? 'SIM B' : id === 0 ? 'SIM A' : '未知卡槽';

function CopyValue({label, value}: {label: string; value?: string}) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        if (!value) return;
        await navigator.clipboard.writeText(value);
        setCopied(true);
        toast.success(`${label} 已复制`);
        setTimeout(() => setCopied(false), 1500);
    };
    return (
        <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="mb-1 flex items-center justify-between"><span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span><button onClick={copy} disabled={!value} className="text-muted-foreground hover:text-foreground disabled:opacity-30" title={`复制 ${label}`}>{copied ? <Check className="size-3.5 text-emerald-500"/> : <Copy className="size-3.5"/>}</button></div>
            <p className="break-all font-mono text-xs text-foreground">{value || '—'}</p>
        </div>
    );
}

export default function SerialControl() {
    const [to, setTo] = useState('');
    const [content, setContent] = useState('');
    const {data: deviceStatus, isFetching, refetch} = useQuery<DeviceStatus>({
        queryKey: ['deviceStatus'],
        queryFn: async () => serialApi.getStatus() as Promise<DeviceStatus>,
        refetchInterval: 10000,
    });
    const sendMutation = useMutation({
        mutationFn: (data: {to: string; content: string}) => serialApi.sendSMS(data),
        onSuccess: () => { setTo(''); setContent(''); toast.success('短信已提交发送'); },
        onError: () => toast.error('短信发送失败'),
    });
    const flymodeMutation = useMutation({
        mutationFn: serialApi.setFlymode,
        onSuccess: (_, enabled) => { toast.success(enabled ? '飞行模式已开启' : '飞行模式已关闭'); refetch(); },
        onError: () => toast.error('飞行模式设置失败'),
    });
    const rebootMutation = useMutation({
        mutationFn: serialApi.rebootMcu,
        onSuccess: () => { toast.success('模块重启命令已发送'); refetch(); },
        onError: () => toast.error('模块重启失败'),
    });
    const switchMutation = useMutation({
        mutationFn: serialApi.switchSim,
        onSuccess: (_, simId) => {
            toast.success(`已请求切换至 ${simLabel(simId)}，正在重新注册网络`);
            setTimeout(refetch, 4000);
            setTimeout(refetch, 8000);
        },
        onError: () => toast.error('切卡失败，请检查设备连接'),
    });

    const mobile = deviceStatus?.mobile;
    const currentSim = mobile?.sim_id ?? 0;
    const busy = flymodeMutation.isPending || rebootMutation.isPending || switchMutation.isPending;
    const switchingTo = switchMutation.isPending ? switchMutation.variables : undefined;

    return (
        <div className="space-y-6">
            <div className="flex items-end justify-between gap-3">
                <div><h1 className="text-2xl font-semibold tracking-tight text-foreground">串口控制</h1><p className="mt-1 text-sm text-muted-foreground">管理蜂窝模块、双卡和短信下发</p></div>
                <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={`mr-2 size-4 ${isFetching ? 'animate-spin' : ''}`}/>刷新状态</Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                    {label: '串口连接', value: deviceStatus?.connected ? '已连接' : '未连接', detail: deviceStatus?.port_name || '等待设备', ok: deviceStatus?.connected, icon: Activity},
                    {label: '网络注册', value: mobile?.is_registered ? '已注册' : '未注册', detail: mobile?.operator || '未知运营商', ok: mobile?.is_registered, icon: Signal},
                    {label: 'SIM 状态', value: mobile?.sim_ready ? '已就绪' : '未就绪', detail: simLabel(currentSim), ok: mobile?.sim_ready, icon: CreditCard},
                    {label: '飞行模式', value: deviceStatus?.flymode ? '已开启' : '已关闭', detail: deviceStatus?.flymode ? '蜂窝网络暂停' : '蜂窝网络可用', ok: !deviceStatus?.flymode, icon: Plane},
                ].map(({label, value, detail, ok, icon: Icon}) => (
                    <Card key={label} className="border-border bg-card shadow-sm"><CardContent className="flex items-center gap-3 p-4"><div className={`rounded-xl p-2.5 ${ok ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}><Icon className="size-5"/></div><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm font-semibold text-foreground">{value}</p><p className="text-[11px] text-muted-foreground">{detail}</p></div></CardContent></Card>
                ))}
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
                <Card className="border-border bg-card shadow-sm">
                    <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Signal className="size-4 text-primary"/>移动网络详情</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                            {[['运营商', mobile?.operator || '—'], ['当前卡槽', simLabel(currentSim)], ['RSSI', `${mobile?.rssi ?? '—'} dBm`], ['RSRP', `${mobile?.rsrp ?? '—'} dBm`], ['RSRQ', `${mobile?.rsrq ?? '—'} dB`], ['CSQ', `${mobile?.csq ?? mobile?.signal_level ?? '—'} ${mobile?.signal_desc || ''}`]].map(([label, value]) => <div key={label} className="rounded-lg border border-border p-3"><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium text-foreground">{value}</p></div>)}
                        </div>
                        <CopyValue label="ICCID" value={mobile?.iccid}/><CopyValue label="IMSI" value={mobile?.imsi}/><CopyValue label="手机号码" value={mobile?.number}/>
                    </CardContent>
                </Card>

                <div className="flex h-full flex-col gap-4">
                    <Card className="border-border bg-card shadow-sm">
                        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Smartphone className="size-4 text-primary"/>双卡单待</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            {switchingTo != null ? <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300"><RefreshCw className="mr-2 inline size-4 animate-spin"/>正在切换至 {simLabel(switchingTo)}，设备将短暂离线并重新注网…</div> : <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">当前使用 <strong className="text-foreground">{simLabel(currentSim)}</strong>。切卡期间短信收发可能暂时不可用。</div>}
                            <div className="grid grid-cols-2 gap-2">{[0, 1].map(id => <Button key={id} variant={currentSim === id ? 'default' : 'outline'} disabled={busy || currentSim === id} onClick={() => switchMutation.mutate(id)}>{currentSim === id ? `${simLabel(id)} 使用中` : `切换至 ${simLabel(id)}`}</Button>)}</div>
                        </CardContent>
                    </Card>
                    <Card className="flex flex-1 flex-col border-border bg-card shadow-sm">
                        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Send className="size-4 text-primary"/>发送短信</CardTitle></CardHeader>
                        <CardContent className="flex flex-1 flex-col">
                            <form className="flex flex-1 flex-col justify-center space-y-3" onSubmit={e => {e.preventDefault(); if (to.trim() && content.trim()) sendMutation.mutate({to: to.trim(), content: content.trim()}); else toast.warning('请输入手机号和短信内容');}}>
                                <div><label className="mb-1.5 block text-xs font-medium text-foreground">目标手机号</label><Input type="tel" value={to} onChange={e => setTo(e.target.value)} placeholder="请输入手机号"/></div>
                                <div><label className="mb-1.5 block text-xs font-medium text-foreground">短信内容</label><Textarea value={content} onChange={e => setContent(e.target.value)} placeholder="请输入短信内容" rows={5}/><p className="mt-1 text-right text-[11px] text-muted-foreground">{content.length} 字符</p></div>
                                <Button className="w-full" disabled={sendMutation.isPending || switchMutation.isPending}><Send className="mr-2 size-4"/>{sendMutation.isPending ? '正在发送…' : '发送短信'}</Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex h-full flex-col gap-4">
                    <Card className="border-border bg-card shadow-sm">
                        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Activity className="size-4 text-primary"/>设备信息</CardTitle></CardHeader>
                        <CardContent className="divide-y divide-border">
                            {[['固件版本', deviceStatus?.version || '—'], ['串口名称', deviceStatus?.port_name || '—'], ['开机时长', formatUptime(mobile?.uptime)], ['内存使用', deviceStatus ? `${deviceStatus.mem_kb.toFixed(2)} KB` : '—'], ['状态时间', deviceStatus ? new Date(deviceStatus.timestamp * 1000).toLocaleString('zh-CN') : '—']].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"><span className="text-xs text-muted-foreground">{label}</span><span className="text-right text-sm font-medium text-foreground">{value}</span></div>)}
                        </CardContent>
                    </Card>
                    <Card className="flex flex-1 flex-col border-border bg-card shadow-sm">
                        <CardHeader><CardTitle className="text-base">设备操作</CardTitle></CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-center space-y-3">
                            <div className="grid grid-cols-2 gap-2"><Button variant="outline" disabled={busy || !!deviceStatus?.flymode} onClick={() => flymodeMutation.mutate(true)}><Plane className="mr-2 size-4"/>开启飞行</Button><Button variant="outline" disabled={busy || !deviceStatus?.flymode} onClick={() => flymodeMutation.mutate(false)}><Signal className="mr-2 size-4"/>关闭飞行</Button></div>
                            <Button variant="outline" className="w-full text-destructive hover:text-destructive" disabled={busy} onClick={() => confirm('确定重启蜂窝模块？连接会短暂中断。') && rebootMutation.mutate()}><RotateCcw className="mr-2 size-4"/>重启模块</Button>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
