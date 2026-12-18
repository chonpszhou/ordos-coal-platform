// 本机 Docker 演示角色选择，仅用于展示页面权限；不代表真实身份认证。
const ACTORS = [
  { actor_id: 'seller-01', label: '矿方销售 · 演示组织甲', role: 'seller', org_id: 'demo-mine-org' },
  { actor_id: 'buyer-01', label: '采购方 · 演示组织乙', role: 'buyer', org_id: 'demo-buyer-org' },
  { actor_id: 'operator-01', label: '平台运营 · 演示身份', role: 'operator', org_id: 'demo-platform-org' }
];
const ACTOR_STORAGE_KEY = 'contest_demo_actor';

function getActor() {
  const saved = wx.getStorageSync(ACTOR_STORAGE_KEY);
  return ACTORS.find((actor) => actor.actor_id === (saved && saved.actor_id)) || ACTORS[0];
}

async function switchActor(actorId) {
  const actor = ACTORS.find((candidate) => candidate.actor_id === actorId);
  if (!actor) throw new Error('未知的竞赛演示身份');
  wx.setStorageSync(ACTOR_STORAGE_KEY, actor);
  return actor;
}

async function ensureSession() {
  return getActor();
}

module.exports = { ACTORS, getActor, switchActor, ensureSession, ACTOR_STORAGE_KEY };
