import type { GlobalToken } from 'antd';

export function flowCss(t: GlobalToken) {
  return `
.cc-fhead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap; }
.cc-fhead h2 { font-size: 16px; font-weight: 600; }
.cc-fhead.cc-light { width: 100%; color: #A9C4B8; } .cc-fhead.cc-light h2 { color: #EAF3EE; } .cc-fhead.cc-light span { font-size: 13px; }
.cc-mono { font-family: ${t.fontFamilyCode}; font-size: 12.5px; word-break: break-all; }
.cc-funnel { display: flex; gap: 6px; margin: 0; padding: 0; list-style: none; }
.cc-funnel li { flex: 1 1 0; min-width: 4.5rem; }
.cc-funnel button { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 12px 14px; font: inherit; text-align: left; cursor: pointer; color: ${t.colorText};
  background: ${t.colorFillQuaternary}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; transition: background 150ms; }
.cc-funnel button:hover { background: ${t.colorFillTertiary}; }
.cc-funnel li.cc-on button { border-color: ${t.colorPrimary}; box-shadow: inset 0 0 0 1px ${t.colorPrimary}; }
.cc-funnel button span { font-size: 13px; color: ${t.colorTextSecondary}; } .cc-funnel button b { font-size: 28px; font-weight: 650; line-height: 1.1; } .cc-funnel button small { font-size: 12px; color: ${t.colorTextSecondary}; }
.cc-processstage { align-items: stretch; padding: 20px; gap: 12px; }
.cc-mapscroll, .cc-tablescroll { overflow-x: auto; max-width: 100%; min-width: 0; border-radius: 8px; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scrollbar-width: thin; scrollbar-color: ${t.colorBorder} ${t.colorFillQuaternary}; }
.cc-tablescroll { padding-bottom: 4px; }
.cc-tablescroll--alerts .ant-table { min-width: 36rem; }
.cc-mapscroll::-webkit-scrollbar, .cc-tablescroll::-webkit-scrollbar { height: 8px; }
.cc-mapscroll::-webkit-scrollbar-thumb, .cc-tablescroll::-webkit-scrollbar-thumb { background: ${t.colorBorder}; border-radius: 4px; }
.cc-mapscroll::-webkit-scrollbar-track, .cc-tablescroll::-webkit-scrollbar-track { background: ${t.colorFillQuaternary}; border-radius: 4px; }
.cc-map { display: block; width: 100%; height: auto; }
.cc-lane { fill: rgba(234,243,238,0.045); } .cc-lane.cc-alt { fill: rgba(234,243,238,0.085); }
.cc-lanename { fill: #A9C4B8; font-size: 15px; font-weight: 500; }
.cc-edge { fill: none; stroke: rgba(190,222,207,0.6); stroke-width: 2; stroke-dasharray: 8 7; animation: cc-flow 2.4s linear infinite; }
.cc-evdot { fill: #F4B740; stroke: #0C2019; stroke-width: 2; }
.cc-evlabel { fill: #D3E5DB; font-size: 12px; paint-order: stroke; stroke: #17372A; stroke-width: 4px; }
.cc-task { cursor: pointer; outline: none; } .cc-task rect { fill: #24523F; stroke: rgba(234,243,238,0.4); stroke-width: 1.5; transition: fill 150ms; }
.cc-task:hover rect { fill: #2D664F; } .cc-task:focus-visible rect { stroke: #fff; stroke-width: 3; } .cc-rowon > td { background: rgba(45,102,79,.14) !important; } .cc-task.cc-sel rect { fill: #3A7D61; stroke: #fff; stroke-width: 2.5; }
.cc-tasktext { fill: #fff; font-size: 14px; font-weight: 600; pointer-events: none; }
.cc-badge { fill: #EAF3EE; } .cc-badgetext { fill: #0C2019; font-size: 13px; font-weight: 700; pointer-events: none; }
.cc-gate { fill: #17372A; stroke: #BEDECF; stroke-width: 2; } .cc-start { fill: none; stroke: #BEDECF; stroke-width: 2.5; } .cc-end { fill: #EAF3EE; stroke: #BEDECF; stroke-width: 4; }
.cc-legend { margin: 0; font-size: 12px; color: #A9C4B8; }
.cc-stagecell { display: inline-flex; gap: 8px; align-items: flex-start; } .cc-stagecell .cc-glyph { margin-top: 3px; }
.cc-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.cc-kpis div { display: flex; flex-direction: column; gap: 2px; padding: 14px 16px; background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; }
.cc-kpis b { font-size: 30px; font-weight: 650; line-height: 1.1; } .cc-kpis span { font-size: 13px; color: ${t.colorTextSecondary}; } .cc-kpis .cc-bad b { color: var(--cc-critical); }
.cc-failures { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; } .cc-failures li { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; border-top: 1px solid ${t.colorBorderSecondary}; }
.cc-failures li > div { flex: 1; min-width: 0; font-size: 14px; } .cc-failures .cc-glyph { margin-top: 3px; }
@media (max-width: 767px) {
  .cc-funnel { flex-direction: column; } .cc-funnel li { flex-grow: 0 !important; } .cc-funnel button { flex-direction: row; align-items: baseline; gap: 10px; min-height: 48px; } .cc-funnel button small { margin-left: auto; }
  .cc-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cc-processstage { padding: 14px; }
  .cc-main .ant-table-wrapper { overflow-x: auto; }
}
@media (prefers-reduced-motion: reduce) { .cc-edge { animation: none !important; } }
`;
}
