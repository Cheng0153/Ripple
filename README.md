<p align="center">
  <img src="assets/ripple.png" width="88" alt="Ripple 图标">
</p>

<h1 align="center">Ripple</h1>

Ripple 是一款桌面音乐可视化应用，以曲线实时显示系统音频的频谱。

Ripple 会对频谱数据进行增益调整和平滑处理。这些处理可能改变波峰的相对高度和形状，因此显示结果不适用于精密音频测量。

![播放 Jizue 的《Light》时，Ripple 在 Windows 任务栏上方显示的实时频谱](演示.png)

## 使用方法（Windows）

1. **启动应用**　完整解压 Windows 应用包，双击 `Ripple.exe`，程序会自动打开「自定义外观」窗口。
2. **播放音乐**　在浏览器或播放器中播放音乐，任务栏上方就会出现随声音起伏的曲线。Ripple 读取的是系统声音，无需选择播放器。
3. **调整外观**　修改线条颜色、粗细、波形高度或底部间距，实时预览效果。点击「保存」应用设置，或点击「还原」撤销未保存的修改。


关闭「自定义外观」窗口后，Ripple 会继续运行。要重新打开「自定义外观」窗口，可以右击系统托盘中的 Ripple 图标，选择「自定义外观…」，也可以再次双击 `Ripple.exe`。

要结束程序，请选择「退出 Ripple」。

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

