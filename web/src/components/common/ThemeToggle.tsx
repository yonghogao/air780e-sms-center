import {Moon, Sun} from 'lucide-react';
import {useTheme} from 'next-themes';
import {Button} from '@/components/ui/button';

export function ThemeToggle() {
    const {resolvedTheme, setTheme} = useTheme();
    const isDark = resolvedTheme === 'dark';

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={isDark ? '切换到浅色主题' : '切换到深色主题'}
            title={isDark ? '切换到浅色主题' : '切换到深色主题'}
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
        >
            {isDark ? <Sun className="size-4"/> : <Moon className="size-4"/>}
        </Button>
    );
}
