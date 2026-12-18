const demo = require('../../utils/demo');
const { request, API_BASE_URL } = require('../../utils/request');
const { ACTORS, getActor, switchActor, ensureSession } = require('../../utils/demo-auth');

Page({
  data: {
    ...demo.overview,
    visibleMines: demo.overview.mines,
    safetyCatalogAvailable: false,
    safetyCatalogStatus: '目录源文件不可用',
    safetyCatalogSource: '',
    safetyCatalogDate: '',
    safetyCatalogItems: [],
    transportDirectoryAvailable: true,
    transportDirectoryStatus: '离线合成关系样例',
    transportDirectorySource: '离线演示样例',
    transportDirectoryDate: '无外部来源/统计日期',
    transportDirectory: demo.overview.routes.map((route, index) => ({
      _key: `offline-${index}`,
      name: route.name,
      stateLabel: '合成样例',
      source: '离线演示样例',
      recordDate: '无外部来源/统计日期',
      geometryLabel: `未绘制路线·${route.trustLabel}`
    })),
    demoMode: true,
    actor: getActor(),
    actorOptions: ACTORS.map((actor) => actor.label),
    actorIndex: Math.max(0, ACTORS.findIndex((actor) => actor.actor_id === getActor().actor_id)),
    demoAuthNotice: '角色切换仅用于竞赛权限演示，不代表真实身份认证。',
    districts: ['全部区域', '东胜区', '准格尔旗', '伊金霍洛旗', '乌审旗'],
    districtIndex: 0, selectedMine: null, showTransport: true
  },

  onLoad() {
    if (API_BASE_URL) {
      ensureSession().then((actor) => {
        this.setData({ actor });
        return this.loadOverview();
      }).catch(() => this.loadOverview());
    }
  },

  onPullDownRefresh() {
    if (API_BASE_URL) this.loadOverview().finally(() => wx.stopPullDownRefresh());
    else wx.stopPullDownRefresh();
  },
  chooseActor(event) {
    const actor = ACTORS[Number(event.detail.value)];
    if (!actor) return;
    this.setData({ actorIndex: Number(event.detail.value) });
    switchActor(actor.actor_id).then((resolved) => {
      this.setData({ actor: resolved });
      if (API_BASE_URL) this.loadOverview();
      wx.showToast({ title: '已切换演示身份', icon: 'success' });
    }).catch((error) => {
      wx.setStorageSync('contest_demo_actor', actor);
      wx.showToast({ title: error.message || '身份切换失败', icon: 'none' });
    });
  },
  chooseDistrict(event) {
    const index = Number(event.currentTarget.dataset.index);
    const district = this.data.districts[index];
    const all = this.data.mines || [];
    const mines = index === 0 ? all : all.filter(item => String(item.area || item.district || '').includes(district.replace('区', '').replace('旗', '')));
    this.setData({ districtIndex: index, visibleMines: mines, selectedMine: null });
  },
  selectMine(event) {
    const index = Number(event.currentTarget.dataset.index);
    const mine = (this.data.visibleMines || this.data.mines || [])[index];
    if (mine) this.setData({ selectedMine: mine });
  },
  toggleTransport() { this.setData({ showTransport: !this.data.showTransport }); },
  openModule(event) {
    const path = event.currentTarget.dataset.path;
    if (path) wx.switchTab({ url: path });
  },

  async loadOverview() {
    const demoPointSlots = demo.overview.mines.reduce((slots, point) => {
      slots[point.id] = { x: point.x, y: point.y };
      return slots;
    }, {});
    try {
      const overview = await request('/overview');
      const [map, safetyCatalog, transportCatalog] = await Promise.all([
        request('/map/points').catch(() => null),
        request('/catalog/safety-classifications').catch(() => null),
        request('/transport/relationships').catch(() => null)
      ]);
      const points = map && (map.points || map.items || map);
      const safetyAvailable = Boolean(safetyCatalog && safetyCatalog.available === true);
      const safetyItems = safetyAvailable && Array.isArray(safetyCatalog.items)
        ? safetyCatalog.items.map((item) => ({
            ...item,
            name: item.name_official || item.name || item.mine_name || item.title || '未命名分类记录',
            district: item.district || item.area || item.flag || '旗区未提供',
            classification: item.classification_after_2026_q3_adjustment
              ? `Q3调整后${item.classification_after_2026_q3_adjustment}类（2026年1月${item.safety_classification_2026_01 || '—'}类）`
              : `${item.safety_classification_2026_01 || '分类字段未提供'}类`,
            source: item.source_url || item.official_source || item.source_name || item.source || safetyCatalog.source || '来源字段未提供',
            recordDate: item.source_published_at || item.record_date || item.as_of || item.updated_at || safetyCatalog.source_published_at || '日期字段未提供'
          }))
        : [];
      const transportAvailable = Boolean(transportCatalog && transportCatalog.available === true);
      const transportItems = transportAvailable && Array.isArray(transportCatalog.items)
        ? transportCatalog.items.map((item, index) => ({
            ...item,
            _key: `${item.id || item.entity_id || item.name || 'transport'}-${index}`,
            name: item.entity_name || item.name || item.relationship_name || `${item.from_label || item.from || '起点未提供'} → ${item.to_label || item.to || '终点未提供'}`,
            stateLabel: item.lifecycle_status_bucket || item.source_status_wording || item.state || item.status || '状态未提供',
            source: item.source_url || item.source_name || item.source || transportCatalog.source || '来源字段未提供',
            recordDate: item.source_observation_date || item.as_of || item.updated_at || '日期字段未提供',
            geometryLabel: item.geometry && item.render_as_route === true ? '来源含几何·仍需核验许可与状态' : '无可用路线几何'
          }))
        : [];
      const apiMetrics = overview.metrics || {};
      this.setData({
        ...overview,
        updatedAt: overview.data_as_of || '数据时点待核验',
        metrics: [
          { label: '发布信息', value: apiMetrics.active_listing_count || 0, unit: '条' },
          { label: '待处理场次', value: apiMetrics.active_session_count || 0, unit: '场' },
          { label: '待人工复核', value: apiMetrics.pending_review_risk_count || 0, unit: '项' }
        ],
        dataStatusLabel: '模拟接口样例 · 非真实生产数据',
        mines: Array.isArray(points)
          ? points
              .filter((point) =>
                Object.prototype.hasOwnProperty.call(demoPointSlots, point.id) &&
                point.location_precision === 'schematic' &&
                typeof point.location_source === 'string' &&
                point.location_source.includes('模拟示意') &&
                String(point.name || '').startsWith('演示矿点')
              )
              .map((point) => ({
              ...point,
              name: point.name || point.mine_name || point.id,
              area: point.district || point.area || point.flag || '旗区待核验',
              trustLabel: '独立演示点位·示意坐标',
              type: '位置示意',
              ...demoPointSlots[point.id]
            }))
          : demo.overview.mines,
        visibleMines: Array.isArray(points)
          ? points.filter((point) =>
              Object.prototype.hasOwnProperty.call(demoPointSlots, point.id) &&
              point.location_precision === 'schematic' &&
              typeof point.location_source === 'string' &&
              point.location_source.includes('模拟示意') &&
              String(point.name || '').startsWith('演示矿点')
            ).map((point) => ({ ...point, name: point.name || point.mine_name || point.id, area: point.district || point.area || point.flag || '旗区待核验', trustLabel: '独立演示点位·示意坐标', ...demoPointSlots[point.id] }))
          : demo.overview.mines,
        safetyCatalogAvailable: safetyAvailable,
        safetyCatalogStatus: safetyAvailable
          ? (safetyItems.length ? '官方安全分类来源 · 不代表现役/可交易清单' : '目录源文件可用，暂无条目')
          : '目录源文件不可用',
        safetyCatalogSource: safetyCatalog
          ? safetyCatalog.official_source || safetyCatalog.source_name || safetyCatalog.source || ''
          : '',
        safetyCatalogDate: safetyCatalog
          ? safetyCatalog.as_of || safetyCatalog.data_as_of || safetyCatalog.published_at || ''
          : '',
        safetyCatalogItems: safetyItems,
        transportDirectoryAvailable: transportAvailable,
        transportDirectoryStatus: transportAvailable
          ? (transportItems.length ? '来源目录数据 · 无数据不推断' : '目录源文件可用，暂无关系条目')
          : '目录源文件不可用',
        transportDirectorySource: transportCatalog
          ? transportCatalog.source_name || transportCatalog.source || ''
          : '',
        transportDirectoryDate: transportCatalog
          ? transportCatalog.as_of || transportCatalog.data_as_of || transportCatalog.published_at || ''
          : '',
        transportDirectory: transportItems,
        demoMode: false
      });
    } catch (error) {
      const offlineTransport = demo.overview.routes.map((route, index) => ({
        _key: `offline-${index}`,
        name: route.name,
        stateLabel: '合成样例',
        source: '离线演示样例',
        recordDate: '无外部来源/统计日期',
        geometryLabel: `未绘制路线·${route.trustLabel}`
      }));
      this.setData({
        ...demo.overview,
        visibleMines: demo.overview.mines,
        safetyCatalogAvailable: false,
        safetyCatalogStatus: '目录源文件不可用',
        safetyCatalogSource: '',
        safetyCatalogDate: '',
        safetyCatalogItems: [],
        transportDirectoryAvailable: true,
        transportDirectoryStatus: '离线合成关系样例',
        transportDirectorySource: '离线演示样例',
        transportDirectoryDate: '无外部来源/统计日期',
        transportDirectory: offlineTransport,
        demoMode: true
      });
      wx.showToast({ title: '展示演示样例', icon: 'none' });
    }
  }
});
