# 从源码构建

Web 代码和 SVG 素材的生成不需要账号或密钥。请在仓库根目录运行命令。构建只读取源码和项目内的图形定义。

## 网页与测试

```sh
npm run build
npm test
```

使用 Node.js 22 或更高版本。`tools/launcher.cjs` 生成启动图标，`build.cjs` 生成 `yubai.html`、`build/v03assets/` 和对应清单。自绘素材由 [artwork.cjs](../tools/artwork.cjs) 生成。选用的 Material Symbols 轮廓已随仓库提供。日常构建无需安装 Python 或字库。

```sh
npm ci
npx playwright install chromium
npm run test:ui
```

UI 测试读取构建结果，使用虚构账本。若使用已安装的 Chrome，请在运行测试前设置 `CHROME_PATH`，可以省略浏览器下载。测试覆盖多种屏幕尺寸、卡片回收与反向操作、日历推移、左滑操作、启动模糊和底栏触点跟踪。测试中的定时采样用于判断几何关系，无法直接推算手机帧率。

可选的原生测试使用 JDK 和本地模拟响应，无需访问服务商。

```sh
javac -encoding UTF-8 --release 11 -d build/native android/Api.java test/ApiTest.java test/DeepSeekRouteTest.java
java -cp build/native cn.yubai.ledger.community.ApiTest
java -cp build/native cn.yubai.ledger.community.DeepSeekRouteTest
```

## Android

打包脚本运行于 Windows 的 PowerShell 7.2 或更高版本。请先配置下列工具。

- Node.js 22+，可从命令行调用 `node`。
- JDK 21，`JAVA_HOME` 指向安装根目录。
- Android SDK，包含 `platforms;android-36` 与 `build-tools;36.0.0`。设置 `ANDROID_HOME`，或通过 `-SdkRoot` 指定。

**首次建立自己的签名**，运行以下命令一次。

```powershell
pwsh -File ./android/build.ps1 -InitKeystore
```

后续使用同一 Windows 用户，在同一台电脑上运行以下命令。

```powershell
pwsh -File ./android/build.ps1
```

输出为 `yubai-community.apk`。脚本会校验签名、对齐、内嵌资源路径及内容。默认签名目录是 `%LOCALAPPDATA%\YuBai\community-signing`，可用 `-SigningDir` 指定仓库外的独立目录。签名密码使用当前 Windows 用户的 DPAPI 保护。请妥善管理签名材料，单独复制密码文件到其他设备通常无法恢复。不要把签名目录提交到版本库。

自己建立的签名与 [Releases](https://github.com/uoiangan/yubai/releases) 的签名不同。同包名、不同签名的 APK 无法直接覆盖安装。建议使用独立的模拟器测试自行构建的包，避免影响日常记录。核对发布文件的方法见[下载校验](verify.md)。
