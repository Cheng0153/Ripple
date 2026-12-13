# Ripple 工程结构

应用使用 TypeScript 的严格模式。主进程负责持久化和原生窗口，两个渲染页面分别处理频谱与设置。两者只通过沙箱中的 preload 接口通信。

## 启动与数据流

```text
src/main/index.ts → application.ts → storage/config-store.ts
                         │              └─ core/config/migrations.ts
                         ├─ tray.ts
                         ├─ windows.ts → overlay/index.html
                         │             → settings/settings.html
                         ├─ capture.ts
                         └─ ipc.ts ↔ preload/index.ts ↔ renderer/settings
                                  ↳ renderer/overlay
```

- `src/types.ts` 定义配置、方案、编辑快照、渲染参数和跨进程接口。
- `src/main/application.ts` 组装窗口和托盘，保存对活动窗口的引用，并在预览或保存时发布渲染参数。音频、FFT 数组和逐帧图形都留在频谱窗口内。
- `src/main/ipc.ts` 校验编辑窗口身份。读操作返回编辑快照，预览不写盘，保存通过校验并写入成功后才更新当前配置。关闭编辑窗口丢弃预览。
- `src/core/config/schema.ts` 统一配置默认值、滑块上下限、步长、颜色归一化和校验。新增参数要同步更新类型、序列化字段、表单、卡片和单元测试。
- `src/core/presets.ts` 处理方案覆盖、收藏、删除、容量限制及同参数方案的选中状态。只读默认方案不计入七个自定义方案。
- `src/renderer/settings/state.ts` 保存已提交的快照和草稿。字段绑定、侧栏列表、事件协调分别在 fields、lists 和 index 中。

## 频谱处理

1. `main/capture.ts` 只响应活动频谱窗口主框架的音频请求。捕获后由 `renderer/overlay/audio.ts` 立即停止并移除视频轨道。连接序号用于清理过期的异步请求。
2. 音频分析器使用 8192 点 FFT。频谱在 `core/spectrum/processor.ts` 中按 Mel 或 Log 分段，保留段内峰值和分数边界采样，并根据经过时间计算上升与衰减。
3. `core/spectrum/smoothing.ts` 将空间滤波结果写入独立缓冲区，避免反馈给下一帧。平滑度变化时重新构造核。
4. `renderer/overlay/loop.ts` 管理帧调度。曲线绘制和状态提示分别位于 curve 和 notification。暂停后，提示消失时停止请求下一帧。

## 存储和兼容性

当前 JSON 格式为 `schemaVersion: 1`。旧版自适应点数按工作区宽度迁移，旧版粉红默认外观有单独的迁移标志。无效字段使用默认值，损坏的列表项可能被跳过。文件无法解析时尝试上一份备份，然后回退到默认值。运行模式不持久化。

配置和备份都在当前用户的 Electron 数据目录。保存时用同目录临时文件替换主文件。主文件不可读取时拒绝写入。备份只保留上一份，不替代长期备份。

## 测试与打包

- `out/lib` 是 TypeScript 编译的模块，供 Node 单元测试及 Electron 集成测试使用。
- `out/diagnostics` 为测试专用页面，带演示信号和可选回采探针。独立的测试目录位于 dist 下。
- `out/app` 是 esbuild 生成的发布代码与资源。正式包不包含测试入口、测试音生成器、TypeScript 源码或个人配置。
- `scripts/build.js` 使用当前操作系统和架构的 Electron 运行时生成应用。`scripts/release.mjs` 校验必需文件并生成 ZIP 与 SHA-256。
- GitHub Actions 在 Windows 和 macOS 分别执行检查、离线频谱测试、窗口测试和构建，上传工作流产物。对外发布和正式签名需单独处理。
