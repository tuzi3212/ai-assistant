let lastUserMessage = "";
let lastAIMessage = "";
const chatBox = document.getElementById("chatBox");
const inputBox = document.getElementById("input");
const sendBtn = document.getElementById("sendBtn");
const API_BASE = (window.API_BASE_URL || window.location.origin).replace(/\/$/, "");

// --- 实用工具函数 ---

/**
 * 确保聊天框始终滚动到底部，带有平滑动画。
 */
function scrollChatToBottom() {
  chatBox.scrollTo({
    top: chatBox.scrollHeight,
    behavior: "smooth"
  });
}

/**
 * 打字机效果函数
 */
function typeWriterEffect(element, text, speed = 18) {
  let index = 0;
  function typing() {
    if (index < text.length) {
      element.innerHTML += text.charAt(index); 
      index++;
      // 每次打字都平滑滚动
      scrollChatToBottom(); 
      setTimeout(typing, speed);
    } else {
        // 打字结束后，重新高亮代码块 (如果需要)
        const bubble = element.closest('.bubble');
        if (bubble.classList.contains('markdown-output')) {
            setTimeout(() => {
                bubble.querySelectorAll("pre code").forEach(block => {
                    hljs.highlightElement(block);
                });
            }, 30);
        }
        // 🚨 历史记录功能已删除，这里不再调用 saveHistory()
    }
  }
  typing();
}

/**
 * 创建一个骨架屏（加载动画）元素
 */
function createSkeletonMessage() {
    const loadingMsg = document.createElement("div");
    loadingMsg.className = "msg ai loading";
    loadingMsg.innerHTML = `
        <div class="skeleton">
            <div class="skeleton-line" style="width: 90%;"></div>
            <div class="skeleton-line" style="width: 70%;"></div>
            <div class="skeleton-line" style="width: 85%;"></div>
        </div>
    `;
    chatBox.appendChild(loadingMsg);
    scrollChatToBottom();
    return loadingMsg;
}

// --- 聊天功能核心逻辑 ---

/**
 * 发送消息
 */
async function sendMessage() {
  const text = inputBox.value.trim();
  if (!text) return;

  // 1. 记录和显示用户消息
  lastUserMessage = text;
  const userMsg = document.createElement("div");
  userMsg.className = "msg user";
  userMsg.innerHTML = `<div class="bubble">${text}</div>`;
  chatBox.appendChild(userMsg);

  // 2. 清空输入框并重置其高度
  inputBox.value = "";
  adjustInputHeight();
  sendBtn.disabled = true;

  // 3. 显示加载骨架屏
  const loadingMsg = createSkeletonMessage();

  try {
    const apiUrl = `${API_BASE}/ask`;
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: text })
    });

    if (!res.ok) {
      throw new Error(`服务器返回错误状态: ${res.status}`);
    }

    const data = await res.json();
    lastAIMessage = data.reply || "AI 返回内容为空";

    // 4. 处理 Markdown 渲染和打字机效果
    const hasMarkdown = /[`#*>\-]|```/.test(lastAIMessage);

    loadingMsg.classList.remove('loading'); 

    if (hasMarkdown) {
      const html = marked.parse(lastAIMessage);
      loadingMsg.innerHTML = `<div class="bubble markdown-output"><span class="typewriter"></span></div>`;
      const writer = loadingMsg.querySelector(".typewriter");
      typeWriterEffect(writer, html);
    } else {
      loadingMsg.innerHTML = `<div class="bubble"><span class="typewriter"></span></div>`;
      const writer = loadingMsg.querySelector(".typewriter");
      typeWriterEffect(writer, lastAIMessage);
    }

  } catch (err) {
    // 5. 失败处理
    loadingMsg.classList.remove('loading');
    loadingMsg.innerHTML = `<div class="bubble" style="background: #ff5959; color: #fff; border: none;">🚨 调用失败：${err.message}</div>`;
    scrollChatToBottom();
  } finally {
    sendBtn.disabled = false;
  }
}

// --- 事件监听和绑定 ---

/**
 * 🚨 历史记录加载功能已移除
 * window.addEventListener("DOMContentLoaded", loadHistory);
 */

// 输入框高度自适应
function adjustInputHeight() {
    inputBox.style.height = 'auto'; 
    const newHeight = Math.min(inputBox.scrollHeight, 120); 
    inputBox.style.height = newHeight + 'px';
}
inputBox.addEventListener('input', adjustInputHeight);


// Enter 键发送
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// 首次加载时应用主题 (历史记录加载中包含了主题加载，现在需要单独拿出来)
window.addEventListener("DOMContentLoaded", () => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") {
        document.body.classList.add("dark");
    }
    updateThemeButton();
});

// --- 导航栏操作 ---

/**
 * 重新发送最后一条用户消息
 */
function retry() {
  if (!lastUserMessage) return alert("没有可重新生成的内容");
  inputBox.value = lastUserMessage;
  adjustInputHeight();
  sendMessage();
}

/**
 * 导出聊天记录
 */
function exportChat() {
  const text = chatBox.innerText; 
  const blob = new Blob([text], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `chat_export_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
}

/**
 * 清空聊天记录
 */
function clearChat() {
  if (confirm("确定要清空所有聊天记录吗？")) {
    chatBox.innerHTML = "";
    lastUserMessage = "";
    lastAIMessage = "";
    // 🚨 历史记录功能已删除，这里不再操作 localStorage.setItem("chatHistory")
  }
}

/**
 * 更新主题切换按钮的图标
 */
function updateThemeButton() {
    const navToggle = document.getElementById("themeToggleNav");
    if (navToggle) {
        navToggle.innerHTML = document.body.classList.contains("dark") ? "🌞" : "🌙";
    }
}

/**
 * 切换主题模式
 */
function toggleTheme() {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  updateThemeButton();
}


// --- 绑定到 Window ---
window.sendMessage = sendMessage;
window.retry = retry;
window.exportChat = exportChat;
window.clearChat = clearChat;
window.toggleTheme = toggleTheme;
