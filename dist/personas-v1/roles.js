/* 观潮 · 五人圆桌角色定义
 * 合成角色，不对应真实知乎答主。avatar 为内联 SVG，离线可用。
 */
(function () {
  const svg = (bg, accent, glyph) =>
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/>' +
      '</linearGradient></defs>' +
      '<rect width="96" height="96" rx="26" fill="url(#g)"/>' +
      '<circle cx="48" cy="38" r="17" fill="' + accent + '" opacity=".92"/>' +
      '<path d="M17 90c0-17 14-27 31-27s31 10 31 27z" fill="' + accent + '" opacity=".62"/>' +
      '</svg>');

  window.GUANCHAO_ROLES = [
    {
      id: 'study', name: '试点探索者', glyph: '探', source: 'study', tone: '#ff8e9e',
      avatar: svg(['#ff9a9e', '#ffd3c8'], '#ffffff', '探'),
      stance: '“值得在有保障的条件下继续扩大验证。”',
      focus: '关注试点收益、员工状态和可复制条件',
      arg: '现有试点解读显示员工状态有所改善，方向值得继续验证。'
    },
    {
      id: 'job', name: '岗位现实派', glyph: '岗', source: 'job', tone: '#83ce64',
      avatar: svg(['#a3df8a', '#c7eab8'], '#2c5e10', '岗'),
      stance: '“有些岗位不能照搬办公室经验。”',
      focus: '关注岗位差异、产出方式和实施成本',
      arg: '一线岗位与办公室岗位的产出方式不同，不能直接照搬。'
    },
    {
      id: 'risk', name: '劳动保障派', glyph: '保', source: 'risk', tone: '#a18cd1',
      avatar: svg(['#a18cd1', '#d4bafb'], '#ffffff', '保'),
      stance: '“先确认工资和工作量，再谈多休一天。”',
      focus: '关注实际工时、收入与员工压力',
      arg: '如果任务压缩而收入下降，多休一天未必让员工受益。'
    },
    {
      id: 'forms', name: '制度形式派', glyph: '制', source: 'forms', tone: '#f2a65a',
      avatar: svg(['#f7b267', '#f9d29d'], '#7a4a12', '制'),
      stance: '“先分清是缩短工时，还是压缩工时。”',
      focus: '关注制度设计、薪资口径和可比性',
      arg: '缩短工时、压缩工时、按比例减薪是三种不同制度，不能混谈。'
    },
    {
      id: 'cost', name: '企业经营派', glyph: '企', source: 'job', tone: '#5b8def',
      avatar: svg(['#5b8def', '#9dc0ff'], '#ffffff', '企'),
      stance: '“先算清交付和成本，再谈多休一天。”',
      focus: '关注交付节奏、人力配置和客户响应',
      arg: '工时缩短但交付不变，企业需要补人或重排流程，成本要先算清。'
    }
  ];
})();
