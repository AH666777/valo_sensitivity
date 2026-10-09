@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

echo ======================================
echo    Valo Sens Generator - 停止服务
echo ======================================
echo.

echo [1/3] 正在关闭服务窗口...
taskkill /FI "WINDOWTITLE eq ValoSensServer*" /T /F >nul 2>&1

echo [2/3] 正在释放端口 4173 / 5173 ...
call :kill_port 4173
call :kill_port 5173

echo [3/3] 正在清理残留进程...
call :kill_tree 4173
call :kill_tree 5173

echo.
echo [完成] 服务已停止，端口 4173 / 5173 已释放。
echo.
pause
exit /b 0

:kill_port
netstat -ano -p tcp | findstr /R /C:":%1 " | findstr "LISTENING" > "%TEMP%\valo_kill.tmp" 2>nul
for /f "tokens=5" %%a in ('type "%TEMP%\valo_kill.tmp" 2^>nul') do (
    if not "%%a"=="" taskkill /PID %%a /F >nul 2>&1
)
del "%TEMP%\valo_kill.tmp" >nul 2>&1
exit /b 0

:kill_tree
netstat -ano -p tcp | findstr /R /C:":%1 " | findstr "LISTENING" > "%TEMP%\valo_kill2.tmp" 2>nul
for /f "tokens=5" %%a in ('type "%TEMP%\valo_kill2.tmp" 2^>nul') do (
    if not "%%a"=="" taskkill /PID %%a /T /F >nul 2>&1
)
del "%TEMP%\valo_kill2.tmp" >nul 2>&1
exit /b 0
