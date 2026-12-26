# 校验下载

请从 [v1.0.4 发布页](https://github.com/uoiangan/yubai/releases/tag/v1.0.4) 下载目标文件和 `SHA256SUMS.txt`。校验文件内容与发布页中的摘要一致后再打开。

## 文件摘要

在下载目录中使用 Windows PowerShell 计算所下载文件的 SHA-256，与 `SHA256SUMS.txt` 对应行比较。只下载了其中一个文件时，只需运行对应命令。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ./yubai-community-1.0.4.apk
Get-FileHash -Algorithm SHA256 -LiteralPath ./yubai-1.0.4.html
```

Linux 上下载清单中的全部文件后，可在同一目录使用 `sha256sum -c SHA256SUMS.txt`。

## Android 签名

Android 包名为 `cn.yubai.ledger.community`。使用 Android SDK Build Tools 中的 `apksigner` 验证安装包签名并打印证书。

```sh
apksigner verify --verbose --print-certs yubai-community-1.0.4.apk
```

开源版签名证书的 SHA-256 指纹如下。

```text
69614475b410ebe96fcbbe0b453922fab0dbe5c2befbfbca2565bef50e1e9154
```

请核对 `Signer #1 certificate SHA-256 digest`。安装包本身的摘要随版本改变。签名证书可以单独[下载并查看](../certificates/yubai-community.pem)，无需在设备上安装证书。

```sh
keytool -printcert -file yubai-community.pem
```

若签名验证失败或指纹不符，请先停止安装并核对下载来源。自行从源码构建的包使用构建者自己的证书，见[构建说明](build.md)。
