const demo = require('../../utils/demo');
const { request, API_BASE_URL } = require('../../utils/request');
const { ensureSession, getActor } = require('../../utils/demo-auth');

const statusLabels = {
  awarded: '已成交',
  partial_award: '部分成交',
  no_award: '未成交',
  cancelled: '已取消',
  withdrawn: '已撤回',
  open: '进行中',
  scheduled: '待开始',
  completed: '已结束'
};
const methodOptions = ['竞价（模拟）', '询价（模拟）', '挂牌（模拟）'];
const methodValues = ['auction', 'inquiry', 'listing'];
const methodLabels = { auction: '竞价（模拟）', inquiry: '询价（模拟）', listing: '挂牌（模拟）' };

function formatSession(item) {
  const priceTypes = { pithead: '坑口价', station: '站台价', delivered: '到厂价', port: '港口价' };
  return {
    ...item,
    displayStatus: statusLabels[item.status] || item.status || '状态待核',
    methodLabel: methodLabels[item.method] || item.method || '方式待核',
    priceTypeLabel: priceTypes[item.price_type] || '口径待确认',
    isUserSession: String(item.id || '').startsWith('demo-session-'),
    soldText: `${Number(item.sold_quantity_t || 0).toLocaleString()} 吨`,
    listedText: `${Number(item.listed_quantity_t || 0).toLocaleString()} 吨`,
    startPriceText: item.starting_price_cny_t == null ? '—' : `¥ ${item.starting_price_cny_t}`,
    clearingPriceText: item.clearing_price_cny_t == null ? '无成交' : `¥ ${item.clearing_price_cny_t}`
  };
}

Page({
  data: {
    demoMode: true,
    sessions: [
      ...demo.report.sessions.map((item) => formatSession({
        ...item,
        mine_id: demo.report.mine_id,
        mine_name: demo.report.mine,
        spec_id: demo.report.spec_id,
        spec_name: demo.report.coal
      })),
      formatSession({
        id: 'session-demo-04',
        mine_id: 'mine-demo-02',
        mine_name: '演示矿点·伊金霍洛',
        spec_id: 'spec-5000',
        spec_name: '动力煤 5000 kcal/kg（演示规格）',
        session_name: '5000大卡动力煤·演示场次一',
        method: 'auction',
        status: 'awarded',
        event_date: '2026-12-14',
        listed_quantity_t: 600,
        sold_quantity_t: 550,
        starting_price_cny_t: 480,
        clearing_price_cny_t: 469,
        price_type: 'pithead',
        data_status: 'synthetic'
      })
    ],
    supplyListings: [],
    showForm: false,
    submitting: false,
    savingResult: false,
    formError: '',
    resultError: '',
    actor: getActor(),
    listingIndex: 0,
    listingLabel: '请先创建供给挂牌',
    sessionName: '',
    eventDate: '2026-12-17',
    methodIndex: 0,
    startingPrice: '600',
    methodOptions,
    resultStatusOptions: ['全部成交', '部分成交', '未成交', '取消', '撤回'],
    resultStatusValues: ['awarded', 'partial_award', 'no_award', 'cancelled', 'withdrawn'],
    resultStatusIndex: 0,
    soldQuantity: '1',
    clearingPrice: '600',
    evidenceNote: '',
    openQuoteId: '',
    quoteQuantity: '100',
    quotePrice: '600',
    quoteNote: '',
    savingQuote: false,
    openResultId: ''
  },
  onLoad() {
    const now = new Date();
    const eventDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-');
    this.setData({ eventDate, actor: getActor() });
    if (API_BASE_URL && getActor().role !== 'operator') ensureSession().then(() => this.loadData()).catch((error) => this.setData({ formError: error.message }));
  },
  onShow() {
    this.setData({ actor: getActor() });
    if (API_BASE_URL && getActor().role !== 'operator') ensureSession().then(() => this.loadData());
  },
  async loadData() {
    if (getActor().role === 'operator') {
      this.setData({ sessions: [], supplyListings: [], demoMode: false, formError: '运营演示身份仅用于风险复核。' });
      return;
    }
    try {
      const [listingData, sessionData] = await Promise.all([
        request('/demo/listings'),
        request('/demo/sessions')
      ]);
      const listings = (listingData.items || [])
        .filter((item) => item.direction === 'supply' && item.status === 'published' && item.owner_org === (getActor().org_id || 'demo-mine-org'))
        .map((item) => ({
          ...item,
          session_label: `${item.mine_name || item.mine_id} · ${item.coal_type || '煤种待核'} ${item.heating_value_kcal_kg || ''} · ${item.quantity_t} 吨`
        }));
      this.setData({
        supplyListings: listings,
        sessions: (sessionData.items || []).map(formatSession),
        demoMode: false,
        listingIndex: 0,
        listingLabel: listings.length ? listings[0].session_label : '暂无供给挂牌，请先到供需页发布'
      });
    } catch (error) {
      this.setData({ demoMode: false, formError: error.message || '竞赛演示 API 暂不可用' });
    }
  },
  toggleForm() {
    this.setData({ showForm: !this.data.showForm, formError: '' });
  },
  chooseListing(event) {
    const listingIndex = Number(event.detail.value);
    this.setData({
      listingIndex,
      listingLabel: this.data.supplyListings[listingIndex].session_label,
      formError: ''
    });
  },
  chooseMethod(event) {
    this.setData({ methodIndex: Number(event.detail.value) });
  },
  updateField(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },
  async createSession() {
    if (!API_BASE_URL) {
      this.setData({ formError: '离线演示只展示只读样例；配置 HTTPS API 后可创建模拟场次。' });
      return;
    }
    const listing = this.data.supplyListings[this.data.listingIndex];
    const startingPrice = Number(this.data.startingPrice);
    if (!listing || !this.data.sessionName.trim() || !(startingPrice > 0) || !this.data.eventDate) {
      this.setData({ formError: '请选择供给挂牌，并填写场次名称、日期和大于 0 的起始价。' });
      return;
    }
    this.setData({ submitting: true, formError: '' });
    try {
      const response = await request('/demo/sessions', {
        method: 'POST',
        data: {
          listing_id: listing.id,
          session_name: this.data.sessionName.trim(),
          method: methodValues[this.data.methodIndex],
          event_date: this.data.eventDate,
          starting_price_cny_t: startingPrice
        }
      });
      this.setData({
        sessions: [formatSession(response.item), ...this.data.sessions],
        sessionName: '',
        startingPrice: '600',
        showForm: false
      });
      wx.showToast({ title: '演示场次已创建', icon: 'success' });
    } catch (error) {
      this.setData({ formError: error.message || '创建失败，请检查挂牌状态后重试。' });
    } finally {
      this.setData({ submitting: false });
    }
  },
  openResult(event) {
    const session = this.data.sessions.find((item) => item.id === event.currentTarget.dataset.id);
    if (!session) return;
    this.setData({
      openResultId: this.data.openResultId === session.id ? '' : session.id,
      resultError: '',
      resultStatusIndex: Math.max(0, this.data.resultStatusValues.indexOf(session.status)),
      soldQuantity: String(Math.max(1, Number(session.sold_quantity_t || 1))),
      clearingPrice: String(session.clearing_price_cny_t || session.starting_price_cny_t || 600),
      evidenceNote: ''
    });
  },
  openQuote(event) {
    const session = this.data.sessions.find((item) => item.id === event.currentTarget.dataset.id);
    if (!session || session.status !== 'open' || this.data.actor.role !== 'buyer') return;
    this.setData({
      openQuoteId: this.data.openQuoteId === session.id ? '' : session.id,
      formError: '',
      quoteQuantity: String(Math.min(100, Number(session.listed_quantity_t || 100))),
      quotePrice: String(session.starting_price_cny_t || 600),
      quoteNote: ''
    });
  },
  async submitQuote(event) {
    const sessionId = event.currentTarget.dataset.id;
    const session = this.data.sessions.find((item) => item.id === sessionId);
    const quantity = Number(this.data.quoteQuantity);
    const price = Number(this.data.quotePrice);
    if (!session || !(quantity > 0) || !(price > 0)) {
      this.setData({ formError: '请填写大于 0 的报价数量和价格。' });
      return;
    }
    this.setData({ savingQuote: true, formError: '' });
    try {
      const response = await request(`/demo/sessions/${encodeURIComponent(sessionId)}/quotes`, {
        method: 'POST',
        data: {
          quantity_t: quantity,
          price_cny_t: price,
          note: this.data.quoteNote.trim() || null,
          idempotency_key: `mp-${sessionId}-${Date.now()}`
        }
      });
      this.setData({ openQuoteId: '', quoteNote: '' });
      wx.showToast({ title: response.idempotent_replay ? '报价已受理' : '演示报价已提交', icon: 'success' });
    } catch (error) {
      this.setData({ formError: error.message || '报价提交失败，请重试。' });
    } finally {
      this.setData({ savingQuote: false });
    }
  },
  chooseResultStatus(event) {
    this.setData({ resultStatusIndex: Number(event.detail.value), resultError: '' });
  },
  async saveResult(event) {
    const id = event.currentTarget.dataset.id;
    const session = this.data.sessions.find((item) => item.id === id);
    if (!session || !session.isUserSession || !['seller', 'operator'].includes(this.data.actor.role)) return;
    const status = this.data.resultStatusValues[this.data.resultStatusIndex];
    const awarded = ['awarded', 'partial_award'].includes(status);
    const soldQuantity = awarded ? Number(this.data.soldQuantity) : 0;
    const clearingPrice = awarded ? Number(this.data.clearingPrice) : null;
    if (!this.data.evidenceNote.trim()) {
      this.setData({ resultError: '请填写成交结果的依据，便于事后核验。' });
      return;
    }
    if (awarded && (!(soldQuantity > 0) || soldQuantity > session.listed_quantity_t || !(clearingPrice > 0))) {
      this.setData({ resultError: '成交时需填写有效成交量、成交价；成交量不能超过挂牌量。' });
      return;
    }
    if (status === 'partial_award' && soldQuantity >= session.listed_quantity_t) {
      this.setData({ resultError: '部分成交量必须小于挂牌量。' });
      return;
    }
    this.setData({ savingResult: true, resultError: '' });
    try {
      const response = await request(`/demo/sessions/${encodeURIComponent(id)}/result`, {
        method: 'PATCH',
        data: {
          status,
          sold_quantity_t: soldQuantity,
          clearing_price_cny_t: clearingPrice,
          evidence_note: this.data.evidenceNote.trim()
        }
      });
      const updated = formatSession(response.item);
      this.setData({
        sessions: this.data.sessions.map((item) => item.id === id ? updated : item),
        openResultId: ''
      });
      if (API_BASE_URL) this.loadData();
      wx.showToast({ title: '演示结果已保存', icon: 'success' });
    } catch (error) {
      this.setData({ resultError: error.message || '结果保存失败，请重试。' });
    } finally {
      this.setData({ savingResult: false });
    }
  },
  onPullDownRefresh() {
    if (API_BASE_URL) this.loadData().finally(() => wx.stopPullDownRefresh());
    else wx.stopPullDownRefresh();
  }
});
