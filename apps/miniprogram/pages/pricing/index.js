const demo = require('../../utils/demo');
const { request, API_BASE_URL } = require('../../utils/request');

const MODEL_COLORS = ['#10a98b', '#4f7fe8', '#e09a43', '#9a6bd0', '#d86478'];
const PERIODS = [{ label: '近7日', days: 7 }, { label: '近30日', days: 30 }, { label: '近90日', days: 90 }, { label: '全部', days: 0 }];

Page({
  data: {
    series: [], seriesIndex: 0, points: [], periodIndex: 1, periods: PERIODS,
    experiment: null, horizon: 7, horizonIndex: 2, horizons: [1, 3, 7],
    shock: 0, shockIndex: 1, shocks: ['下行情景 −20', '常态波动', '上行情景 +20'],
    modelRows: [], visibleModels: [true, true, true, true, true], showModelPanel: true,
    selectedModel: '', quote: '', freight: '', quoteResult: null,
    costBreakdown: null,
    chartReady: false, dataStatus: '离线合成样例', asOf: '演示快照，不代表实时行情',
    demoMode: true, loading: false, note: '', currentValue: '—', changeText: '—', changeClass: ''
  },
  onLoad() { this.loadData(); },
  async loadData() {
    this.setData({ loading: true });
    try {
      if (!API_BASE_URL) throw new Error('offline');
      const [tape, experiment, history] = await Promise.all([
        request('/pricing/market-tape'),
        request(`/pricing/experiment?horizon=${this.data.horizon}&shock=${this.data.shock}`),
        request('/pricing/authorized-history').catch(() => null)
      ]);
      const series = [...(tape.series || []), ...((history && history.series) || [])];
      this.setData({
        series, experiment, demoMode: experiment.data_status === 'synthetic',
        dataStatus: tape.data_status === 'public_research_snapshots' ? '公开页面研究快照 · 使用许可待确认' : '实验数据',
        asOf: `${tape.as_of} · ${tape.timezone || 'Asia/Shanghai'}`,
        note: tape.notice || '', loading: false
      }, () => { this.applySeries(); this.applyExperiment(experiment); });
    } catch (_) {
      // Offline package uses clearly-labelled synthetic values; never presents them as market observations.
      const makeSeries = (id, spec, base, wave, kind = 'point') => ({
        id, name: '离线演示序列', spec, unit: '元/吨', basis: '坑口含税 · 不含运费', kind,
        points: Array.from({ length: 90 }, (_, i) => {
          const value = Math.round((base + Math.sin(i / 5) * wave + Math.sin(i / 2.7) * 2 + i * .08) * 10) / 10;
          return {
            date: new Date(Date.UTC(2026, 8, 18 + i)).toISOString().slice(0, 10),
            value, source_name: '本机合成演示数据', source_published_at: '无外部来源', status: 'synthetic'
          };
        })
      });
      const series = [
        makeSeries('offline-q5000', 'Q5000 动力煤（合成）', 470, 7),
        makeSeries('offline-q5500', 'Q5500 动力煤（合成）', Number(demo.pricing.price), 8),
        makeSeries('offline-q6000', 'Q6000 动力煤（合成）', 700, 10)
      ];
      const experiment = this.syntheticExperiment();
      this.setData({ series, experiment, demoMode: true, dataStatus: '离线合成样例 · 非真实行情',
        asOf: '本机生成 · Asia/Shanghai', note: '离线行情曲线与预测均为合成演示数据，不代表真实价格、市场预测或报价建议。', loading: false
      }, () => { this.applySeries(); this.applyExperiment(experiment); });
    }
  },
  syntheticExperiment() {
    const history = Array.from({ length: 90 }, (_, i) => Math.round((604 + .18 * i + 6 * Math.sin(i / 5) + 2 * Math.sin(i * 2.7) + (i >= 84 ? this.data.shock : 0)) * 100) / 100);
    const last = history[history.length - 1];
    const names = ['前值基线', '一次指数平滑', 'Holt 阻尼趋势', '岭回归 AR(1)', '非线性自回归 MLP'];
    const offsets = [0, -1.4, 2.2, -2.7, 1.1];
    const models = names.map((name, i) => ({
      name, price: last + offsets[i] * this.data.horizon / 3, mae: [4.8, 5.1, 5.7, 6.2, 6.8][i],
      rmse: [5.9, 6.3, 7.0, 7.8, 8.4][i], p90: [9.2, 9.8, 11, 12, 13][i],
      path: Array.from({ length: this.data.horizon }, (_, j) => last + offsets[i] * (j + 1) / 3)
    }));
    return { data_status: 'synthetic', as_of: '2026-12-16', target: '演示目标日', timezone: 'Asia/Shanghai', history, tests: 24, models };
  },
  applySeries() {
    const series = this.data.series[this.data.seriesIndex];
    if (!series) return;
    let points = (series.points || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const days = this.data.periods[this.data.periodIndex].days;
    if (days && points.length) {
      const latestTime = Date.parse(points[points.length - 1].date);
      const cutoff = latestTime - days * 86400000;
      points = points.filter(point => Date.parse(point.date) >= cutoff);
    }
    const val = p => p.value !== undefined ? Number(p.value) : (Number(p.low) + Number(p.high)) / 2;
    const first = points.length ? val(points[0]) : null, last = points.length ? val(points[points.length - 1]) : null;
    const diff = first !== null && last !== null ? last - first : null;
    this.setData({
      points: points.map(p => ({ ...p, displayDate: String(p.date).slice(0, 10), displayValue: p.low !== undefined ? `${p.low}–${p.high}` : String(val(p)) })),
      currentValue: points.length ? (series.kind === 'range' ? `${points[points.length - 1].low}–${points[points.length - 1].high}` : String(val(points[points.length - 1]))) : '暂无点位',
      changeText: diff === null ? '至少需要两个观察点' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)} 元/吨`,
      changeClass: diff > 0 ? 'up' : diff < 0 ? 'down' : '',
      quoteResult: null
    }, () => this.drawChart());
  },
  applyExperiment(experiment) {
    const modelRows = (experiment.models || []).map((m, i) => ({
      ...m, color: MODEL_COLORS[i], selected: this.data.selectedModel === m.name,
      priceLabel: Number(m.price).toFixed(2), maeLabel: Number(m.mae).toFixed(2),
      rmseLabel: Number(m.rmse).toFixed(2), p90Label: Number(m.p90).toFixed(1)
    }));
    this.setData({
      modelRows,
      visibleModels: modelRows.map((_, i) => this.data.visibleModels[i] !== false),
      selectedModel: this.data.selectedModel || (modelRows[0] && modelRows[0].name) || ''
    }, () => this.drawChart());
  },
  chooseSeries(e) { this.setData({ seriesIndex: Number(e.currentTarget.dataset.index) }, () => this.applySeries()); },
  choosePeriod(e) { this.setData({ periodIndex: Number(e.currentTarget.dataset.index) }, () => this.applySeries()); },
  chooseHorizon(e) {
    const horizon = Number(e.currentTarget.dataset.value);
    this.setData({ horizon, horizonIndex: [1, 3, 7].indexOf(horizon), loading: true }, () => this.reloadExperiment());
  },
  chooseShock(e) { this.setData({ shock: Number(e.currentTarget.dataset.value), shockIndex: Number(e.currentTarget.dataset.index), loading: true }, () => this.reloadExperiment()); },
  async reloadExperiment() {
    try {
      const experiment = API_BASE_URL
        ? await request(`/pricing/experiment?horizon=${this.data.horizon}&shock=${this.data.shock}`)
        : this.syntheticExperiment();
      this.setData({ experiment, demoMode: experiment.data_status === 'synthetic', loading: false }, () => this.applyExperiment(experiment));
    } catch (_) { this.setData({ experiment: this.syntheticExperiment(), demoMode: true, loading: false }, () => this.applyExperiment(this.data.experiment)); }
  },
  selectModel(e) {
    const name = e.currentTarget.dataset.name;
    this.setData({ selectedModel: name, modelRows: this.data.modelRows.map(m => ({ ...m, selected: m.name === name })) }, () => this.drawChart());
  },
  toggleModel(e) {
    const index = Number(e.currentTarget.dataset.index);
    const visibleModels = this.data.visibleModels.slice();
    visibleModels[index] = !visibleModels[index];
    this.setData({ visibleModels }, () => this.drawChart());
  },
  toggleModelPanel() { this.setData({ showModelPanel: !this.data.showModelPanel }); },
  onQuoteInput(e) { this.setData({ quote: e.detail.value }, () => this.compareQuote()); },
  onFreightInput(e) { this.setData({ freight: e.detail.value }, () => this.compareQuote()); },
  compareQuote() {
    const series = this.data.series[this.data.seriesIndex], p = this.data.points[this.data.points.length - 1];
    const quote = Number(this.data.quote), freight = Number(this.data.freight || 0);
    if (!series || !p || !this.data.quote || !Number.isFinite(quote)) return this.setData({ quoteResult: null });
    const low = p.low !== undefined ? Number(p.low) : Number(p.value);
    const high = p.high !== undefined ? Number(p.high) : Number(p.value);
    const position = quote < low ? '低于观察区间' : quote > high ? '高于观察区间' : '位于观察区间';
    const freightValue = Number.isFinite(freight) ? freight : 0;
    this.setData({
      quoteResult: {
        position,
        landed: (quote + freightValue).toFixed(1),
        delta: quote < low ? quote - low : quote > high ? quote - high : 0
      },
      costBreakdown: [
        { label: '坑口报价', value: quote.toFixed(1), tone: 'base' },
        { label: '外运费（单列）', value: freightValue.toFixed(1), tone: 'freight' },
        { label: '报价 + 运费', value: (quote + freightValue).toFixed(1), tone: 'total' }
      ]
    });
  },
  drawChart() {
    this.drawTapeChart();
    this.drawForecastChart();
  },
  drawTapeChart() {
    const ctx = wx.createCanvasContext('tapeChart', this);
    const w = 670, left = 54, right = 650, top = 25, bottom = 270;
    ctx.clearRect(0, 0, w, 330);
    const pts = this.data.points || [];
    const vals = pts.flatMap(p => p.value !== undefined ? [Number(p.value)] : [Number(p.low), Number(p.high)]).filter(Number.isFinite);
    const all = vals;
    const min = (all.length ? Math.min(...all) : 0) - 12, max = (all.length ? Math.max(...all) : 100) + 12;
    const y = v => bottom - (v - min) / Math.max(max - min, 1) * (bottom - top);
    // Price tape, with published range as a band and gaps left unfilled.
    if (pts.length) {
      const mid = pts.map((p, i) => ({ x: left + i * (right-left) / Math.max(pts.length-1,1), y: y(p.value !== undefined ? Number(p.value) : (Number(p.low)+Number(p.high))/2) }));
      if (pts[0].low !== undefined) {
        ctx.beginPath(); pts.forEach((p,i)=>{const x=left+i*(right-left)/Math.max(pts.length-1,1); i?ctx.lineTo(x,y(Number(p.high))):ctx.moveTo(x,y(Number(p.high)));});
        pts.slice().reverse().forEach((p,j)=>{const i=pts.length-1-j,x=left+i*(right-left)/Math.max(pts.length-1,1);ctx.lineTo(x,y(Number(p.low)));});
        ctx.closePath(); ctx.setFillStyle('rgba(16,169,139,.13)'); ctx.fill();
      }
      ctx.beginPath(); mid.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
      ctx.setStrokeStyle('#167552'); ctx.setLineWidth(3); ctx.stroke();
      mid.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.setFillStyle('#167552');ctx.fill();});
    }
    ctx.draw();
  },
  drawForecastChart() {
    const ctx = wx.createCanvasContext('forecastChart', this);
    const w = 670, left = 54, right = 650, top = 25, bottom = 270;
    ctx.clearRect(0, 0, w, 330);
    const history = this.data.experiment ? this.data.experiment.history.slice(-30) : [];
    const visibleRows = this.data.modelRows.filter((_, i) => this.data.visibleModels[i]);
    const all = history.concat(...visibleRows.map(m => m.path));
    const min = (all.length ? Math.min(...all) : 0) - 12, max = (all.length ? Math.max(...all) : 100) + 12;
    const y = v => bottom - (v - min) / Math.max(max - min, 1) * (bottom - top);
    if (history.length) {
      const xhist = history.map((_,i)=>left+i*(right-left)*.68/Math.max(history.length-1,1));
      ctx.beginPath(); history.forEach((v,i)=>i?ctx.lineTo(xhist[i],y(v)):ctx.moveTo(xhist[i],y(v)));
      ctx.setStrokeStyle('#9aa5a0'); ctx.setLineWidth(2); ctx.stroke();
      const forecastStart = left + (right-left)*.68;
      ctx.beginPath(); ctx.moveTo(forecastStart, top); ctx.lineTo(forecastStart, bottom);
      ctx.setStrokeStyle('#c6d2ca'); ctx.setLineWidth(1); ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.setFillStyle('#74857a'); ctx.setFontSize(16); ctx.fillText('预测起点', forecastStart + 6, top + 18);
      visibleRows.forEach(row=>{
        const modelIndex=this.data.modelRows.findIndex(m=>m.name===row.name);
        const startX=forecastStart;
        const values=[history[history.length-1],...row.path];
        ctx.beginPath(); values.forEach((v,i)=>{const x=startX+i*(right-startX)/Math.max(values.length-1,1);i?ctx.lineTo(x,y(v)):ctx.moveTo(x,y(v));});
        ctx.setStrokeStyle(row.color); ctx.setLineWidth(row.name===this.data.selectedModel?4:2); ctx.stroke();
        if (row.name === this.data.selectedModel && Number.isFinite(row.p90)) {
          const upper = y(Number(row.price) + Number(row.p90)), lower = y(Number(row.price) - Number(row.p90));
          ctx.setFillStyle('rgba(79,127,232,.10)');
          ctx.fillRect(startX, Math.min(upper, lower), right - startX, Math.abs(lower - upper));
        }
      });
    }
    for (let i=0;i<4;i++){ const yy=top+i*(bottom-top)/3; ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.setStrokeStyle('#e8ede9');ctx.setLineWidth(1);ctx.stroke();ctx.setFillStyle('#78867d');ctx.setFontSize(18);ctx.fillText(String(Math.round(max-i*(max-min)/3)),4,yy+6); }
    ctx.draw();
  },
  onPullDownRefresh() { this.loadData().finally(() => wx.stopPullDownRefresh()); }
});
