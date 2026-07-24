import {brand} from '@/config/brand';
import {cn} from '@/lib/utils';

interface BrandMarkProps {
    compact?: boolean;
    inverted?: boolean;
    className?: string;
}

export function BrandMark({compact = false, inverted = false, className}: BrandMarkProps) {
    const Icon = brand.icon;

    return (
        <div className={cn('flex min-w-0 items-center gap-3', className)}>
            <div className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-lg shadow-blue-950/20">
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,.35),transparent_45%)]"/>
                <Icon className="relative size-5" strokeWidth={2.2}/>
            </div>
            {!compact && (
                <div className="min-w-0">
                    <div className={cn(
                        'truncate text-sm font-semibold tracking-tight',
                        inverted ? 'text-white' : 'text-foreground',
                    )}>
                        {brand.name}
                    </div>
                    <div className={cn(
                        'mt-0.5 truncate text-[10px] tracking-wide',
                        inverted ? 'text-slate-400' : 'text-muted-foreground',
                    )}>
                        {brand.subtitle}
                    </div>
                </div>
            )}
        </div>
    );
}
