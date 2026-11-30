// 云服务客户端初始化（单一实例，全应用复用）
//
// publicConfig 由 workbuddy_cloud_service 的 activate 返回，三项值缺一不可：
//   endpoint           —— 数据面地址，必须原样透传，不能从 location 推导
//   publishableKey     —— 标识所属应用，本身不携带权限，服务端会做精确 Origin 校验
//   oauthRelayBaseUrl  —— OAuth 中继地址（Web 端登录需要）
//
// 安全说明：这三项是面向终端用户的公开配置（浏览器里本来就可见），
// 不含服务端密钥；真正的环境 id 与凭证由平台保管，不会下发到浏览器。
//
// 配置优先级：环境变量 > 内置默认值。
// 内置默认值让本项目 clone 后开箱即用；他人 fork 时可通过 .env 覆盖为自己的环境
// （见 .env.example），无需改动源码。
import { createWorkBuddyCloud } from "@tencent-ai/workbuddy-cloud-sdk";

const env = import.meta.env || {};

export const PUBLIC_CONFIG = {
  endpoint:
    env.VITE_CLOUD_ENDPOINT || "https://valo-sens-generator.app.workbuddy.host",
  oauthRelayBaseUrl:
    env.VITE_CLOUD_OAUTH_RELAY ||
    "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey:
    env.VITE_CLOUD_PUBLISHABLE_KEY ||
    "wbpk_KOL0TgZIe2PBS4A9eq82D5_0N9zkfcptXsxyt761fi6gNMvt3Xx3MnA",
};

// 全应用唯一的客户端实例：Auth / Database / Storage / LLM 共用
export const cloud = createWorkBuddyCloud({
  endpoint: PUBLIC_CONFIG.endpoint,
  oauthRelayBaseUrl: PUBLIC_CONFIG.oauthRelayBaseUrl,
  publishableKey: PUBLIC_CONFIG.publishableKey,
});

export default cloud;
