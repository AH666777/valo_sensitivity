@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

echo ======================================
echo    VAL Sens - 双平台同步推送
echo    Gitee (origin) + GitHub (github)
echo ======================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到 git，请先安装 Git
    pause
    exit /b 1
)

echo [1/4] 检查本地改动...
git status --short
echo.

echo [2/4] 运行单元测试...
call npm test
if errorlevel 1 (
    echo.
    echo [错误] 测试未通过，已中止推送。请修复后再试。
    pause
    exit /b 1
)
echo.

echo [3/4] 推送到 Gitee (origin)...
git push origin main
if errorlevel 1 (
    echo.
    echo [错误] Gitee 推送失败，请检查网络或凭据。
    pause
    exit /b 1
)
echo.

echo [4/4] 推送到 GitHub (github)...
git push github main
if errorlevel 1 (
    echo.
    echo [提示] GitHub 推送失败。
    echo        常见原因：仓库未创建 / 凭据过期 / 网络不通
    echo        Gitee 已推送成功，可稍后重试本脚本
    pause
    exit /b 1
)

echo.
echo [完成] 两个平台均已同步
echo    Gitee : https://gitee.com/ah6667778/valo_sensitivity
echo    GitHub: https://github.com/ah6667778/valo_sensitivity
echo.
pause
exit /b 0
