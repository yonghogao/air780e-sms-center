import {useEffect, useState} from 'react';
import {ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarClock, Globe2, MessageSquare, Radio, Send, Signal, Smartphone} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {getStats} from '../api/messages';
import {getStatus} from '@/api/serial';
import type {DeviceStatus, Stats} from '../api/types';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';

export default function Dashboard() {
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadStats = async () => {
            try {
                setStats(await getStats());
            } catch (error) {
                console.error('获取统计信息失败:', error);
            } finally {
                setLoading(false);
            }
        };
        loadStats();
        const interval = setInterval(loadStats, 30000);
        return () => clearInterval(interval);
    }, []);

    const {data: deviceStatus} = useQuery<DeviceStatus>({
        queryKey: ['deviceStatus'],
        queryFn: async () => getStatus() as Promise<DeviceStatus>,
        refetchInterval: 10000,
    });

    const mobile = deviceStatus?.mobile;
    const signal = mobile?.rsrp
        ? Math.max(0, Math.min(100, Math.round(((mobile.rsrp + 140) / 96) * 100)))
        : 0;
    const signalLabel = !mobile?.rsrp ? '暂无数据' : mobile.rsrp >= -80 ? '优秀' : mobile.rsrp >= -90 ? '良好' : mobile.rsrp >= -100 ? '一般' : '较弱';
    const statItems = [
        {label: '短信总量', value: stats?.totalCount ?? 0, icon: MessageSquare, tone: 'text-primary bg-primary/10'},
        {label: '今日短信', value: stats?.todayCount ?? 0, icon: CalendarClock, tone: 'text-violet-600 bg-violet-500/10 dark:text-violet-400'},
        {label: '收到短信', value: stats?.incomingCount ?? 0, icon: ArrowDownLeft, tone: 'text-emerald-600 bg-emerald-500/10 dark:text-emerald-400'},
        {label: '发出短信', value: stats?.outgoingCount ?? 0, icon: ArrowUpRight, tone: 'text-amber-600 bg-amber-500/10 dark:text-amber-400'},
    ];

    if (loading) {
        return <div className="flex h-64 items-center justify-center"><div className="size-9 animate-spin rounded-full border-2 border-primary/20 border-t-primary"/></div>;
    }

    return (
        <div className="space-y-6">
            <div>
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground"><Radio className="size-3.5 text-emerald-500"/>通信控制台</div>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">运行概览</h1>
                <p className="mt-1 text-sm text-muted-foreground">短信流量、蜂窝网络和设备状态实时概览</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statItems.map(({label, value, icon: Icon, tone}) => (
                    <Card key={label} className="border-border bg-card shadow-sm">
                        <CardContent className="flex items-center justify-between p-5">
                            <div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">{value}</p></div>
                            <div className={`rounded-xl p-3 ${tone}`}><Icon className="size-5"/></div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card className="border-border bg-card shadow-sm lg:col-span-2">
                    <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Globe2 className="size-4 text-primary"/>网络与 SIM</CardTitle></CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-border bg-muted/30 p-4">
                            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">蜂窝网络</span><span className={`size-2 rounded-full ${mobile?.is_registered ? 'bg-emerald-500' : 'bg-destructive'}`}/></div>
                            <p className="mt-3 text-lg font-semibold text-foreground">{mobile?.operator || '未识别运营商'}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{mobile?.is_registered ? (mobile.is_roaming ? '已注册 · 漫游' : '已注册网络') : '等待网络注册'}</p>
                        </div>
                        <div className="rounded-xl border border-border bg-muted/30 p-4">
                            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">信号质量</span><Signal className="size-4 text-primary"/></div>
                            <div className="mt-3 flex items-end gap-2"><span className="text-lg font-semibold text-foreground">{signalLabel}</span><span className="pb-0.5 text-xs text-muted-foreground">{mobile?.rsrp ?? '—'} dBm</span></div>
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{width: `${signal}%`}}/></div>
                        </div>
                        <div className="flex items-center gap-3 rounded-xl border border-border p-4">
                            <Smartphone className="size-5 text-primary"/><div><p className="text-xs text-muted-foreground">当前卡槽</p><p className="text-sm font-medium text-foreground">SIM {mobile?.sim_id === 1 ? 'B' : 'A'} · {mobile?.sim_ready ? '已就绪' : '未就绪'}</p></div>
                        </div>
                        <div className="flex items-center gap-3 rounded-xl border border-border p-4">
                            <Radio className="size-5 text-primary"/><div><p className="text-xs text-muted-foreground">串口设备</p><p className="text-sm font-medium text-foreground">{deviceStatus?.connected ? '在线' : '离线'}{deviceStatus?.port_name ? ` · ${deviceStatus.port_name}` : ''}</p></div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-border bg-card shadow-sm">
                    <CardHeader><CardTitle className="text-base">快捷入口</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        {[
                            {to: '/messages', icon: MessageSquare, title: '消息中心', desc: '查看和回复会话'},
                            {to: '/serial', icon: Send, title: '串口控制', desc: '发送短信与设备控制'},
                            {to: '/scheduled-tasks', icon: CalendarClock, title: '定时任务', desc: '配置自动保号任务'},
                        ].map(({to, icon: Icon, title, desc}) => (
                            <Link key={to} to={to} className="group flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-muted/50">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="size-4"/></div>
                                <div className="min-w-0 flex-1"><p className="text-sm font-medium text-foreground">{title}</p><p className="truncate text-xs text-muted-foreground">{desc}</p></div>
                                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"/>
                            </Link>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
