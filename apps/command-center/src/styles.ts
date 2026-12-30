import type { GlobalToken } from 'antd';

const dark = (hex: string) => parseInt(hex.slice(1, 3), 16) < 128;

export function css(t: GlobalToken) {
  const night = dark(t.colorBgContainer);
  const status = night
    ? { healthy: '#23C483', warning: '#F4B740', critical: '#F05B63', unknown: '#8B95A5', ink: '#0B1511' }
    : { healthy: '#0F7A50', warning: '#8F5F00', critical: '#C22B36', unknown: '#5B6676', ink: '#FFFFFF' };
  return `
.cc-root { min-height: 100vh; background: ${t.colorBgLayout}; color: ${t.colorText}; font-family: ${t.fontFamily}; font-variant-numeric: tabular-nums;
  --cc-healthy: ${status.healthy}; --cc-warning: ${status.warning}; --cc-critical: ${status.critical}; --cc-unknown: ${status.unknown}; --cc-glyph-ink: ${status.ink}; }
.cc-root *, .cc-sheet * { box-sizing: border-box; }
.cc-root h1, .cc-root h2, .cc-root p, .cc-sheet h2, .cc-sheet p { margin: 0; }
.cc-root :focus-visible, .cc-sheet :focus-visible { outline: 2px solid ${t.colorPrimary}; outline-offset: 3px; }
.cc-header { padding: 20px 24px 0; background: ${t.colorBgContainer}; border-bottom: 1px solid ${t.colorBorderSecondary}; }
.cc-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cc-title h1 { font-size: 24px; font-weight: 650; letter-spacing: -0.01em; }
.cc-tabs { display: flex; gap: 28px; margin-top: 12px; overflow-x: auto; }
.cc-tabs .cc-tab { padding: 11px 0; color: ${t.colorTextSecondary}; white-space: nowrap; border-bottom: 2px solid transparent; }
.cc-tabs .cc-tab.cc-on { color: ${t.colorText}; font-weight: 600; border-bottom-color: ${t.colorPrimary}; }
.cc-tab { text-decoration: none; }
.cc-main { max-width: 1360px; margin: 0 auto; padding: 24px; }
.cc-status { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.cc-glyph { flex: none; }
.cc-glyph.cc-healthy { color: var(--cc-healthy); } .cc-glyph.cc-warning { color: var(--cc-warning); }
.cc-glyph.cc-critical { color: var(--cc-critical); } .cc-glyph.cc-unknown { color: var(--cc-unknown); }

.cc-split { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: stretch; }
@media (min-width: 1280px) { .cc-split { grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); } }
.cc-panel, .cc-frame { background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; padding: 20px; }

.cc-stage { --cc-healthy: #23C483; --cc-warning: #F4B740; --cc-critical: #F05B63; --cc-unknown: #8B95A5; --cc-glyph-ink: #0B1511;
  display: flex; flex-direction: column; align-items: center; padding: 20px 20px 14px; border-radius: 8px; color: #EAF3EE; overflow: hidden;
  background: radial-gradient(circle at 50% 46%, #26523F 0%, #17372A 38%, #0C2019 100%); }
.cc-orbit { position: relative; width: min(100%, 720px); aspect-ratio: 1; margin: auto; }
.cc-orbit > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.cc-ring { fill: none; stroke: rgba(234,243,238,0.13); stroke-width: 1.2; }
.cc-drift { transform-origin: 500px 500px; animation: cc-spin 240s linear infinite; }
.cc-grouparc { fill: none; stroke: rgba(234,243,238,0.28); stroke-width: 2; stroke-linecap: round; }
.cc-grouplabel { fill: #A9C4B8; font-size: 19px; font-weight: 500; }
.cc-spoke { stroke: rgba(234,243,238,0.12); stroke-width: 1.2; }
.cc-spoke.cc-on { stroke: rgba(234,243,238,0.7); stroke-width: 2; }
.cc-flow { stroke: rgba(190,222,207,0.55); stroke-width: 2; stroke-dasharray: 8 7; animation: cc-flow 2.4s linear infinite; }
.cc-flow.cc-on { stroke: #EAF3EE; }
.cc-arrowhead { fill: #BEDECF; }
.cc-hubtrack { fill: rgba(8,24,18,0.55); stroke: rgba(234,243,238,0.14); stroke-width: 7; }
.cc-hubarc { fill: none; stroke-width: 7; stroke-linecap: round; }
.cc-hubarc.cc-healthy { stroke: var(--cc-healthy); } .cc-hubarc.cc-warning { stroke: var(--cc-warning); } .cc-hubarc.cc-critical { stroke: var(--cc-critical); }
.cc-hub { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; line-height: 1.2; font-size: 13px; color: #A9C4B8; }
.cc-hub .cc-hubname { font-size: 14px; font-weight: 600; color: #EAF3EE; }
.cc-hub strong { font-size: 52px; font-weight: 650; letter-spacing: -0.03em; color: #fff; line-height: 1.1; }
.cc-stage .cc-coverage { margin-top: 22px; font-size: 13px; color: #A9C4B8; }

.cc-slot { --cc-size: 80px; position: absolute; width: var(--cc-size); height: var(--cc-size); transform: translate(-50%, -50%); }
.cc-node { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 50%; cursor: pointer; font: inherit; color: #fff;
  background: color-mix(in srgb, var(--cc-id) 38%, #0C2019); transition: transform 150ms ease, box-shadow 150ms ease; }
.cc-root .cc-node:focus-visible { outline: 3px solid #fff; outline-offset: 5px; }
.cc-node:hover { transform: scale(1.04); }
.cc-node[aria-pressed='true'] { transform: scale(1.08); box-shadow: 0 0 0 3px #0C2019, 0 0 0 5px #EAF3EE; }
.cc-node.cc-is-warning:not([aria-pressed='true']) { box-shadow: 0 0 0 4px rgba(244,183,64,0.28); }
.cc-node.cc-is-critical:not([aria-pressed='true']) { box-shadow: 0 0 0 5px rgba(240,91,99,0.38); animation: cc-pulse 2.8s ease-in-out infinite; }
.cc-node.cc-is-unknown { background: #1B2A25; border: 2px dashed var(--cc-unknown); }
.cc-node.cc-is-unknown .cc-nodetrack { stroke: none; }
.cc-node > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.cc-nodetrack { fill: none; stroke: rgba(255,255,255,0.14); stroke-width: 4; }
.cc-scorearc { fill: none; stroke: color-mix(in srgb, var(--cc-id) 50%, #fff); stroke-width: 4; }
.cc-nodeshort { position: relative; font-size: 10px; font-weight: 500; color: #DCE9E3; line-height: 1.1; }
.cc-nodescore { position: relative; font-size: 25px; font-weight: 650; line-height: 1.1; }
.cc-nodeglyph { position: absolute; top: -3px; right: -3px; display: flex; }
.cc-chip { position: absolute; bottom: -4px; right: -4px; min-width: 21px; height: 21px; padding: 0 5px; border-radius: 11px; background: #EAF3EE; color: #0C2019; font-size: 12px; font-weight: 700; line-height: 21px; }
.cc-caption { position: absolute; top: calc(100% + 12px); left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; width: max-content; max-width: 132px; text-align: center; line-height: 1.25; pointer-events: none; padding: 2px 6px; border-radius: 6px; background: rgba(12,32,25,0.88);
  font-size: 12px; color: #A9C4B8; }
.cc-caption b { font-weight: 600; color: #EAF3EE; }
.cc-caption .cc-repeat { display: none; }
/* Below 1280px the node hides its inner label, so every caption names its area. */
@media (max-width: 1279px) { .cc-caption .cc-repeat { display: block; } .cc-orbit { width: min(100%, 560px); } .cc-slot { --cc-size: 60px; } .cc-nodeshort { display: none; } .cc-nodescore { font-size: 20px; } .cc-hub strong { font-size: 36px; } .cc-grouplabel { font-size: 23px; } }

.cc-detail { display: flex; flex-direction: column; gap: 16px; }
.cc-detail header { display: flex; align-items: center; gap: 12px; }
.cc-detail header div { flex: 1; min-width: 0; }
.cc-detail h2 { font-size: 18px; font-weight: 650; }
.cc-detail header p { font-size: 13px; color: ${t.colorTextSecondary}; }
.cc-detail header strong { font-size: 36px; font-weight: 650; line-height: 1; }
.cc-identity { width: 8px; align-self: stretch; border-radius: 4px; background: var(--cc-id); }
.cc-detailstate { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-block: 1px solid ${t.colorBorderSecondary}; font-size: 13px; }
.cc-note { color: ${t.colorTextSecondary}; }
.cc-counts { display: grid; gap: 10px; margin: 0; }
.cc-counts div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 12px 14px; border: 1px solid ${t.colorBorderSecondary}; border-radius: 10px; }
.cc-counts dt { color: ${t.colorTextSecondary}; font-size: 13px; }
.cc-counts dd { margin: 0; font-size: 26px; font-weight: 650; line-height: 1; font-variant-numeric: tabular-nums; }
.cc-counts .cc-hot dd { color: ${t.colorError}; }
.cc-counts .cc-soon dd { color: ${t.colorWarning}; }
.cc-blank i { display: block; border-radius: 6px; background: ${t.colorFillQuaternary}; }
.cc-blank-rows { display: flex; flex-direction: column; gap: 10px; } .cc-blank-rows i { height: 40px; }

.cc-frame { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.cc-frame h2 { font-size: 16px; font-weight: 600; }
.cc-columns { display: flex; justify-content: space-between; gap: 16px; overflow-x: auto; padding-bottom: 8px; border-bottom: 1px solid ${t.colorBorderSecondary}; font-size: 13px; color: ${t.colorTextSecondary}; white-space: nowrap; }
.cc-columns span { flex: 1; }
.cc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr)); gap: 16px; }
.cc-stack { display: flex; flex-direction: column; gap: 16px; }
.cc-refresh { align-self: flex-end; }

.cc-start { padding: 14px 16px; border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; background: ${t.colorBgContainer}; min-width: 0; }
.cc-starthead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.cc-starttitle { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cc-starttitle h2 { font-size: 16px; font-weight: 600; }
.cc-startsteps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; min-width: 0; }
.cc-startstep { display: flex; gap: 10px; align-items: flex-start; min-width: 0; }
.cc-startnum { flex: none; width: 22px; height: 22px; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: ${t.colorTextSecondary}; border: 1px solid ${t.colorBorderSecondary}; border-radius: 50%; line-height: 1; }
.cc-startnum.cc-startdone { border: 0; color: ${t.colorSuccess}; font-size: 22px; }
.cc-startbody { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 13px; }
.cc-startbody strong { font-weight: 600; line-height: 1.3; }
.cc-startbody p { margin: 0; color: ${t.colorTextSecondary}; line-height: 1.35; }
.cc-startlinks { display: flex; flex-wrap: wrap; gap: 0 4px; margin: 2px -8px 0; }
.cc-startlinks .ant-btn { padding-inline: 8px; height: auto; white-space: normal; text-align: left; }
@media (max-width: 767px) { .cc-startsteps { grid-template-columns: minmax(0, 1fr); } }

@media (max-width: 767px) {
  .cc-header { padding: 14px 16px; }
  .cc-columns { display: none; }
  .cc-title h1 { font-size: 18px; white-space: nowrap; }
  .cc-main { padding: 16px 16px calc(88px + env(safe-area-inset-bottom)); }
  .cc-main .ant-segmented-item-label { min-height: 44px; line-height: 44px; }
  .cc-tabbar {
    position: fixed; inset: auto 0 0; z-index: 10; display: flex; overflow-x: auto; padding-bottom: env(safe-area-inset-bottom);
    background: ${t.colorBgContainer}; border-top: 1px solid ${t.colorBorderSecondary};
    -webkit-mask-image: linear-gradient(90deg, #000 85%, transparent);
    mask-image: linear-gradient(90deg, #000 85%, transparent);
  }
  .cc-tabbar .cc-tab { flex: 0 0 auto; min-width: 62px; min-height: 58px; display: grid; place-items: start center; padding: 8px 6px 0; text-align: center; line-height: 1.25; font-size: 11px; color: ${t.colorTextSecondary}; }
  .cc-tabbar .cc-tab > span { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .cc-tabbar .cc-tab.cc-on { color: ${t.colorText}; font-weight: 600; box-shadow: inset 0 2px 0 ${t.colorPrimary}; }
  .cc-tabicon { font-size: 19px; }
}
.cc-summary { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; padding: 14px 16px; border-radius: 8px; background: ${t.colorBgContainer}; border: 1px solid ${t.colorBorderSecondary}; }
.cc-summary > strong { font-size: 40px; font-weight: 650; line-height: 1; }
.cc-summary div { display: flex; flex-direction: column; gap: 2px; font-size: 12px; color: ${t.colorTextSecondary}; }
.cc-summary .cc-status { color: ${t.colorText}; }
.cc-summary > div:nth-of-type(1) { flex: 1; min-width: 0; }
.cc-summary .cc-summarycrit { align-items: flex-end; } .cc-summarycrit b { font-size: 22px; line-height: 1.1; color: var(--cc-critical); }
.cc-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 14px 0 0; padding: 0; list-style: none; }
@media (max-width: 389px) { .cc-cards { grid-template-columns: minmax(0, 1fr); } }
.cc-cards li { display: flex; }
.cc-card { width: 100%; min-height: 88px; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; text-align: left; font: inherit; cursor: pointer; color: ${t.colorText}; background: ${t.colorBgContainer};
  border: 1px solid ${t.colorBorderSecondary}; border-left: 4px solid var(--cc-id); border-radius: 8px; }
.cc-card.cc-off { background: transparent; border-style: dashed; border-left-style: solid; color: ${t.colorTextSecondary}; }
.cc-cardname { font-size: 14px; font-weight: 600; line-height: 1.25; }
.cc-cardscore { margin-top: auto; font-size: 32px; font-weight: 650; line-height: 1.1; }
.cc-cardalerts { font-size: 12px; }
.cc-cardtime { font-size: 12px; color: ${t.colorTextSecondary}; }
.cc-sheet { --cc-healthy: ${status.healthy}; --cc-warning: ${status.warning}; --cc-critical: ${status.critical}; --cc-unknown: ${status.unknown}; --cc-glyph-ink: ${status.ink}; font-variant-numeric: tabular-nums; }
.cc-sheet .ant-drawer-close { min-width: 44px; min-height: 44px; }

.cc-stationphases { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.cc-stationphase { min-width: 0; }
.cc-stationphasetitle { margin: 0 0 10px; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: ${t.colorTextSecondary}; }
.cc-stationphase-tail { padding-top: 4px; border-top: 1px dashed ${t.colorBorderSecondary}; }
.cc-stations { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; min-width: 0; }
.cc-stationphase-tail .cc-stations { grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr)); }
.cc-station-delivered .cc-stationbody { background: ${t.colorBgContainer}; border-style: dashed; }
.cc-station { min-width: 0; }
.cc-stationbody { display: flex; flex-direction: column; gap: 6px; padding: 12px 10px; border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; background: ${t.colorFillAlter}; min-height: 100%; }
.cc-stationrow { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; min-width: 0; }
.cc-stationrow-label { align-items: flex-start; }
.cc-stationlabel { font-size: 12px; font-weight: 600; line-height: 1.25; color: ${t.colorTextSecondary}; display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; }
.cc-stationtag { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: ${t.colorWarningText}; }
.cc-stationnote { font-size: 11px; color: ${t.colorTextTertiary}; white-space: nowrap; }
.cc-stationmetric { font-size: 11px; color: ${t.colorTextTertiary}; }
.cc-stationcount { font-size: 26px; font-weight: 650; line-height: 1.1; font-variant-numeric: tabular-nums; }
.cc-stationvalue { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; color: ${t.colorText}; }
.cc-station.cc-bottleneck .cc-stationbody { border-color: ${t.colorWarning}; box-shadow: inset 0 0 0 1px color-mix(in srgb, ${t.colorWarning} 35%, transparent); }
.cc-stationdetail { margin: 0; font-size: 11px; color: ${t.colorTextSecondary}; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cc-station-acum { margin: 0 0 4px; }
.cc-shortpill { display: inline-flex; align-items: center; gap: 6px; margin-top: 2px; padding: 6px 10px; font: inherit; font-size: 12px; font-weight: 600; line-height: 1.2; cursor: pointer; color: ${t.colorWarningText};
  background: color-mix(in srgb, ${t.colorWarning} 16%, ${t.colorBgContainer}); border: 1px solid color-mix(in srgb, ${t.colorWarning} 45%, ${t.colorBorder}); border-radius: 999px; }
.cc-shortpill:hover { background: color-mix(in srgb, ${t.colorWarning} 24%, ${t.colorBgContainer}); }
.cc-stationbar { display: block; height: 4px; border-radius: 2px; background: ${t.colorFillQuaternary}; margin-top: 2px; position: relative; overflow: hidden; }
.cc-stationbar::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: var(--cc-pct, 0); background: ${t.colorPrimary}; border-radius: 2px; }
.cc-shortages:focus { outline: none; }
.cc-shortages:focus-visible { outline: 2px solid ${t.colorPrimary}; outline-offset: 4px; }
.cc-shortlist { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 12px; }
.cc-shortlist > li { border: 1px solid ${t.colorBorderSecondary}; border-radius: 8px; padding: 12px 14px; min-width: 0; }
.cc-shorthead { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin-bottom: 8px; }
.cc-shortmeta { margin-left: auto; font-size: 12px; color: ${t.colorTextSecondary}; }
.cc-shortitems { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.cc-shortitems li { display: grid; grid-template-columns: minmax(3.5rem, auto) minmax(0, 1fr) auto; gap: 8px 10px; align-items: baseline; font-size: 13px; }
.cc-shortsku { font-family: ${t.fontFamilyCode}; font-size: 12px; color: ${t.colorTextSecondary}; }
.cc-shortname { min-width: 0; overflow-wrap: anywhere; }
.cc-shortqty { font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (max-width: 1023px) {
  .cc-stations { grid-template-columns: minmax(0, 1fr); }
  .cc-stationphase-tail .cc-stations { grid-template-columns: minmax(0, 1fr); }
}

@keyframes cc-spin { to { transform: rotate(360deg); } }
@keyframes cc-flow { to { stroke-dashoffset: -30; } }
@keyframes cc-pulse { 50% { box-shadow: 0 0 0 9px rgba(240,91,99,0.14); } }
@media (prefers-reduced-motion: reduce) { .cc-drift, .cc-flow, .cc-node { animation: none !important; transition: none !important; } }
`;
}
