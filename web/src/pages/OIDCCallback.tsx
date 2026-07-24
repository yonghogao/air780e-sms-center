import {useEffect} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {ShieldCheck} from 'lucide-react';
import {oidcLogin} from '@/api/auth.ts';
import {BrandMark, LoadingState} from '@/components/common';
import {toast} from 'sonner';

const OIDCCallback = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    useEffect(() => {
        const handleCallback = async () => {
            const error = searchParams.get('error');
            if (error) {
                const errorDescription = searchParams.get('error_description');
                const errorMessage = errorDescription
                    ? decodeURIComponent(errorDescription)
                    : `认证失败: ${error}`;
                toast.error(errorMessage);
                navigate('/login');
                return;
            }

            const code = searchParams.get('code');
            const state = searchParams.get('state');

            if (!code || !state) {
                toast.error('缺少认证参数');
                navigate('/login');
                return;
            }

            try {
                const response = await oidcLogin(code, state);
                const {token, username} = response;

                localStorage.setItem('token', token);
                localStorage.setItem('username', username);

                toast.success('登录成功');
                navigate('/');
            } catch (error: unknown) {
                const message = error && typeof error === 'object' && 'response' in error
                    ? (error as {response?: {data?: {error?: string}}}).response?.data?.error
                    : undefined;
                toast.error(message || 'OIDC 认证失败');
                navigate('/login');
            }
        };

        handleCallback();
    }, [searchParams, navigate]);

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
            <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(circle_at_50%_20%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_36%)]"/>
            <div className="relative w-full max-w-sm rounded-2xl border bg-card p-8 text-center shadow-xl">
                <BrandMark className="mb-7 justify-center"/>
                <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                    <ShieldCheck className="size-6"/>
                </div>
                <h1 className="mt-5 text-lg font-semibold">正在验证身份</h1>
                <LoadingState label="正在处理 OIDC 认证，请稍候" className="min-h-20"/>
                <p className="text-xs text-muted-foreground">请勿关闭或刷新此页面</p>
            </div>
        </div>
    );
};

export default OIDCCallback;
