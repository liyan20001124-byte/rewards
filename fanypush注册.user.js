// ==UserScript==
// @name         Fanypush 注册助手
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  一键注册/登录 fanypush 并获取 Push Key
// @match        https://push.yj.fanyy.xyz/*
// @grant        GM_xmlhttpRequest
// @grant        GM_notification
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @connect      push.yj.fanyy.xyz
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const API = "https://push.yj.fanyy.xyz/api";

    const cfg = {
        get user() { return GM_getValue("cfg_user", ""); },
        set user(v) { GM_setValue("cfg_user", v); },
        get pass() { return GM_getValue("cfg_pass", ""); },
        set pass(v) { GM_setValue("cfg_pass", v); },
        get email() { return GM_getValue("cfg_email", ""); },
        set email(v) { GM_setValue("cfg_email", v); },
    };

    function xhr(opts) {
        return new Promise((ok, fail) => {
            GM_xmlhttpRequest({
                ...opts,
                timeout: 15000,
                headers: { "Content-Type": "application/json", ...opts.headers },
                onload: r => { try { ok(JSON.parse(r.responseText)); } catch { ok(r.responseText); } },
                onerror: e => fail(new Error(e.error || "网络错误")),
                ontimeout: () => fail(new Error("超时")),
            });
        });
    }

    function notify(title, text, push = false) {
        GM_notification({ title, text, onclick: () => window.location.reload() });
        if (push) console.log(`[Fanypush] ${title}: ${text}`);
    }

    function showResult(title, data) {
        const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
        alert(`【${title}】\n\n${text}`);
    }

    async function checkStatus() {
        try {
            const r = await xhr({ url: `${API}/auth/registration-status` });
            return r;
        } catch (e) {
            return { error: e.message };
        }
    }

    function genUser() {
        const chars = "abcdefghijklmnopqrstuvwxyz";
        let s = chars[Math.floor(Math.random() * 26)];
        for (let i = 0; i < 7; i++) s += chars[Math.floor(Math.random() * 26)];
        return s;
    }

    async function doRegister(force = false) {
        if (!cfg.user || !cfg.pass) {
            const u = prompt("设置用户名（仅限字母、数字、下划线，如 user_01）:", genUser());
            if (!u) return;
            if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(u)) {
                alert("用户名格式错误！\n- 只能包含字母、数字、下划线\n- 必须以字母开头\n- 长度 3-20 位");
                cfg.user = "";
                return;
            }
            const p = prompt("设置密码（至少8位）:");
            if (!p || p.length < 8) { alert("密码至少8位！"); return; }
            const e = prompt("邮箱地址（必须有效，如 you@qq.com）:");
            if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { alert("请输入有效邮箱！"); return; }
            cfg.user = u.trim();
            cfg.pass = p.trim();
            cfg.email = e.trim();
        }

        // 非强制模式才检查注册状态
        if (!force) {
            const status = await checkStatus();
            if (status?.data?.enabled === false) {
                if (!confirm("注册已关闭，是否强制尝试？\n（后端可能拒绝，也可能没做校验）")) return;
            }
        }

        const body = { username: cfg.user, password: cfg.pass };
        if (cfg.email) body.email = cfg.email;

        try {
            const r = await xhr({ method: "POST", url: `${API}/auth/register`, data: JSON.stringify(body) });
            if (r.success) {
                saveAuth(r.data);
                const key = r.data.user?.pushKey || r.data.user?.key || "(需在面板查看)";
                notify("✅ 注册成功", `用户名: ${cfg.user}`);
                showResult("注册成功", {
                    用户名: cfg.user,
                    Push_Key: key,
                    AccessToken: (r.data.accessToken || "").slice(0, 30) + "...",
                    提示: "请复制 Push Key 填入签到脚本的 Notice.fanypush 配置"
                });
            } else {
                notify("❌ 注册失败", r.message || "未知错误");
                showResult("注册失败", r);
            }
        } catch (e) {
            notify("❌ 注册异常", e.message);
        }
    }

    async function doLogin() {
        if (!cfg.user || !cfg.pass) {
            const u = prompt("用户名:");
            if (!u) return;
            const p = prompt("密码:");
            if (!p) return;
            cfg.user = u.trim();
            cfg.pass = p.trim();
        }

        try {
            const r = await xhr({
                method: "POST",
                url: `${API}/auth/login`,
                data: JSON.stringify({ username: cfg.user, password: cfg.pass }),
            });
            if (r.success) {
                saveAuth(r.data);
                notify("✅ 登录成功", `用户名: ${cfg.user}`);
            } else {
                notify("❌ 登录失败", r.message || "未知错误");
                showResult("登录失败", r);
            }
        } catch (e) {
            notify("❌ 登录异常", e.message);
        }
    }

    function saveAuth(data) {
        if (data.accessToken) localStorage.setItem("accessToken", data.accessToken);
        if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);
        if (data.user) localStorage.setItem("user", JSON.stringify(data.user));
    }

    async function showPushKey() {
        const token = localStorage.getItem("accessToken");
        if (!token) {
            notify("❌ 未登录", "请先登录");
            return;
        }

        // 尝试多个可能的接口获取 push key
        const endpoints = ["/auth/me", "/user/profile", "/user/info", "/keys"];
        for (const ep of endpoints) {
            try {
                const r = await xhr({ url: `${API}${ep}`, headers: { Authorization: `Bearer ${token}` } });
                if (r.success || r.data) {
                    const d = r.data || r;
                    const key = d.pushKey || d.key || d.push_key || d.apiKey || d.token;
                    if (key) {
                        showResult("Push Key", { Push_Key: key, 用法: "填入签到脚本 Notice.fanypush" });
                        return;
                    }
                }
            } catch {}
        }

        // 回退：从 localStorage 中读取用户信息
        const userStr = localStorage.getItem("user");
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                const key = user.pushKey || user.key || user.push_key || user.apiKey;
                if (key) {
                    showResult("Push Key", { Push_Key: key, 用法: "填入签到脚本 Notice.fanypush" });
                    return;
                }
            } catch {}
        }

        showResult("提示", "未找到 Push Key，请登录后在网页面板中查看。\n或尝试「查看用户信息」获取原始数据。");
    }

    async function showUserInfo() {
        const token = localStorage.getItem("accessToken");
        if (!token) {
            notify("❌ 未登录", "请先登录");
            return;
        }
        try {
            const r = await xhr({ url: `${API}/auth/me`, headers: { Authorization: `Bearer ${token}` } });
            showResult("用户信息", r);
        } catch (e) {
            showResult("获取失败", e.message);
        }
    }

    function showConfig() {
        showResult("当前配置", {
            用户名: cfg.user || "(未设置)",
            密码: cfg.pass ? "******" : "(未设置)",
            邮箱: cfg.email || "(未设置)",
            登录状态: localStorage.getItem("accessToken") ? "已登录" : "未登录",
        });
    }

    function resetConfig() {
        if (!confirm("确定清除所有配置和登录状态？")) return;
        cfg.user = "";
        cfg.pass = "";
        cfg.email = "";
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        notify("✅ 已重置", "配置和登录状态已清除");
    }

    // 菜单注册
    GM_registerMenuCommand("📋 检查注册状态", async () => {
        const r = await checkStatus();
        showResult("注册状态", r);
    });

    GM_registerMenuCommand("📝 注册账号", () => doRegister(false));
    GM_registerMenuCommand("⚡ 强制注册（跳过状态检查）", () => doRegister(true));
    GM_registerMenuCommand("🔑 登录", doLogin);
    GM_registerMenuCommand("🔐 获取 Push Key", showPushKey);
    GM_registerMenuCommand("👤 查看用户信息", showUserInfo);
    GM_registerMenuCommand("⚙️ 查看配置", showConfig);
    GM_registerMenuCommand("🗑️ 重置", resetConfig);

    // 启动时自动检查
    (async () => {
        const status = await checkStatus();
        const isOpen = status?.data?.enabled !== false;
        const isLoggedIn = !!localStorage.getItem("accessToken");
        console.log(`[Fanypush] 脚本已加载 | 注册: ${isOpen ? "开放" : "关闭"} | 登录: ${isLoggedIn ? "是" : "否"}`);
    })();
})();
