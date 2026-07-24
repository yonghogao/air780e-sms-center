import {ArrowLeft, RouteOff} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {brand} from '@/config/brand';

export default function NotFound() {
    return (
        <div className="flex min-h-[65vh] items-center justify-center px-4">
            <div className="max-w-md text-center">
                <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <RouteOff className="size-7"/>
                </div>
                <p className="text-sm font-semibold tracking-[0.2em] text-primary">404</p>
                <h1 className="mt-2 text-2xl font-semibold">页面未找到</h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    请求的控制台页面不存在或已移动，请返回 {brand.shortName}。
                </p>
                <Button asChild className="mt-6">
                    <Link to="/"><ArrowLeft/>返回控制台</Link>
                </Button>
            </div>
        </div>
    );
}
