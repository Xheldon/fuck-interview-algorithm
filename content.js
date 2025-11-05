// Content Script - 监听网页上的复制事件

// 获取纯文本（过滤 HTML 标签和富文本格式）
function getPlainText() {
  const selection = window.getSelection();
  if (!selection.rangeCount) return '';

  // 获取选中的文本内容
  let text = selection.toString();

  // 如果选中的是 HTML 内容，尝试提取纯文本
  if (selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const fragment = range.cloneContents();

    // 创建临时 div 来处理 HTML
    const tempDiv = document.createElement('div');
    tempDiv.appendChild(fragment);

    // 获取纯文本，保留换行
    text = tempDiv.innerText || tempDiv.textContent || text;
  }

  // 清理文本
  text = text
    .trim() // 移除首尾空白
    .replace(/\n{3,}/g, '\n\n') // 将3个或以上连续换行替换为2个换行（保留一个空行）
    .replace(/[ \t]+$/gm, ''); // 移除每行末尾的空格和制表符

  return text;
}

// 检查扩展上下文是否有效
function isExtensionContextValid() {
  try {
    return chrome.runtime && chrome.runtime.id;
  } catch (e) {
    return false;
  }
}

// 发送复制事件到 background
function sendCopyEvent(text) {
  if (!text) return;

  // 检查扩展上下文是否有效
  if (!isExtensionContextValid()) {
    // console.log('扩展上下文已失效，可能需要刷新页面');
    return;
  }

  chrome.runtime
    .sendMessage({
      type: 'COPY_EVENT',
      data: {
        text: text,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      },
    })
    .catch((err) => {
      // 检查是否是上下文失效错误
      if (
        err.message &&
        err.message.includes('Extension context invalidated')
      ) {
        // console.log('扩展已重新加载，请刷新页面以恢复功能');
      } else {
        // console.log('发送消息失败:', err.message);
      }
    });
}

// 方案 1: 在捕获阶段监听 copy 事件（优先级最高，在冒泡之前）
document.addEventListener(
  'copy',
  (event) => {
    const plainText = getPlainText();
    sendCopyEvent(plainText);
  },
  true // 使用捕获阶段，这样即使页面阻止冒泡也能捕获到
);

// 方案 2: 监听剪贴板 API（现代浏览器支持）
// 定期检查剪贴板内容变化（作为备用方案）
let lastClipboardText = '';
let clipboardCheckInterval = null;

// 使用 Clipboard API 监听（需要用户交互后才能访问）
async function checkClipboard() {
  try {
    // 只在页面可见且有焦点时检查
    if (document.hidden || !document.hasFocus()) {
      return;
    }

    // 尝试读取剪贴板（需要权限）
    const text = await navigator.clipboard.readText();

    if (text && text !== lastClipboardText) {
      lastClipboardText = text;
      // 只有当文本与当前选中的文本相似时才发送（避免误报）
      const selectedText = getPlainText();
      if (selectedText && text.includes(selectedText)) {
        sendCopyEvent(text);
      }
    }
  } catch (err) {
    // 没有权限或其他错误，忽略
    // console.log('无法访问剪贴板:', err);
  }
}

// 方案 3: 监听键盘快捷键（Ctrl/Cmd+C）
document.addEventListener(
  'keydown',
  (event) => {
    // 检测 Ctrl+C (Windows/Linux) 或 Cmd+C (Mac)
    if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
      // 延迟一小段时间，确保复制操作已完成
      setTimeout(() => {
        const plainText = getPlainText();
        sendCopyEvent(plainText);
      }, 50);
    }
  },
  true // 捕获阶段
);

// 方案 4: 监听 beforecopy 事件（某些浏览器支持）
document.addEventListener(
  'beforecopy',
  (event) => {
    const plainText = getPlainText();
    if (plainText) {
      // 预先准备文本
      setTimeout(() => sendCopyEvent(plainText), 10);
    }
  },
  true
);

// 方案 5: 使用 MutationObserver 监听 Shadow DOM
// 为了处理使用 Shadow DOM 的富文本编辑器
function observeShadowRoots(root = document.body) {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          // 如果元素有 shadowRoot，也监听它
          if (node.shadowRoot) {
            attachCopyListenerToShadowRoot(node.shadowRoot);
          }
          // 递归检查子元素
          if (node.querySelectorAll) {
            node.querySelectorAll('*').forEach((child) => {
              if (child.shadowRoot) {
                attachCopyListenerToShadowRoot(child.shadowRoot);
              }
            });
          }
        }
      });
    });
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
  });

  return observer;
}

// 为 Shadow DOM 添加复制监听器
function attachCopyListenerToShadowRoot(shadowRoot) {
  shadowRoot.addEventListener(
    'copy',
    (event) => {
      const plainText = getPlainText();
      sendCopyEvent(plainText);
    },
    true
  );
}

// 检查现有的 Shadow DOM
function checkExistingShadowRoots() {
  document.querySelectorAll('*').forEach((element) => {
    if (element.shadowRoot) {
      attachCopyListenerToShadowRoot(element.shadowRoot);
    }
  });
}

// ========== 解除复制限制功能 ==========

// 注入 CSS 覆盖所有 user-select: none
function injectUnlockStyles() {
  const style = document.createElement('style');
  style.id = 'copy-assistant-unlock-style';
  style.textContent = `
    /* 强制允许选择文本 */
    * {
      -webkit-user-select: text !important;
      -moz-user-select: text !important;
      -ms-user-select: text !important;
      user-select: text !important;
    }
    
    /* 允许右键菜单 */
    body {
      -webkit-user-select: text !important;
      -moz-user-select: text !important;
      user-select: text !important;
    }
  `;

  // 尝试添加到 head，如果不存在则添加到 body
  const target = document.head || document.documentElement;
  target.appendChild(style);

  return style;
}

// 检测是否是程序化复制（网站按钮触发的复制，而非用户选择文本后复制）
function isProgrammaticCopy(event) {
  // 1. 检查是否有用户实际选中的文本
  const selection = window.getSelection();
  const hasUserSelection = selection && selection.toString().trim().length > 0;
  
  // 2. 检查目标元素是否是隐藏的 input/textarea（网站常用这种方式实现复制）
  const target = event.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
    const style = window.getComputedStyle(target);
    const isHidden = 
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0' ||
      style.position === 'absolute' && (
        parseInt(style.left) < -9999 || 
        parseInt(style.top) < -9999
      ) ||
      target.offsetWidth === 0 ||
      target.offsetHeight === 0;
    
    // 如果是隐藏的 input/textarea，说明是程序化复制
    if (isHidden) {
      return true;
    }
  }
  
  // 3. 如果没有用户选中的文本，但触发了 copy 事件，也可能是程序化复制
  // （比如通过 execCommand('copy') 或 clipboard API）
  if (!hasUserSelection && event.type === 'copy') {
    return true;
  }
  
  return false;
}

// 移除所有阻止复制的事件监听器
function removeBlockingEventListeners() {
  // 对于 selectstart 和 dragstart，阻止网页禁用选择功能
  ['selectstart', 'dragstart'].forEach((eventName) => {
    document.addEventListener(
      eventName,
      (e) => {
        // 阻止网页禁用文本选择，但不阻止传播
        // 这样用户可以选择文本，但不影响网页其他功能
        if (e.defaultPrevented) {
          // 如果网页试图阻止选择，我们允许它
          e.stopPropagation();
        }
      },
      true // 捕获阶段
    );
  });

  // 对于 copy 和 cut 事件，需要智能判断
  ['copy', 'cut'].forEach((eventName) => {
    document.addEventListener(
      eventName,
      (e) => {
        // 如果是程序化复制（按钮触发的），不阻止传播
        // 让网站的复制功能正常工作
        if (isProgrammaticCopy(e)) {
          return; // 不干预，让网站处理
        }
        
        // 如果是用户选择文本后的复制，也不需要阻止传播
        // 只有在网页明确阻止了复制时，才干预
        if (e.defaultPrevented) {
          // 网页试图阻止复制，我们阻止这个阻止行为
          e.stopPropagation();
        }
      },
      true // 捕获阶段
    );
  });

  // 移除 body 上的事件处理器（这些是网页用来禁止复制的）
  if (document.body) {
    ['oncopy', 'oncut', 'onselectstart', 'ondragstart'].forEach((handler) => {
      if (document.body[handler]) {
        document.body[handler] = null;
      }
    });
  }
}

// 移除元素上的复制限制属性
function unlockElement(element) {
  if (!element || element.nodeType !== Node.ELEMENT_NODE) return;

  // 移除 unselectable 属性
  if (element.hasAttribute('unselectable')) {
    element.removeAttribute('unselectable');
  }

  // 移除事件处理器属性（不包括 oncontextmenu，避免破坏自定义右键菜单）
  ['oncopy', 'oncut', 'onselectstart', 'ondragstart'].forEach((attr) => {
    if (element.hasAttribute(attr)) {
      element.removeAttribute(attr);
    }
    if (element[attr]) {
      element[attr] = null;
    }
  });

  // 移除内联样式中的 user-select
  if (element.style) {
    element.style.userSelect = 'text';
    element.style.webkitUserSelect = 'text';
    element.style.mozUserSelect = 'text';
    element.style.msUserSelect = 'text';
  }
}

// 递归解锁所有元素
function unlockAllElements(root = document.body) {
  if (!root) return;

  // 解锁当前元素
  unlockElement(root);

  // 解锁所有子元素
  const allElements = root.querySelectorAll('*');
  allElements.forEach((element) => {
    unlockElement(element);

    // 如果有 Shadow DOM，也解锁
    if (element.shadowRoot) {
      unlockAllElements(element.shadowRoot);
    }
  });
}

// 使用 MutationObserver 监听新添加的元素
function observeAndUnlock() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          unlockElement(node);

          // 解锁子元素
          if (node.querySelectorAll) {
            node.querySelectorAll('*').forEach(unlockElement);
          }

          // 如果有 Shadow DOM，也解锁
          if (node.shadowRoot) {
            unlockAllElements(node.shadowRoot);
          }
        }
      });
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['unselectable', 'oncopy', 'onselectstart'],
  });

  return observer;
}

// 执行解锁操作
async function performUnlock() {
  // console.log('🔓 开始解除复制限制...');

  // 1. 注入覆盖样式
  injectUnlockStyles();

  // 2. 移除阻止事件
  removeBlockingEventListeners();

  // 3. 解锁现有元素
  unlockAllElements();

  // 4. 监听新元素
  observeAndUnlock();

  // console.log('✅ 复制限制已解除');
}

// 检查是否启用解锁功能
async function checkUnlockSetting() {
  const settings = await chrome.storage.sync.get(['enableUnlockCopy']);
  return settings.enableUnlockCopy !== false; // 默认启用
}

// 初始化
async function init() {
  // 检查现有的 Shadow DOM
  checkExistingShadowRoots();

  // 开始观察新的 Shadow DOM
  observeShadowRoots();

  // console.log('Content script 已加载 - 多重复制事件监听已启用');
  // console.log('- 捕获阶段监听');
  // console.log('- 键盘快捷键监听');
  // console.log('- Shadow DOM 监听');

  // 检查是否启用解锁功能
  const unlockEnabled = await checkUnlockSetting();
  if (unlockEnabled) {
    performUnlock();
  }
}

// 监听来自 popup 或 background 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TOGGLE_UNLOCK') {
    if (message.enabled) {
      performUnlock();
      sendResponse({ success: true, message: '已解除复制限制' });
    } else {
      // 移除注入的样式
      const style = document.getElementById('copy-assistant-unlock-style');
      if (style) {
        style.remove();
      }
      sendResponse({ success: true, message: '已恢复原始限制' });
    }
  }
  return true;
});

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// 监听扩展上下文失效（页面长时间打开后扩展重新加载）
if (typeof chrome !== 'undefined' && chrome.runtime) {
  // 定期检查连接状态
  setInterval(() => {
    if (!isExtensionContextValid()) {
      // console.log('AI Copy Assistant: 扩展连接已断开，请刷新页面以恢复功能');
      // 可以选择在页面上显示一个提示
      // showReconnectNotification();
    }
  }, 30000); // 每30秒检查一次
}

// 针对特定网站的优化
const hostname = window.location.hostname;

// Notion 特殊处理
if (hostname.includes('notion.so') || hostname.includes('notion.site')) {
  // console.log('检测到 Notion，启用增强监听');
  // Notion 使用 contenteditable，额外监听
  setInterval(() => {
    const editable = document.querySelector('[contenteditable="true"]');
    if (editable && !editable.dataset.copyListenerAttached) {
      editable.dataset.copyListenerAttached = 'true';
      editable.addEventListener(
        'copy',
        (event) => {
          setTimeout(() => {
            const plainText = getPlainText();
            sendCopyEvent(plainText);
          }, 10);
        },
        true
      );
    }
  }, 1000);
}

// VSCode Web 特殊处理
if (hostname.includes('vscode.dev') || hostname.includes('github.dev')) {
  // console.log('检测到 VSCode Web，启用增强监听');
  // VSCode Web 使用 Monaco Editor
  setInterval(() => {
    const monaco = document.querySelector('.monaco-editor');
    if (monaco && !monaco.dataset.copyListenerAttached) {
      monaco.dataset.copyListenerAttached = 'true';
      monaco.addEventListener(
        'copy',
        (event) => {
          setTimeout(() => {
            const plainText = getPlainText();
            sendCopyEvent(plainText);
          }, 10);
        },
        true
      );
    }
  }, 1000);
}

// CodePen / JSFiddle 等在线编辑器
if (
  hostname.includes('codepen.io') ||
  hostname.includes('jsfiddle.net') ||
  hostname.includes('codesandbox.io')
) {
  // console.log('检测到在线代码编辑器，启用增强监听');
  setInterval(() => {
    const editors = document.querySelectorAll(
      '.CodeMirror, .ace_editor, [class*="editor"]'
    );
    editors.forEach((editor) => {
      if (!editor.dataset.copyListenerAttached) {
        editor.dataset.copyListenerAttached = 'true';
        editor.addEventListener(
          'copy',
          (event) => {
            setTimeout(() => {
              const plainText = getPlainText();
              sendCopyEvent(plainText);
            }, 10);
          },
          true
        );
      }
    });
  }, 1000);
}
