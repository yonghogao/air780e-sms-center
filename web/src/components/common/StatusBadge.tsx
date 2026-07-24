import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';

type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneClasses: Record<StatusTone, string> = {
    success: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    warning: 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    danger: 'border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-300',
    info: 'border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    neutral: 'border-border bg-muted text-muted-foreground',
};

interface StatusBadgeProps {
    children: ReactNode;
    tone?: StatusTone;
    dot?: boolean;
    pulse?: boolean;
    className?: string;
}

export function StatusBadge({
    children,
    tone = 'neutral',
    dot = true,
    pulse = false,
    className,
}: StatusBadgeProps) {
    return (
        <span className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
            toneClasses[tone],
            className,
        )}>
            {dot && <span className={cn('size-1.5 rounded-full bg-current', pulse && 'animate-pulse')}/>}
            {children}
        </span>
    );
}
