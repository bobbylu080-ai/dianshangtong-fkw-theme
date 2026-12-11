document.getElementById("syncBtn").addEventListener("click", () => {
  const serverUrl = document.getElementById("serverUrl").value.trim();
  const accountId = document.getElementById("accountId").value.trim();
  const statusEl = document.getElementById("status");
  if (!accountId) {
    statusEl.style.color = "#b91c1c";
    statusEl.textContent = "请填写 MatrixDesk 中的目标账号 ID";
    return;
  }
  statusEl.style.color = "#334155";
  statusEl.textContent = "正在读取当前标签页登录态并同步...";
  chrome.runtime.sendMessage(
    { type: "SYNC_CURRENT_TAB_COOKIES", serverUrl, accountId },
    (resp) => {
      if (resp && resp.ok) {
        statusEl.style.color = "#047857";
        statusEl.textContent = `同步成功！已为 ${resp.data.platform} 写入 ${resp.data.cookieCount} 条真实会话 Cookie。`;
      } else {
        statusEl.style.color = "#b91c1c";
        statusEl.textContent = (resp && resp.error) || "同步失败，请检查工作台服务是否启动。";
      }
    }
  );
});
