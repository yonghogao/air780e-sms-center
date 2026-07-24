import type {LucideIcon} from 'lucide-react';
import {Inbox, LoaderCircle} from 'lucide-react';
import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';

interface EmptyStateProps {
    title?: string;
    description?: string;
    icon?: LucideIcon;
    action?: ReactNode;
    className?: string;
}

export function EmptyState({
    title = '暂无数据',
    description = '当前没有可显示的内容',
    icon: Icon = Inbox,
    action,
    className,
}: EmptyStateProps) {
    return (
        <div className={cn(
            'flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed bg-card/60 p-8 text-center',
            className,
        )}>
            <div className="mb-4 grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Icon className="size-5"/>
            </div>
            <h3 className="font-medium text-foreground">{title}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

interface LoadingStateProps {
    label?: string;
    fullScreen?: boolean;
    className?: string;
}

export function LoadingState({label = '正在加载…', fullScreen = false, className}: LoadingStateProps) {
    return (
        <div className={cn(
            'flex items-center justify-center gap-3 text-sm text-muted-foreground',
            fullScreen ? 'min-h-screen' : 'min-h-56',
            className,
        )}>
            <LoaderCircle className="size-5 animate-spin text-primary"/>
            <span>{label}</span>
        </div>
    );
}
