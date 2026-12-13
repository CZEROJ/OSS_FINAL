// Login is served before app assets are available. All artwork uses local SVG primitives.
// Each dotted line spans five identical waves so the paper can scroll by one full wave seamlessly.
const waveLines = Array.from({ length: 18 }, (_, row) => {
  const height = 22 + row * 1.6;
  const curve = `c80 ${-height} 160 ${-height} 240 0s160 ${height} 240 0`;
  const startX = -660 + row * 9;
  const startY = 45 + row * 10;
  return `<path d="M${startX} ${startY}${curve.repeat(5)}" pathLength="2400"/>`;
}).join('');

const paperWaves = `<div class="paper-waves" aria-hidden="true">
  <svg viewBox="0 0 1200 250" preserveAspectRatio="xMidYMax slice" focusable="false">
    <g class="wave-lines" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-dasharray=".1 5.9">
      ${waveLines}
    </g>
  </svg>
</div>`;

const plannerPrint = `<svg class="planner-print" viewBox="0 0 700 700" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="ruling" width="98" height="49" patternUnits="userSpaceOnUse" x="7" y="7">
      <path d="M0 49V0H98" fill="none" stroke="var(--rule)" stroke-width="2.4" stroke-dasharray="1.1 7"/>
    </pattern>
    <pattern id="hours" width="5" height="5" patternUnits="userSpaceOnUse">
      <circle cx="2.5" cy="2.5" r="1.6" fill="var(--ghost)"/>
    </pattern>
    <pattern id="ink" width="32" height="24" patternUnits="userSpaceOnUse" fill="currentColor">
      <g font-family="Consolas,monospace" font-size="13" font-weight="700" text-anchor="middle">
        <text x="5" y="10">x</text><text x="16" y="10">+</text><text x="27" y="10">x</text>
        <text x="5" y="22">+</text><text x="16" y="22">x</text><text x="27" y="22">x</text>
      </g>
    </pattern>
    <path id="check" d="M55 380 111 324 247 461 586 112 685 112 249 601Z"/>
    <mask id="draw"><path class="pen" d="M77 349 248 528 658 99" pathLength="1"
      fill="none" stroke="white" stroke-width="140" stroke-linejoin="round" stroke-linecap="square"/></mask>
  </defs>
  <rect x="6" y="6" width="688" height="688" fill="url(#ruling)"/>
  <g fill="url(#hours)">
    <rect x="32" y="141" width="159" height="12"/>
    <rect x="554" y="387" width="110" height="12"/>
    <rect x="431" y="582" width="176" height="12"/>
  </g>
  <g mask="url(#draw)">
    <use href="#check" fill="url(#hours)" transform="translate(0 26)" opacity=".65"/>
    <use href="#check" fill="url(#ink)"/>
  </g>
</svg>`;

export function pinScreen(failed) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Twodolist</title>
  <script>
    try {
      const saved = localStorage.getItem('planner-theme');
      if (saved === 'true' || saved === 'false') document.documentElement.dataset.theme = saved === 'true' ? 'dark' : 'light';
    } catch {}
  </script>
  <style>
    @import url("https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css");
    * { box-sizing:border-box }
    :root { color-scheme:light; --paper:#f5f5f5; --text:#222; --accent:#187447; --rule:#8daa98; --ghost:#a5cdb5; --muted:#565e59; --edge:#78827b; --error:#992f33 }
    :root[data-theme=dark] { color-scheme:dark }
    @media (prefers-color-scheme:dark) { :root:not([data-theme=light]) { color-scheme:dark } }
    @supports (color:light-dark(black,white)) {
      :root {
        --paper:light-dark(#f5f5f5,#1c1c1c); --text:light-dark(#222,#f0f0f0); --accent:light-dark(#187447,#70d99c);
        --rule:light-dark(#8daa98,#43634e); --ghost:light-dark(#a5cdb5,#355941);
        --muted:light-dark(#565e59,#bdc7c0); --edge:light-dark(#78827b,#77887d); --error:light-dark(#992f33,#ffb8b8)
      }
    }
    body { margin:0; background:var(--paper); color:var(--text); font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif }
    .paper-waves { position:fixed; inset:auto 0 0; height:clamp(115px,31svh,360px); overflow:hidden;
      pointer-events:none; color:var(--accent); opacity:.4;
      mask-image:linear-gradient(to bottom,transparent,#000 62%) }
    .paper-waves svg { display:block; width:100%; height:100% }
    main { position:relative; min-height:100vh; min-height:100svh; width:min(85vw,1380px); margin:auto; padding:40px 0;
      display:grid; grid-template-columns:1.08fr 1fr; gap:clamp(40px,8vw,140px); align-items:center }
    .planner-print { width:100%; display:block; color:var(--accent); overflow:visible }
    @media (prefers-reduced-motion:no-preference) {
      .pen { stroke-dasharray:1; animation:write-check 1.15s cubic-bezier(.25,.75,.35,1) both }
      .wave-lines { animation:paper-flow 32s linear infinite }
      @keyframes write-check { from { stroke-dashoffset:1 } to { stroke-dashoffset:0 } }
      @keyframes paper-flow { to { transform:translateX(-480px) } }
    }
    form { position:relative; width:max-content; max-width:100% }
    h1 { margin:0; font-size:clamp(56px,7.8vw,134px); font-weight:700; line-height:1; letter-spacing:-.055em }
    .brand-do { color:var(--accent) }
    .brand-list { font-weight:400 }
    label { display:flex; align-items:center; gap:12px; width:min(68%,310px); min-width:150px;
      min-height:48px; margin:clamp(24px,4vw,52px) 0 0 4px; border-bottom:1px solid var(--edge); cursor:text }
    label:focus-within { border-color:var(--accent); box-shadow:0 1px var(--accent) }
    label svg { width:19px; height:22px; flex:none; color:var(--muted) }
    input { width:100%; min-width:0; padding:10px 0; border:0; background:transparent; color:var(--text);
      caret-color:var(--accent); font:500 18px/1.4 "Pretendard Variable",Pretendard,system-ui,sans-serif; letter-spacing:.22em }
    input:focus { outline:0 }
    input::placeholder { color:var(--muted); font-size:15px; letter-spacing:.16em; opacity:1 }
    label:has([aria-invalid=true]) { border-color:var(--error) }
    .error { position:absolute; margin:10px 0 0 4px; color:var(--error); font-size:14px }
    @media (max-width:680px) {
      main { width:100%; padding:40px 20px 60px; grid-template-columns:1fr; align-content:center; justify-items:center; gap:32px }
      .planner-print { width:min(72vw,34svh,310px) }
      .paper-waves { height:22svh }
      form { text-align:center }
      h1 { font-size:clamp(50px,13vw,82px) }
      label { margin:24px auto 0; width:150px }
      .error { width:100%; margin-inline:0 }
    }
    @media (forced-colors:active) { label:focus-within { outline:2px solid Highlight } }
  </style>
</head>
<body>
  ${paperWaves}
  <main>
    ${plannerPrint}
    <form method="post" action="/demo-login" aria-labelledby="brand">
      <h1 id="brand" lang="en">Two<span class="brand-do">do</span><span class="brand-list">list</span></h1>
      <label>
        <svg viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M5.5 9V6a4.5 4.5 0 0 1 9 0v3"/><rect x="2.5" y="9" width="15" height="11" rx="2"/>
        </svg>
        <input name="pin" type="password" aria-label="4자리 PIN" placeholder="PIN" inputmode="numeric" enterkeyhint="go"
          pattern="[0-9]{4}" maxlength="4" autocomplete="current-password" required${failed ? ' aria-invalid="true" aria-describedby="pin-error" autofocus' : ''}>
      </label>
      ${failed ? '<p class="error" id="pin-error" role="alert">PIN을 다시 확인해 주세요.</p>' : ''}
    </form>
  </main>
  <script>
    const field = document.querySelector('input[name="pin"]');
    field.addEventListener('input', () => {
      if (/^[0-9]{4}$/.test(field.value)) field.form.requestSubmit();
    });
  </script>
</body></html>`;
}
