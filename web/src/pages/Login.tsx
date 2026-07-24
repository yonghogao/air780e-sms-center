import {type FormEvent, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight, Eye, EyeOff, Lock, RadioTower, ShieldCheck, User} from 'lucide-react';
import {toast} from 'sonner';
import {getAuthConfig, getOIDCAuthURL, login as loginApi, type AuthConfig} from '@/api/auth';
import {BrandMark, LoadingState, ThemeToggle} from '@/components/common';
import {Button} from '@/components/ui/button';
import {Card, CardContent} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {brand} from '@/config/brand';

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
    const [configLoading, setConfigLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        getAuthConfig()
            .then(config => {
                setAuthConfig(config);
                setConfigLoading(false);
            })
            .catch(error => {
                console.error('获取认证配置失败', error);
                toast.error('获取认证配置失败');
                setConfigLoading(false);
            });
    }, []);

    const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (loading || !username || !password) {
            return;
        }

        setLoading(true);
        try {
            const response = await loginApi({username, password});

            localStorage.setItem('token', response.token);
            localStorage.setItem('username', response.username);

            toast.success('登录成功');
            navigate('/');
        } catch (error) {
            toast.error('登录失败：' + (error instanceof Error ? error.message : '未知错误'));
        } finally {
            setLoading(false);
        }
    };

    const handleOIDCLogin = async () => {
        try {
            setLoading(true);
            const {authUrl} = await getOIDCAuthURL();
            window.location.href = authUrl;
        } catch {
            toast.error('获取 OIDC 认证 URL 失败');
            setLoading(false);
        }
    };

    const submitDisabled = loading || !username || !password;

    return (
        <div className="relative grid min-h-screen overflow-hidden bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(440px,.95fr)]">
            <div className="absolute right-4 top-4 z-20 lg:right-6 lg:top-6">
                <ThemeToggle/>
            </div>

            <section className="relative hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
                <div className="absolute inset-0 opacity-70 [background-image:radial-gradient(circle_at_15%_20%,rgba(6,182,212,.25),transparent_28%),radial-gradient(circle_at_80%_75%,rgba(37,99,235,.28),transparent_34%)]"/>
                <div className="absolute inset-0 opacity-[.08] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:42px_42px]"/>
                <BrandMark inverted className="relative"/>
                <div className="relative max-w-xl">
                    <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-300">
                        <RadioTower className="size-3.5"/>
                        通信运营控制台
                    </div>
                    <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
                        让每一条短信，
                        <br/>
                        都准确抵达。
                    </h1>
                    <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">
                        {brand.subtitle}。实时掌握串口、网络、SIM 卡与通知渠道状态。
                    </p>
                    <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
                        {['双卡单待', '短信收发', '多渠道通知'].map((feature) => (
                            <div key={feature} className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-300">
                                <ShieldCheck className="mb-2 size-4 text-cyan-400"/>
                                {feature}
                            </div>
                        ))}
                    </div>
                </div>
                <p className="relative text-xs text-slate-600">Air780E · LTE Cat.1 Communication Console</p>
            </section>

            <section className="flex items-center justify-center px-4 py-16 sm:px-8">
                <div className="w-full max-w-md">
                    <BrandMark className="mb-10 lg:hidden"/>
                    <div className="mb-7">
                        <p className="text-sm font-medium text-primary">欢迎回来</p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight">登录控制台</h2>
                        <p className="mt-2 text-sm text-muted-foreground">使用管理员账号或统一身份认证继续</p>
                    </div>
                    <Card className="border-border/70 shadow-xl shadow-slate-950/5 dark:shadow-black/20">
                        <CardContent className="space-y-6 p-6 sm:p-7">
                    {configLoading ? (
                        <LoadingState label="正在读取认证配置" className="min-h-44"/>
                    ) : !authConfig?.passwordEnabled && !authConfig?.oidcEnabled ? (
                        <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
                            系统尚未配置可用的登录方式，请联系管理员。
                        </div>
                    ) : (
                        <>
                            {authConfig?.passwordEnabled && (
                                <form onSubmit={handleLogin} className="space-y-5">
                                    <div className="space-y-2">
                                        <label htmlFor="username"
                                                className="block text-sm font-medium">
                                            用户名
                                        </label>
                                        <div className="relative">
                                            <User
                                                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
                                            <Input
                                                id="username"
                                                type="text"
                                                placeholder="请输入用户名"
                                                value={username}
                                                onChange={(event) => setUsername(event.target.value)}
                                                className="h-11 pl-10"
                                                disabled={loading}
                                                required
                                                autoComplete="username"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label htmlFor="password"
                                               className="block text-sm font-medium">
                                            密码
                                        </label>
                                        <div className="relative">
                                            <Lock
                                                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
                                            <Input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                placeholder="请输入密码"
                                                value={password}
                                                onChange={(event) => setPassword(event.target.value)}
                                                className="h-11 px-10"
                                                disabled={loading}
                                                required
                                                autoComplete="current-password"
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                                                onClick={() => setShowPassword(value => !value)}
                                            >
                                                {showPassword ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}
                                            </button>
                                        </div>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="h-11 w-full cursor-pointer text-sm font-medium"
                                        disabled={submitDisabled}
                                    >
                                        {loading ? '登录中…' : <><span>登录</span><ArrowRight/></>}
                                    </Button>
                                </form>
                            )}

                            {authConfig?.passwordEnabled && authConfig?.oidcEnabled && (
                                <div className="relative">
                                    <div className="absolute inset-0 flex items-center">
                                        <span className="w-full border-t"/>
                                    </div>
                                    <div className="relative flex justify-center text-xs uppercase">
                                        <span className="bg-card px-2 text-muted-foreground">或</span>
                                    </div>
                                </div>
                            )}

                            {authConfig?.oidcEnabled && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-11 w-full cursor-pointer text-sm font-medium"
                                    onClick={handleOIDCLogin}
                                    disabled={loading}
                                >
                                    {loading ? '跳转中…' : '使用 OIDC 登录'}
                                </Button>
                            )}
                        </>
                    )}
                        </CardContent>
                    </Card>
                    <p className="mt-6 text-center text-xs text-muted-foreground">
                        登录即表示你已获授权访问 {brand.name}
                    </p>
                </div>
            </section>
        </div>
    );
}
