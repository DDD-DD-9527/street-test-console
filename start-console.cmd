@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [acceptance-workbench] 未找到 node，请先安装 Node.js 18+ 或把 node 加入 PATH。
  pause
  exit /b 1
)
echo [acceptance-workbench] http://127.0.0.1:18090
node server.js
pause
