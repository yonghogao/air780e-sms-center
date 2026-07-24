import { type ReactNode, useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Braces,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Globe2,
  Link,
  Loader2,
  Mail,
  MessageSquare,
  Save,
  Send,
  TestTube2,
} from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  getNotificationChannels,
  type NotificationChannel,
  saveNotificationChannels,
  testNotificationChannel,
} from '@/api/property.ts';

interface FormValues {
  dingtalkEnabled: boolean;
  dingtalkSecretKey: string;
  dingtalkSignSecret: string;
  wecomEnabled: boolean;
  wecomSecretKey: string;
  feishuEnabled: boolean;
  feishuSecretKey: string;
  feishuSignSecret: string;
  webhookEnabled: boolean;
  webhookUrl: string;
  webhookMethod: string;
  webhookContentType: string;
  webhookHeaders: string;
  webhookBody: string;
  emailEnabled: boolean;
  emailSmtpHost: string;
  emailSmtpPort: string;
  emailUsername: string;
  emailPassword: string;
  emailFrom: string;
  emailTo: string;
  emailSubject: string;
  telegramEnabled: boolean;
  telegramApiToken: string;
  telegramUserid: string;
  telegramProxyEnabled: boolean;
  telegramProxyUrl: string;
  telegramProxyUsername: string;
  telegramProxyPassword: string;
}

type UpdateField = <K extends keyof FormValues>(field: K, value: FormValues[K]) => void;
type ChannelType = 'dingtalk' | 'wecom' | 'feishu' | 'webhook' | 'email' | 'telegram';

const defaultWebhookBody =
  '{"from": "{{from}}", "content": "{{content}}", "timestamp": "{{timestamp}}", "sim_id": "{{sim_id}}"}';

const initialValues: FormValues = {
  dingtalkEnabled: false,
  dingtalkSecretKey: '',
  dingtalkSignSecret: '',
  wecomEnabled: false,
  wecomSecretKey: '',
  feishuEnabled: false,
  feishuSecretKey: '',
  feishuSignSecret: '',
  webhookEnabled: false,
  webhookUrl: '',
  webhookMethod: 'POST',
  webhookContentType: 'application/json; charset=utf-8',
  webhookHeaders: '',
  webhookBody: defaultWebhookBody,
  emailEnabled: false,
  emailSmtpHost: '',
  emailSmtpPort: '587',
  emailUsername: '',
  emailPassword: '',
  emailFrom: '',
  emailTo: '',
  emailSubject: '收到新短信 - {{from}}',
  telegramEnabled: false,
  telegramApiToken: '',
  telegramUserid: '',
  telegramProxyEnabled: false,
  telegramProxyUrl: '',
  telegramProxyUsername: '',
  telegramProxyPassword: '',
};

const fieldClass =
  'border-border/70 bg-background font-mono text-sm shadow-none focus-visible:ring-primary/20';
const labelClass = 'mb-2 block text-sm font-medium text-foreground';
const helpClass = 'mt-2 text-xs leading-relaxed text-muted-foreground';

function Field({
  label,
  required,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label className={labelClass}>
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </label>
      {children}
      {help && <div className={helpClass}>{help}</div>}
    </div>
  );
}

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${fieldClass} pr-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
        aria-label={visible ? '隐藏内容' : '显示内容'}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function JsonEditor({
  value,
  onChange,
  rows,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  rows: number;
  placeholder: string;
}) {
  let error = '';
  if (value.trim()) {
    try {
      JSON.parse(value);
    } catch {
      error = 'JSON 格式无效，请检查括号、引号或逗号';
    }
  }

  return (
    <>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        placeholder={placeholder}
        spellCheck={false}
        className={`${fieldClass} resize-y text-xs leading-5 ${error ? 'border-destructive focus-visible:ring-destructive/20' : ''}`}
      />
      <div className={`mt-2 flex items-center gap-1.5 text-xs ${error ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}`}>
        {error ? <Braces className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
        {error || 'JSON 格式有效'}
      </div>
    </>
  );
}

function ChannelCard({
  id,
  name,
  description,
  icon,
  enabled,
  onEnabledChange,
  onTest,
  testing,
  accent,
  badge,
  children,
}: {
  id: ChannelType;
  name: string;
  description: ReactNode;
  icon: ReactNode;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onTest: () => void;
  testing: boolean;
  accent: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      id={id}
      className={`scroll-mt-28 overflow-hidden border-border/70 bg-card shadow-sm transition-all ${enabled ? 'ring-1 ring-primary/10' : ''}`}
    >
      <div className={`h-1 w-full ${enabled ? accent : 'bg-muted'}`} />
      <div className="flex flex-col gap-4 border-b border-border/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${enabled ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold tracking-tight text-foreground">{name}</h2>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${enabled ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                {enabled ? '运行中' : '未启用'}
              </span>
              {badge}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">{description}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
          <Button variant="outline" size="sm" disabled={!enabled || testing} onClick={onTest}>
            {testing ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <TestTube2 className="mr-2 h-3.5 w-3.5" />}
            {testing ? '测试中' : '发送测试'}
          </Button>
          <Switch
            checked={enabled}
            onCheckedChange={onEnabledChange}
            aria-label={`${enabled ? '停用' : '启用'}${name}`}
            className="data-[state=checked]:bg-emerald-500"
          />
        </div>
      </div>
      {enabled && <CardContent className="grid gap-5 p-5 sm:p-6">{children}</CardContent>}
    </Card>
  );
}

function TemplateHelp() {
  const variables = [
    ['{{from}}', '短信发送方手机号'],
    ['{{content}}', '短信内容'],
    ['{{timestamp}}', '接收时间（2006-01-02 15:04:05）'],
    ['{{sim_id}}', '接收短信的 SIM 卡标识'],
  ];
  return (
    <div className="rounded-xl border border-blue-200/70 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-blue-900 dark:text-blue-200">
        <Braces className="h-4 w-4" />
        模板变量
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {variables.map(([variable, description]) => (
          <div key={variable} className="flex items-center gap-2 text-xs text-blue-800 dark:text-blue-300">
            <code className="rounded border border-blue-200 bg-white px-1.5 py-0.5 dark:border-blue-800 dark:bg-blue-950">{variable}</code>
            <span>{description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function NotificationChannels() {
  const queryClient = useQueryClient();
  const [formValues, setFormValues] = useState<FormValues>(initialValues);
  const { data: channels = [], isLoading } = useQuery({
    queryKey: ['notificationChannels'],
    queryFn: getNotificationChannels,
  });

  const saveMutation = useMutation({
    mutationFn: saveNotificationChannels,
    onSuccess: () => {
      toast.success('保存成功');
      queryClient.invalidateQueries({ queryKey: ['notificationChannels'] });
    },
    onError: (error: unknown) => {
      console.error('保存失败:', error);
      toast.error('保存失败');
    },
  });

  const testMutation = useMutation({
    mutationFn: testNotificationChannel,
    onSuccess: () => toast.success('测试通知已发送，请检查对应渠道'),
    onError: (error: unknown) => {
      console.error('测试失败:', error);
      toast.error('测试失败，请检查配置');
    },
  });

  useEffect(() => {
    if (!channels.length) return;
    const syncTimer = window.setTimeout(() => {
      setFormValues((current) => {
        const next = { ...current };
        channels.forEach((channel) => {
          const config = channel.config ?? {};
          if (channel.type === 'dingtalk') {
            next.dingtalkEnabled = channel.enabled;
            next.dingtalkSecretKey = (config.secretKey as string) || '';
            next.dingtalkSignSecret = (config.signSecret as string) || '';
          } else if (channel.type === 'wecom') {
            next.wecomEnabled = channel.enabled;
            next.wecomSecretKey = (config.secretKey as string) || '';
          } else if (channel.type === 'feishu') {
            next.feishuEnabled = channel.enabled;
            next.feishuSecretKey = (config.secretKey as string) || '';
            next.feishuSignSecret = (config.signSecret as string) || '';
          } else if (channel.type === 'webhook') {
            next.webhookEnabled = channel.enabled;
            next.webhookUrl = (config.url as string) || '';
            next.webhookMethod = (config.method as string) || 'POST';
            next.webhookContentType = (config.contentType as string) || 'application/json; charset=utf-8';
            next.webhookBody = (config.body as string) || defaultWebhookBody;
            next.webhookHeaders = JSON.stringify(config.headers || {}, null, 2);
          } else if (channel.type === 'email') {
            next.emailEnabled = channel.enabled;
            next.emailSmtpHost = (config.smtpHost as string) || '';
            next.emailSmtpPort = (config.smtpPort as string) || '587';
            next.emailUsername = (config.username as string) || '';
            next.emailPassword = (config.password as string) || '';
            next.emailFrom = (config.from as string) || '';
            next.emailTo = (config.to as string) || '';
            next.emailSubject = (config.subject as string) || '收到新短信 - {{from}}';
          } else if (channel.type === 'telegram') {
            next.telegramEnabled = channel.enabled;
            next.telegramApiToken = (config.apiToken as string) || '';
            next.telegramUserid = (config.userid as string) || '';
            next.telegramProxyEnabled = (config.proxyEnabled as boolean) || false;
            next.telegramProxyUrl = (config.proxyUrl as string) || '';
            next.telegramProxyUsername = (config.proxyUsername as string) || '';
            next.telegramProxyPassword = (config.proxyPassword as string) || '';
          }
        });
        return next;
      });
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, [channels]);

  const updateField: UpdateField = (field, value) => {
    setFormValues((current) => ({ ...current, [field]: value }));
  };

  const handleSave = () => {
    const nextChannels: NotificationChannel[] = [];
    if (formValues.dingtalkEnabled || formValues.dingtalkSecretKey) {
      nextChannels.push({
        type: 'dingtalk',
        enabled: formValues.dingtalkEnabled,
        config: { secretKey: formValues.dingtalkSecretKey, signSecret: formValues.dingtalkSignSecret },
      });
    }
    if (formValues.wecomEnabled || formValues.wecomSecretKey) {
      nextChannels.push({
        type: 'wecom',
        enabled: formValues.wecomEnabled,
        config: { secretKey: formValues.wecomSecretKey },
      });
    }
    if (formValues.feishuEnabled || formValues.feishuSecretKey) {
      nextChannels.push({
        type: 'feishu',
        enabled: formValues.feishuEnabled,
        config: { secretKey: formValues.feishuSecretKey, signSecret: formValues.feishuSignSecret },
      });
    }
    if (formValues.webhookEnabled || formValues.webhookUrl) {
      let headers: Record<string, unknown> = {};
      try {
        if (formValues.webhookHeaders.trim()) headers = JSON.parse(formValues.webhookHeaders);
      } catch {
        toast.error('Webhook Headers JSON 格式错误');
        return;
      }
      if (formValues.webhookBody.trim()) {
        try {
          JSON.parse(formValues.webhookBody);
        } catch {
          toast.error('Webhook 请求体 JSON 格式错误');
          return;
        }
      }
      nextChannels.push({
        type: 'webhook',
        enabled: formValues.webhookEnabled,
        config: {
          url: formValues.webhookUrl,
          method: formValues.webhookMethod,
          contentType: formValues.webhookContentType,
          body: formValues.webhookBody,
          headers: Object.keys(headers).length ? headers : undefined,
        },
      });
    }
    if (formValues.emailEnabled || formValues.emailSmtpHost) {
      nextChannels.push({
        type: 'email',
        enabled: formValues.emailEnabled,
        config: {
          smtpHost: formValues.emailSmtpHost,
          smtpPort: formValues.emailSmtpPort,
          username: formValues.emailUsername,
          password: formValues.emailPassword,
          from: formValues.emailFrom,
          to: formValues.emailTo,
          subject: formValues.emailSubject,
        },
      });
    }
    if (formValues.telegramEnabled || formValues.telegramApiToken) {
      if (formValues.telegramProxyEnabled && !formValues.telegramProxyUrl) {
        toast.error('已启用 HTTP 代理，但未填写代理地址');
        return;
      }
      nextChannels.push({
        type: 'telegram',
        enabled: formValues.telegramEnabled,
        config: {
          apiToken: formValues.telegramApiToken,
          userid: formValues.telegramUserid,
          proxyEnabled: formValues.telegramProxyEnabled,
          proxyUrl: formValues.telegramProxyUrl,
          proxyUsername: formValues.telegramProxyUsername,
          proxyPassword: formValues.telegramProxyPassword,
        },
      });
    }
    saveMutation.mutate(nextChannels);
  };

  const test = (type: ChannelType) => testMutation.mutate(type);
  const testing = testMutation.isPending;
  const activeCount = [
    formValues.dingtalkEnabled,
    formValues.wecomEnabled,
    formValues.feishuEnabled,
    formValues.webhookEnabled,
    formValues.emailEnabled,
    formValues.telegramEnabled,
  ].filter(Boolean).length;

  const navigation = [
    { id: 'dingtalk', label: '钉钉', icon: Bell, enabled: formValues.dingtalkEnabled },
    { id: 'wecom', label: '企业微信', icon: MessageSquare, enabled: formValues.wecomEnabled },
    { id: 'feishu', label: '飞书', icon: Send, enabled: formValues.feishuEnabled },
    { id: 'webhook', label: 'Webhook', icon: Link, enabled: formValues.webhookEnabled },
    { id: 'email', label: '邮件', icon: Mail, enabled: formValues.emailEnabled },
    { id: 'telegram', label: 'Telegram', icon: Bot, enabled: formValues.telegramEnabled },
  ] as const;

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">正在加载通知渠道…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="sticky top-0 z-20 -mx-4 border-b border-border/70 bg-background/90 px-4 py-4 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Send className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground">通知渠道</h1>
                <p className="text-sm text-muted-foreground">集中管理短信与设备事件的外部投递</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:block">{activeCount} / 6 个渠道运行中</span>
            <Button onClick={handleSave} disabled={saveMutation.isPending} className="min-w-32 shadow-sm">
              {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {saveMutation.isPending ? '保存中…' : '保存全部'}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside>
          <nav className="sticky top-28 rounded-xl border border-border/70 bg-card p-2 shadow-sm">
            <div className="px-3 pb-2 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">渠道目录</div>
            {navigation.map(({ id, label, icon: Icon, enabled }) => (
              <a
                key={id}
                href={`#${id}`}
                className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                <span className={`h-2 w-2 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-border'}`} />
                <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-5">
          <ChannelCard
            id="dingtalk"
            name="钉钉"
            description={<a className="hover:text-primary hover:underline" href="https://open.dingtalk.com/document/robots/custom-robot-access" target="_blank" rel="noreferrer">自定义机器人接入文档</a>}
            icon={<Bell className="h-5 w-5" />}
            enabled={formValues.dingtalkEnabled}
            onEnabledChange={(value) => updateField('dingtalkEnabled', value)}
            onTest={() => test('dingtalk')}
            testing={testing}
            accent="bg-blue-500"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="访问令牌 (Access Token)" required>
                <SecretInput value={formValues.dingtalkSecretKey} onChange={(value) => updateField('dingtalkSecretKey', value)} placeholder="钉钉机器人的 access_token" />
              </Field>
              <Field label="加签密钥" help="可选；启用加签时填写 SEC 开头的密钥">
                <SecretInput value={formValues.dingtalkSignSecret} onChange={(value) => updateField('dingtalkSignSecret', value)} placeholder="SEC..." />
              </Field>
            </div>
          </ChannelCard>

          <ChannelCard
            id="wecom"
            name="企业微信"
            description={<a className="hover:text-primary hover:underline" href="https://work.weixin.qq.com/api/doc/90000/90136/91770" target="_blank" rel="noreferrer">群机器人配置说明</a>}
            icon={<MessageSquare className="h-5 w-5" />}
            enabled={formValues.wecomEnabled}
            onEnabledChange={(value) => updateField('wecomEnabled', value)}
            onTest={() => test('wecom')}
            testing={testing}
            accent="bg-emerald-500"
          >
            <Field label="Webhook Key" required>
              <SecretInput value={formValues.wecomSecretKey} onChange={(value) => updateField('wecomSecretKey', value)} placeholder="企业微信群机器人的 Webhook Key" />
            </Field>
          </ChannelCard>

          <ChannelCard
            id="feishu"
            name="飞书"
            description={<a className="hover:text-primary hover:underline" href="https://www.feishu.cn/hc/zh-CN/articles/360024984973" target="_blank" rel="noreferrer">群机器人使用说明</a>}
            icon={<Send className="h-5 w-5" />}
            enabled={formValues.feishuEnabled}
            onEnabledChange={(value) => updateField('feishuEnabled', value)}
            onTest={() => test('feishu')}
            testing={testing}
            accent="bg-violet-500"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Webhook Token" required>
                <SecretInput value={formValues.feishuSecretKey} onChange={(value) => updateField('feishuSecretKey', value)} placeholder="飞书机器人的 Webhook Token" />
              </Field>
              <Field label="签名密钥" help="可选；仅在机器人启用签名校验时填写">
                <SecretInput value={formValues.feishuSignSecret} onChange={(value) => updateField('feishuSignSecret', value)} placeholder="签名校验密钥" />
              </Field>
            </div>
          </ChannelCard>

          <ChannelCard
            id="webhook"
            name="自定义 Webhook"
            description="向自定义 HTTP 端点投递结构化消息"
            icon={<Link className="h-5 w-5" />}
            enabled={formValues.webhookEnabled}
            onEnabledChange={(value) => updateField('webhookEnabled', value)}
            onTest={() => test('webhook')}
            testing={testing}
            accent="bg-orange-500"
          >
            <div className="grid gap-5 md:grid-cols-[1fr_160px]">
              <Field label="Webhook URL" required>
                <Input value={formValues.webhookUrl} onChange={(event) => updateField('webhookUrl', event.target.value)} placeholder="https://your-server.com/webhook" className={fieldClass} />
              </Field>
              <Field label="HTTP 方法">
                <Select value={formValues.webhookMethod} onValueChange={(value) => updateField('webhookMethod', value)}>
                  <SelectTrigger className={fieldClass}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Content-Type" required>
              <Input value={formValues.webhookContentType} onChange={(event) => updateField('webhookContentType', event.target.value)} placeholder="application/json; charset=utf-8" className={fieldClass} />
            </Field>
            <div className="grid gap-5 xl:grid-cols-2">
              <Field label="请求体模板 (JSON)" required help="保存前会校验 JSON；模板变量会在发送时替换。">
                <JsonEditor value={formValues.webhookBody} onChange={(value) => updateField('webhookBody', value)} rows={9} placeholder={defaultWebhookBody} />
              </Field>
              <Field label="自定义请求头 (JSON)" help='可选，必须为 JSON 对象，例如 {"Authorization": "Bearer token"}'>
                <JsonEditor value={formValues.webhookHeaders} onChange={(value) => updateField('webhookHeaders', value)} rows={9} placeholder='{"Authorization": "Bearer token"}' />
              </Field>
            </div>
            <TemplateHelp />
          </ChannelCard>

          <ChannelCard
            id="email"
            name="邮件"
            description="通过 SMTP 向一个或多个收件人发送通知"
            icon={<Mail className="h-5 w-5" />}
            enabled={formValues.emailEnabled}
            onEnabledChange={(value) => updateField('emailEnabled', value)}
            onTest={() => test('email')}
            testing={testing}
            accent="bg-indigo-500"
          >
            <div className="grid gap-5 md:grid-cols-[1fr_160px]">
              <Field label="SMTP 服务器" required>
                <Input value={formValues.emailSmtpHost} onChange={(event) => updateField('emailSmtpHost', event.target.value)} placeholder="smtp.example.com" className={fieldClass} />
              </Field>
              <Field label="SMTP 端口" required>
                <Input value={formValues.emailSmtpPort} onChange={(event) => updateField('emailSmtpPort', event.target.value)} placeholder="587" className={fieldClass} />
              </Field>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="用户名" required>
                <Input value={formValues.emailUsername} onChange={(event) => updateField('emailUsername', event.target.value)} placeholder="your-email@example.com" className={fieldClass} />
              </Field>
              <Field label="密码 / 授权码" required help="QQ、163 等服务通常需要使用授权码。">
                <SecretInput value={formValues.emailPassword} onChange={(value) => updateField('emailPassword', value)} placeholder="SMTP 密码或授权码" />
              </Field>
              <Field label="发件人地址" required>
                <Input value={formValues.emailFrom} onChange={(event) => updateField('emailFrom', event.target.value)} placeholder="sender@example.com" className={fieldClass} />
              </Field>
              <Field label="收件人地址" required help="多个收件人请使用逗号分隔。">
                <Input value={formValues.emailTo} onChange={(event) => updateField('emailTo', event.target.value)} placeholder="receiver@example.com" className={fieldClass} />
              </Field>
            </div>
            <Field label="邮件主题模板" required>
              <Input value={formValues.emailSubject} onChange={(event) => updateField('emailSubject', event.target.value)} placeholder="收到新短信 - {{from}}" className={fieldClass} />
            </Field>
            <TemplateHelp />
            <div className="rounded-xl border border-border/70 bg-muted/40 p-4 text-xs leading-6 text-muted-foreground">
              常用配置：QQ <b>smtp.qq.com:587</b> · 163 <b>smtp.163.com:465</b> · Gmail <b>smtp.gmail.com:587</b> · Outlook <b>smtp-mail.outlook.com:587</b>
            </div>
          </ChannelCard>

          <ChannelCard
            id="telegram"
            name="Telegram"
            description={<a className="hover:text-primary hover:underline" href="https://core.telegram.org/bots/api" target="_blank" rel="noreferrer">Bot API 接入文档</a>}
            icon={<Bot className="h-5 w-5" />}
            enabled={formValues.telegramEnabled}
            onEnabledChange={(value) => updateField('telegramEnabled', value)}
            onTest={() => test('telegram')}
            testing={testing}
            accent="bg-sky-500"
            badge={formValues.telegramProxyEnabled ? <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400">HTTP 代理</span> : null}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Bot API Token" required help="通过 @BotFather 创建机器人并获取。">
                <SecretInput value={formValues.telegramApiToken} onChange={(value) => updateField('telegramApiToken', value)} placeholder="123456:ABC..." />
              </Field>
              <Field label="用户 ID" required help="可通过 @userinfobot 获取。">
                <Input value={formValues.telegramUserid} onChange={(event) => updateField('telegramUserid', event.target.value)} placeholder="Telegram user ID" className={fieldClass} />
              </Field>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/30 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-background p-2 text-muted-foreground"><Globe2 className="h-4 w-4" /></div>
                  <div>
                    <div className="text-sm font-medium">HTTP 代理</div>
                    <div className="text-xs text-muted-foreground">网络受限时通过代理连接 Telegram</div>
                  </div>
                </div>
                <Switch checked={formValues.telegramProxyEnabled} onCheckedChange={(value) => updateField('telegramProxyEnabled', value)} aria-label="启用 Telegram HTTP 代理" />
              </div>
              {formValues.telegramProxyEnabled && (
                <div className="mt-5 grid gap-5 border-t border-border/60 pt-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Field label="HTTP 代理地址" required>
                      <Input value={formValues.telegramProxyUrl} onChange={(event) => updateField('telegramProxyUrl', event.target.value)} placeholder="http://127.0.0.1:7890" className={fieldClass} />
                    </Field>
                  </div>
                  <Field label="代理用户名">
                    <Input value={formValues.telegramProxyUsername} onChange={(event) => updateField('telegramProxyUsername', event.target.value)} placeholder="可选" className={fieldClass} />
                  </Field>
                  <Field label="代理密码">
                    <SecretInput value={formValues.telegramProxyPassword} onChange={(value) => updateField('telegramProxyPassword', value)} placeholder="可选" />
                  </Field>
                </div>
              )}
            </div>
          </ChannelCard>
        </main>
      </div>
    </div>
  );
}
