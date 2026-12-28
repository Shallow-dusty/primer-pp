#!/bin/zsh
set -eu
cd -- "${0:A:h:h}"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null || [[ ! -d node_modules/esbuild ]]; then
    print -u2 '请先在项目目录安装 Node.js 20 或更新版本，并运行 npm ci。'
    exit 1
fi
print 'Primer++ 本地开发模式'
print '保持窗口打开即可监测改动。按 Control+C 停止，已生成的开发版仍可使用。'
exec node scripts/chrome_dev.js
