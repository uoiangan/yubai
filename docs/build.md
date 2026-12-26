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

测试使用虚构账本，覆盖不同屏幕尺寸下的钱包、日历、账单左滑和底部导航栏。动画测试检查元素在指定时间的位置和可见性，不能用来推算真机帧率。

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
