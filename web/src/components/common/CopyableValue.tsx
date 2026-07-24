import {Check, Copy} from 'lucide-react';
import {useState} from 'react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {cn} from '@/lib/utils';

interface CopyableValueProps {
    value?: string | number | null;
    emptyText?: string;
    className?: string;
}

export function CopyableValue({value, emptyText = '—', className}: CopyableValueProps) {
    const [copied, setCopied] = useState(false);
    const text = value == null || value === '' ? '' : String(value);

    const copy = async () => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            toast.success('已复制');
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            toast.error('复制失败');
        }
    };

    if (!text) return <span className={cn('text-muted-foreground', className)}>{emptyText}</span>;

    return (
        <span className={cn('inline-flex min-w-0 items-center gap-1 font-mono text-sm', className)}>
            <span className="truncate" title={text}>{text}</span>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-7 shrink-0 text-muted-foreground"
                aria-label={`复制 ${text}`}
                onClick={copy}
            >
                {copied ? <Check className="size-3.5 text-emerald-500"/> : <Copy className="size-3.5"/>}
            </Button>
        </span>
    );
}
