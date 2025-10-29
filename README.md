# AI Copy Assistant - Chrome 插件

这是一个智能的 Chrome 浏览器插件，用于监听网页上的复制事件，通过快捷键触发 AI 分析，并在侧边栏中显示结果。支持自定义系统提示词和 OpenAI 兼容的 API。

## ✨ 功能特性

- ✅ 监听网页上的复制（copy）事件，自动提取纯文本
- ✅ 过滤 HTML 标签和富文本格式，只保留纯文本内容
- ✅ 快捷键打开侧边栏（Ctrl/Cmd + Shift + 0）
- ✅ 快捷键触发 AI 分析（Ctrl/Cmd + Shift + 1）
- ✅ 使用最近一次复制的内容进行 AI 请求
- ✅ 支持自定义系统提示词，可添加/删除
- ✅ 内置两个默认提示词（JavaScript 算法题解答、翻译成中文）
- ✅ 在侧边栏（Side Panel）中显示 AI 响应
- ✅ Markdown 格式渲染，支持代码高亮和数学公式（KaTeX）
- ✅ 支持 OpenAI 兼容的 API（OpenAI、Claude、本地模型等）
- ✅ 完整的设置页面，配置 API 和管理提示词
- ✅ 解除网页复制限制功能

## 📁 文件结构

```
.
├── manifest.json       # 插件配置文件
├── content.js         # 内容脚本，监听网页事件
├── background.js      # 后台服务，处理 AI 请求
├── sidepanel.html     # 侧边栏 HTML
├── sidepanel.css      # 侧边栏样式
├── sidepanel.js       # 侧边栏脚本
├── options.html       # 设置页面 HTML
├── options.css        # 设置页面样式
├── options.js         # 设置页面脚本
├── icon.png          # 插件图标
└── README.md         # 说明文档
```

## 🚀 工作流程

1. **复制内容**

   - 用户在网页上复制文本（Ctrl/Cmd + C）
   - Content Script 捕获复制事件，提取纯文本
   - 纯文本发送到 Background，并在侧边栏显示

2. **触发 AI 分析**

   - 用户按下快捷键（Ctrl/Cmd + Shift + 1）
   - Background 使用最近一次复制的内容
   - 结合用户选择的系统提示词
   - 发起 OpenAI API 请求

3. **显示结果**
   - 侧边栏显示加载状态
   - AI 响应以 Markdown 格式渲染
   - 支持代码高亮、表格、列表等

## 📦 安装步骤

1. 打开 Chrome 浏览器
2. 访问 `chrome://extensions/`
3. 开启右上角的"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择本项目文件夹

### 🎹 快捷键说明

插件默认使用以下快捷键（安装后自动注册）：

- **打开侧边栏**：`Cmd+Shift+0`（Mac）或 `Ctrl+Shift+0`（Windows/Linux）
- **触发 AI 分析**：`Cmd+Shift+1`（Mac）或 `Ctrl+Shift+1`（Windows/Linux）

**如果快捷键不生效**，可能与其他扩展冲突，请访问 `chrome://extensions/shortcuts` 自定义快捷键。

💡 **提示**：也可以在插件设置页面点击"配置快捷键"按钮快速跳转

## ⚙️ 配置说明

### 1. 配置 API

点击插件图标旁的"设置"按钮，或右键插件图标选择"选项"：

- **API 端点**：填写 OpenAI 兼容的 API 地址

  - OpenAI: `https://api.openai.com/v1/chat/completions`
  - 其他兼容服务：根据服务商提供的地址填写

- **API Token**：填写你的 API 密钥

  - 格式通常为 `sk-...`

- **模型名称**：填写要使用的模型
  - OpenAI: `gpt-4o-mini`, `gpt-4`, `gpt-3.5-turbo` 等
  - Claude: `claude-3-5-sonnet-20241022` 等
  - 其他：根据服务商支持的模型填写

### 2. 管理系统提示词

在设置页面可以：

- **查看内置提示词**：

  - JavaScript 算法题解答
  - 翻译成中文

- **添加自定义提示词**：

  1. 填写提示词名称（例如："代码审查"）
  2. 填写提示词内容（例如："请审查以下代码，指出潜在问题"）
  3. 点击"添加提示词"按钮

- **删除提示词**：
  - 点击自定义提示词旁的"删除"按钮
  - 内置提示词无法删除
  - 删除当前选中的提示词会自动选择下一个

### 3. 在侧边栏选择提示词

- 打开侧边栏后，在顶部下拉框中选择要使用的提示词
- 选择会自动保存，下次使用时保持选中状态

## 🎯 使用方法

### 🎹 快捷键

| 功能         | Windows/Linux  | Mac           |
| ------------ | -------------- | ------------- |
| 打开侧边栏   | `Ctrl+Shift+0` | `Cmd+Shift+0` |
| 触发 AI 分析 | `Ctrl+Shift+1` | `Cmd+Shift+1` |

💡 **提示**：快捷键会自动注册。如需自定义，访问 `chrome://extensions/shortcuts`

### 操作步骤

1. **打开侧边栏**

   - 按 `Ctrl+Shift+0`（Mac: `Cmd+Shift+0`）
   - 或点击浏览器工具栏中的插件图标

2. **复制文本**

   - 在任意网页上选中文本
   - 按 Ctrl/Cmd + C 复制
   - 侧边栏会显示复制的纯文本内容

3. **触发 AI 分析**

   - 按下 `Ctrl+Shift+1`（Mac: `Cmd+Shift+1`）
   - 插件会显示"正在请求 AI 分析..."
   - AI 响应会以 Markdown 格式显示在复制内容下方

4. **查看结果**
   - AI 响应支持 Markdown 渲染
   - 代码块有语法高亮
   - 支持数学公式渲染（KaTeX）
   - 可以选择和复制响应内容

## 🎨 特色功能

### 纯文本提取

- 自动过滤 HTML 标签和富文本格式
- 保留文本的换行和基本结构
- 清理多余的空白字符

### 智能触发

- 只在按快捷键时发起 AI 请求
- 使用最近一次复制的内容
- 避免重复请求和不必要的 API 调用

### Markdown 渲染

- 标题、段落、列表
- 代码块（带语法高亮）
- 表格、引用、链接
- 自动添加 Markdown 格式要求到提示词

### 美观的 UI

- 现代化的设计风格
- 渐变色标题栏
- 清晰的内容层次
- 响应式布局

## 🔧 技术栈

- Chrome Extension Manifest V3
- Vanilla JavaScript
- Side Panel API
- Chrome Storage API
- Content Scripts
- Background Service Worker
- Marked.js (Markdown 渲染)

## 📝 注意事项

1. **API 配置**

   - 首次使用前必须在设置页面配置 API 信息
   - API Token 会保存在浏览器的同步存储中
   - 建议使用具有适当权限的 API Key

2. **网络请求**

   - AI 请求需要网络连接
   - 请求失败会显示错误信息
   - 支持所有 OpenAI 兼容的 API

3. **隐私安全**

   - 复制的内容会发送到配置的 API 端点
   - 不会保存历史记录
   - 只保留最近一次复制的内容

4. **快捷键**
   - 默认快捷键：Ctrl/Cmd + Shift + 1
   - 可以在 `content.js` 中修改
   - 确保快捷键不与其他插件冲突

## 🛠️ 自定义开发

### 修改快捷键

在 `content.js` 中找到以下代码：

```javascript
if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === '1') {
  // 修改 event.key 的值来改变快捷键
}
```

### 添加默认提示词

在 `options.js` 和 `sidepanel.js` 中修改 `DEFAULT_PROMPTS` 数组：

```javascript
const DEFAULT_PROMPTS = [
  {
    id: 'default-1',
    name: '你的提示词名称',
    content: '你的提示词内容',
    isDefault: true,
  },
  // 添加更多...
];
```

### 自定义 AI 请求参数

在 `background.js` 的 `handleAIRequest` 函数中修改：

```javascript
body: JSON.stringify({
  model: settings.modelName,
  messages: [...],
  temperature: 0.7,  // 修改这里
  // 添加其他参数...
}),
```

## 🐛 常见问题

**Q: 为什么点击快捷键没有反应？**
A: 请确保：

1. 已在设置页面配置 API 信息
2. 已复制过至少一次内容
3. 在侧边栏中选择了系统提示词
4. 检查浏览器控制台是否有错误信息

**Q: 出现 "Extension context invalidated" 错误？**
A: 这是因为扩展被重新加载或更新了。解决方法：

1. **刷新当前网页** - 最简单的方法
2. 如果是开发模式，每次修改代码后都需要刷新使用插件的网页
3. Chrome 会在一段时间后回收不活跃的 Service Worker，这是正常现象
4. 插件会每 30 秒检查一次连接状态，如果断开会在控制台提示

**Q: API 请求失败怎么办？**
A: 请检查：

1. API 端点地址是否正确
2. API Token 是否有效
3. 模型名称是否正确
4. 网络连接是否正常
5. API 配额是否充足

**Q: 如何使用本地 AI 模型？**
A: 只要本地模型提供 OpenAI 兼容的 API 接口，就可以使用。例如：

- Ollama: `http://localhost:11434/v1/chat/completions`
- LM Studio: `http://localhost:1234/v1/chat/completions`

**Q: 可以保存历史记录吗？**
A: 当前版本只保留最近一次复制的内容。如需历史记录功能，可以自行扩展 `background.js` 和 `sidepanel.js`。

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

**享受智能复制助手带来的便利！** 🎉
