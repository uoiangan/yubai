# 文件校验

从 [1.0.4 发布页](https://github.com/uoiangan/yubai/releases/tag/v1.0.4) 下载应用和 [SHA256SUMS.txt](https://github.com/uoiangan/yubai/releases/download/v1.0.4/SHA256SUMS.txt)。文件的 SHA-256 用于核对下载内容，证书指纹用于核对 Android 安装包的签名者。

## 核对下载文件

在 Windows 上，打开下载目录，在 PowerShell 中运行与所下载文件对应的命令。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ./yubai-community-1.0.4.apk
Get-FileHash -Algorithm SHA256 -LiteralPath ./yubai-1.0.4.html
```

将输出中的 `Hash` 与 `SHA256SUMS.txt` 中同名文件的摘要比较，字母大小写不影响结果。若不一致，请勿打开或安装该文件。

在 Linux 上，将校验清单和清单列出的全部文件放在同一目录，运行 `sha256sum -c SHA256SUMS.txt`。

## 验证 Android 签名

开源版包名为 `cn.yubai.ledger.community`。使用 Android SDK Build Tools 中的 `apksigner` 验证 APK 签名。

```sh
apksigner verify --verbose --print-certs yubai-community-1.0.4.apk
```

验证通过后，核对 `Signer #1 certificate SHA-256 digest` 是否与下方指纹一致。

```text
69614475b410ebe96fcbbe0b453922fab0dbe5c2befbfbca2565bef50e1e9154
```

如果签名验证失败或指纹不符，请停止安装并检查文件来源。[自行构建的 APK](build.md) 使用构建者自己的签名证书。

也可以下载[签名证书](https://github.com/uoiangan/yubai/releases/download/v1.0.4/yubai-community.pem)，使用 JDK 中的 `keytool` 查看。无需在手机上安装证书。

```sh
keytool -printcert -file yubai-community.pem
```
