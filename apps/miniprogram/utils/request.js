// 在微信开发者工具“本地设置-自定义编译条件”或 project.config.json extConfig
// 中提供 apiBaseUrl。生产环境必须是已登记的 HTTPS request 合法域名。
function configuredBaseUrl() {
  try {
    const config = wx.getExtConfigSync ? wx.getExtConfigSync() : {};
    const configured = String((config && config.apiBaseUrl) || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    // 微信开发者工具可直接访问本机 Docker API，便于评委现场演示完整交互。
    // 真机/生产环境必须通过 extConfig 配置已登记的 HTTPS 域名。
    const system = wx.getDeviceInfo ? wx.getDeviceInfo() : (wx.getSystemInfoSync ? wx.getSystemInfoSync() : {});
    if (system.platform === 'devtools') return 'http://127.0.0.1:8000/api/v1';
    return '';
  } catch (_) {
    return '';
  }
}

const API_BASE_URL = configuredBaseUrl();

function request(path, options = {}) {
  if (!API_BASE_URL) return Promise.reject(new Error('API_BASE_URL 未配置，当前使用演示样例'));
  const isLocalDevtools = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(`${API_BASE_URL}/`);
  if (!/^https:\/\//.test(API_BASE_URL) && !isLocalDevtools) {
    return Promise.reject(new Error('小程序 API 必须使用 HTTPS；开发者工具仅允许本机 Docker API'));
  }

  return new Promise((resolve, reject) => {
    const { getActor } = require('./demo-auth');
    const headers = { 'content-type': 'application/json', 'X-Demo-Actor': getActor().actor_id, ...(options.header || {}) };
    wx.request({
      url: `${API_BASE_URL.replace(/\/$/, '')}${path}`,
      method: options.method || 'GET',
      data: options.data || {},
      header: headers,
      timeout: options.timeout || 12000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data);
        else if (res.statusCode === 401) reject(new Error('请选择有效的本机演示角色。'));
        else if (res.statusCode === 403) reject(new Error('当前账号无权执行此操作。'));
        else {
          const detail = res.data && (res.data.detail || res.data.message);
          reject(new Error(detail || `接口返回 ${res.statusCode}`));
        }
      },
      fail: reject
    });
  });
}

module.exports = { request, API_BASE_URL };
