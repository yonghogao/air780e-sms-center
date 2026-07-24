# Air780E 串口短信中心

基于合宙 Air780E 系列 Cat.1 模块、LuatOS、Go 和 React 构建的自托管短信管理系统。模块负责蜂窝网络与短信收发，上位机通过 USB 串口统一完成短信存储、发送、通知和设备管理。

当前版本：`1.0.1`

> 本项目默认关闭模块自动数据连接，短信通知由运行上位机程序的 Linux 主机通过局域网发送，不依赖 Air780E 模块上网。

> 折腾笔记：[Air780E 串口短信中心部署记录](https://notes.tslmeta.com/original/3599)

## 功能特性

- 接收、存储、查询和删除短信
- 通过 Web 页面发送短信
- 来电事件记录与通知
- Air780EPM 双卡单待，支持在 Web 页面切换 SIM A / SIM B
- 短信记录显示对应 SIM 卡槽
- 查看串口连接、网络注册、运营商、信号和模块运行状态
- 飞行模式控制、模块重启和串口状态刷新
- 定时短信任务
- 钉钉、企业微信、飞书、Webhook 和邮件通知
- 通知模板支持短信内容、号码和 SIM 卡槽等变量
- SQLite 本地存储，无需单独部署数据库
- JWT 登录认证，可选 OIDC 单点登录
- 深色/浅色主题与响应式 Web 界面
- Docker 与 Linux 原生部署

## 支持型号

| 型号 | 支持情况 | 说明 |
| --- | --- | --- |
| Air780EPM | 推荐 | 支持双卡单待，可通过 Web 切换 A/B 卡槽 |
| Air780EHV | 支持 | 支持短信收发 |
| Air780EHM | 支持 | 支持短信收发 |
| Air780E | 支持 | 较早型号，可以使用，但不建议新购 |
| Air780EPV | 支持 | 较早型号，可以使用，但不建议新购 |

不同商家、批次和固件的 USB 串口名称可能不同，请以系统实际识别结果为准。双卡切换功能仅适用于带双卡槽并支持 LuatOS `mobile.simid()` 的设备。

## 系统结构

```text
SIM 卡
  │
Air780E 系列模块（LuatOS / main.lua）
  │ USB 虚拟串口，115200 baud
Linux 主机（Go 服务）
  ├─ SQLite 短信数据库
  ├─ React Web 管理界面
  ├─ 定时短信任务
  └─ 钉钉 / 企微 / 飞书 / Webhook / 邮件
```

## 界面预览

登录页：

![登录页](docs/images/web1.png)

首页：

![首页](docs/images/web2.png)

串口控制页：

![串口控制页](docs/images/web3.png)

计划任务页：

![计划任务页](docs/images/web4.png)

## 快速开始

### 1. 准备硬件

需要准备：

- 一块淘宝可购的 Air780E 系列 USB 短信模块（自带 USB 接口，插上即可，无需额外数据线或底板）
- 一张可正常接收短信的 SIM 卡；使用双卡功能时准备两张，且需要购置双卡SIM卡模块（淘宝：小蓝鲸物联科技）
- 一台带 USB 接口的 Linux 主机，例如软路由、N1 盒子、迷你主机或 Debian 虚拟机

将 SIM 卡插入模块后，直接用 USB 口接入电脑或主机即可。

### 2. 烧录 LuatOS 脚本

1. 安装并打开 [LuaTools](https://docs.openluat.com/air780epm/common/Luatools/)。
2. 选择与模块型号匹配且支持短信功能的 LuatOS 固件。
3. 将项目根目录的 `main.lua` 添加到项目。
4. 首次烧录选择“下载底层和脚本”，后续只修改 Lua 时可仅下载脚本。
5. 烧录后查看日志，确认模块正常启动并完成网络注册。

本项目不使用定位功能，也不依赖 `libgnss` 或 `protobuf`。如使用中国电信 SIM 卡，请选择支持电信短信和 VoLTE 的对应固件；固件能力以合宙官方说明为准。

刷固件示意：

![选择固件](docs/images/lua1.jpg)

![添加脚本](docs/images/lua2.jpg)

![下载底层和脚本](docs/images/lua3.jpg)

### 3. 确认 Linux 串口

把 USB 模块插入 Linux 主机后执行：

```bash
ls -l /dev/ttyUSB* /dev/ttyACM* 2>/dev/null
dmesg | tail -n 30
```

默认 Lua 脚本使用 `uart.VUART_0`，波特率为 `115200`。如果使用物理 UART，请修改 `main.lua` 中的 `UART_ID`，并保证上下位机配置一致。

普通用户访问串口时，通常需要加入 `dialout` 用户组：

```bash
sudo usermod -aG dialout "$USER"
```

重新登录后生效。

## Docker 部署

Docker 会从源码构建前端和 Go 服务，首次构建需要能够访问 npm 与 Go 依赖源。

```bash
git clone https://github.com/yonghogao/air780e-sms-center.git air780e-sms-center
cd air780e-sms-center

cp config.example.yaml config.yaml
mkdir -p data logs
```

生成 JWT Secret，并写入 `config.yaml` 的 `App.JWT.Secret`：

```bash
openssl rand -base64 32
```

根据实际设备修改 `config.yaml`：

```yaml
App:
  Serial:
    Port: "/dev/ttyUSB0"
```

然后在 `docker-compose.yml` 中取消串口映射注释，并改成实际路径：

```yaml
devices:
  - /dev/ttyUSB0:/dev/ttyUSB0
```

启动：

```bash
docker compose up -d --build
docker compose logs -f
```

浏览器访问：

```text
http://服务器IP:8080
```

更新版本：

```bash
git pull
docker compose up -d --build
```

## Linux 原生部署

原生部署不需要在目标 Linux 主机安装 Go 或 Node.js，只需上传已经编译好的单文件二进制、`config.yaml`，并准备 `data` 和 `logs` 目录。

### 从源码构建

构建环境需要 Go 1.25、Node.js 22 和 Yarn：

```bash
cd web
yarn install --frozen-lockfile
yarn build

cd ..
mkdir -p bin
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
  go build -ldflags="-s -w -X github.com/dushixiang/uart_sms_forwarder/internal/version.Version=1.0.1" \
  -o bin/uart_sms_forwarder-linux-amd64 ./cmd/serv
```

ARM64 主机将 `GOARCH=amd64` 改为 `GOARCH=arm64`。

### 安装 systemd 服务

以下示例使用独立用户 `sms`：

```bash
sudo useradd --system --create-home --groups dialout sms 2>/dev/null || true
sudo mkdir -p /opt/uart_sms_forwarder/data /opt/uart_sms_forwarder/logs
sudo cp bin/uart_sms_forwarder-linux-amd64 /opt/uart_sms_forwarder/uart_sms_forwarder
sudo cp config.example.yaml /opt/uart_sms_forwarder/config.yaml
sudo chmod +x /opt/uart_sms_forwarder/uart_sms_forwarder
sudo chown -R sms:sms /opt/uart_sms_forwarder
```

设置 JWT Secret、管理员密码哈希和串口路径后，创建服务：

```bash
sudo tee /etc/systemd/system/uart-sms-forwarder.service >/dev/null <<'EOF'
[Unit]
Description=Air780E 串口短信中心
After=network.target

[Service]
Type=simple
User=sms
Group=sms
WorkingDirectory=/opt/uart_sms_forwarder
ExecStart=/opt/uart_sms_forwarder/uart_sms_forwarder
Restart=always
RestartSec=5
Environment=TZ=Asia/Shanghai

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now uart-sms-forwarder
sudo systemctl status uart-sms-forwarder
```

查看运行日志：

```bash
journalctl -u uart-sms-forwarder -f
```

## 初始账号与安全配置

默认登录信息：

```text
用户名：admin
密码：admin
```

默认凭据仅用于内网首次登录。部署完成后，请立即：

1. 为 `App.JWT.Secret` 设置随机值。
2. 在 `App.Users` 中替换管理员密码的 Bcrypt 哈希。
3. 重启服务使配置生效。
4. 不要把包含真实 Secret、密码或隐私短信的 `config.yaml`、数据库和日志提交到仓库。
5. 如需公网访问，请使用 HTTPS 反向代理、访问控制或 VPN。

可使用 Docker 生成新密码的 Bcrypt 哈希：

```bash
docker run --rm httpd:2.4-alpine htpasswd -nbBC 12 "" '你的新密码' | tr -d ':\n'
```

## 配置说明

完整配置参考 [`config.example.yaml`](config.example.yaml)，主要配置项包括：

- `database.sqlite.path`：SQLite 数据库路径
- `log.level`、`log.filename`：日志级别和文件
- `server.addr`：Web 服务监听地址
- `App.JWT`：登录令牌密钥与有效期
- `App.Users`：用户名与 Bcrypt 密码哈希
- `App.OIDC`：可选 OIDC 登录
- `App.Serial.Port`：串口路径，留空时自动检测

通知渠道和定时短信任务可在 Web 管理界面中配置。

## 数据与升级

需要持久化和备份的内容：

```text
config.yaml
data/
logs/（可选）
```

升级前建议停止服务并备份 `config.yaml` 与 `data/app.db`。替换二进制或重新构建 Docker 镜像不会主动删除短信数据库。

## 常见问题

### 切换 SIM 后手机号为空

这是正常现象。部分 SIM 卡没有在卡内写入本机号码，`mobile.number()` 可能返回空值。切卡后系统会清除旧卡号码，避免把上一张 SIM 的号码错误显示给当前卡。

### 模块会消耗流量发送通知吗

不会。`main.lua` 使用 `mobile.setAuto(0)` 关闭自动数据连接。钉钉、企微、飞书、Webhook 和邮件通知均由 Linux 上位机发送。

### 收不到短信

请依次确认 SIM 卡状态、天线、网络注册、固件短信能力、串口路径、串口权限和服务日志。中国电信卡还需要使用支持电信短信与 VoLTE 的固件。

### Docker 无法访问串口

确认 `docker-compose.yml` 已映射正确设备路径，并检查宿主机权限。排查时可临时启用 `privileged: true`，确认问题后建议恢复为最小设备权限。

## 技术栈

- 模块端：LuatOS / Lua
- 后端：Go、Echo、GORM、SQLite
- 前端：React、TypeScript、Vite、Tailwind CSS、TanStack Query
- 部署：Docker Compose 或 systemd

## 项目结构

```text
.
├── main.lua                 # Air780E 模块端脚本
├── cmd/serv                 # Go 服务入口
├── internal                 # 后端业务、接口和串口处理
├── config                   # 配置加载
├── web                      # React Web 前端
├── config.example.yaml      # 配置模板
├── docker-compose.yml       # Docker Compose 配置
├── Dockerfile.local         # 多阶段构建文件
├── Makefile                 # 构建命令
└── scripts                  # 维护与部署脚本
```

## 相关文章

- [Air780E 串口短信中心 — 折腾笔记](https://notes.tslmeta.com/original/3599)：硬件选购、刷固件、部署与踩坑记录

## 致谢与说明

本项目基于 [dushixiang/uart_sms_forwarder](https://github.com/dushixiang/uart_sms_forwarder) 进行二次开发，并保留原项目 Go Module 路径。主要扩展包括 Air780EPM 双卡单待、SIM 记录、模块控制、新版 Web 管理界面和部署工具。