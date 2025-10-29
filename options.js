// Options Page Script - 设置页面逻辑

// 默认提示词
const DEFAULT_PROMPTS = [
  {
    id: 'default-1',
    name: 'JavaScript 算法题解答',
    content:
      '我会给你一些 js 算法题，你直接给我答案，要求是尽量简单通俗易懂的方式实现，追求效率，不要炫技。始终使用中文作答。',
    isDefault: true,
  },
  {
    id: 'default-2',
    name: '翻译成中文',
    content: '请将以下内容翻译成中文，保持原文的格式和语气。',
    isDefault: true,
  },
];

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await loadCurrentShortcut();
  setupEventListeners();
});

// 加载设置
async function loadSettings() {
  const settings = await chrome.storage.sync.get([
    'apiEndpoint',
    'apiToken',
    'modelName',
    'prompts',
    'enableUnlockCopy',
  ]);

  // 加载 API 配置
  document.getElementById('apiEndpoint').value =
    settings.apiEndpoint || 'https://api.openai.com/v1/chat/completions';
  document.getElementById('apiToken').value = settings.apiToken || '';
  document.getElementById('modelName').value =
    settings.modelName || 'gpt-4o-mini';

  // 加载解除复制限制设置
  document.getElementById('enableUnlockCopy').checked =
    settings.enableUnlockCopy !== false; // 默认启用

  // 加载提示词列表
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

  renderPromptsList(prompts);
}

// 加载当前快捷键
async function loadCurrentShortcut() {
  try {
    const commands = await chrome.commands.getAll();

    // 调试：打印所有命令
    console.log('所有快捷键命令:', commands);

    // 检测操作系统
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;

    // 查找两个命令
    const executeActionCommand = commands.find(
      (cmd) => cmd.name === '_execute_action'
    );
    const triggerAICommand = commands.find(
      (cmd) => cmd.name === 'trigger-ai-analysis'
    );

    console.log('激活扩展命令:', executeActionCommand);
    console.log('触发AI命令:', triggerAICommand);

    const shortcutValueEl = document.getElementById('shortcutValue');

    // 默认快捷键
    const defaultOpenShortcut = isMac ? 'Cmd+Shift+0' : 'Ctrl+Shift+0';
    const defaultTriggerShortcut = isMac ? 'Cmd+Shift+1' : 'Ctrl+Shift+1';

    // 检查快捷键是否已设置
    const hasOpenShortcut =
      executeActionCommand?.shortcut &&
      executeActionCommand.shortcut.trim() !== '';
    const hasTriggerShortcut =
      triggerAICommand?.shortcut && triggerAICommand.shortcut.trim() !== '';

    // 显示快捷键状态
    if (hasOpenShortcut && hasTriggerShortcut) {
      // 两个都已设置
      shortcutValueEl.innerHTML = `
        <div style="line-height: 1.8;">
          <div style="margin-bottom: 6px;">
            <strong>打开侧边栏：</strong> <code style="background: #e8f5e9; padding: 4px 8px; border-radius: 3px; color: #2e7d32; font-weight: 600;">${executeActionCommand.shortcut}</code>
          </div>
          <div>
            <strong>触发 AI 分析：</strong> <code style="background: #e8f5e9; padding: 4px 8px; border-radius: 3px; color: #2e7d32; font-weight: 600;">${triggerAICommand.shortcut}</code>
          </div>
        </div>
      `;
      shortcutValueEl.classList.remove('not-set');
    } else {
      // 至少有一个未设置
      shortcutValueEl.innerHTML = `
        <div style="padding: 12px; background: #fff3cd; border-radius: 6px; border-left: 4px solid #ffc107; margin-top: -12px; margin-left: -15px; margin-right: -15px; margin-bottom: -12px;">
          <div style="margin-bottom: 8px; color: #856404;">
            ⚠️ <strong>快捷键尚未激活</strong>
          </div>
          <div style="font-size: 13px; color: #856404; margin-bottom: 12px;">
            建议设置以下快捷键：
          </div>
          <div style="font-size: 13px; margin-bottom: 6px;">
            <strong>打开侧边栏：</strong> <code style="background: white; padding: 2px 6px; border-radius: 3px;">${defaultOpenShortcut}</code>
            ${
              hasOpenShortcut
                ? ' <span style="color: #2e7d32;">✓ 已设置</span>'
                : ' <span style="color: #d32f2f;">✗ 未设置</span>'
            }
          </div>
          <div style="font-size: 13px;">
            <strong>触发 AI 分析：</strong> <code style="background: white; padding: 2px 6px; border-radius: 3px;">${defaultTriggerShortcut}</code>
            ${
              hasTriggerShortcut
                ? ' <span style="color: #2e7d32;">✓ 已设置</span>'
                : ' <span style="color: #d32f2f;">✗ 未设置</span>'
            }
          </div>
        </div>
      `;
      shortcutValueEl.classList.add('not-set');
    }
  } catch (error) {
    console.error('获取快捷键失败:', error);
    document.getElementById('shortcutValue').textContent = '无法获取';
  }
}

// 渲染提示词列表
function renderPromptsList(prompts) {
  const promptsList = document.getElementById('promptsList');

  if (!prompts || prompts.length === 0) {
    promptsList.innerHTML = `
      <div class="empty-prompts">
        <p>暂无提示词，请添加新的提示词</p>
      </div>
    `;
    return;
  }

  promptsList.innerHTML = prompts
    .map(
      (prompt) => `
    <div class="prompt-item ${prompt.isDefault ? 'default' : ''}">
      <div class="prompt-header">
        <div>
          <span class="prompt-name">${escapeHtml(prompt.name)}</span>
          ${prompt.isDefault ? '<span class="prompt-badge">内置</span>' : ''}
        </div>
        <button class="btn btn-danger" data-prompt-id="${
          prompt.id
        }">✕ 删除</button>
      </div>
      <div class="prompt-content">${escapeHtml(prompt.content)}</div>
    </div>
  `
    )
    .join('');

  // 为所有删除按钮添加事件监听器
  const deleteButtons = promptsList.querySelectorAll('.btn-danger');
  deleteButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const promptId = button.getAttribute('data-prompt-id');
      deletePrompt(promptId);
    });
  });
}

// 设置事件监听器
function setupEventListeners() {
  // 保存 API 配置
  document
    .getElementById('saveApiConfig')
    .addEventListener('click', async () => {
      const apiEndpoint = document.getElementById('apiEndpoint').value.trim();
      const apiToken = document.getElementById('apiToken').value.trim();
      const modelName = document.getElementById('modelName').value.trim();

      if (!apiEndpoint || !apiToken || !modelName) {
        showStatus('apiSaveStatus', '请填写所有字段', 'error');
        return;
      }

      await chrome.storage.sync.set({
        apiEndpoint,
        apiToken,
        modelName,
      });

      showStatus('apiSaveStatus', '✓ 保存成功', 'success');
    });

  // 打开快捷键配置页面
  document
    .getElementById('openShortcuts')
    .addEventListener('click', async () => {
      chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

      // 3秒后重新加载快捷键（给用户时间配置）
      setTimeout(async () => {
        await loadCurrentShortcut();
      }, 3000);
    });

  // 解除复制限制开关
  document
    .getElementById('enableUnlockCopy')
    .addEventListener('change', async (e) => {
      const enabled = e.target.checked;
      await chrome.storage.sync.set({ enableUnlockCopy: enabled });

      // 通知所有标签页更新设置
      const tabs = await chrome.tabs.query({});
      tabs.forEach((tab) => {
        chrome.tabs
          .sendMessage(tab.id, {
            type: 'TOGGLE_UNLOCK',
            enabled: enabled,
          })
          .catch(() => {
            // 某些标签页可能无法接收消息（如 chrome:// 页面），忽略错误
          });
      });
    });

  // 添加新提示词
  document.getElementById('addPrompt').addEventListener('click', async () => {
    const name = document.getElementById('newPromptName').value.trim();
    const content = document.getElementById('newPromptContent').value.trim();

    if (!name || !content) {
      alert('请填写提示词名称和内容');
      return;
    }

    const settings = await chrome.storage.sync.get(['prompts']);
    const prompts = settings.prompts || DEFAULT_PROMPTS;

    const newPrompt = {
      id: 'custom-' + Date.now(),
      name,
      content,
      isDefault: false,
    };

    prompts.push(newPrompt);
    await chrome.storage.sync.set({ prompts });

    // 清空输入框
    document.getElementById('newPromptName').value = '';
    document.getElementById('newPromptContent').value = '';

    // 重新渲染列表
    renderPromptsList(prompts);
  });
}

// 删除提示词
async function deletePrompt(promptId) {
  const settings = await chrome.storage.sync.get([
    'prompts',
    'selectedPromptId',
  ]);
  let prompts = settings.prompts || [];

  // 找到要删除的提示词
  const promptToDelete = prompts.find((p) => p.id === promptId);
  const promptName = promptToDelete ? promptToDelete.name : '该提示词';

  if (!confirm(`确定要删除"${promptName}"吗？`)) {
    return;
  }

  // 删除提示词
  prompts = prompts.filter((p) => p.id !== promptId);

  // 如果删除后没有提示词了，警告用户
  if (prompts.length === 0) {
    alert(
      '⚠️ 警告：你删除了所有提示词！\n\n建议至少保留一个提示词，否则无法使用 AI 功能。\n\n你可以稍后添加新的提示词。'
    );
  }

  // 如果删除的是当前选中的提示词，自动选择下一个
  if (settings.selectedPromptId === promptId) {
    if (prompts.length > 0) {
      await chrome.storage.sync.set({
        prompts,
        selectedPromptId: prompts[0].id,
      });
    } else {
      // 如果没有提示词了，清除选中状态
      await chrome.storage.sync.set({
        prompts,
        selectedPromptId: null,
      });
    }
  } else {
    await chrome.storage.sync.set({ prompts });
  }

  renderPromptsList(prompts);
}

// 显示保存状态
function showStatus(elementId, message, type) {
  const statusElement = document.getElementById(elementId);
  statusElement.textContent = message;
  statusElement.className = `save-status ${type}`;

  setTimeout(() => {
    statusElement.textContent = '';
    statusElement.className = 'save-status';
  }, 3000);
}

// HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
