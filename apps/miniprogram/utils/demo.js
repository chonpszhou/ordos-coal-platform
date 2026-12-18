const demo = {
  overview: {
    updatedAt: '演示快照 · 2026-12-16 09:00（Asia/Shanghai）',
    metrics: [
      { label: '发布信息', value: '3', unit: '条' },
      { label: '待处理场次', value: '0', unit: '场' },
      { label: '待人工复核', value: '2', unit: '项' }
    ],
    mines: [
      { id: 'mine-demo-01', name: '演示矿点·东胜', area: '东胜区', x: 31, y: 32, type: '示意名录', trustLabel: '模拟名录' },
      { id: 'mine-demo-02', name: '演示矿点·伊金霍洛', area: '伊金霍洛旗', x: 55, y: 51, type: '示意名录', trustLabel: '模拟名录' },
      { id: 'mine-demo-03', name: '演示矿点·准格尔', area: '准格尔旗', x: 76, y: 31, type: '示意名录', trustLabel: '模拟名录' }
    ],
    routes: [
      { name: '矿点—节点关联示意', x: 20, y: 48, width: 62, rotate: -18, trustLabel: '无几何路线数据' },
      { name: '集运关系示意', x: 34, y: 65, width: 42, rotate: -35, trustLabel: '非真实线路' }
    ],
    notices: [
      { title: '场次即将截止', detail: '东胜样例矿 · 动力煤 Q5500 · 14:30', kind: '场次' },
      { title: '行情参照待更新', detail: '港口参照为演示快照，不代表实时行情', kind: '数据' }
    ]
  },
  listings: [
    { id: 'listing-demo-01', mine_id: 'mine-demo-01', spec_id: 'spec-5500', kind: '煤源', mine: '演示矿点·东胜', coal: '动力煤 5500 kcal/kg（演示规格）', qty: '5,000 吨', price: '坑口含税 628 元/吨', status: '已发布', time: '演示挂牌记录' },
    { id: 'listing-demo-02', mine_id: 'mine-demo-02', spec_id: 'spec-5000', kind: '煤源', mine: '演示矿点·伊金霍洛', coal: '动力煤 5000 kcal/kg（演示规格）', qty: '3,200 吨', price: '坑口含税 472 元/吨', status: '已发布', time: '演示挂牌记录' },
    { id: 'listing-demo-03', mine_id: 'mine-demo-03', spec_id: 'spec-5500', kind: '需求', mine: '演示矿点·准格尔', coal: '动力煤 5500 kcal/kg（演示规格）', qty: '1,800 吨', price: '坑口含税 610 元/吨', status: '已发布', time: '演示需求记录' }
  ],
  pricing: {
    mine_id: 'mine-demo-01',
    spec_id: 'spec-5500',
    title: '动力煤 5500 kcal/kg（演示规格）',
    price: '628',
    unit: '元/吨',
    basis: '坑口含税 · 样例矿点',
    range: '同矿同规格样例参考值 · 4 条',
    updatedAt: '样例数据时点：2026-12-16T09:00:00+08:00（Asia/Shanghai）',
    inputs: ['同矿同规格模拟挂牌/成交样例：4 条', '价格口径：坑口价，含税，不含运费', '港口与国际指数：未接入，不参与本次参考'],
    note: '此处为模拟参考记录，不是实时行情、价格预测或报价建议。交付地、热值检测基础、税费及运费变化时不可直接比较。'
  },
  report: {
    mine: '演示矿点·东胜',
    mine_id: 'mine-demo-01',
    spec_id: 'spec-5500',
    risk_id: 'risk-demo-01',
    coal: '动力煤 5500 kcal/kg（演示规格）',
    window: '2026-12-10 至 2026-12-15 · 3 场',
    stats: [
      { label: '成交场次', value: '2 / 3' },
      { label: '挂牌量成交率', value: '65.38%' },
      { label: '成交量加权价', value: '627.59 元/吨' }
    ],
    insights: [
      '3 场样例中 2 场成交、1 场无成交；成交量合计 1,700 吨。',
      '挂牌量合计 2,600 吨，按已成交量计算成交率为 65.38%。',
      '已成交量加权坑口成交价为 627.59 元/吨；样本量小，不能据此推断稳定策略。'
    ],
    risk: '演示场次起拍价 640 元/吨；同口径模拟参考记录 628 元/吨。需人工核对，不代表异常认定。',
    startDate: '2026-12-01',
    endDate: '2026-12-15',
    selectedSessionIds: ['session-demo-01', 'session-demo-02', 'session-demo-03'],
    sessions: [
      { id: 'session-demo-01', session_name: '5500大卡动力煤·演示场次一', event_date: '2026-12-10', status: 'awarded', listed_quantity_t: 1000, sold_quantity_t: 800, starting_price_cny_t: 640, clearing_price_cny_t: 626, price_type: 'pithead', data_status: 'synthetic' },
      { id: 'session-demo-02', session_name: '5500大卡动力煤·演示场次二', event_date: '2026-12-12', status: 'no_award', listed_quantity_t: 700, sold_quantity_t: 0, starting_price_cny_t: 635, clearing_price_cny_t: null, price_type: 'pithead', data_status: 'synthetic' },
      { id: 'session-demo-03', session_name: '5500大卡动力煤·演示场次三', event_date: '2026-12-15', status: 'awarded', listed_quantity_t: 900, sold_quantity_t: 900, starting_price_cny_t: 630, clearing_price_cny_t: 629, price_type: 'pithead', data_status: 'synthetic' }
    ],
    limitations: [
      '模拟样例，不代表真实交易行为。',
      '加权成交价仅使用已成交量和本地坑口价样例计算。',
      '样本量小，不能据此推断矿方稳定决策风格。',
      '报告仅覆盖一个矿点和一个煤种规格。'
    ],
    priceBasis: '价格口径：坑口价；成交价单位：元/吨；当前样例为含税、不含运费。不同交付地点不得直接合并。'
  }
};

module.exports = demo;
