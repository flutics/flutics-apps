import type { GlobalToken } from 'antd';

export interface Look { accent: string; accentDark: string; ink: string; ink2: string }

const isDark = (hex: string) => parseInt(hex.slice(1, 3), 16) < 128;

export function kitCss(t: GlobalToken, look: Look) {
  const night = isDark(t.colorBgContainer);
  return `
.k-root { --k-accent: ${night ? look.accentDark : look.accent}; --k-ink: ${look.ink}; --k-ink2: ${look.ink2}; --k-onink: #F3F5F7; --k-good: ${night ? '#3DCB8E' : '#12804F'}; --k-bad: ${night ? '#FF7A80' : '#C22B36'}; --k-warn: ${night ? '#F4B740' : '#9A6400'};
  min-height: 100vh; background: ${t.colorBgLayout}; color: ${t.colorText}; font-family: ${t.fontFamily}; font-variant-numeric: tabular-nums; }
.k-root *, .k-drawer * { box-sizing: border-box; }
.k-root h1, .k-root h2, .k-root h3, .k-root h4, .k-root p { margin: 0; }
.k-root :focus-visible, .k-drawer :focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.k-muted { color: ${t.colorTextTertiary}; }
.k-header { padding: 20px 24px 0; background: ${t.colorBgContainer}; border-bottom: 1px solid ${t.colorBorderSecondary}; }
.k-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.k-title h1 { font-size: 24px; font-weight: 650; letter-spacing: -0.015em; }
.k-demo { font-size: 13px; color: ${t.colorTextSecondary}; border: 1px dashed ${t.colorBorder}; border-radius: 6px; padding: 2px 10px; }
.k-tabs { display: flex; gap: 28px; margin-top: 12px; overflow-x: auto; }
.k-tab { text-decoration: none; color: ${t.colorTextSecondary}; white-space: nowrap; }
.k-tabs .k-tab { padding: 11px 0; border-bottom: 2px solid transparent; transition: color .15s, border-color .15s; }
.k-tabs .k-tab.k-on { color: ${t.colorText}; font-weight: 600; border-bottom-color: var(--k-accent); }
.k-count { display: inline-block; min-width: 20px; margin-left: 8px; padding: 0 6px; border-radius: 10px; font-size: 12px; font-weight: 600; line-height: 20px; text-align: center; background: ${t.colorFillSecondary}; color: ${t.colorText}; }
.k-main { max-width: 1400px; margin: 0 auto; padding: 24px; display: flex; flex-direction: column; gap: 20px; animation: k-in .32s ease-out both; }
@keyframes k-in { from { opacity: 0; transform: translateY(6px); } }

/* Hero: the one dark, expressive band per app */
.k-hero { position: relative; overflow: hidden; border-radius: 18px; color: var(--k-onink); padding: 24px 24px 20px;
  background: radial-gradient(120% 140% at 85% -10%, color-mix(in srgb, var(--k-accent) 28%, var(--k-ink2)) 0%, var(--k-ink2) 38%, var(--k-ink) 100%); }
.k-hero::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .5;
  background-image: linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px); background-size: 32px 32px;
  mask-image: linear-gradient(180deg, #000 0%, transparent 85%); }
.k-hero > * { position: relative; }
.k-hero h2 { font-size: 18px; font-weight: 650; letter-spacing: -0.01em; }
.k-hero-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 18px; }
.k-hero-head p { margin-top: 4px; font-size: 14px; color: rgba(243,245,247,.72); max-width: 56ch; }
.k-live { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: rgba(243,245,247,.8); }
.k-live::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--k-accent); box-shadow: 0 0 0 0 var(--k-accent); animation: k-pulse 2s infinite; filter: saturate(1.4) brightness(1.3); }
@keyframes k-pulse { 70% { box-shadow: 0 0 0 9px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }

/* KPI strip: one surface, hairline dividers, no card-per-number */
.k-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 14px; overflow: hidden; }
.k-metric { padding: 16px 20px; display: flex; flex-direction: column; gap: 4px; border-right: 1px solid ${t.colorBorderSecondary}; border-bottom: 1px solid ${t.colorBorderSecondary}; margin: 0 -1px -1px 0; }
.k-m-l { font-size: 13px; color: ${t.colorTextSecondary}; }
.k-m-v { font-size: 30px; line-height: 1.1; font-weight: 650; letter-spacing: -0.02em; }
.k-m-f { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 30px; font-size: 13px; }
.k-up { color: var(--k-good); font-style: normal; font-weight: 600; } .k-down { color: var(--k-bad); font-style: normal; font-weight: 600; }
.k-spark { overflow: visible; flex: none; }
.k-draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: k-draw 1.1s .1s ease-out forwards; }
@keyframes k-draw { to { stroke-dashoffset: 0; } }

.k-grid2 { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 1100px) { .k-grid2 { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } .k-grid2.k-even { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.k-panel { background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 14px; padding: 20px; min-width: 0; }
.k-panel > header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
.k-panel h2 { font-size: 16px; font-weight: 650; letter-spacing: -0.005em; }

/* charts */
.k-chart { margin: 0; }
.k-plot { position: relative; margin-left: 44px; touch-action: pan-y; }
.k-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.k-grid { position: absolute; left: 0; right: 0; border-top: 1px dashed ${t.colorBorderSecondary}; }
.k-grid span { position: absolute; left: -44px; top: -9px; width: 38px; text-align: right; font-size: 11px; color: ${t.colorTextTertiary}; }
.k-reveal { animation: k-reveal 1s ease-out both; clip-path: inset(0 0 0 0); }
@keyframes k-reveal { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
.k-cross { stroke: ${t.colorTextTertiary}; stroke-dasharray: 3 3; }
.k-dot { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; border: 2px solid ${t.colorBgContainer}; pointer-events: none; }
.k-tip { position: absolute; top: 0; transform: translateX(12px); pointer-events: none; min-width: 150px; padding: 8px 10px; border-radius: 10px; font-size: 12px; background: ${t.colorBgElevated}; box-shadow: ${t.boxShadowSecondary}; display: flex; flex-direction: column; gap: 2px; z-index: 2; }
.k-tip[data-flip] { transform: translateX(calc(-100% - 12px)); }
.k-tip span { display: flex; align-items: center; gap: 6px; } .k-tip span em { margin-left: auto; font-style: normal; font-weight: 650; padding-left: 12px; }
.k-tip i, .k-legend i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
.k-xaxis { position: relative; height: 22px; margin: 6px 0 0 44px; font-size: 11px; color: ${t.colorTextTertiary}; }
.k-xaxis span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.k-xaxis span:first-child { transform: none; }
.k-legend { display: flex; gap: 16px; flex-wrap: wrap; margin: 8px 0 0 44px; font-size: 12px; color: ${t.colorTextSecondary}; } .k-legend span { display: inline-flex; align-items: center; gap: 6px; }
.k-ring { position: relative; flex: none; } .k-ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.k-ring circle { fill: none; stroke-width: 3.4; } .k-ring-bg { stroke: currentColor; opacity: .16; }
.k-ring-fg { stroke: currentColor; stroke-linecap: round; transition: stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1); }
.k-ring > span { position: absolute; inset: 0; display: grid; place-items: center; font-size: 13px; font-weight: 650; color: inherit; }
.k-hbars { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.k-hbars li { display: grid; grid-template-columns: minmax(84px, 34%) 1fr auto; gap: 12px; align-items: center; font-size: 13px; }
.k-hb-l small { display: block; color: ${t.colorTextTertiary}; font-size: 12px; }
.k-hb-t { height: 10px; border-radius: 5px; background: ${t.colorFillTertiary}; overflow: hidden; }
.k-hb-t i { display: block; height: 100%; border-radius: 5px; background: var(--k-accent); transition: width .9s cubic-bezier(.2,.8,.2,1); }
.k-heat { display: grid; gap: 3px; font-size: 12px; }
.k-heat-row { display: contents; } .k-heat-h { text-align: center; color: ${t.colorTextTertiary}; padding-bottom: 2px; } .k-heat-l { color: ${t.colorTextSecondary}; align-self: center; padding-right: 8px; }
.k-heat-c { display: grid; place-items: center; min-height: 32px; border-radius: 6px; border: 1px solid ${t.colorBorderSecondary}; transition: transform .15s; } .k-heat-c:hover { transform: scale(1.06); }
.k-funnel { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.k-funnel li { display: grid; grid-template-columns: 1fr; gap: 4px; }
.k-fn-bar { height: 34px; border-radius: 8px; background: var(--k-accent); display: flex; align-items: center; padding: 0 12px; color: #fff; transition: width .9s cubic-bezier(.2,.8,.2,1); min-width: 56px; }
.k-funnel span { font-size: 13px; } .k-funnel small { margin-left: 8px; color: ${t.colorTextTertiary}; }

/* collection */
.k-coll { display: flex; flex-direction: column; gap: 16px; }
.k-bar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.k-bar .ant-input-affix-wrapper { flex: 1 1 220px; max-width: 360px; }
.k-bar .ant-btn-primary { margin-left: auto; }
.k-board { display: flex; gap: 14px; overflow-x: auto; padding-bottom: 8px; align-items: flex-start; scroll-snap-type: x proximity; }
.k-col { flex: 1 0 240px; max-width: 340px; background: ${t.colorFillQuaternary}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 14px; padding: 10px; scroll-snap-align: start; transition: background .15s, border-color .15s; }
.k-col.k-over { border-color: var(--k-accent); background: color-mix(in srgb, var(--k-accent) 8%, transparent); }
.k-col > header { display: flex; align-items: center; gap: 8px; padding: 4px 6px 10px; }
.k-col h3 { font-size: 14px; font-weight: 650; }
.k-col > header small { margin-left: auto; color: ${t.colorTextTertiary}; }
.k-swatch { width: 10px; height: 10px; border-radius: 3px; display: inline-block; flex: none; }
.k-n { font-size: 12px; padding: 0 7px; border-radius: 10px; background: ${t.colorFillSecondary}; line-height: 20px; } .k-n-over { background: var(--k-bad); color: #fff; }
.k-col-body { display: flex; flex-direction: column; gap: 8px; min-height: 64px; }
.k-empty-col { border: 1px dashed ${t.colorBorder}; border-radius: 10px; padding: 18px 10px; text-align: center; font-size: 13px; color: ${t.colorTextTertiary}; }
.k-card { position: relative; background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 10px; padding: 12px 12px 10px; cursor: grab; display: flex; flex-direction: column; gap: 8px; transition: box-shadow .15s, transform .15s, border-color .15s; }
.k-card:hover { border-color: var(--k-accent); box-shadow: ${t.boxShadowTertiary}; transform: translateY(-1px); }
.k-card:active { cursor: grabbing; }
.k-card.k-flag-high::before { content: ''; position: absolute; left: -1px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--k-bad); }
.k-card.k-flag-low::before { content: ''; position: absolute; left: -1px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: ${t.colorTextQuaternary}; }
.k-card-top { display: flex; gap: 6px; align-items: flex-start; justify-content: space-between; } .k-card-top b { font-size: 14px; font-weight: 600; line-height: 1.35; }
.k-card p { font-size: 13px; color: ${t.colorTextSecondary}; }
.k-card .ant-progress { margin: 0; line-height: 1; }
.k-tags { display: flex; gap: 4px; flex-wrap: wrap; } .k-tags .ant-tag { margin: 0; }
.k-card footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }
.k-card-meta { display: inline-flex; gap: 10px; align-items: baseline; }
.k-owner { display: inline-flex; align-items: center; gap: 6px; }
.k-late { color: var(--k-bad); font-weight: 600; } .k-late small { font-weight: 400; }
.k-compact .k-card { padding: 8px 10px; gap: 4px; } .k-compact .k-card p, .k-compact .k-tags { display: none; } .k-compact .k-col-body { gap: 6px; }
.k-t { display: flex; flex-direction: column; } .k-t small { color: ${t.colorTextTertiary}; }
.k-table { border: 1px solid ${t.colorBorderSecondary}; border-radius: 14px; overflow: hidden; background: ${t.colorBgContainer}; }
.k-detail { display: flex; flex-direction: column; gap: 18px; } .k-detail h4 { margin: 0; font-size: 14px; } .k-sub { color: ${t.colorTextSecondary}; }
.k-desc .ant-descriptions-item-label { width: 140px; }

/* personalize */
.k-pers { display: grid; gap: 20px; max-width: 880px; }
.k-switches { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.k-switches li { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid ${t.colorBorderSecondary}; } .k-switches li:last-child { border: 0; }
.k-switches small { display: block; color: ${t.colorTextTertiary}; }
.k-stage-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.k-stage-list li { display: flex; gap: 8px; align-items: center; } .k-stage-list .ant-input { flex: 1; min-width: 0; } .k-btns { display: inline-flex; flex: none; }
.k-fields { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.k-addfield { display: flex; gap: 8px; flex-wrap: wrap; } .k-addfield .ant-input { flex: 1 1 200px; }

.k-tabbar { position: fixed; z-index: 20; left: 0; right: 0; bottom: 0; display: flex; background: ${t.colorBgContainer}; border-top: 1px solid ${t.colorBorderSecondary}; padding-bottom: env(safe-area-inset-bottom); }
.k-tabbar .k-tab { flex: 1; text-align: center; padding: 8px 2px 7px; font-size: 11px; min-width: 0; }
.k-tabbar .k-tab > span { display: flex; flex-direction: column; align-items: center; gap: 2px; position: relative; }
.k-tabbar .k-tab.k-on { color: var(--k-accent); font-weight: 600; }
.k-tabicon { font-size: 19px; line-height: 1; }
.k-tabbar .k-count { position: absolute; top: -4px; left: 56%; margin: 0; min-width: 16px; line-height: 16px; font-size: 10px; padding: 0 4px; }

@media (max-width: 767px) {
  .k-header { padding: 14px 16px 12px; } .k-title h1 { font-size: 20px; }
  .k-main { padding: 16px 16px 88px; gap: 16px; }
  .k-hero { padding: 18px 16px 16px; border-radius: 16px; }
  .k-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .k-metric { padding: 12px 14px; } .k-m-v { font-size: 24px; } .k-m-f .k-spark { display: none; }
  .k-panel { padding: 16px; }
  .k-col { flex-basis: 84%; max-width: none; } .k-bar .ant-input-affix-wrapper { max-width: none; flex-basis: 100%; }
  .k-bar .ant-btn-primary { margin-left: 0; flex: 1; }
  .k-fab { position: fixed; left: 16px; right: 16px; bottom: calc(72px + env(safe-area-inset-bottom)); z-index: 90; }
  .k-fab .ant-btn { width: 100%; }
  .k-hbars li { grid-template-columns: minmax(72px, 38%) 1fr auto; }
}
@media (prefers-reduced-motion: reduce) {
  .k-root *, .k-root *::before, .k-drawer * { animation: none !important; transition: none !important; }
  .k-draw { stroke-dashoffset: 0; } .k-reveal { clip-path: none; }
}
`;
}
