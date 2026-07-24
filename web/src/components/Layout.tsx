import {Link, Outlet, useLocation, useNavigate} from 'react-router-dom';
import {Activity, IdCard, LogOut, Radio, Signal, Usb} from 'lucide-react';
import {useQuery} from '@tanstack/react-query';
import {toast} from 'sonner';
import {getVersion} from '@/api/property';
import {getStatus} from '@/api/serial';
import type {DeviceStatus} from '@/api/types';
import {BrandMark, StatusBadge, ThemeToggle} from '@/components/common';
import {Button} from '@/components/ui/button';
import {brand, navigation} from '@/config/brand';
import {cn} from '@/lib/utils';

export default function Layout() {
    const location = useLocation();
    const navigate = useNavigate();
    const versionQuery = useQuery({
        queryKey: ['version'],
        queryFn: getVersion,
        staleTime: 60_000,
    });
    const {data: deviceStatus, isFetching} = useQuery<DeviceStatus>({
        queryKey: ['deviceStatus'],
        queryFn: async () => await getStatus() as DeviceStatus,
        refetchInterval: 10000,
    });

    const isActive = (path: string) =>
        path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        toast.success('已退出登录');
        navigate('/login');
    };

    const signalPercentage = deviceStatus?.mobile?.signal_level
        ? Math.round((deviceStatus.mobile.signal_level / 31) * 100)
        : 0;
    const portName = deviceStatus?.port_name?.split('/').pop() || '未连接';
    const username = localStorage.getItem('username') || '管理员';

    return (
        <div className="min-h-screen bg-background lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
            <aside className="hidden min-h-screen border-r border-slate-800 bg-slate-950 text-slate-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
                <div className="border-b border-slate-800 px-5 py-5">
                    <BrandMark inverted/>
                </div>
                <nav className="flex-1 space-y-1 px-3 py-5" aria-label="主导航">
                    <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                        运营控制台
                    </p>
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                            <Link
                                key={item.href}
                                to={item.href}
                                className={cn(
                                    'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                                    active
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/30'
                                        : 'text-slate-400 hover:bg-slate-900 hover:text-white',
                                )}
                            >
                                <Icon className="size-[18px]"/>
                                {item.name}
                                {active && <span className="ml-auto size-1.5 rounded-full bg-cyan-300"/>}
                            </Link>
                        );
                    })}
                </nav>
                <div className="border-t border-slate-800 p-4">
                    <div className="mb-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                        <div className="flex items-center gap-2 text-xs text-slate-300">
                            <Activity className={cn('size-3.5', isFetching && 'animate-pulse text-cyan-400')}/>
                            服务状态
                            <span className="ml-auto text-emerald-400">运行中</span>
                        </div>
                        <p className="mt-2 font-mono text-[10px] text-slate-500">
                            WEB {versionQuery.data?.version || '—'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-400 transition-colors hover:bg-slate-900 hover:text-white"
                    >
                        <LogOut className="size-4"/>
                        退出 {username}
                    </button>
                </div>
            </aside>

            <div className="flex min-h-screen min-w-0 flex-col">
                <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl">
                    <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:h-[72px] lg:px-8">
                        <BrandMark className="lg:hidden"/>
                        <div className="hidden min-w-0 items-center gap-3 lg:flex">
                            <div>
                                <p className="text-xs text-muted-foreground">设备运行状态</p>
                                <div className="mt-1 flex items-center gap-2">
                                    <StatusBadge
                                        tone={deviceStatus?.connected ? 'success' : 'danger'}
                                        pulse={deviceStatus?.connected}
                                    >
                                        {deviceStatus?.connected ? '串口在线' : '串口离线'}
                                    </StatusBadge>
                                    <span className="font-mono text-xs text-muted-foreground">{portName}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2">
                            <div className="mr-2 hidden items-center divide-x rounded-lg border bg-card shadow-sm xl:flex">
                                <StatusItem icon={IdCard} label={`SIM ${(deviceStatus?.mobile?.sim_id ?? 0) + 1}`}
                                            value={deviceStatus?.mobile?.sim_ready ? '就绪' : '未就绪'}/>
                                <StatusItem icon={Signal} label="信号" value={`${signalPercentage}%`}/>
                                <StatusItem icon={Radio} label="运营商"
                                            value={deviceStatus?.mobile?.operator || '未注册'}/>
                                <StatusItem icon={Usb} label="端口" value={portName}/>
                            </div>
                            <div className="lg:hidden">
                                <StatusBadge tone={deviceStatus?.connected ? 'success' : 'danger'} dot pulse>
                                    {deviceStatus?.connected ? '在线' : '离线'}
                                </StatusBadge>
                            </div>
                            <ThemeToggle/>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="lg:hidden"
                                aria-label="退出登录"
                                onClick={handleLogout}
                            >
                                <LogOut/>
                            </Button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-5 pb-28 sm:px-6 sm:py-7 lg:px-8 lg:pb-8">
                    <Outlet/>
                </main>

                <footer className="hidden border-t px-8 py-4 text-xs text-muted-foreground lg:flex lg:items-center lg:justify-between">
                    <span>{brand.name} © 2026</span>
                    <span>{brand.subtitle}</span>
                </footer>
            </div>

            <nav className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 px-1 pb-[max(.4rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_30px_rgba(15,23,42,.08)] backdrop-blur-xl lg:hidden"
                 aria-label="移动端导航">
                <div className="mx-auto grid max-w-lg grid-cols-5">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                            <Link
                                key={item.href}
                                to={item.href}
                                className={cn(
                                    'relative flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] font-medium transition-colors',
                                    active ? 'text-primary' : 'text-muted-foreground',
                                )}
                            >
                                {active && <span className="absolute top-0 h-0.5 w-6 rounded-full bg-primary"/>}
                                <Icon className={cn('size-5', active && 'stroke-[2.5]')}/>
                                <span className="truncate">{item.shortName}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
}

function StatusItem({
    icon: Icon,
    label,
    value,
}: {
    icon: typeof Signal;
    label: string;
    value: string;
}) {
    return (
        <div className="flex min-w-24 items-center gap-2 px-3 py-2">
            <Icon className="size-4 shrink-0 text-primary"/>
            <div className="min-w-0">
                <p className="text-[10px] leading-none text-muted-foreground">{label}</p>
                <p className="mt-1 max-w-24 truncate text-xs font-medium">{value}</p>
            </div>
        </div>
    );
}
