# 鱼白记账

一个把账本留在本机的个人记账应用。打开钱包添加账户，记下今天的第一笔开销。之后可以在日历里找回那一天，在报告里看钱花到了哪里。

[下载 Android 版](https://github.com/uoiangan/yubai/releases/download/v1.0.4/yubai-community-1.0.4.apk) · [下载单文件网页版](https://github.com/uoiangan/yubai/releases/download/v1.0.4/yubai-1.0.4.html) · [版本说明](https://github.com/uoiangan/yubai/releases/tag/v1.0.4) · [校验下载](docs/verify.md)

![鱼白的概览、日历、深色报告和钱包，展示虚构的六月账本](docs/preview.png)

上图使用虚构数据。首次打开是空账本，无需注册。记账、查账、预算和报表都可以离线使用。

## 试一试

1. 在「钱包」添加日常账户，填入余额。点卡片可展开查看，再点一次收回。添加第二个账户后可以记录转账。
2. 点右上角的笔手动记账，或点底栏中央的星光，输入“午餐 18 元”，用本机识别，核对后入账。
3. 在「概览」设置月预算，添加常用支出或周期账单。慢慢左滑一条流水，松手后可编辑、隐藏或删除。
4. 在「日历」左右滑动月份，点某天查看明细。在「报告」查看趋势、分类及收支情况。

按住底栏移动手指，光斑会随触点改变位置。松手时切到对应页面。滑过中央星光不会打开输入框。系统启用减少动态效果时，选中状态仍能通过图形区分。

## 安装与备份

| 版本 | 使用方式 | 数据位置 |
| --- | --- | --- |
| Android | Android 10 及以上，安装 APK，建议使用近期版本的系统 WebView | 应用私有目录 |
| 网页 | 将 HTML 下载到本机，用近期版本的 Chrome 或 Edge 打开 | 当前浏览器为此页面分配的本地存储 |

开源版包名是 `cn.yubai.ledger.community`，有独立的签名和账本。若装有 `cn.yubai.ledger`，两者可并存。开源版使用项目自行绘制的卡面和缩写徽标。

**换设备、换浏览器、移动 HTML、卸载或清理数据前，请先在「设置 → 本地备份」导出日常账本。** 备份为明文 JSON。导入会替换目标中的日常账本，建议先导出目标的旧数据。小金库和 AI 密钥不随备份迁移。各版本之间不会自动同步。

## 数据与联网

- 周期账单默认手动确认。单独开启自动记账后，应用会按计划记账，并在下次启动或返回前台时补记。请自行核对实际扣款。鱼白不会发起银行交易。
- 本机识别无需密钥。使用可选的云端识别或 AI 找账时，应用会将本次输入、当天日期和固定说明发送给你选定的服务商。查汇率会请求公开报价。服务商可能限制请求或收取费用。
- 日常账本和小金库采用不同的保护方式。详情见[数据说明](docs/data.md)。反馈问题时请使用虚构数据，避免上传真实账本、卡号或密钥。

## 从源码构建

准备 Node.js 22 或更高版本。生成页面和运行核心测试均使用 Node.js 内置模块。

```sh
git clone https://github.com/uoiangan/yubai.git
cd yubai
npm run build
npm test
```

生成的 `yubai.html` 可独立打开。`build/v03assets/` 是 Android 内嵌页面及资源目录。浏览器测试还需 Playwright 和 Chromium。

```sh
npm ci
npx playwright install chromium
npm run test:ui
```

已有本机 Chrome 时，可将环境变量 `CHROME_PATH` 指向可执行文件，省去下载 Chromium 的步骤。构建 Android 版需要 Windows、PowerShell 7.2+、JDK 21 和 Android SDK 36，参见[构建和签名](docs/build.md)。

## 代码入口

| 路径 | 内容 |
| --- | --- |
| [src/core.js](src/core.js) · [src/recurring.js](src/recurring.js) | 账本计算和周期记账 |
| [src/motion.js](src/motion.js) · [src/glass.js](src/glass.js) | 卡片、手势、底栏折射和触点高光 |
| [tools/artwork.cjs](tools/artwork.cjs) · [build.cjs](build.cjs) | 自绘素材与离线打包 |
| [android](android) | WebView 宿主、本机配置和网络请求 |
| [test](test) | 账本、构建、原生请求和交互回归 |

## 许可

原创代码和原创插图按 [MIT 许可证](LICENSE) 开放。图标、字形和其他第三方内容见[署名与许可](THIRD_PARTY_NOTICES.md)。
