# 芽芽益智乐园 · Android 1.0.0

离线中文亲子益智游戏，可安装在 Android 6.0 及以上设备。不含账号、广告、联网题库或内购，不申请任何安卓权限。所有插图和题目随安装包提供。

## 使用

1. 把 `BabyGarden-1.0.0.apk` 下载到安卓手机，点击安装。首次安装时，按系统提示允许当前下载来源安装应用。
2. 打开“芽芽益智乐园”，选择成长阶段。
3. 0–2 岁区是给家长看的亲子互动卡：先看步骤，再放下手机陪宝宝玩。没有要求宝宝独自操作的闯关。
4. 2–4 岁区提供认颜色、认形状、找动物和数 1–5 个苹果。
5. 4–6 岁区增加数 1–10、记忆配对、4 块 / 9 块图片拼图、找规律，共七种游戏。
6. 拼图操作：点选一块，再点另一块，两块交换。下方显示完整参考图。

## 家长区与语音

- 按住“家长区”3 秒，然后回答加法题，调整分龄、中文语音和单次时长。
- 默认 5 分钟，可以选择 3、5、10、15 分钟。到时显示休息页，重开应用仍会保留休息状态；家长可选择“开始新一轮”。
- 设置在“保存设置”后生效。“开始新一轮”仅重置本次时间；如需更改设置，请先保存。
- 前台计时包括首页和互动卡，家长设置时间不计入。应用进入后台时停止朗读。
- 系统返回键在游戏中返回首页。离开应用可使用手机 Home / 最近任务功能。
- 家长入口只是防误触，不能替代家长看护或系统家长控制。
- 朗读使用手机已安装的离线中文语音。若没有可用的中文语音，会显示提示，看图游戏仍能正常玩。应用不会自行下载语音或使用联网语音。
- 设置与累计次数只存本机，清除数据或卸载会丢失。没有儿童姓名、生日、照片或录音采集。

## 构建源码

源码不含发布私钥、SDK、编译工具或第三方安装文件。首次自行构建会生成独立签名，请保留自己的 `signing/`。新签名不能直接覆盖安装另一个签名的应用；换签名前请先备份所需信息，再卸载旧版。

Linux 构建依赖：Java 17、Python 3、zip、Android SDK Platform 35、Build Tools 35.0.0、Eclipse ECJ 3.38.0。

```bash
export BABYGARDEN_ANDROID_JAR=/path/to/android-sdk/platforms/android-35/android.jar
export BABYGARDEN_BUILD_TOOLS=/path/to/android-sdk/build-tools/35.0.0
export BABYGARDEN_ECJ=/path/to/ecj-3.38.0.jar
bash build.sh
```

输出：`release/BabyGarden-1.0.0.apk`。脚本会编译 Android 资源、Java 和 DEX，执行 zipalign，再进行 v1/v2/v3 签名并校验。

## 验证

Node.js 18+ 可运行游戏规则与安装包检查：

```bash
node --test tests/core.test.cjs tests/package.cjs
```

运行安装包检查时需已构建 APK，并设置上面的 `BABYGARDEN_BUILD_TOOLS`。

浏览器检查需要 Playwright 和 Chromium：

```bash
npm install --no-save playwright
npx playwright install chromium
node tests/ui.cjs
node tests/compat.cjs
```

可选 `CHROME_BIN` 指定浏览器文件；`CHROME_ARGS` 设置额外启动参数。浏览器测试只访问本机临时测试服务器，应用安装包不包含服务器代码。验证内容包括游戏完成、错误后重试、翻牌切换、拼图还原、家长区、计时休息、重载、重置和多个屏幕尺寸。

已生成真实签名 APK，并进行规则、包结构和浏览器资源验证。当前制作环境没有安卓模拟器或连接的手机，尚未完成安卓真机安装、系统语音和各厂商系统适配验证。

## 文件

- `assets/core.js`：题目、记忆、拼图与保存状态规则。
- `assets/app.js`：分龄页面、游戏操作、家长区和前台计时。
- `assets/art.js`：原创 SVG 插画。
- `src/com/yaya/playgarden/MainActivity.java`：仅加载内置资源的安卓界面及离线 TTS。
- `tests/`：规则、浏览器、兼容与 APK 检查。
- `docs/superpowers/plans/`、`BabyGarden_Android_Design.md`：设计与实现范围。

相关官方文档：[内置 WebView 内容](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)、[AAPT2](https://developer.android.com/tools/aapt2)、[APK 签名工具](https://developer.android.com/tools/apksigner)、[Android TextToSpeech](https://developer.android.com/reference/android/speech/tts/TextToSpeech)。
