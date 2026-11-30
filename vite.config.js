import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import fs from "fs";
import path from "path";

/** 在构建完成后调整 dist/index.html 的 script 标签，适配 Electron 本地加载：
 * 1. 移除 type="module" 和 crossorigin（避免 file:// 下 ES 模块 CORS 限制）
 * 2. 确保 script 带 defer，保证 DOM 解析完成后再执行（Vue mount("#app") 依赖 #app 存在）
 * 3. 剔除仅供本地双击根index.html 时用的 file:// 跳转脚本
 *    （内联脚本会被 nginx / Electron 的 script-src 'self' CSP 拦截，且 dist 不需要它）*/
const removeModulePlugin = () => ({
  name: "remove-module",
  closeBundle() {
    const htmlPath = path.resolve(__dirname, "dist", "index.html");
    if (!fs.existsSync(htmlPath)) return;
    let html = fs.readFileSync(htmlPath, "utf-8");
    // 开发入口的 file:// 自跳转逻辑对产物无意义，且违反 CSP，直接移除
    html = html.replace(/<script data-local-file-redirect>[\s\S]*?<\/script>/gi, "");
    html = html
      .replace(/\s*type="module"\s*/g, " ")
      .replace(/\s*crossorigin\s*/g, " ")
      // 给无 defer 的 script 补 defer（head 中同步脚本会阻塞并早于 #app 执行）
      .replace(/<script(?![^>]*\bdefer\b)([^>]*)>/g, '<script$1 defer>');
    fs.writeFileSync(htmlPath, html, "utf-8");
  },
});

// Electron 开发时由 dev:all 注入 VITE_DEV_SERVER_URL
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "package.json"), "utf-8"));

export default defineConfig({
  plugins: [vue(), removeModulePlugin()],
  define: {
    // 版本号单一来源 = package.json（审查项 S3），桌面/Web 展示保持一致
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  base: "./",
  server: {
    host: "0.0.0.0",
    // 云端发布通过反向代理域名访问，放开 Host 校验避免 "Blocked request"
    allowedHosts: true,
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    allowedHosts: true,
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        format: "iife",
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
