// Sidepanel Script - 接收并显示来自 background 的数据

const contentArea = document.getElementById('content-area');
const promptSelect = document.getElementById('promptSelect');
const openSettingsBtn = document.getElementById('openSettings');
const autoModeCheckbox = document.getElementById('autoMode');
const emptyHint = document.getElementById('emptyHint');

// 默认提示词
const DEFAULT_PROMPTS = [
  {
    id: 'default-1',
    name: 'JavaScript 算法题解答',
    content:
      '我会给你一些 js 算法题，你直接给我答案，要求是尽量简单通俗易懂的方式实现，不要炫技。',
    isDefault: true,
  },
  {
    id: 'default-2',
    name: '翻译成中文',
    content: '请将以下内容翻译成中文，保持原文的格式和语气。',
    isDefault: true,
  },
];

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadPrompts();
  await loadAutoMode();
  await loadFontSizes();
  setupEventListeners();

  // 请求最近一次复制的内容
  chrome.runtime.sendMessage({ type: 'GET_LAST_COPY' }, (response) => {
    if (response && response.data) {
      displayCopy(response.data);
    }
  });
});

// 加载提示词列表
async function loadPrompts() {
  const settings = await chrome.storage.sync.get([
    'prompts',
    'selectedPromptId',
  ]);
  let prompts = settings.prompts;

  // 如果是第一次使用（未定义），使用默认提示词
  if (prompts === undefined) {
    prompts = DEFAULT_PROMPTS;
    await chrome.storage.sync.set({ prompts });
  } else if (prompts === null || !Array.isArray(prompts)) {
    // 如果数据损坏，使用空数组
    prompts = [];
  }
  // 注意：如果 prompts.length === 0，说明用户主动删除了所有提示词，不要自动恢复

  // 填充下拉框
  if (prompts.length === 0) {
    promptSelect.innerHTML = '<option value="">无可用提示词</option>';
    return;
  }

  promptSelect.innerHTML = prompts
    .map(
      (prompt) =>
        `<option value="${prompt.id}">${escapeHtml(prompt.name)}${
          prompt.isDefault ? ' (内置)' : ''
        }</option>`
    )
    .join('');

  // 设置选中的提示词
  if (settings.selectedPromptId) {
    promptSelect.value = settings.selectedPromptId;
  } else {
    // 默认选中第一个
    promptSelect.value = prompts[0].id;
    await chrome.storage.sync.set({ selectedPromptId: prompts[0].id });
  }
}

// 加载自动模式状态
async function loadAutoMode() {
  const settings = await chrome.storage.sync.get(['autoMode']);
  const isAutoMode = settings.autoMode || false;
  autoModeCheckbox.checked = isAutoMode;
  updateEmptyHint(isAutoMode);
}

// 更新空状态提示文字
function updateEmptyHint(isAutoMode) {
  if (emptyHint) {
    emptyHint.textContent = isAutoMode
      ? '复制文本后自动触发 AI 分析'
      : '复制文本后按快捷键触发 AI';
  }
}

// 加载字号设置
async function loadFontSizes() {
  const settings = await chrome.storage.sync.get(['copyFontSize', 'aiFontSize']);
  const copyFontSize = settings.copyFontSize || 10;
  const aiFontSize = settings.aiFontSize || 10;
  
  // 应用字号设置
  applyFontSizes(copyFontSize, aiFontSize);
}

// 应用字号设置
function applyFontSizes(copyFontSize, aiFontSize) {
  // 创建或更新 style 标签
  let styleTag = document.getElementById('custom-font-sizes');
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'custom-font-sizes';
    document.head.appendChild(styleTag);
  }
  
  styleTag.textContent = `
    .copy-content {
      font-size: ${copyFontSize}px !important;
    }
    .ai-content,
    .ai-content p,
    .ai-content li,
    .ai-content blockquote,
    .ai-content a {
      font-size: ${aiFontSize}px !important;
    }
    .ai-content code {
      font-size: ${Math.max(aiFontSize - 1, 8)}px !important;
    }
    .ai-content pre code {
      font-size: ${Math.max(aiFontSize - 1, 8)}px !important;
    }
    .ai-content h1 {
      font-size: ${aiFontSize + 2}px !important;
    }
    .ai-content h2 {
      font-size: ${aiFontSize + 1}px !important;
    }
    .ai-content h3 {
      font-size: ${aiFontSize}px !important;
    }
    .ai-content table {
      font-size: ${Math.max(aiFontSize - 1, 8)}px !important;
    }
  `;
}

// 设置事件监听器
function setupEventListeners() {
  // 提示词选择变化
  promptSelect.addEventListener('change', async (e) => {
    await chrome.storage.sync.set({ selectedPromptId: e.target.value });
  });

  // 打开设置页面
  openSettingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 自动模式开关
  autoModeCheckbox.addEventListener('change', async (e) => {
    const isAutoMode = e.target.checked;
    await chrome.storage.sync.set({ autoMode: isAutoMode });
    updateEmptyHint(isAutoMode);
    
    // 通知 background 自动模式状态变化
    chrome.runtime.sendMessage({
      type: 'AUTO_MODE_CHANGED',
      enabled: isAutoMode,
    });
  });

  // 监听 storage 变化（当在设置页面修改提示词时）
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync' && changes.prompts) {
      loadPrompts();
    }
    if (namespace === 'sync' && changes.autoMode) {
      autoModeCheckbox.checked = changes.autoMode.newValue || false;
      updateEmptyHint(changes.autoMode.newValue || false);
    }
    if (namespace === 'sync' && (changes.copyFontSize || changes.aiFontSize)) {
      // 字号设置变化，重新加载
      loadFontSizes();
    }
  });
}

// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('侧边栏收到消息:', message);

  if (message.type === 'DISPLAY_COPY') {
    displayCopy(message.data);
  } else if (message.type === 'AI_LOADING') {
    displayLoading();
  } else if (message.type === 'AI_RESPONSE') {
    displayAIResponse(message.data);
  } else if (message.type === 'AI_STREAM_START') {
    displayStreamStart(message.data);
  } else if (message.type === 'AI_STREAM_CHUNK') {
    displayStreamChunk(message.data);
  } else if (message.type === 'AI_STREAM_END') {
    displayStreamEnd(message.data);
  } else if (message.type === 'AI_ERROR') {
    displayError(message.error);
  }

  return true;
});

// 显示复制内容
function displayCopy(data) {
  // 清除空状态
  const emptyState = contentArea.querySelector('.empty-state');
  if (emptyState) {
    emptyState.remove();
  }

  // 清除之前的内容（只保留最近一次）
  contentArea.innerHTML = '';

  const copyDiv = document.createElement('div');
  copyDiv.className = 'copy-display';
  copyDiv.innerHTML = `
    <div class="copy-label">📋 已复制内容</div>
    <div class="copy-content">${escapeHtml(data.text)}</div>
  `;

  contentArea.appendChild(copyDiv);
}

// 显示加载状态
function displayLoading() {
  // 移除之前的加载、AI 响应或错误状态
  const oldLoading = contentArea.querySelector('.loading-state');
  const oldAI = contentArea.querySelector('.ai-response');
  const oldError = contentArea.querySelector('.error-state');

  if (oldLoading) oldLoading.remove();
  if (oldAI) oldAI.remove();
  if (oldError) oldError.remove();

  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'loading-state';
  loadingDiv.innerHTML = `
    <div class="loading-spinner"></div>
    <div class="loading-text">正在请求 AI 分析...</div>
  `;

  contentArea.appendChild(loadingDiv);
}

// 显示 AI 响应
function displayAIResponse(data) {
  // 移除加载状态
  const loadingState = contentArea.querySelector('.loading-state');
  if (loadingState) {
    loadingState.remove();
  }

  // 移除之前的 AI 响应
  const oldAI = contentArea.querySelector('.ai-response');
  if (oldAI) {
    oldAI.remove();
  }

  // 渲染 Markdown
  const htmlContent = marked.parse(data.aiResponse);

  const aiDiv = document.createElement('div');
  aiDiv.className = 'ai-response';
  aiDiv.innerHTML = `
    <div class="ai-header">
      <span class="ai-label">🤖 AI 分析结果</span>
      <button class="copy-btn" title="复制内容">📋</button>
    </div>
    <div class="ai-content">${htmlContent}</div>
  `;

  contentArea.appendChild(aiDiv);

  // 绑定复制按钮事件
  const copyBtn = aiDiv.querySelector('.copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      copyAIContent(data.aiResponse, copyBtn);
    });
  }

  // 渲染数学公式
  const aiContent = aiDiv.querySelector('.ai-content');
  if (aiContent && window.renderMathInElement) {
    renderMathInElement(aiContent, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
      ],
      throwOnError: false,
    });
  }
}

// 显示错误
function displayError(errorMessage) {
  // 移除加载状态
  const loadingState = contentArea.querySelector('.loading-state');
  if (loadingState) {
    loadingState.remove();
  }

  // 移除之前的错误
  const oldError = contentArea.querySelector('.error-state');
  if (oldError) {
    oldError.remove();
  }

  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-state';
  errorDiv.innerHTML = `
    <div class="error-title">❌ 错误</div>
    <div class="error-message">${escapeHtml(errorMessage)}</div>
  `;

  contentArea.appendChild(errorDiv);
}

// 显示流式输出开始
function displayStreamStart(data) {
  // 移除加载状态
  const loadingState = contentArea.querySelector('.loading-state');
  if (loadingState) {
    loadingState.remove();
  }

  // 移除之前的 AI 响应
  const oldAI = contentArea.querySelector('.ai-response');
  if (oldAI) {
    oldAI.remove();
  }

  // 创建流式输出容器
  const aiDiv = document.createElement('div');
  aiDiv.className = 'ai-response ai-streaming';
  aiDiv.innerHTML = `
    <div class="ai-header">
      <span class="ai-label">🤖 AI 分析结果 <span class="streaming-indicator">●</span></span>
      <button class="copy-btn" title="复制内容" style="display: none;">📋</button>
    </div>
    <div class="ai-content" id="streamContent"></div>
  `;

  contentArea.appendChild(aiDiv);
}

// 显示流式输出数据块
function displayStreamChunk(data) {
  const streamContent = document.getElementById('streamContent');
  if (!streamContent) return;

  // 使用 fullResponse 来渲染完整的 Markdown
  const htmlContent = marked.parse(data.fullResponse);
  streamContent.innerHTML = htmlContent;

  // 渲染数学公式
  if (window.renderMathInElement) {
    renderMathInElement(streamContent, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
      ],
      throwOnError: false,
    });
  }

  // 自动滚动到底部
  streamContent.scrollTop = streamContent.scrollHeight;
}

// 显示流式输出结束
function displayStreamEnd(data) {
  const aiResponse = contentArea.querySelector('.ai-response');
  if (aiResponse) {
    // 移除流式输出标识
    aiResponse.classList.remove('ai-streaming');
    const indicator = aiResponse.querySelector('.streaming-indicator');
    if (indicator) {
      indicator.remove();
    }

    // 显示复制按钮
    const copyBtn = aiResponse.querySelector('.copy-btn');
    if (copyBtn) {
      copyBtn.style.display = 'block';
      copyBtn.addEventListener('click', () => {
        copyAIContent(data.aiResponse, copyBtn);
      });
    }
  }

  // 最终渲染完整内容
  const streamContent = document.getElementById('streamContent');
  if (streamContent) {
    const htmlContent = marked.parse(data.aiResponse);
    streamContent.innerHTML = htmlContent;

    // 最终渲染数学公式
    if (window.renderMathInElement) {
      renderMathInElement(streamContent, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
      });
    }
  }
}

// HTML 转义函数，防止 XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 复制 AI 内容到粘贴板
async function copyAIContent(text, button) {
  try {
    // 使用 Clipboard API 复制
    await navigator.clipboard.writeText(text);
    
    // 修改按钮显示，提供视觉反馈
    const originalText = button.textContent;
    button.textContent = '✅';
    button.style.color = '#4caf50';
    
    // 1.5 秒后恢复
    setTimeout(() => {
      button.textContent = originalText;
      button.style.color = '';
    }, 1500);
  } catch (err) {
    console.error('复制失败:', err);
    
    // 显示错误反馈
    button.textContent = '❌';
    button.style.color = '#f44336';
    
    setTimeout(() => {
      button.textContent = '📋';
      button.style.color = '';
    }, 1500);
  }
}

console.log('侧边栏脚本已加载');
