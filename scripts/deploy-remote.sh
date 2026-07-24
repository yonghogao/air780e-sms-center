#!/usr/bin/env bash
# 一键部署到远程 Debian（需已装 Docker）
# 用法:
#   ./scripts/deploy-remote.sh user@192.168.x.x
#   ./scripts/deploy-remote.sh user@192.168.x.x /opt/uart_sms_forwarder

set -euo pipefail

REMOTE="${1:-}"
REMOTE_DIR="${2:-/opt/uart_sms_forwarder}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "$REMOTE" ]]; then
  echo "用法: $0 user@host [远程目录]"
  exit 1
fi

echo "==> 同步代码到 ${REMOTE}:${REMOTE_DIR}"
ssh "$REMOTE" "mkdir -p '$REMOTE_DIR'"
rsync -az --delete \
  --exclude '.git' \
  --exclude 'web/node_modules' \
  --exclude 'bin' \
  --exclude 'data' \
  --exclude 'logs' \
  --exclude '.DS_Store' \
  "$ROOT/" "$REMOTE:$REMOTE_DIR/"

echo "==> 准备配置与目录"
ssh "$REMOTE" "cd '$REMOTE_DIR' && \
  mkdir -p data logs && \
  if [ ! -f config.yaml ]; then cp config.example.yaml config.yaml; fi"

echo "==> Docker 构建并启动"
ssh "$REMOTE" "cd '$REMOTE_DIR' && \
  (command -v docker >/dev/null || (curl -fsSL https://get.docker.com | sh)) && \
  docker compose up -d --build"

echo "==> 完成。浏览器访问: http://$(echo "$REMOTE" | sed 's/.*@//'):8080"
echo "    默认账号: admin / admin"
