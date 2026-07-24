import React from "react";
import {cn} from "@/lib/utils.ts";

export interface Props {
    label: string;
    value?: number | string;
    icon: React.FC<{ size: number } & React.SVGProps<SVGSVGElement>>;
    unit?: string;
    subValue?: string;
    colorClass: string;
}

export const StatCard = ({label, value, icon: Icon, unit, subValue, colorClass}: Props) => (
    <div className="group relative flex items-start justify-between overflow-hidden rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent"/>
        <div className="min-w-0">
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
            <div className="flex items-baseline space-x-1">
                <span className="truncate text-2xl font-semibold tracking-tight text-card-foreground">{value ?? '—'}</span>
                {unit && <span className="text-sm font-medium text-muted-foreground">{unit}</span>}
            </div>
            {subValue && <div className="mt-1.5 truncate text-xs text-muted-foreground">{subValue}</div>}
        </div>
        <div className={cn(
            'ml-3 rounded-xl p-2.5 ring-1 ring-inset ring-black/5 dark:ring-white/10',
            colorClass,
        )}>
            <Icon size={20}/>
        </div>
    </div>
);