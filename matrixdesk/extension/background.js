// MatrixDesk Chrome/Edge Bridge Background Service Worker
// Maps active creator studio domains to MatrixDesk platform IDs and syncs real session cookies locally.

const DOMAIN_PLATFORM_MAP = [
  { match: "creator.douyin.com", platform: "douyin", name: "抖音" },
  { match: "channels.weixin.qq.com", platform: "shipinhao", name: "微信视频号" },
  { match: "mp.weixin.qq.com", platform: "gongzhonghao", name: "微信公众号" },
  { match: "creator.xiaohongshu.com", platform: "xiaohongshu", name: "小红书" },
  { match: "baijiahao.baidu.com", platform: "baijiahao", name: "百家号" },
  { match: "mp.sohu.com", platform: "sohu", name: "搜狐号" },
];

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "SYNC_CURRENT_TAB_COOKIES") {
    syncCurrentTabCookies(msg.serverUrl, msg.accountId)
      .then((res) => sendResponse({ ok: true, data: res }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});

async function syncCurrentTabCookies(serverUrl, accountId) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) {
    throw new Error("未检测到当前打开的创作者后台标签页");
  }
  const url = new URL(tab.url);
  const found = DOMAIN_PLATFORM_MAP.find((item) => url.hostname.includes(item.match));
  if (!found) {
    throw new Error("当前页面不是支持的六大平台创作者后台");
  }
  const cookies = await chrome.cookies.getAll({ url: tab.url });
  if (!cookies || cookies.length === 0) {
    throw new Error("当前页面未读取到有效 Cookie，请先完成扫码登录");
  }
  const storageState = {
    cookies: cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite: c.sameSite === "no_restriction" ? "None" : "Lax",
      expires: c.expirationDate || -1,
    })),
    origins: [],
  };
  const resp = await fetch(`${serverUrl.replace(/\/$/, "")}/api/accounts/${accountId}/import-cookies`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cookies_json: JSON.stringify(storageState),
      source: `chrome_extension:${found.platform}`,
    }),
  });
  if (!resp.ok) {
    const errBody = await resp.text();
    throw new Error(`同步失败 (${resp.status}): ${errBody}`);
  }
  return { platform: found.name, cookieCount: cookies.length };
}
