# =========================================================
# 无畏契约专属灵敏度智能生成器 - Web 部署镜像
# 多阶段构建：Node 构建 SPA 产物 -> Nginx 托管静态文件
# =========================================================

# ---------- 阶段 1：构建 ----------
FROM node:20-alpine AS build

# 跳过 Electron 二进制下载（仅构建 Web 产物，无需桌面端运行时）
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

WORKDIR /app

# 先复制依赖清单，利用 Docker 层缓存加速重复构建
COPY package*.json ./
RUN npm install --no-audit --no-fund

# 复制源码并构建
COPY . .
RUN npm run build

# ---------- 阶段 2：运行 ----------
FROM nginx:1.27-alpine

# 拷贝构建产物
COPY --from=build /app/dist /usr/share/nginx/html

# 站点配置（gzip / 缓存 / SPA 兜底）
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 容器健康检查
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O - http://127.0.0.1/ || exit 1

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
