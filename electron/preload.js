// Preload：通过 contextBridge 安全暴露能力（仅白名单接口，不透传 ipcRenderer）
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("valSens", {
  getAppInfo: () => ipcRenderer.invoke("app:info"),
  /** 写入系统剪贴板；返回 Promise<boolean> */
  copyText: (text) => ipcRenderer.invoke("clipboard:write", text),
});
