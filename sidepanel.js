// Sidepanel Script - 接收并显示来自 background 的数据

const contentArea = document.getElementById('content-area');
const promptSelect = document.getElementById('promptSelect');
const openSettingsBtn = document.getElementById('openSettings');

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

  // 监听 storage 变化（当在设置页面修改提示词时）
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'sync' && changes.prompts) {
      loadPrompts();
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
    <span class="ai-label">🤖 AI 分析结果</span>
    <div class="ai-content">${htmlContent}</div>
  `;

  contentArea.appendChild(aiDiv);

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

// HTML 转义函数，防止 XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

console.log('侧边栏脚本已加载');
