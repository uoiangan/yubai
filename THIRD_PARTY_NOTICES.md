# 署名与第三方许可

鱼白的原创代码及随本仓库分发的原创插图采用 [MIT 许可证](LICENSE)，版权署名为 © 2026 uoiangan。第三方作品按各自许可使用。此说明和许可证全文也随单文件页面与 Android 内嵌页面分发。

## 图标与字形

- [Material Symbols Rounded](https://github.com/google/material-design-icons) 来自 Google。鱼白从字形中选取了部分轮廓，转换为 SVG 路径并将图标名映射为应用内名称，保存在 [src/symbols.js](src/symbols.js)。转换脚本见 [tools/material_symbols.py](tools/material_symbols.py)。保留 [Apache License 2.0 全文](src/Material-Symbols-LICENSE.txt)。
- 「跃白」启动画面标语使用 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 转成的轮廓，随启动画面使用。仓库没有打包字体文件。附 [SIL Open Font License 1.1](licenses/OFL-NotoSansSC.txt)。
- 开源版中的卡面、缩写徽标和支付网络角标由 [tools/artwork.cjs](tools/artwork.cjs) 在本地生成。产品名、机构名和服务名称仅用于标识用户选择的账户或服务。相关商标归各自权利人所有，不代表授权、合作或背书。

## 网络服务与工具

汇率及可选 AI 服务的可用性、使用限制和费用由相应提供方决定。应用在使用相关功能时发出请求。此仓库不提供访问凭据。Android SDK、JDK、Node.js、浏览器和 Playwright 由构建者自行安装，未随应用分发。
