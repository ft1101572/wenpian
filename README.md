# 问片 · VideoAsk

**简体中文** · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md)

把 YouTube 链接发到 Gemini 网页的小窗，并在 YouTube 右下角显示发送状态。扩展按浏览器界面语言显示简体中文、繁体中文、英语、日语或西班牙语，其他语言回退到英语。

## 从源码加载

1. 在 GitHub 点击 **Code → Download ZIP**，然后解压。
2. 打开 Edge 的 `edge://extensions` 或 Chrome 的 `chrome://extensions`，开启开发人员模式，选择「加载解压缩的扩展」，选中解压后的 `extension` 目录。
3. 刷新已打开的 YouTube 页。首次使用时在问片设置中同意发送选定的 YouTube 链接并保存。

## 使用

- 在 YouTube 视频页的空白处右键，选择「发送当前视频到 Gemini」或「带当前播放时间发送到 Gemini」。右键视频封面或链接可以发送该链接。浏览器可能将多个菜单项收进「问片」子菜单。
- 点击悬浮按钮、扩展图标或按 `Alt+Q`，可发送当前 YouTube 页面。按 `Alt+W` 可发送带当前播放时间的链接。两组快捷键可以在浏览器快捷键页面分别修改或清除，问片设置会显示实际绑定的按键。
- 带时间发送读取普通视频或 Shorts 的当前媒体播放位置，生成包含 `t` 的视频链接。播放器还没就绪、正在播广告或已切换到另一条视频时，提示重试。
- 默认只发送链接。高级设置可以开启「自动发送链接后预填追问草稿」，原来保存的模板可用作追问。扩展发送链接后才填草稿，追问由用户在 Gemini 中手动发送。
- 小窗约为 520 × 640，不主动取得焦点。有空闲显示器时优先使用它，否则定位在当前显示器的右下角。窗口保留用于查看回复。
- 发送状态区分正在打开、等待输入框、已提交、待手动发送与无法确认。已提交表示 Gemini 的输入框已清空，视频能否解读以 Gemini 的实际回复为准。失败时可在小窗复制相应链接或草稿。

## 验证和打包

```powershell
node --test tests/link-shuttle.test.mjs
```

发布时只打包 `extension` 的内容，并在 ZIP 根目录加入仓库的 `LICENSE`。确保根目录直接包含 `manifest.json`、`_locales` 和图标。

提审前在真实 Edge 和 Chrome 中验证已登录账户的纯链接发送、追问只填不发、普通和带时间的右键菜单、快捷键、悬浮按钮、发送状态，以及双屏和单屏窗口行为。使用公开 YouTube 测试链接，并在审核说明里写清 Gemini 登录要求。隐私页面草稿见 [PRIVACY.md](PRIVACY.md)。

上游 [Open with Gemini](https://github.com/michaljonik/open-with-gemini) 采用 [MIT 许可证](LICENSE)。问片是独立扩展。
