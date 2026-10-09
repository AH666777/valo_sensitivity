@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

set "PORT=4173"
if /i "%~1"=="dev" goto DEV_MODE

echo ======================================
echo    Valo Sens Generator - 本地启动
echo    模式：生产预览（构建 dist 后运行）
echo    端口：4173
echo ======================================
echo.
echo [1/3] 正在构建 Web 产物 dist\ ...
call npm run build
if errorlevel 1 goto BUILD_FAIL
echo.
echo [2/3] 构建完成，正在启动本地服务...
start "ValoSensServer" cmd /k "npx vite preview --port 4173 --strictPort"
call :wait_port 4173 90
if errorlevel 1 goto PORT_TIMEOUT
goto OPEN_BROWSER

:DEV_MODE
set "PORT=5173"
echo ======================================
echo    Valo Sens Generator - 本地启动
echo    模式：开发（Vite 热更新，改代码即时生效）
echo    端口：5173
echo ======================================
echo.
echo [2/3] 正在启动 Vite 开发服务器...
start "ValoSensServer" cmd /k "npm run dev"
call :wait_port 5173 90
if errorlevel 1 goto PORT_TIMEOUT

:OPEN_BROWSER
echo [3/3] 服务已就绪，正在打开浏览器...
start "" "http://localhost:%PORT%"
echo.
echo    访问地址：http://localhost:%PORT%
if /i "%PORT%"=="5173" goto TAIL_DEV
echo    也可以直接双击：dist\index.html
goto TAIL_END

:TAIL_DEV
echo    当前为开发模式，修改 src 源码后页面自动刷新
goto TAIL_END

:TAIL_END
echo    停止服务：双击同目录下的 stop.bat
echo.
pause
exit /b 0

:BUILD_FAIL
echo.
echo [错误] 构建失败，请检查上方构建日志。
pause
exit /b 1

:PORT_TIMEOUT
echo.
echo [错误] 等待端口超时。
echo        请查看 ValoSensServer 窗口中的报错信息。
echo        常见原因：端口被占用，请先运行 stop.bat 清理。
pause
exit /b 1

:wait_port
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=%1; $d=%2; $sw=[Diagnostics.Stopwatch]::StartNew(); while($sw.Elapsed.TotalSeconds -lt $d){ try { $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',$p); $c.Close(); exit 0 } catch {}; Start-Sleep -Milliseconds 400 }; exit 1"
exit /b %errorlevel%
