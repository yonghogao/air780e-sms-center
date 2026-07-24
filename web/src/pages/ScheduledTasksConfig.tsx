import {useState} from 'react';
import {CalendarClock, CheckCircle2, Clock, Edit, Info, MessageSquare, Phone, Play, Plus, ShieldCheck, Trash2, XCircle} from 'lucide-react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Switch} from '@/components/ui/switch';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {createScheduledTask, deleteScheduledTask, getScheduledTasks, type ScheduledTask, triggerScheduledTask, updateScheduledTask} from '../api/scheduled_task';

interface TaskFormData {
    name: string;
    enabled: boolean;
    intervalDays: number;
    phoneNumber: string;
    content: string;
}
const emptyForm: TaskFormData = {name: '', enabled: true, intervalDays: 90, phoneNumber: '', content: ''};

function apiError(error: unknown, fallback: string) {
    if (typeof error === 'object' && error !== null && 'response' in error) {
        const response = (error as {response?: {data?: {error?: string}}}).response;
        return response?.data?.error || fallback;
    }
    return fallback;
}

export default function ScheduledTasksConfig() {
    const queryClient = useQueryClient();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<ScheduledTask | null>(null);
    const [form, setForm] = useState<TaskFormData>(emptyForm);
    const {data: tasks = [], isLoading} = useQuery({queryKey: ['scheduledTasks'], queryFn: getScheduledTasks});
    const refresh = () => queryClient.invalidateQueries({queryKey: ['scheduledTasks']});
    const closeDialog = () => { setDialogOpen(false); setEditingTask(null); setForm(emptyForm); };

    const createMutation = useMutation({
        mutationFn: createScheduledTask,
        onSuccess: () => { refresh(); closeDialog(); toast.success('任务创建成功'); },
        onError: error => toast.error(apiError(error, '创建任务失败')),
    });
    const updateMutation = useMutation({
        mutationFn: ({id, task}: {id: string; task: TaskFormData}) => updateScheduledTask(id, task),
        onSuccess: () => { refresh(); closeDialog(); toast.success('任务更新成功'); },
        onError: error => toast.error(apiError(error, '更新任务失败')),
    });
    const toggleMutation = useMutation({
        mutationFn: ({task, enabled}: {task: ScheduledTask; enabled: boolean}) => updateScheduledTask(task.id, {name: task.name, intervalDays: task.intervalDays, phoneNumber: task.phoneNumber, content: task.content, enabled}),
        onSuccess: (_, {enabled}) => { refresh(); toast.success(enabled ? '任务已启用' : '任务已暂停'); },
        onError: () => toast.error('状态更新失败'),
    });
    const deleteMutation = useMutation({
        mutationFn: deleteScheduledTask,
        onSuccess: () => { refresh(); toast.success('任务已删除'); },
        onError: () => toast.error('删除任务失败'),
    });
    const triggerMutation = useMutation({
        mutationFn: triggerScheduledTask,
        onSuccess: () => { refresh(); toast.success('任务已触发执行'); },
        onError: error => toast.error(apiError(error, '执行任务失败')),
    });

    const openCreate = () => { setEditingTask(null); setForm(emptyForm); setDialogOpen(true); };
    const openEdit = (task: ScheduledTask) => {
        setEditingTask(task);
        setForm({name: task.name, enabled: task.enabled, intervalDays: task.intervalDays, phoneNumber: task.phoneNumber, content: task.content});
        setDialogOpen(true);
    };
    const submit = () => {
        if (!form.name.trim()) return toast.warning('请输入任务名称');
        if (form.intervalDays <= 0) return toast.warning('执行间隔必须大于 0');
        if (!form.phoneNumber.trim()) return toast.warning('请输入目标号码');
        if (!form.content.trim()) return toast.warning('请输入短信内容');
        if (editingTask) {
            updateMutation.mutate({id: editingTask.id, task: form});
        } else {
            createMutation.mutate(form);
        }
    };
    const enabledCount = tasks.filter(task => task.enabled).length;
    const successfulCount = tasks.filter(task => task.lastRunStatus === 'success').length;

    if (isLoading) return <div className="flex h-64 items-center justify-center"><div className="size-9 animate-spin rounded-full border-2 border-primary/20 border-t-primary"/></div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div><h1 className="text-2xl font-semibold tracking-tight text-foreground">定时任务</h1><p className="mt-1 text-sm text-muted-foreground">定期发送短信，维持号码活跃或自动查询业务状态</p></div>
                <Button onClick={openCreate}><Plus className="mr-2 size-4"/>新建任务</Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                {[{label: '任务总数', value: tasks.length, icon: CalendarClock}, {label: '运行中', value: enabledCount, icon: Play}, {label: '最近成功', value: successfulCount, icon: CheckCircle2}].map(({label, value, icon: Icon}) => (
                    <Card key={label} className="border-border bg-card shadow-sm"><CardContent className="flex items-center justify-between p-4"><div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold text-foreground">{value}</p></div><div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Icon className="size-5"/></div></CardContent></Card>
                ))}
            </div>

            <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary"/>
                <div><p className="text-sm font-medium text-foreground">保号任务建议</p><p className="mt-1 text-xs leading-5 text-muted-foreground">可每 60–90 天向运营商服务号发送一次查询短信，形成主动通信记录。请根据套餐规则设置周期，并确保 SIM 当前可用且有足够余额；立即执行不会改变后续周期。</p></div>
            </div>

            {!tasks.length ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-16 text-center"><div className="rounded-full bg-muted p-4"><Clock className="size-7 text-muted-foreground"/></div><h2 className="mt-4 text-sm font-semibold text-foreground">尚未创建任务</h2><p className="mt-1 text-xs text-muted-foreground">创建首个定时短信或保号任务</p><Button className="mt-5" variant="outline" onClick={openCreate}><Plus className="mr-2 size-4"/>新建任务</Button></div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {tasks.map(task => {
                        const success = task.lastRunStatus === 'success';
                        const failed = task.lastRunStatus === 'failed';
                        return (
                            <Card key={task.id} className="border-border bg-card shadow-sm">
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0"><CardTitle className="truncate text-base">{task.name}</CardTitle><div className="mt-2 flex items-center gap-2"><span className={`size-2 rounded-full ${task.enabled ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`}/><span className="text-xs text-muted-foreground">{task.enabled ? '运行中' : '已暂停'}</span></div></div>
                                        <Switch checked={task.enabled} onCheckedChange={enabled => toggleMutation.mutate({task, enabled})} disabled={toggleMutation.isPending} aria-label={task.enabled ? '暂停任务' : '启用任务'}/>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="rounded-lg border border-border bg-muted/30 p-3"><Clock className="mb-2 size-4 text-muted-foreground"/><p className="text-[11px] text-muted-foreground">执行间隔</p><p className="mt-0.5 text-sm font-semibold text-foreground">每 {task.intervalDays} 天</p></div>
                                        <div className="rounded-lg border border-border bg-muted/30 p-3"><Phone className="mb-2 size-4 text-muted-foreground"/><p className="text-[11px] text-muted-foreground">目标号码</p><p className="mt-0.5 truncate font-mono text-sm font-semibold text-foreground">{task.phoneNumber}</p></div>
                                    </div>
                                    <div className="rounded-lg border border-border p-3"><div className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground"><MessageSquare className="size-3.5"/>短信内容</div><p className="line-clamp-3 break-words text-sm leading-5 text-foreground">{task.content}</p></div>
                                    <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5">
                                        <div><p className="text-[11px] text-muted-foreground">上次执行</p><p className="mt-0.5 text-xs font-medium text-foreground">{task.lastRunAt ? new Date(task.lastRunAt).toLocaleString('zh-CN') : '尚未执行'}</p></div>
                                        {task.lastRunStatus && <span className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium ${success ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : failed ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>{success ? <CheckCircle2 className="size-3"/> : failed ? <XCircle className="size-3"/> : <Clock className="size-3"/>}{success ? '成功' : failed ? '失败' : '执行中'}</span>}
                                    </div>
                                    <div className="flex gap-2 border-t border-border pt-4">
                                        <Button size="sm" className="flex-1" variant="outline" disabled={triggerMutation.isPending} onClick={() => confirm('确定立即执行此任务？') && triggerMutation.mutate(task.id)}><Play className="mr-1.5 size-3.5"/>立即执行</Button>
                                        <Button size="sm" variant="outline" onClick={() => openEdit(task)}><Edit className="size-3.5"/></Button>
                                        <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" disabled={deleteMutation.isPending} onClick={() => confirm('确定删除此任务？') && deleteMutation.mutate(task.id)}><Trash2 className="size-3.5"/></Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            <Dialog open={dialogOpen} onOpenChange={open => open ? setDialogOpen(true) : closeDialog()}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader><DialogTitle>{editingTask ? '编辑任务' : '新建任务'}</DialogTitle><DialogDescription>设置执行周期、目标号码与短信内容。</DialogDescription></DialogHeader>
                    <div className="space-y-4 py-2">
                        <div><label className="mb-1.5 block text-xs font-medium text-foreground">任务名称 *</label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="例如：移动号码 90 天保号"/></div>
                        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"><div><p className="text-sm font-medium text-foreground">创建后启用</p><p className="text-xs text-muted-foreground">关闭后任务将保持暂停</p></div><Switch checked={form.enabled} onCheckedChange={enabled => setForm({...form, enabled})}/></div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div><label className="mb-1.5 block text-xs font-medium text-foreground">执行间隔 *</label><div className="relative"><Input type="number" min={1} value={form.intervalDays} onChange={e => setForm({...form, intervalDays: Number(e.target.value)})} className="pr-10"/><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">天</span></div></div>
                            <div><label className="mb-1.5 block text-xs font-medium text-foreground">目标号码 *</label><Input value={form.phoneNumber} onChange={e => setForm({...form, phoneNumber: e.target.value})} placeholder="例如：10086" className="font-mono"/></div>
                        </div>
                        <div><label className="mb-1.5 block text-xs font-medium text-foreground">短信内容 *</label><Textarea value={form.content} onChange={e => setForm({...form, content: e.target.value})} placeholder="例如：CXLL" rows={4}/><div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-muted-foreground"><Info className="mt-0.5 size-3 shrink-0"/>建议使用运营商支持的查询指令，避免 Emoji 等特殊字符。</div></div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={closeDialog}>取消</Button><Button onClick={submit} disabled={createMutation.isPending || updateMutation.isPending}>{createMutation.isPending || updateMutation.isPending ? '保存中…' : editingTask ? '保存修改' : '创建任务'}</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
