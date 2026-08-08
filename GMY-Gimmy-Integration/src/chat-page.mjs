// The chat page your agent serves at GET / — you don't need to edit this file.
// It talks to your agent by POSTing to /chat and reading the streamed response.

export const CHAT_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gimmy — GMY Agent Chat</title>
<style>
  :root {
    --bg: #fdf4f7;
    --panel: #ffffff;
    --accent: #e8518a;
    --accent-light: #fce4ef;
    --accent-dark: #c73d73;
    --text: #2d2d2d;
    --dim: #9e9e9e;
    --border: #eedde6;
    --agent-bg: #f5f5f5;
    --tool-bg: #fdf0f5;
  }
  * { box-sizing: border-box; margin: 0; }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, "Segoe UI", Roboto, sans-serif;
    height: 100vh;
    display: flex;
    flex-direction: column;
  }
  header {
    padding: 16px 24px;
    background: var(--panel);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 10px;
  }
  header .logo {
    width: 32px; height: 32px;
    background: var(--accent);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 16px;
  }
  header h1 { font-size: 16px; font-weight: 700; color: var(--accent-dark); }
  header span { font-size: 12px; color: var(--dim); margin-left: 2px; }
  #log {
    flex: 1; overflow-y: auto; padding: 24px 20px;
    display: flex; flex-direction: column; gap: 14px;
  }
  #log::-webkit-scrollbar { width: 4px; }
  #log::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
  .msg {
    max-width: 72%; padding: 11px 16px; border-radius: 18px;
    line-height: 1.5; white-space: pre-wrap; word-wrap: break-word;
    font-size: 14px;
  }
  .user {
    align-self: flex-end;
    background: var(--accent);
    color: #fff;
    border-bottom-right-radius: 4px;
    box-shadow: 0 2px 8px rgba(232,81,138,.25);
  }
  .agent {
    align-self: flex-start;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--border);
    border-bottom-left-radius: 4px;
    box-shadow: 0 1px 4px rgba(0,0,0,.06);
  }
  .tool {
    align-self: flex-start; font-size: 12px; color: var(--accent-dark);
    background: var(--tool-bg); border: 1px solid var(--border);
    border-radius: 20px; padding: 5px 12px; display: flex; align-items: center; gap: 5px;
  }
  .tool::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); display: inline-block; }
  .error {
    align-self: flex-start; background: #fff0f3; border: 1px solid #f5c2cc;
    color: #c0394b; font-size: 13px; border-radius: 12px; padding: 10px 14px;
  }
  .sys { align-self: center; font-size: 12px; color: var(--dim); background: var(--border); padding: 5px 14px; border-radius: 20px; }
  form {
    display: flex; gap: 10px; padding: 16px 20px;
    background: var(--panel); border-top: 1px solid var(--border);
  }
  input {
    flex: 1; padding: 12px 16px; border-radius: 24px;
    border: 1.5px solid var(--border); background: var(--bg);
    color: var(--text); font-size: 14px; outline: none;
    transition: border-color .2s;
  }
  input::placeholder { color: #c4a8b4; }
  input:focus { border-color: var(--accent); background: #fff; }
  button {
    padding: 12px 22px; border: none; border-radius: 24px;
    background: var(--accent); color: #fff;
    font-size: 14px; font-weight: 600; cursor: pointer;
    transition: background .2s, transform .1s;
  }
  button:hover:not(:disabled) { background: var(--accent-dark); transform: translateY(-1px); }
  button:disabled { opacity: .4; cursor: default; transform: none; }
</style>
</head>
<body>
<header>
  <div class="logo">G</div>
  <div>
    <h1>Gimmy</h1>
    <span>Tu asistente inteligente de entrenamiento • GMY</span>
  </div>
</header>
<div id="log"><div class="sys">¡Hola! Soy Gimmy. Puedo ayudarte a entender GMY y consultar las funciones de entrenamiento que estén integradas.</div></div>
<form id="f">
  <input id="box" placeholder="Escribe tu pregunta…" autocomplete="off" autofocus>
  <button id="send">Enviar</button>
</form>
<script>
"use strict";
const log = document.getElementById("log"), box = document.getElementById("box"),
      send = document.getElementById("send");

// A random ID for this conversation, sent with every message. The browser
// holds only this ticket — where the conversation lives is up to your agent.
const sessionId = crypto.randomUUID();

function add(cls, text) {
  const d = document.createElement("div");
  d.className = "msg " + cls;
  d.textContent = text;
  log.appendChild(d);
  log.scrollTop = log.scrollHeight;
  return d;
}

async function ask(message) {
  send.disabled = true;
  let current = null;
  try {
    const res = await fetch("chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, sessionId }),
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\\n");
      buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const m = JSON.parse(line);
        if (m.type === "token") {
          if (!current) current = add("agent", "");
          current.textContent += m.text;
          log.scrollTop = log.scrollHeight;
        } else if (m.type === "tool") {
          current = null;
          add("tool", "usando herramienta: " + m.name);
        } else if (m.type === "error") {
          current = null;
          add("error", "⚠ " + m.text);
        }
      }
    }
  } catch (err) {
    add("error", "⚠ Request failed: " + err.message);
  }
  send.disabled = false;
  box.focus();
}

document.getElementById("f").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = box.value.trim();
  if (!text || send.disabled) return;
  add("user", text);
  box.value = "";
  ask(text);
});
</script>
</body>
</html>`;
