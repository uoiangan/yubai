# 鱼白记账

鱼白是一款离线记账应用。无需注册，账本保存在本机。

[下载 Android 版](https://github.com/uoiangan/yubai/releases/download/v1.0.4/yubai-community-1.0.4.apk) · [下载网页版](https://github.com/uoiangan/yubai/releases/download/v1.0.4/yubai-1.0.4.html) · [更新日志](CHANGELOG.md)

![鱼白记账的概览、日历、报告和钱包界面，使用示例账本](docs/preview.png)

## 记账与查账

在「钱包」添加账户后，可以手动记账，也可以用「鱼白助手」记账和查账。点底栏中央的星形按钮，输入文字后选择「本机识别」。

| 输入示例 | 识别结果 |
| --- | --- |
| 昨天午餐 18 元 | 昨天的餐饮支出，确认后入账。 |
| 这个月餐饮花了多少？ | 本月餐饮支出的总额和笔数。 |

「日历」可以按日期查看和补记账单。「报告」按月汇总收支和结余，点选分类可查看明细。账户间转账不计入收支。

「概览」显示本月预算余额和待扣账单。房租、订阅费等固定开支可设为周期账单。开启自动记账后，鱼白会按期记录支出，不会发起扣款。

## 安装与备份

[Android 安装包](https://github.com/uoiangan/yubai/releases/tag/v1.0.4)适用于 Android 10 及以上版本，可与原版同时安装。网页版是一个独立的 HTML 文件，下载后用 Chrome 或 Edge 打开即可。[校验下载文件](docs/verify.md)

Android 版和网页版不会自动同步账本。换机、卸载应用、清除数据、更换浏览器或移动 HTML 文件前，请在「设置 → 本地备份」中导出日常账本。

**恢复备份会覆盖当前日常账本。** 备份为明文 JSON 文件，不含小金库记录和 API 密钥。

## 联网功能

本机识别无需联网或配置密钥。查询汇率时，鱼白会获取公开报价。使用云端识别或「AI 找账」时，鱼白会向所选服务商发送本次输入、当天日期和解析指令，不会上传账本。详见[数据与隐私](docs/data.md)。

## 从源码构建

需要 Node.js 22 或更高版本。在仓库根目录运行 `npm run build` 生成 `yubai.html`，运行 `npm test` 执行核心测试。

[构建与测试](docs/build.md) · [提交问题](https://github.com/uoiangan/yubai/issues)

## 许可证

原创代码和原创插图采用 [MIT 许可证](LICENSE)。第三方素材的来源和许可见[第三方声明](THIRD_PARTY_NOTICES.md)。
