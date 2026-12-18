const demo = require('./demo');
const STORAGE_KEY = 'contest_demo_business_state';

function seededState() {
  const listings = demo.listings.map((item, index) => ({
    id: item.id,
    mine_id: item.mine_id,
    mine_name: item.mine,
    spec_id: item.spec_id,
    spec_name: item.coal,
    direction: index === 2 ? 'demand' : 'supply',
    quantity_t: Number(item.qty.replace(/[^0-9.]/g, '')),
    price_cny_t: Number((item.price.match(/[\d.]+/g) || ['0']).slice(-1)[0]),
    price_type: 'pithead',
    delivery_location: item.delivery || '矿区交货（模拟）',
    status: 'published',
    owner_org: index === 2 ? 'demo-buyer-org' : 'demo-mine-org',
    data_status: 'synthetic',
    created_at: item.time
  }));
  const sessions = demo.report.sessions.concat([{
    id: 'session-demo-04',
    mine_id: 'mine-demo-02',
    mine_name: '演示矿点·伊金霍洛',
    spec_id: 'spec-5000',
    spec_name: '动力煤 5000 kcal/kg（演示规格）',
    session_name: '5000大卡动力煤·演示场次一',
    method: 'auction',
    status: 'awarded',
    event_date: '2026-12-14',
    scheduled_at: '2026-12-14',
    listed_quantity_t: 600,
    sold_quantity_t: 550,
    starting_price_cny_t: 480,
    clearing_price_cny_t: 469,
    price_type: 'pithead',
    owner_org: 'demo-mine-org',
    listing_id: 'listing-demo-02',
    data_status: 'synthetic',
    events: []
  }].map((item) => ({
    ...item,
    mine_name: item.mine_name || demo.report.mine,
    spec_name: item.spec_name || demo.report.coal,
    scheduled_at: item.scheduled_at || item.event_date,
    owner_org: item.owner_org || 'demo-mine-org',
    listing_id: item.listing_id || 'listing-demo-01',
    events: item.events || []
  })));
  return { listings, sessions, quotes: [] };
}

function getState() {
  const saved = wx.getStorageSync(STORAGE_KEY);
  if (saved && Array.isArray(saved.listings) && Array.isArray(saved.sessions)) return saved;
  const initial = seededState();
  wx.setStorageSync(STORAGE_KEY, initial);
  return initial;
}

function saveState(state) {
  wx.setStorageSync(STORAGE_KEY, state);
  return state;
}

function addListing(input, actor) {
  if (!['seller', 'buyer'].includes(actor.role)) throw new Error('当前演示身份不能发布供需信息');
  const state = getState();
  const direction = input.direction;
  if (actor.role === 'seller' && direction !== 'supply') throw new Error('矿方演示身份只能发布供给');
  if (actor.role === 'buyer' && direction !== 'demand') throw new Error('采购方演示身份只能发布需求');
  const item = {
    ...input,
    id: `offline-listing-${Date.now()}`,
    mine_name: input.mine_name,
    spec_name: `${input.coal_type}${input.heating_value_kcal_kg ? ` ${input.heating_value_kcal_kg} kcal/kg` : ''}（演示规格）`,
    owner_org: actor.org_id,
    status: 'published',
    data_status: 'synthetic',
    created_at: new Date().toISOString()
  };
  state.listings.unshift(item);
  saveState(state);
  return item;
}

function visibleListings(actor) {
  const state = getState();
  return state.listings.filter((item) =>
    actor.role === 'operator' ||
    item.owner_org === actor.org_id ||
    (actor.role === 'buyer' && item.direction === 'supply' && item.status === 'published')
  ).map((item) => {
    const safe = { ...item };
    if (actor.role === 'buyer' && safe.owner_org !== actor.org_id) {
      delete safe.contact_name;
      delete safe.contact_phone;
      delete safe.reserve_price_cny_t;
    }
    return safe;
  });
}

function visibleSessions(actor) {
  const state = getState();
  return state.sessions.filter((item) =>
    actor.role === 'operator' ||
    item.owner_org === actor.org_id ||
    (actor.role === 'buyer' && item.status === 'scheduled')
  );
}

function createSession(input, actor) {
  if (!['seller', 'operator'].includes(actor.role)) throw new Error('仅矿方或运营演示身份可以建场次');
  const state = getState();
  const listing = state.listings.find((item) => item.id === input.listing_id);
  if (!listing || listing.direction !== 'supply' || listing.status !== 'published') throw new Error('请选择已发布的演示供给记录');
  if (actor.role === 'seller' && listing.owner_org !== actor.org_id) throw new Error('不能从其他组织的煤源建立场次');
  const item = {
    ...input,
    id: `offline-session-${Date.now()}`,
    mine_id: listing.mine_id,
    mine_name: listing.mine_name,
    district: listing.district || '旗区待核',
    coal_type: listing.coal_type || listing.spec_name,
    spec_name: listing.spec_name,
    heating_value_kcal_kg: listing.heating_value_kcal_kg || null,
    listed_quantity_t: Number(listing.quantity_t),
    sold_quantity_t: 0,
    clearing_price_cny_t: null,
    price_type: listing.price_type,
    delivery_location: listing.delivery_location,
    status: 'scheduled',
    scheduled_at: input.scheduled_at,
    event_date: input.scheduled_at,
    owner_org: actor.org_id,
    data_status: 'synthetic',
    result_verification: null,
    events: [{ type: 'session_created', at: new Date().toISOString(), actor: actor.actor_id }]
  };
  state.sessions.unshift(item);
  saveState(state);
  return item;
}

function addQuote(sessionId, input, actor) {
  if (actor.role !== 'buyer') throw new Error('仅采购方演示身份可以报价');
  const state = getState();
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session || session.status !== 'scheduled') throw new Error('场次不存在或当前不可报价');
  if (session.owner_org === actor.org_id) throw new Error('不能对本组织场次报价');
  if (!(Number(input.quantity_t) > 0) || input.quantity_t > session.listed_quantity_t) throw new Error('报价数量必须大于 0 且不超过挂牌量');
  const quote = { ...input, id: `offline-quote-${Date.now()}`, session_id: sessionId, actor_org: actor.org_id, data_status: 'synthetic', created_at: new Date().toISOString() };
  state.quotes.unshift(quote);
  session.events.push({ type: 'quote_submitted', at: quote.created_at, actor: actor.actor_id, quote_id: quote.id });
  saveState(state);
  return quote;
}

function saveResult(sessionId, input, actor) {
  if (!['seller', 'operator'].includes(actor.role)) throw new Error('当前演示身份不能确认场次结果');
  const state = getState();
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) throw new Error('演示场次不存在');
  if (actor.role === 'seller' && session.owner_org !== actor.org_id) throw new Error('不能修改其他组织场次');
  if (input.result === 'awarded' && (!(input.sold_quantity_t > 0) || input.sold_quantity_t > session.listed_quantity_t || !(input.clearing_price_cny_t > 0))) throw new Error('成交结果需填写有效成交量和价格');
  if (input.result === 'partial_award' && (!(input.sold_quantity_t > 0) || input.sold_quantity_t >= session.listed_quantity_t || !(input.clearing_price_cny_t > 0))) throw new Error('部分成交量需大于 0 且小于挂牌量');
  if (!input.evidence_source || !input.evidence_source.trim()) throw new Error('请填写结果依据');
  session.status = input.result;
  session.sold_quantity_t = input.sold_quantity_t;
  session.clearing_price_cny_t = input.clearing_price_cny_t;
  session.result_evidence_source = input.evidence_source.trim();
  session.result_verification = 'synthetic_demo_unverified';
  session.events.push({ type: 'result_recorded', at: new Date().toISOString(), actor: actor.actor_id, result: input.result });
  saveState(state);
  return session;
}

function resetState() {
  return saveState(seededState());
}

module.exports = { getState, saveState, addListing, visibleListings, visibleSessions, createSession, addQuote, saveResult, resetState };
