# BabyGarden Android Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 交付可安装的离线中文分龄益智游戏 APK 与源码。
**Architecture:** Android Activity 托管本地 WebView；纯游戏规则和 UI 分离；原生仅提供离线 TTS 与生命周期通知。
**Tech Stack:** Java、Android SDK 35 / build-tools 35、HTML/CSS/JavaScript、Node 内置测试、Playwright。
**Spec:** BabyGarden_Android_Design.md

## Global Constraints
- 包名 com.yaya.playgarden，版本 1.0.0，Android 6.0+（minSdk 23）。
- 离线运行，无广告、账号、网络或敏感权限。
- 0–2 岁亲子互动；2–4 岁简单选择；4–6 岁增加记忆、拼图和规律。
- 单次前台时间默认 5 分钟，可设 3、5、10、15 分钟；到时家长解锁。
- TTS 仅使用离线中文语音，不可用时保留文字交互。

## Review Focus
- 连点翻牌、切换玩法后的陈旧回调：不修改新游戏。
- 到时后重新加载或杀进程重开：不绕过休息。
- 存储损坏或不可用：仍能打开并用默认设置游戏。
- 小屏、横屏和较大字体：主要操作可见或可滚动。
- TTS 初始化延迟和前后台切换：不崩溃、不在后台朗读。

### Task 1: 纯游戏规则与可保存会话
**Files:** assets/core.js，tests/core.test.cjs。
**Interfaces:** question(mode, age, rng), memoryDeck(pairs,rng), createMemory(deck), reveal(memory,index), resolveMemory(memory), shuffledPuzzle(size,rng), swapPuzzle(board,a,b), isSolved(board), readState(text), tickSession(state,ms), gateQuestion(rng)。
- [x] 先写生成题目、唯一正确答案、1–5 / 1–10 范围、配对状态机、交换拼图、时间与损坏存储测试。
- [x] 运行 node --test tests/core.test.cjs，观察缺失规则导致失败。
- [x] 实现上述函数，无 DOM 依赖；暴露浏览器全局 GardenCore 及 Node exports。
- [x] 运行全部规则测试，期望零失败；提交。

### Task 2: 离线触屏游戏与家长区
**Files:** assets/index.html，assets/style.css，assets/art.js，assets/app.js，tests/ui.cjs。
**Consumes:** Task 1 全部规则 API。
**Produces:** window.GardenApp.pause()/resume()/back()，本机存储 yaya.state.v1。
- [x] 先写浏览器验收脚本：分龄切换、全部七种玩法可完成、亲子卡切换、长按与算术入口、保存设置、休息持久化、清除记录、移动尺寸不横向溢出。
- [x] 运行脚本，观察页面缺失导致失败。
- [x] 实现首页、分龄、各游戏、原创 SVG 图案、家长和休息界面；所有插入的文字使用 textContent，SVG 只取内置图案。
- [x] 前台每秒记账，退出及时保存；持久化休息和已用时间。背景、休息和换玩法清理回调。写入失败时保持内存可用。
- [x] 运行 UI 与规则测试，期望零失败；截图检查手机/横屏/平板；提交。

### Task 3: 原生 APK、验证与文档
**Files:** AndroidManifest.xml，src/com/yaya/playgarden/MainActivity.java，res/*，build.sh，README.md，tests/package.cjs。
**Consumes:** Task 2 assets 与生命周期 API。
**Produces:** release/BabyGarden-1.0.0.apk，完整源码 ZIP。
- [x] 先写安装包验证脚本：APK 存在、assets 完整、manifest 无权限、Activity 与离线桥边界、包名与 SDK。
- [x] 运行脚本，观察安装包缺失导致失败。
- [x] 实现 WebView、离线中文 TTS、返回和生命周期；禁止远程导航与窗口；页面错误提供重试。
- [x] 编译资源和 Java，D8，zipalign，apksigner 自签名；凭据不进入源码包。
- [x] 验证签名和权限，运行完整测试。若无模拟器，报告未完成安卓真机测试。
- [x] 独立代码评审，修复重要发现并重新验证；生成源码 ZIP 与中文说明，保存交付。

