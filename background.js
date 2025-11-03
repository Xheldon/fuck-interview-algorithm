// Background Service Worker - 处理来自 content script 的消息

// 存储最近一次复制的内容
let lastCopyData = null;

// 监听插件图标点击事件，打开侧边栏
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});

// 监听快捷键命令
chrome.commands.onCommand.addListener((command) => {
  // console.log('收到快捷键命令:', command);

  if (command === 'trigger-ai-analysis') {
    // 触发 AI 分析
    handleAIRequest({ timestamp: new Date().toISOString() });
  }
});

// 监听来自 content script 和 sidepanel 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // console.log('收到消息:', message);

  if (message.type === 'COPY_EVENT') {
    // 保存最近一次复制的内容
    lastCopyData = {
      text: message.data.text,
      url: message.data.url,
      timestamp: message.data.timestamp,
    };

    // 将复制内容发送到侧边栏显示
    broadcastToSidePanel({
      type: 'DISPLAY_COPY',
      data: lastCopyData,
    });

    // 检查是否启用自动模式
    chrome.storage.sync.get(['autoMode'], (settings) => {
      if (settings.autoMode) {
        // 自动模式开启，自动触发 AI 分析
        handleAIRequest({ timestamp: new Date().toISOString() });
      }
    });
  } else if (message.type === 'SHORTCUT_EVENT') {
    // 快捷键触发 AI 请求（保留用于兼容性）
    handleAIRequest(message.data);
  } else if (message.type === 'GET_LAST_COPY') {
    // 侧边栏请求最近一次复制的内容
    sendResponse({ data: lastCopyData });
  } else if (message.type === 'AUTO_MODE_CHANGED') {
    // 自动模式状态变化（用于日志或其他处理）
    console.log('自动模式状态:', message.enabled ? '开启' : '关闭');
  }

  return true;
});

// 处理 AI 请求
async function handleAIRequest(eventData) {
  // 检查是否有复制内容
  if (!lastCopyData || !lastCopyData.text) {
    broadcastToSidePanel({
      type: 'AI_ERROR',
      error: '没有可用的复制内容，请先复制一些文本',
    });
    return;
  }

  // 通知侧边栏开始加载
  broadcastToSidePanel({
    type: 'AI_LOADING',
    data: {
      copyData: lastCopyData,
      timestamp: eventData.timestamp,
    },
  });

  try {
    // 获取设置
    const settings = await chrome.storage.sync.get([
      'apiEndpoint',
      'apiToken',
      'modelName',
      'temperature',
      'enableStream',
      'selectedPromptId',
      'prompts',
    ]);

    // 检查 API 配置
    if (!settings.apiEndpoint || !settings.apiToken || !settings.modelName) {
      throw new Error('请先在设置页面配置 API 信息');
    }

    // 获取温度参数，默认 0.3
    const temperature = settings.temperature !== undefined ? settings.temperature : 0.3;
    
    // 获取流式输出设置，默认关闭
    const enableStream = settings.enableStream || false;

    // 默认提示词（与 options.js 和 sidepanel.js 保持一致）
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

    // 获取提示词列表
    let prompts = settings.prompts;

    // 如果是第一次使用（未定义），使用默认提示词
    if (prompts === undefined) {
      prompts = DEFAULT_PROMPTS;
      await chrome.storage.sync.set({ prompts });
    } else if (prompts === null || !Array.isArray(prompts)) {
      // 如果数据损坏，使用空数组
      prompts = [];
    }
    // 注意：如果 prompts.length === 0，说明用户主动删除了所有提示词

    // 检查是否有可用的提示词
    if (prompts.length === 0) {
      throw new Error('没有可用的系统提示词，请在设置页面添加至少一个提示词');
    }

    // 获取选中的提示词 ID，如果没有则使用第一个
    let selectedPromptId = settings.selectedPromptId;
    if (!selectedPromptId && prompts.length > 0) {
      selectedPromptId = prompts[0].id;
      // 保存默认选择
      await chrome.storage.sync.set({ selectedPromptId });
    }

    // 查找选中的提示词
    const selectedPrompt = prompts.find((p) => p.id === selectedPromptId);

    if (!selectedPrompt) {
      throw new Error('未找到选中的系统提示词，请在侧边栏重新选择');
    }

    // 构建系统提示词（强制添加 Markdown 格式要求）
    const systemPrompt =
      selectedPrompt.content +
      '\n\n如果我要求代码相关的回答，请使用 Markdown 格式返回你的回答，确保代码块使用正确的语法高亮标记。其他情况请使用纯文本回答。';

    // 根据是否启用流式输出选择不同的处理方式
    if (enableStream) {
      // 流式输出
      await handleStreamResponse(settings, systemPrompt, temperature, selectedPrompt);
    } else {
      // 非流式输出（一次性返回）
      await handleNormalResponse(settings, systemPrompt, temperature, selectedPrompt);
    }
  } catch (error) {
    console.error('AI 请求失败:', error);
    broadcastToSidePanel({
      type: 'AI_ERROR',
      error: error.message || '请求失败，请检查网络和 API 配置',
    });
  }
}

// 处理非流式响应
async function handleNormalResponse(settings, systemPrompt, temperature, selectedPrompt) {
  const response = await fetch(settings.apiEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiToken}`,
    },
    body: JSON.stringify({
      model: settings.modelName,
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: lastCopyData.text,
        },
      ],
      temperature: temperature,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      errorData.error?.message || `API 请求失败: ${response.status}`
    );
  }

  const data = await response.json();
  const aiResponse = data.choices?.[0]?.message?.content;

  if (!aiResponse) {
    throw new Error('AI 返回的响应为空');
  }

  // 发送 AI 响应到侧边栏
  broadcastToSidePanel({
    type: 'AI_RESPONSE',
    data: {
      copyData: lastCopyData,
      aiResponse: aiResponse,
      promptName: selectedPrompt.name,
      timestamp: new Date().toISOString(),
      isStream: false,
    },
  });
}

// 处理流式响应
async function handleStreamResponse(settings, systemPrompt, temperature, selectedPrompt) {
  const response = await fetch(settings.apiEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiToken}`,
    },
    body: JSON.stringify({
      model: settings.modelName,
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: lastCopyData.text,
        },
      ],
      temperature: temperature,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      errorData.error?.message || `API 请求失败: ${response.status}`
    );
  }

  // 通知侧边栏开始流式输出
  broadcastToSidePanel({
    type: 'AI_STREAM_START',
    data: {
      copyData: lastCopyData,
      promptName: selectedPrompt.name,
      timestamp: new Date().toISOString(),
    },
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullResponse = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmedLine = line.trim();
        if (!trimmedLine || trimmedLine === 'data: [DONE]') {
          continue;
        }

        if (trimmedLine.startsWith('data: ')) {
          try {
            const jsonStr = trimmedLine.slice(6);
            const data = JSON.parse(jsonStr);
            const content = data.choices?.[0]?.delta?.content;

            if (content) {
              fullResponse += content;
              // 发送流式数据块到侧边栏
              broadcastToSidePanel({
                type: 'AI_STREAM_CHUNK',
                data: {
                  chunk: content,
                  fullResponse: fullResponse,
                },
              });
            }
          } catch (parseError) {
            console.error('解析流式数据失败:', parseError, trimmedLine);
          }
        }
      }
    }

    // 流式输出完成
    broadcastToSidePanel({
      type: 'AI_STREAM_END',
      data: {
        copyData: lastCopyData,
        aiResponse: fullResponse,
        promptName: selectedPrompt.name,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (streamError) {
    console.error('流式读取失败:', streamError);
    throw new Error('流式输出中断: ' + streamError.message);
  }
}

// 广播消息到所有侧边栏实例
function broadcastToSidePanel(message) {
  chrome.runtime.sendMessage(message).catch((err) => {
    // console.log('侧边栏可能未打开:', err);
  });
}

console.log('Background service worker 已启动');

// 监听 service worker 的生命周期
self.addEventListener('install', (event) => {
  // console.log('Service Worker: 安装中...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // console.log('Service Worker: 激活中...');
  event.waitUntil(clients.claim());
});

// 定期保持 service worker 活跃（可选，用于调试）
// 注意：不建议在生产环境中使用，因为会消耗资源
if (typeof setInterval !== 'undefined') {
  // 每 20 秒记录一次，表示 service worker 仍然活跃
  setInterval(() => {
    // console.log('Service Worker: 仍在运行');
  }, 20000);
}
