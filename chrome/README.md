# 薪动日常 · Chrome 版

在工具栏看今天已经走完的计薪进度，点击钱包看倒计时和估算收入。想把它留在页面旁边，可以点击右上角的侧边栏按钮。

[下载 Chrome 版 1.0.1](https://github.com/wekobear/salary-island/releases/download/chrome-v1.0.1/Salary-Island-Chrome-1.0.1.zip) · [查看隐私政策](PRIVACY.md) · [反馈问题](https://github.com/wekobear/salary-island/issues)

![使用虚构数据的面板演示](store/01-dashboard.png)

## 从 GitHub 安装

适用于桌面版 Chrome 120 及以上。下载上方扩展 ZIP，解压到一个准备长期保留的文件夹。请勿选择 GitHub 自动生成的整个仓库源代码压缩包。

1. 打开 `chrome://extensions`，开启「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择直接包含 `manifest.json` 的文件夹。
3. 在 Chrome 的扩展菜单中固定「薪动日常」。点击图标，选择「先看奶茶演示」体验虚构数据，或输入月薪与作息，预览并保存。

加载已解压的版本需要手动更新。更新前请保留原文件夹，覆盖其中的扩展文件后在扩展管理页点重新加载。卸载或换用不同扩展 ID 可能使原本机数据不可用。从 1.0.0 在原目录更新后，首次读取会自动加密旧记录。扩展用 AES-256-GCM 加密本机设置和记录。请勿随意清除浏览器中的扩展密钥，失去密钥后无法恢复。使用同一浏览器配置的人仍能打开面板查看数据。此版本不读取 Mac 应用的数据，也不自动与其他浏览器或安装渠道同步。

## 计薪规则

- 使用人民币，以工作时区的日期和当月计划计薪秒数估算。仅支持同日班次。只把你标为计薪的午休计入收入。临时休息或补班覆盖每周作息，节假日需要手动设置。
- 每次从时间和排班重新计算。面板关闭、电脑休眠或计时器暂停都不影响重新打开时的进度。工具栏只显示百分比，约每分钟更新，休息日不显示。隐私模式隐藏金额、目标与进度。
- 首次保存后的工作时区固定。修改月薪或作息从当天生效，保留过去的计薪结果。月中改变计划时，当月合计可能与月薪不同。
- 目标最多五项，分别比较金额，不从收入扣款。每日目标在工作时区午夜重置，跨天目标从开始日按每日整分累计。金额向下取整到分，速率仅供参考。
- 不连接银行，不计算个税或实际薪资发放。浏览器版聚焦计薪和小目标，不包含 Mac 版的媒体、系统硬件控制或账户额度读取。

## 验证与构建

在仓库的 chrome 目录中使用 Node.js 24、Python 3.10 或更新版本。发布包只包含本地运行文件和 GPL 许可，不包含测试依赖。

```sh
npm ci --ignore-scripts
npm test
npx playwright install chromium
npm run browser
npm run pack
```

浏览器测试在一次性 Chrome 配置文件中运行，可将 CHROME_BIN 设置为本机 Chrome for Testing 的可执行文件路径。设置 EXTENSION_DIR 可以对已解压的成品复测。测试使用合成薪酬，生成的演示截图放在 work/chrome-shots。打包输出位于 work/chrome-release，包含 ZIP 和 SHA256SUMS。

本扩展沿用仓库中的钱包图标，钱包 Canvas 根据原生 SalaryWalletArtwork.swift 实现。源代码与许可见[仓库 LICENSE](../LICENSE)。
