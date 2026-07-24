import {
    Bell,
    Clock3,
    LayoutDashboard,
    MessageSquareText,
    RadioTower,
    SlidersHorizontal,
    type LucideIcon,
} from 'lucide-react';

export const brand = {
    name: 'Air780E 串口短信中心',
    shortName: 'Air780E 短信中心',
    subtitle: '短信收发、双卡控制与通知管理',
    description: 'Air780E 通信运营控制台',
    icon: RadioTower,
} as const;

export interface NavigationItem {
    name: string;
    shortName: string;
    href: string;
    icon: LucideIcon;
}

export const navigation: NavigationItem[] = [
    {name: '统计面板', shortName: '概览', href: '/', icon: LayoutDashboard},
    {name: '短信记录', shortName: '短信', href: '/messages', icon: MessageSquareText},
    {name: '串口控制', shortName: '设备', href: '/serial', icon: SlidersHorizontal},
    {name: '通知渠道', shortName: '通知', href: '/notifications', icon: Bell},
    {name: '计划任务', shortName: '任务', href: '/scheduled-tasks', icon: Clock3},
];
