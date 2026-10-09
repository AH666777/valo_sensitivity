// Electron 主进程
const { app, BrowserWindow, ipcMain, shell, clipboard, session, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const DEV_URL = process.env.VITE_DEV_SERVER_URL;

/**
 * 内容安全策略（审查项 S1）：
 * 通过响应头注入（file:// 加载不经过 onHeadersReceived，不受影响；dev/远程内容生效）。
 * 渲染层仅允许自身资源与内联样式，禁止第三方脚本。
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' ws: http: https:",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ");

// 单实例锁（审查项 C2）：避免多开共享 localStorage 产生写竞争
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  function createWindow() {
    const win = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 1024,
      minHeight: 680,
      backgroundColor: "#0f1923",
      title: "无畏契约专属灵敏度智能生成器",
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    // 外链白名单：仅放行 http/https，其它协议一律拒绝（审查项 S1）
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });

    // 页面内导航白名单：仅允许应用自身源（dev server / 打包后的 file://）
    win.webContents.on("will-navigate", (event, url) => {
      const allowed = DEV_URL
        ? url.startsWith(DEV_URL)
        : url.startsWith("file://");
      if (!allowed) event.preventDefault();
    });

    if (DEV_URL) {
      win.loadURL(DEV_URL);
    } else {
      const indexPath = path.join(__dirname, "../dist/index.html");
      if (!fs.existsSync(indexPath)) {
        dialog.showErrorBox(
          "构建产物缺失",
          "未找到 dist/index.html，请先运行「npm run build」构建 Web 产物后再启动桌面版。"
        );
        app.quit();
        return;
      }
      // 使用 file:// 协议加载：localStorage 等 Web 存储天然可用，
      // 脚本已在构建时添加 defer（见 vite.config.js）确保 DOM 就绪后再执行
      win.loadFile(indexPath);
    }
  }

  app.whenReady().then(() => {
    // 为所有 http/https 响应注入 CSP（本地开发与远程加载生效）
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          "Content-Security-Policy": [CSP],
        },
      });
    });

    // 上报基础环境信息（用于后续 DPI 探测扩展）
    ipcMain.handle("app:info", () => ({
      version: app.getVersion(),
      platform: process.platform,
      electron: process.versions.electron,
    }));

    // 剪贴板写入（审查项 B7）：file:// 下 navigator.clipboard 不可靠，由主进程兜底
    ipcMain.handle("clipboard:write", (_event, text) => {
      if (typeof text !== "string" || text.length === 0) return false;
      clipboard.writeText(text);
      return true;
    });

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
