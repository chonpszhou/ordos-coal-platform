const demo = require('../../utils/demo');
const { request, API_BASE_URL } = require('../../utils/request');
const { ACTORS, getActor, ensureSession } = require('../../utils/demo-auth');
const localState = require('../../utils/demo-state');

Page({
  data: {
    listings: demo.listings,
    demoMode: true,
    actor: getActor(),
    roleOptions: ACTORS.map((actor) => actor.label),
    roleIndex: Math.max(0, ACTORS.findIndex((actor) => actor.actor_id === getActor().actor_id)),
    showForm: false,
    submitting: false,
    formError: '',
    mineOptions: ['演示矿点·东胜', '演示矿点·伊金霍洛', '演示矿点·准格尔'],
    mineIds: ['mine-demo-01', 'mine-demo-02', 'mine-demo-03'],
    specIds: ['spec-5500', 'spec-5000', 'spec-5500'],
    mineIndex: 0,
    kindOptions: ['供给', '需求'],
    kindIndex: 0,
    quantity: '1000',
    price: '600',
    delivery: '矿区交货（演示）'
  },
  onLoad() {
    this.syncActor();
    if (API_BASE_URL && getActor().role !== 'operator') ensureSession().then(() => this.loadListings()).catch((error) => this.setData({ formError: error.message }));
    else if (getActor().role === 'operator') this.setData({ listings: [], demoMode: false, formError: '运营演示身份仅用于风险复核。' });
    else this.loadLocalListings();
  },
  onShow() {
    this.syncActor();
    if (API_BASE_URL && getActor().role !== 'operator') ensureSession().then(() => this.loadListings());
    else if (getActor().role === 'operator') this.setData({ listings: [], demoMode: false, formError: '运营演示身份仅用于风险复核。' });
    else this.loadLocalListings();
  },
  syncActor() {
    const actor = getActor();
    this.setData({
      actor,
      roleIndex: Math.max(0, ACTORS.findIndex((item) => item.actor_id === actor.actor_id)),
      kindOptions: actor.role === 'seller' ? ['供给'] : actor.role === 'buyer' ? ['需求'] : ['运营身份只读'],
      kindIndex: 0
    });
  },
  loadLocalListings() {
    const actor = getActor();
    const listings = localState.visibleListings(actor).map((item) => this.mapListing(item));
    this.setData({ listings, demoMode: true });
  },
  chooseActor(event) {
    const actor = ACTORS[Number(event.detail.value)];
    if (!actor) return;
    const auth = require('../../utils/demo-auth');
    auth.switchActor(actor.actor_id).then((resolved) => {
      this.setData({ actor: resolved, roleIndex: Number(event.detail.value) }, () => this.onShow());
      wx.showToast({ title: '已切换竞赛演示身份', icon: 'success' });
    }).catch((error) => wx.showToast({ title: error.message || '身份切换失败', icon: 'none' }));
  },
  mapListing(item) {
    const priceTypes = { pithead: '坑口价', station: '站台价', delivered: '到厂价', port: '港口价' };
    const direction = item.direction || item.kind;
    return {
      id: item.id,
      mine: item.mine || item.mine_name || item.mine_id,
      coal: item.coal || item.spec_name || (
        item.coal_type
          ? `${item.coal_type}${item.heating_value_kcal_kg ? ` ${item.heating_value_kcal_kg} kcal/kg` : ''}`
          : item.spec_id
      ),
      kind: direction === 'demand' || direction === '需求' ? '需求' : '煤源',
      qty: `${item.quantity_t || item.qty || 0} 吨`,
      time: item.created_at || '演示记录',
      price: item.price || (item.price_cny_t == null ? '价格待议' : `¥ ${item.price_cny_t} 元/吨 · ${priceTypes[item.price_type] || item.price_type}`),
      status: item.status === 'published' ? '已发布' : (item.status || '演示挂牌'),
      delivery: item.delivery_location || item.delivery,
      tax: item.tax_included ? '含税' : '未含税',
      freight: item.freight_included ? '含运费' : '未含运费',
      owner_org: item.owner_org,
      data_status: item.data_status || 'synthetic'
    };
  },
  async loadListings() {
    try {
      const data = await request('/demo/listings');
      this.setData({
        listings: (data.items || []).map((item) => this.mapListing(item)),
        demoMode: false,
        formError: ''
      });
    } catch (error) {
      this.setData({ formError: error.message || '演示 API 暂不可用，请检查网络；不会以本地数据替代接口数据。' });
    }
  },
  toggleForm() {
    this.setData({ showForm: !this.data.showForm, formError: '' });
  },
  chooseMine(event) {
    this.setData({ mineIndex: Number(event.detail.value) });
  },
  chooseKind(event) {
    this.setData({ kindIndex: Number(event.detail.value) });
  },
  updateField(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },
  async submitListing() {
    if (this.data.actor.role === 'operator') {
      this.setData({ formError: '运营演示身份只读，请切换矿方或采购方身份。' });
      return;
    }
    const quantity = Number(this.data.quantity);
    const price = Number(this.data.price);
    if (!(quantity > 0) || !(price > 0) || !this.data.delivery.trim()) {
      this.setData({ formError: '请填写大于 0 的数量、价格和交货地点。' });
      return;
    }
    this.setData({ submitting: true, formError: '' });
    try {
      const actor = this.data.actor;
      const payload = {
        mine_id: this.data.mineIds[this.data.mineIndex],
        mine_name: this.data.mineOptions[this.data.mineIndex],
        district: ['东胜区', '伊金霍洛旗', '准格尔旗'][this.data.mineIndex],
        spec_id: this.data.specIds[this.data.mineIndex],
        coal_type: '动力煤',
        heating_value_kcal_kg: this.data.mineIndex === 1 ? 5000 : 5500,
        sulfur_pct: null,
        ash_pct: null,
        moisture_pct: null,
        quantity_t: quantity,
        price_cny_t: price,
        price_type: 'pithead',
        delivery_location: this.data.delivery.trim(),
        tax_included: true,
        freight_included: false
      };
      const item = API_BASE_URL
        ? await request('/demo/listings', { method: 'POST', data: payload })
        : localState.addListing({ ...payload, direction: actor.role === 'seller' ? 'supply' : 'demand' }, actor);
      const mapped = this.mapListing(item.item || item);
      const listings = API_BASE_URL
        ? [mapped, ...this.data.listings]
        : localState.visibleListings(actor).map((row) => this.mapListing(row));
      this.setData({
        listings,
        showForm: false,
        quantity: '1000',
        price: '600',
        formError: ''
      });
      wx.showToast({ title: API_BASE_URL ? '竞赛演示记录已保存' : '离线演示挂牌已保存', icon: 'success' });
    } catch (error) {
      this.setData({ formError: error.message || '保存失败，请检查网络后重试。' });
    } finally {
      this.setData({ submitting: false });
    }
  },
  onPullDownRefresh() {
    if (API_BASE_URL) this.loadListings().finally(() => wx.stopPullDownRefresh());
    else { this.loadLocalListings(); wx.stopPullDownRefresh(); }
  }
});
