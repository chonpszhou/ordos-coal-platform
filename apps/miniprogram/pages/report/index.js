const demo = require('../../utils/demo');
const { request, API_BASE_URL } = require('../../utils/request');
const { ensureSession, getActor } = require('../../utils/demo-auth');

function dateText(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function selectedSummary(report, selectedIds) {
  const selected = (report.sessions || []).filter((row) => selectedIds.includes(row.id));
  const finished = selected.filter((row) => ['awarded', 'partial_award', 'no_award', 'cancelled', 'withdrawn'].includes(row.status));
  const deals = finished.filter((row) => ['awarded', 'partial_award'].includes(row.status) && Number(row.sold_quantity_t) > 0);
  const listed = finished.reduce((sum, row) => sum + Number(row.listed_quantity_t || 0), 0);
  const sold = deals.reduce((sum, row) => sum + Number(row.sold_quantity_t || 0), 0);
  const sameBasis = finished.every((row) => row.price_type === finished[0]?.price_type);
  const weighted = sold && sameBasis
    ? deals.reduce((sum, row) => sum + Number(row.clearing_price_cny_t || 0) * Number(row.sold_quantity_t || 0), 0) / sold
    : null;
  return {
    selected,
    metrics: {
      session_count: selected.length,
      awarded_session_count: deals.length,
      no_award_session_count: finished.filter((row) => row.status === 'no_award').length,
      listed_quantity_t: listed,
      sold_quantity_t: sold,
      sell_through_rate: listed ? sold / listed : null,
      weighted_clearing_price_cny_t: weighted,
      price_comparable: sameBasis
    }
  };
}

Page({
  data: { ...demo.report, demoMode: true, actor: getActor(), selectedSessionIds: [...demo.report.selectedSessionIds] },
  onLoad() {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
    this.setData({ startDate: dateText(start), endDate: dateText(today), actor: getActor() });
    if (API_BASE_URL) ensureSession().then(() => this.loadReport()).catch((error) => this.setData({ reportError: error.message }));
    else this.applyLocalSelection();
  },
  onShow() {
    this.setData({ actor: getActor() });
    if (API_BASE_URL) ensureSession().then(() => this.loadReport());
  },
  async loadReport() {
    if (API_BASE_URL && getActor().role === 'operator') {
      try {
        const riskResponse = await request('/demo/risks');
        const risk = (riskResponse.items || [])[0];
        this.setData({
          actor: getActor(),
          reportError: '运营演示身份仅用于风险复核。',
          sessionOptions: [],
          selectedSessionIds: [],
          includedSessionIds: [],
          includedSessionText: '运营身份不读取交易复盘',
          risk: risk ? (risk.detail || risk.evidence || risk.title) : '当前没有风险提示。',
          risk_id: risk ? risk.id : '',
          riskStatus: risk ? risk.status : '',
          stats: [],
          insights: [],
          limitations: [],
          demoMode: false,
          dataStatusLabel: '竞赛隔离演示数据 · 合成记录'
        });
      } catch (error) {
        this.setData({ reportError: error.message || '风险数据读取失败。', demoMode: false });
      }
      return;
    }
    if (API_BASE_URL && getActor().role !== 'seller') {
      this.setData({ actor: getActor(), reportError: '采购方演示身份可浏览供给和报价，不能访问卖方交易复盘。', demoMode: false });
      return;
    }
    try {
      const query = [
        `mine_id=${encodeURIComponent(demo.report.mine_id)}`,
        `spec_id=${encodeURIComponent(demo.report.spec_id)}`,
        `start_at=${encodeURIComponent(this.data.startDate)}`,
        `end_at=${encodeURIComponent(this.data.endDate)}`
      ].join('&');
      const report = await request(`/demo/reports?${query}`);
      this.reportSnapshot = report;
      const sessions = report.sessions || [];
      const selectedIds = sessions.map((row) => row.id);
      this.setData({ selectedSessionIds: selectedIds });
      this.renderReport(report, selectedIds, []);
    } catch (error) {
      this.setData({ reportError: error.message || '复盘数据加载失败，请检查 API 连接。', demoMode: false });
    }
  },
  renderReport(report, selectedIds, risks = []) {
    const matched = (report.sessions || []).filter((row) => selectedIds.includes(row.id));
    const selectedSummaryResult = selectedSummary(report, selectedIds);
    const localMetrics = selectedSummaryResult.metrics;
    const useServerMetrics = selectedIds.length === (report.sessions || []).length;
    const metrics = useServerMetrics ? {
      session_count: report.finished_session_count,
      awarded_session_count: report.awarded_session_count,
      no_award_session_count: (report.sessions || []).filter((row) => row.status === 'no_award').length,
      listed_quantity_t: report.listed_quantity_t,
      sold_quantity_t: report.sold_quantity_t,
      sell_through_rate: report.sell_through_rate,
      weighted_clearing_price_cny_t: report.weighted_clearing_price_cny_t,
      price_comparable: report.price_comparable
    } : localMetrics;
    const sampleSize = metrics.session_count;
    const risk = risks[0];
    const sessions = (report.sessions || []).map((session) => ({
      ...session,
      selected: selectedIds.includes(session.id),
      displayStatus: {
        awarded: '已成交', partial_award: '部分成交', no_award: '未成交',
        cancelled: '已取消', withdrawn: '已撤回', open: '进行中'
      }[session.status] || session.status,
      priceTypeLabel: { pithead: '坑口价', station: '站台价', delivered: '到厂价', port: '港口价' }[session.price_type] || '口径待确认'
    }));
    const rate = metrics.sell_through_rate == null ? null : Number((metrics.sell_through_rate * 100).toFixed(2));
    const weighted = metrics.weighted_clearing_price_cny_t == null ? null : Number(Number(metrics.weighted_clearing_price_cny_t).toFixed(2));
    this.setData({
      sessionOptions: sessions,
      selectedSessionIds: selectedIds,
      mine: demo.report.mine,
      coal: demo.report.coal,
      window: `${this.data.startDate} 至 ${this.data.endDate} · ${sampleSize} 场`,
      includedSessionIds: matched.map((row) => row.id),
      includedSessionText: matched.length ? matched.map((row) => row.id).join('、') : '未纳入场次',
      limitations: [
        report.notice || '仅作描述性复盘；样本不足时不推断稳定决策风格。',
        report.comparability_notice || '成交均价须满足价格和交付口径可比。',
        '竞赛演示数据为合成数据，不代表真实交易。'
      ],
      reportError: '',
      priceBasis: report.price_basis || demo.report.priceBasis,
      stats: [
        { label: '已结束场次', value: `${sampleSize}` },
        { label: '挂牌量成交率', value: rate == null ? '不可计算' : `${rate}%` },
        { label: '成交量加权价', value: weighted == null ? '不可合并' : `${weighted} 元/吨` }
      ],
      insights: [
        `${sampleSize} 场纳入样本中 ${metrics.awarded_session_count} 场成交、${metrics.no_award_session_count} 场未成交；成交量合计 ${Number(metrics.sold_quantity_t).toLocaleString()} 吨。`,
        `挂牌量合计 ${Number(metrics.listed_quantity_t).toLocaleString()} 吨，按成交量计算成交率为 ${rate == null ? '不可计算' : `${rate}%`}。`,
        weighted == null
          ? '样本价格或交付口径不完全可比，系统不合并计算均价。'
          : `同口径成交量加权价为 ${weighted} 元/吨；此为描述性统计，不代表未来价格。`
      ],
      risk: risk ? (risk.detail || risk.evidence || risk.title) : '当前没有风险提示。',
      risk_id: risk ? risk.id : '',
      riskStatus: risk ? risk.status : '',
      demoMode: false,
      dataStatusLabel: '竞赛隔离演示数据 · 合成记录'
    });
  },
  applyLocalSelection() {
    const sessions = demo.report.sessions.map((session) => ({
      ...session,
      selected: this.data.selectedSessionIds.includes(session.id),
      displayStatus: session.status === 'awarded' ? '已成交' : '无成交',
      priceTypeLabel: '坑口价'
    }));
    this.setData({ sessionOptions: sessions });
    this.loadLocalReport();
  },
  loadLocalReport() {
    const rows = demo.report.sessions.filter((session) =>
      this.data.selectedSessionIds.includes(session.id) &&
      session.event_date >= this.data.startDate &&
      session.event_date <= this.data.endDate
    );
    const awarded = rows.filter((session) => session.status === 'awarded' && session.sold_quantity_t > 0);
    const listed = rows.reduce((sum, session) => sum + session.listed_quantity_t, 0);
    const sold = awarded.reduce((sum, session) => sum + session.sold_quantity_t, 0);
    const weighted = sold ? awarded.reduce((sum, session) => sum + session.sold_quantity_t * session.clearing_price_cny_t, 0) / sold : null;
    const rate = listed ? Number((sold / listed * 100).toFixed(2)) : null;
    this.setData({
      window: `${this.data.startDate} 至 ${this.data.endDate} · ${rows.length} 场`,
      sessionOptions: demo.report.sessions.map((session) => ({
        ...session, selected: this.data.selectedSessionIds.includes(session.id),
        displayStatus: session.status === 'awarded' ? '已成交' : '无成交', priceTypeLabel: '坑口价'
      })),
      includedSessionIds: rows.map((session) => session.id),
      includedSessionText: rows.length ? rows.map((session) => session.id).join('、') : '未纳入场次',
      stats: [
        { label: '成交场次', value: `${awarded.length} / ${rows.length}` },
        { label: '挂牌量成交率', value: rate == null ? '不可计算' : `${rate}%` },
        { label: '成交量加权价', value: weighted == null ? '不可计算' : `${weighted.toFixed(2)} 元/吨` }
      ],
      demoMode: true,
      dataStatusLabel: '离线演示样例 · 虚构交易'
    });
  },
  toggleSession(event) {
    if (API_BASE_URL) return;
    const id = event.currentTarget.dataset.id;
    const selected = this.data.selectedSessionIds.includes(id)
      ? this.data.selectedSessionIds.filter((value) => value !== id)
      : [...this.data.selectedSessionIds, id];
    this.setData({ selectedSessionIds: selected }, () => {
      if (!API_BASE_URL) this.loadLocalReport();
      else this.renderReport(this.reportSnapshot || { sessions: [] }, selected, this.data.risk_id ? [{
        id: this.data.risk_id, detail: this.data.risk, status: this.data.riskStatus
      }] : []);
    });
  },
  setWindow(event) {
    const today = new Date();
    const endDate = dateText(today);
    const start = event.currentTarget.dataset.window === 'all'
      ? new Date(today.getFullYear(), 0, 1)
      : event.currentTarget.dataset.window === 'recent'
        ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7)
        : new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2);
    this.setData({ startDate: dateText(start), endDate }, () => {
      if (API_BASE_URL) this.loadReport();
      else this.loadLocalReport();
    });
  },
  onPullDownRefresh() {
    if (API_BASE_URL) ensureSession().then(() => this.loadReport()).finally(() => wx.stopPullDownRefresh());
    else { this.loadLocalReport(); wx.stopPullDownRefresh(); }
  },
  reviewRisk() {
    if (!this.data.risk_id) {
      wx.showToast({ title: '当前没有待复核风险记录', icon: 'none' });
      return;
    }
    if (this.data.actor.role !== 'operator') {
      wx.showModal({ title: '需要运营演示身份', content: '切换到平台运营演示身份后可记录人工复核。角色切换不是实际身份认证。', showCancel: false });
      return;
    }
    wx.showActionSheet({
      itemList: ['确认并记录复核', '标记为误报'],
      success: async ({ tapIndex }) => {
        try {
          const status = tapIndex === 0 ? 'reviewed' : 'dismissed';
          await request(`/demo/risks/${encodeURIComponent(this.data.risk_id)}/review`, {
            method: 'PATCH',
            data: { status, note: tapIndex === 0 ? '小程序人工复核' : '小程序复核后标记误报' }
          });
          wx.showToast({ title: '复核记录已提交', icon: 'success' });
          this.loadReport();
        } catch (error) {
          wx.showToast({ title: error.message || '复核提交失败', icon: 'none' });
        }
      }
    });
  }
});
