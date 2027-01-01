# 构建与测试

## 网页版

使用 Node.js 22 或更高版本。构建网页版和运行核心测试只需要 Node.js 内置模块。

```sh
git clone https://github.com/uoiangan/yubai.git
cd yubai
npm run build
npm test
```

构建后，直接打开仓库根目录下的 `yubai.html` 即可。Android 版所需的页面和资源位于 `build/v03assets/`。

## 界面测试

先构建网页版，再安装 Playwright 和 Chromium。如果本机已安装 Chrome，将 `CHROME_PATH` 设为其可执行文件路径，即可跳过第二条命令。

```sh
npm ci
npx playwright install chromium
npm run test:ui
```

测试使用隔离的虚构账本，覆盖钱包、日历、账单左滑、底栏、抽屉、键盘、报告和多个标签页。主题测试会切换深浅色，检查抽屉叠放、进入和退出时的像素及中途拖动的位置。另有周期账单关联、删除和撤销的交互检查。动画测试使用指定时刻的画面，不能用来推算真机帧率。

跟随系统时，`node test/system-palette.cjs` 检查页面和抽屉的背景与文字，`node test/system-interrupt.cjs` 在不同进度中断动画并核对返回后的状态。还应在 Android 上连续打开预算、备份和周期账单，核对标题到达顶部时列表下方是否仍露出主页。

修改备份恢复时，运行 `node test/restore-settings.cjs` 检查设置中可见的选项和预算遮罩。再运行 `node test/restore-newer.cjs` 和 `node test/restore-transfer.cjs`，检查预览后新增记录或转账时，旧确认是否仍能写入。

运行 `node test/opening-paint.cjs` 可单独检查加载中的底色。测试在本地分段传入构建后的页面，分别停在样式表解析期间和主脚本之前。设置环境变量 `PAINT_HOLD=1` 可加入两秒人为等待。正常网页保留鱼跃开屏，内嵌页和减少动态效果的网页按账本偏好显示。修改首屏逻辑后需重新构建，两个脚本各有独立的内容安全策略摘要。

在 Android 设备上复核时，可以在「设置」切到深色，马上打开「每月预算」，唤起键盘再收起，随后返回并打开「本地备份」。换成浅色再做一次。最后选择「系统」，在抽屉打开时修改系统外观，检查表单内容、四周底色和状态栏图标。

连续点按外观按钮时，可用 `node test/palette-handoff.cjs` 检查换层前后的瞬时色差，`node test/palette-return.cjs` 检查退场层，`node test/palette-live.cjs` 用自然时钟检查收尾。浏览器内部读到的颜色可能没有出现在设备屏幕上。低性能设备还应检查实际录屏，分开记录「固定主题下出现反色」和「主动换色时跳过过渡帧」。

金额输入检查使用隔离账本。`node test/expression-fit.cjs` 逐字符检查断行，`node test/expression-motion.cjs` 检查按键后的稳定位置。`node test/entry-overflow.cjs` 检查超限后继续输入、保存和切换表单，`node test/entry-correct.cjs` 检查保留、纠正和下一笔金额。

用 `node test/palette-seam.cjs` 逐条检查设置上方露出的画面，包括滚动中途、两种纸面交界和报告统计卡片。`node test/palette-covered.cjs` 确认被完全遮住的区域没有逐帧更新文字颜色。

通过 `node test/palette-toolbar.cjs`、`node test/palette-paper.cjs` 和 `node test/system-strip.cjs` 核对工具栏、叠票和日期尺。`node test/touch-appearance.cjs` 用触屏事件进入设置和子抽屉。`node test/reduced-glass.cjs` 与 `node test/palette-preference.cjs` 分别测试减少透明度和动画中途关闭。

用 `node test/money-insert.cjs` 和 `node test/money-pockets.cjs` 模拟浏览器整段输入金额。直接给 value 赋值无法复现原生长度截断。`node test/assistant-clipped.cjs` 检查不完整分享和直接输入的边界，只使用本地请求替身。

`node test/amount-separator.cjs` 检查异常输入不会生成草稿或触发模拟请求。`node test/manual-units.cjs` 校验手动预填与实际余额，`node test/manual-uncertain.cjs` 检查不明金额保持为空。

`node test/budget-rollover.cjs` 检查跨月、闰年和自动记账对当前预算草稿的影响。`node test/preview-live.cjs` 和 `node test/restore-newer.cjs` 分别检查备份预览显示和实际写入保护。

## Android 版

在 Windows 上使用 PowerShell 7.2 或更高版本。除 Node.js 外，还需安装以下工具。

| 工具 | 配置 |
| --- | --- |
| JDK 21 | 将 `JAVA_HOME` 指向 JDK 安装目录 |
| Android SDK | 安装 `platforms;android-36` 和 `build-tools;36.0.0`，通过 `ANDROID_HOME` 或脚本参数 `-SdkRoot` 指定 SDK 根目录 |

### 打包与签名

首次构建时，使用 `-InitKeystore` 创建签名密钥。

```powershell
pwsh -File ./android/build.ps1 -InitKeystore
```

后续构建使用同一台电脑和同一 Windows 账户，运行以下命令即可复用签名。

```powershell
pwsh -File ./android/build.ps1
```

脚本会检查签名、文件对齐和内嵌资源，在仓库根目录生成 `yubai-community.apk`。

签名文件默认保存在 `%LOCALAPPDATA%\YuBai\community-signing`。如需更改位置，用 `-SigningDir` 指定仓库外的目录。签名密码由 Windows 数据保护 API（DPAPI）保护，仅复制密码文件通常无法在另一台设备上恢复签名。请勿将签名目录提交到仓库。

自行构建的 APK 与 [GitHub 发布版](https://github.com/uoiangan/yubai/releases) 使用不同的签名，无法相互覆盖安装。建议在独立的模拟器上测试。发布版的证书指纹见[文件校验](verify.md)。

### 接口测试

以下测试使用本地模拟响应，无需提供 API 密钥。

```sh
javac -encoding UTF-8 --release 11 -d build/native android/Api.java test/ApiTest.java test/DeepSeekRouteTest.java
java -cp build/native cn.yubai.ledger.community.ApiTest
java -cp build/native cn.yubai.ledger.community.DeepSeekRouteTest
```

## 源码目录

| 路径 | 用途 |
| --- | --- |
| [src/core.js](../src/core.js) 和 [src/recurring.js](../src/recurring.js) | 账本计算与周期记账 |
| [src/motion.js](../src/motion.js) 和 [src/glass.js](../src/glass.js) | 卡片动画、手势和导航栏效果 |
| [tools/artwork.cjs](../tools/artwork.cjs) 和 [tools/launcher.cjs](../tools/launcher.cjs) | 生成卡面、徽标和启动图标 |
| [build.cjs](../build.cjs) | 打包网页和 Android 资源 |
| [android](../android) | WebView 宿主、本地配置和网络请求 |
| [test](../test) | 账本、构建、接口和界面测试 |
