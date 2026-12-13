<p align="center">
  <img src="assets/ripple.png" width="88" alt="Ripple 图标">
</p>

<h1 align="center">Ripple</h1>

Ripple 是一款桌面音乐可视化应用，以曲线实时显示系统音频的频谱。

Ripple 会对频谱数据进行增益调整和平滑处理。这些处理可能改变波峰的相对高度和形状，因此显示结果不适用于精密音频测量。

![播放 Jizue 的《Light》时，Ripple 在 Windows 任务栏上方显示的实时频谱](docs/images/demo.png)

## 使用方法

完整解压对应平台的应用包，然后打开 Ripple。

在浏览器或播放器中播放音乐，屏幕底部就会出现随声音起伏的曲线。Ripple 读取系统声音，无需选择播放器。

在「自定义外观」中可以实时预览线条颜色、粗细、波形高度和底部间距。点击「保存」应用设置，或点击「还原」撤销未保存的修改。

关闭设置窗口后，Ripple 会继续运行。要结束程序，请从 Ripple 菜单选择「退出 Ripple」。

### Windows x64

双击 `Ripple.exe`，程序会自动打开「自定义外观」窗口。要重新打开设置，可右击系统托盘里的 Ripple 图标，选择「自定义外观…」，也可再次双击 `Ripple.exe`。

### macOS arm64（Apple Silicon）

打开 `Ripple.app`。点击屏幕顶部菜单栏里的 Ripple 图标，选择「自定义外观…」。

如果频谱没有反应，请在「系统设置 → 隐私与安全性 → 屏幕与系统音频录制」中检查权限，再从 Ripple 菜单选择「重新连接音频」。

<details>
<summary>预览设置界面</summary>

![自定义外观](docs/images/settings.png)

</details>

## 从源码运行

安装 Node.js 22 后，在项目根目录执行以下命令。

```sh
npm ci
npm start
```

