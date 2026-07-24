#!/usr/bin/env python3
"""Deploy a prebuilt Linux binary as the Air780E SMS Center systemd service."""
import argparse
import getpass
import os
import re
import secrets
import shlex
import sys
import tempfile
import time
from pathlib import Path

import pexpect

PROJECT_ROOT = Path(__file__).resolve().parents[1]


def parse_args():
    parser = argparse.ArgumentParser(
        description="部署 Air780E 串口短信中心二进制和 systemd 服务"
    )
    parser.add_argument(
        "--host",
        default=os.getenv("AIR780E_DEPLOY_HOST"),
        help="目标主机名或 IP（环境变量 AIR780E_DEPLOY_HOST）",
    )
    parser.add_argument(
        "--user",
        default=os.getenv("AIR780E_DEPLOY_USER", "sms"),
        help="SSH 及服务运行用户（默认 sms，环境变量 AIR780E_DEPLOY_USER）",
    )
    parser.add_argument(
        "--binary",
        type=Path,
        default=Path(
            os.getenv(
                "AIR780E_DEPLOY_BINARY",
                PROJECT_ROOT / "bin/uart_sms_forwarder-linux-amd64",
            )
        ),
        help="本地预编译二进制（环境变量 AIR780E_DEPLOY_BINARY）",
    )
    parser.add_argument(
        "--config",
        type=Path,
        default=Path(
            os.getenv("AIR780E_DEPLOY_CONFIG", PROJECT_ROOT / "config.example.yaml")
        ),
        help="首次部署使用的配置模板（默认 config.example.yaml，环境变量 AIR780E_DEPLOY_CONFIG）",
    )
    parser.add_argument(
        "--app-dir",
        default=os.getenv("AIR780E_DEPLOY_APP_DIR", "/opt/uart_sms_forwarder"),
        help="远端安装目录（环境变量 AIR780E_DEPLOY_APP_DIR）",
    )
    args = parser.parse_args()
    if not args.host:
        parser.error("请通过 --host 或 AIR780E_DEPLOY_HOST 指定目标主机")
    if not re.fullmatch(r"[a-z_][a-z0-9_-]*", args.user):
        parser.error("--user 必须是有效的 Linux 用户名")
    if "\n" in args.app_dir or not args.app_dir.startswith("/"):
        parser.error("--app-dir 必须是不含换行符的绝对路径")
    if not args.binary.is_file():
        parser.error(f"二进制不存在：{args.binary}")
    if not args.config.is_file():
        parser.error(f"配置文件不存在：{args.config}")
    return args


def read_passwords():
    ssh_password = os.getenv("AIR780E_SSH_PASSWORD")
    if ssh_password is None:
        ssh_password = getpass.getpass("SSH 密码: ")

    root_password = os.getenv("AIR780E_ROOT_PASSWORD")
    if root_password is None:
        root_password = getpass.getpass("root 密码（直接回车则与 SSH 密码相同）: ")
        if not root_password:
            root_password = ssh_password
    return ssh_password, root_password


def prepare_config(config_path):
    """为首次部署生成临时配置，不在源码目录保存真实 JWT Secret。"""
    content = config_path.read_text(encoding="utf-8")
    if 'Secret: ""' in content:
        content = content.replace(
            'Secret: ""', f'Secret: "{secrets.token_urlsafe(48)}"', 1
        )
    temp = tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", suffix=".yaml", delete=False
    )
    try:
        temp.write(content)
        return Path(temp.name)
    finally:
        temp.close()


def scp(local, remote, destination, password):
    child = pexpect.spawn(
        "scp",
        [
            "-o",
            "StrictHostKeyChecking=accept-new",
            "-o",
            "PreferredAuthentications=password",
            "-o",
            "PubkeyAuthentication=no",
            str(local),
            f"{destination}:{remote}",
        ],
        timeout=300,
        encoding="utf-8",
    )
    child.logfile_read = sys.stdout
    child.expect(["password:", "Password:"])
    child.sendline(password)
    child.expect(pexpect.EOF)
    child.close()
    if child.exitstatus != 0:
        raise RuntimeError(f"scp failed: {local}")


def root_session(destination, ssh_password, root_password, timeout=300):
    child = pexpect.spawn(
        "ssh",
        [
            "-tt",
            "-o",
            "StrictHostKeyChecking=accept-new",
            "-o",
            "PreferredAuthentications=password",
            "-o",
            "PubkeyAuthentication=no",
            destination,
        ],
        timeout=timeout,
        encoding="utf-8",
        maxread=200000,
    )
    child.logfile_read = sys.stdout
    child.expect(["password:", "Password:"])
    child.sendline(ssh_password)
    child.expect(r"(?m)\$\s*$")
    child.sendline("su -")
    child.expect(["Password:", "password:"])
    child.sendline(root_password)
    child.expect(r"(?m)#\s*$")
    return child


def run(child, cmd, wait=120):
    marker = "___RC___"
    child.sendline(cmd + f"; echo {marker}$?")
    child.expect(marker + r"(\d+)", timeout=wait)
    rc = int(child.match.group(1))
    child.expect(r"(?m)#\s*$", timeout=30)
    if rc != 0:
        raise RuntimeError(f"remote failed rc={rc}: {cmd[:120]}")


def main():
    args = parse_args()
    ssh_password, root_password = read_passwords()
    destination = f"{args.user}@{args.host}"
    app_dir = shlex.quote(args.app_dir)
    service_user = shlex.quote(args.user)
    deploy_config = prepare_config(args.config)

    try:
        print("=== 1. upload binary + config ===")
        scp(args.binary, "/tmp/uart_sms_forwarder", destination, ssh_password)
        scp(deploy_config, "/tmp/uart_sms_config.yaml", destination, ssh_password)
    finally:
        deploy_config.unlink(missing_ok=True)

    print("\n=== 2. install as systemd service ===")
    child = root_session(destination, ssh_password, root_password)
    run(
        child,
        f"mkdir -p {app_dir}/data {app_dir}/logs && "
        f"if [ -f {app_dir}/uart_sms_forwarder ]; then "
        f"cp {app_dir}/uart_sms_forwarder {app_dir}/uart_sms_forwarder.bak; fi && "
        f"if [ -f {app_dir}/config.yaml ]; then "
        f"cp {app_dir}/config.yaml {app_dir}/config.yaml.bak; fi && "
        f"mv /tmp/uart_sms_forwarder {app_dir}/uart_sms_forwarder && "
        f"chmod +x {app_dir}/uart_sms_forwarder && "
        f"if [ ! -f {app_dir}/config.yaml ]; then mv /tmp/uart_sms_config.yaml {app_dir}/config.yaml; "
        f"else rm -f /tmp/uart_sms_config.yaml; fi && "
        f"chown -R {service_user}:{service_user} {app_dir} && "
        f"usermod -aG dialout {service_user}",
    )
    run(
        child,
        "cat > /etc/systemd/system/uart-sms-forwarder.service <<'EOF'\n"
        "[Unit]\n"
        "Description=Air780E 串口短信中心\n"
        "After=network.target\n"
        "\n"
        "[Service]\n"
        "Type=simple\n"
        f"User={args.user}\n"
        f"Group={args.user}\n"
        f"WorkingDirectory={args.app_dir}\n"
        f"ExecStart={args.app_dir}/uart_sms_forwarder\n"
        "Restart=always\n"
        "RestartSec=5\n"
        "Environment=TZ=Asia/Shanghai\n"
        "\n"
        "[Install]\n"
        "WantedBy=multi-user.target\n"
        "EOF\n"
        "systemctl daemon-reload && "
        "systemctl enable uart-sms-forwarder && "
        "systemctl restart uart-sms-forwarder",
    )
    time.sleep(3)
    run(child, "systemctl is-active uart-sms-forwarder")
    run(
        child,
        "python3 -c \"import urllib.request; "
        "print(urllib.request.urlopen('http://127.0.0.1:8080/', timeout=5).status)\"",
    )
    child.sendline("exit")
    child.expect(r"(?m)\$\s*$")
    child.sendline("exit")
    child.expect(pexpect.EOF)
    child.close()

    print("\n=== DONE ===")
    print(f"http://{args.host}:8080  (默认 admin / admin，请立即修改)")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as e:
        print("FAILED:", e, file=sys.stderr)
        raise SystemExit(1)
