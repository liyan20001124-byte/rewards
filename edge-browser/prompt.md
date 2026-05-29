# 打开带登录状态的 Edge 浏览器

## 操作步骤

### 1. 检查 Edge 是否在运行

```bash
tasklist | grep -i "^msedge.exe"
```

如果有多行 `msedge.exe` 输出，说明 Edge 正在运行，数据目录被锁定。

### 2. 关闭 Edge

询问用户是否可以关闭 Edge（会丢失打开的标签页）。用户同意后：

```bash
taskkill //F //IM msedge.exe
```

### 3. 用 Puppeteer 启动带用户数据目录的 Edge

调用 `mcp__browser-server__puppeteer_navigate`：

```json
{
  "url": "https://rewards.bing.com/",
  "launchOptions": {
    "headless": false,
    "executablePath": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "args": [
      "--user-data-dir=C:\\Users\\YAN\\AppData\\Local\\Microsoft\\Edge\\User Data",
      "--disable-blink-features=AutomationControlled",
      "--no-first-run",
      "--no-default-browser-check"
    ]
  }
}
```

### 4. 验证登录状态

启动后用 `puppeteer_evaluate` 检查页面标题：

```javascript
document.title
```

应显示网站标题而非登录页。

## 注意事项

- **必须先关闭 Edge**，否则 `--user-data-dir` 会被锁定，Puppeteer 无法启动
- 启动后的浏览器窗口由 Puppeteer 控制，关闭窗口会终止会话
- 如果用户改用 Chrome，将 `executablePath` 和 `--user-data-dir` 改为 Chrome 对应路径

## 浏览器路径参考

| 浏览器 | executablePath | user-data-dir |
|--------|---------------|---------------|
| Edge (x86) | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | `C:\Users\YAN\AppData\Local\Microsoft\Edge\User Data` |
| Edge (x64) | `C:\Program Files\Microsoft\Edge\Application\msedge.exe` | 同上 |
| Chrome | `C:\Program Files\Google\Chrome\Application\chrome.exe` | `C:\Users\YAN\AppData\Local\Google\Chrome\User Data` |
