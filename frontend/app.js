let lastUserMessage = "";
let lastAIMessage = "";

function saveHistory() {
  localStorage.setItem("chatHistory", document.getElementById("chatBox").innerHTML);
}

function loadHistory() {
  const data = localStorage.getItem("chatHistory");
  if (data) {
    document.getElementById("chatBox").innerHTML = data;
  }
}

function typeWriterEffect(element, text, speed = 18) {
  let index = 0;
  function typing() {
    if (index < text.length) {
      element.innerHTML += text.charAt(index);
      index++;
      element.parentElement.parentElement.scrollTo({
        top: element.parentElement.parentElement.scrollHeight,
        behavior: "smooth"
      });
      setTimeout(typing, speed);
    }
  }
  typing();
}

window.addEventListener("DOMContentLoaded", loadHistory);

async function sendMessage() {
  const inputBox = document.getElementById("input");
  const text = inputBox.value.trim();
  const chatBox = document.getElementById("chatBox");

  if (!text) return;

  lastUserMessage = text;

  const userMsg = document.createElement("div");
  userMsg.className = "msg user";
  userMsg.innerHTML = `<div class="bubble">${text}</div>`;
  chatBox.appendChild(userMsg);
  chatBox.scrollTop = chatBox.scrollHeight;

  inputBox.value = "";

  const loadingMsg = document.createElement("div");
  loadingMsg.className = "msg ai";
  loadingMsg.innerHTML = `<div class="bubble">AI 正在思考中...</div>`;
  chatBox.appendChild(loadingMsg);
  chatBox.scrollTop = chatBox.scrollHeight;
  saveHistory();

  try {
    const apiUrl = "http://127.0.0.1:8000/ask";  // 使用本地IP地址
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

    const hasMarkdown = /[`#*>\-]|```/.test(lastAIMessage);

    if (hasMarkdown) {
      const html = marked.parse(lastAIMessage);
      loadingMsg.innerHTML = `<div class="bubble markdown-output">${html}</div>`;
      setTimeout(() => {
        document.querySelectorAll("pre code").forEach(block => {
          hljs.highlightElement(block);
        });
      }, 30);
    } else {
      loadingMsg.innerHTML = `<div class="bubble"><span class="typewriter"></span></div>`;
      const writer = loadingMsg.querySelector(".typewriter");
      typeWriterEffect(writer, lastAIMessage);
    }

    saveHistory();
  } catch (err) {
    loadingMsg.innerHTML = `<div class="bubble">调用失败：${err.message}</div>`;
    chatBox.scrollTop = chatBox.scrollHeight;
    saveHistory();
  }
}

function retry() {
  if (!lastUserMessage) return alert("没有可重新生成的内容");
  document.getElementById("input").value = lastUserMessage;
  sendMessage();
}

function exportChat() {
  const text = document.getElementById("chatBox").innerText;
  const blob = new Blob([text], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "chat.txt";
  a.click();
}

document.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendMessage();
  }
});

function toggleTheme() {
  document.body.classList.toggle("dark");
  const btn = document.getElementById("themeToggle");
  btn.innerHTML = document.body.classList.contains("dark") ? "🌞" : "🌙";
}

window.sendMessage = sendMessage;
window.retry = retry;
window.exportChat = exportChat;
window.clearChat = function () {
  document.getElementById("chatBox").innerHTML = "";
  saveHistory();
};
window.loadHistory = loadHistory;
window.renderMarkdown = text => marked.parse(text);