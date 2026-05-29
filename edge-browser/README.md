# Edge Login

用用户的真实 Edge 浏览器配置（含登录状态）打开网页，用于测试脚本或调试页面。

## 触发条件

当用户说"打开带登录信息的浏览器"、"用我的浏览器打开"时触发。

## 功能

- 通过 Puppeteer 启动用户的真实 Edge 浏览器实例
- 保留用户的 Cookie / 登录状态
- 自动检测并关闭已运行的 Edge
- 支持指定目标 URL

## 适用环境

- Windows 10+
- MCP server `browser-server` 已配置
- 用户使用 Edge 浏览器
