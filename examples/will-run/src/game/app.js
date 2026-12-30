(function () {
  'use strict';
  const root = document.getElementById('will-run-cash-run-lab');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const find = name => root.querySelector('[data-wr="' + name + '"]');
  const canvas = root.querySelector('canvas');
  const view = root.querySelector('.wr-view');
  const crashPanel = root.querySelector('.wr-crash');
  const sim = new window.WillRunPhysics({roadHalfWidth:5.1,pointsPerSecond:1});
  const sound = new window.WillRunAudio();
  const tricks = new window.WillRunTricks();
  let renderer;
  try {
    renderer = new window.WillRunRenderer(canvas);
  } catch (error) {
    root.dataset.renderStatus = 'unavailable';
    crashPanel.hidden = false;
    find('crash-title').textContent = '3D VIEW UNAVAILABLE';
    crashPanel.querySelector('span').textContent = 'The browser could not start 3D graphics.';
    find('status').textContent = 'Try opening this test in a browser with hardware acceleration enabled.';
    root.querySelectorAll('button').forEach(button => button.disabled = true);
    return;
  }
  root.dataset.renderStatus = 'ready';
  const deliveries = new window.WillRunDeliveries({
    sweetMin:sim.options.sweetMin,sweetMax:sim.options.sweetMax,
    targetProvider:distance=>renderer.world.getInteractiveTargets(distance)
  });
  const labels = {};
  ['speed','trick','trick-note','banked','live','pitch','needle','sweet','camera','crash-title','demo','pause','restart','menu','mode','status','throw','delivered','sound','music','controls-toggle','stand','sit','start','start-play','start-board-toggle','start-demo','start-board','best-cash','best-signs','runs-count','courier-name','start-hint'].forEach(name => labels[name] = find(name));
  const startPanel = find('start');
  const startPlayBtn = find('start-play');
  const startBoardBtn = find('start-board-toggle');
  const startDemoBtn = find('start-demo');
  const startBoardEl = find('start-board');
  const bestCashEl = find('best-cash');
  const bestSignsEl = find('best-signs');
  const runsEl = find('runs-count');
  const courierInput = find('courier-name');
  const sweetText=sim.options.sweetMin+'–'+sim.options.sweetMax+'°';
  labels.sweet.style.left=(sim.options.sweetMin/sim.options.loopAngle*100)+'%';
  labels.sweet.style.width=((sim.options.sweetMax-sim.options.sweetMin)/sim.options.loopAngle*100)+'%';
  const keyState = {throttle:false,left:false,right:false};
  const touchState = {throttle:new Set(),left:new Set(),right:new Set()};
  const pressedCodes = new Set();
  let dragPointer = null, dragStartX = 0, dragStartY = 0, dragSteer = 0, dragging = false;
  const buttons = {};
  root.querySelectorAll('[data-control]').forEach(button => buttons[button.dataset.control] = button);
  let running = false, demo = false, demoTime = 0, demoLanded = false;
  let startVisible = true, runRecorded = false, boardOpen = window.innerWidth > 900, boardUserToggled = false;
  let wasRunning = false, controlsExpanded = true;
  let soundWanted = true, soundStarting = false, lastAudioUi = '';
  let last = 0, raf = 0, active = false, lastBank = 0, needsDraw = true;
  let lastThrowTime = -100, lastHitTime = -100, lastHitCash = 0, lastHitKind = '', lastHitLabel = '', lastHitBonus = false;
  const demoTargets = new Set();
  const demoActions = new Set();
  let lastInput = {throttle:0,brake:0,steer:0};
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const money = (value,signed=false) => {
    const amount=Math.trunc(Number(value)||0);
    return (amount<0?'−':signed&&amount>0?'+':'')+'$'+Math.abs(amount).toLocaleString('en-US');
  };
  // Optional host bridge: when framed as an AI OS plugin, post a small
  // value-only snapshot for the host (live HUD and sharing) and report the
  // rendered height so the host iframe fits without scrollbars. The game
  // never sends anything when opened as a standalone file.
  const hostWindow = (() => { try { return window.parent && window.parent !== window ? window.parent : null; } catch (_error) { return null; } })();
  let hostStateAt = 0, hostHeight = 0;
  function postHost(message) { if (!hostWindow) return; try { hostWindow.postMessage(message, '*'); } catch (_error) { /* framing host unavailable */ } }
  function snapshotForHost() {
    const s = sim.state, d = deliveries.state;
    return {
      running: !!running, demo: !!demo, phase: s.crashed ? 'crashed' : running ? 'riding' : s.time > 0 ? 'paused' : 'ready',
      speedMph: Math.round(s.speed * 2.23694), pitch: Math.round(s.pitch), sweetSpot: !!s.sweetSpot,
      banked: Math.trunc(s.bankedScore || 0), live: Math.trunc(s.liveScore || 0),
      signs: d.signsHit || 0, mailboxes: d.mailboxesHit || 0, windowsBroken: d.windowsBroken || 0,
      shots: d.shots || 0, hits: d.hits || 0, misses: d.misses || 0,
      crashReason: s.crashReason || '', cameraMode: renderer.cameraMode || 'first-person'
    };
  }
  function syncHost(force=false) {
    const now = performance.now();
    if (!force && now - hostStateAt < 220) return;
    hostStateAt = now;
    postHost({ source: 'will-run', type: 'state', snapshot: snapshotForHost() });
  }
  function syncHeight() {
    // Body has 12px padding top and bottom in the AI OS frame build; 4px of
    // slack keeps the auto-height frame from showing a scrollbar after sub-pixel
    // layout (the parent clamps to its own bounds).
    const h = Math.ceil(root.getBoundingClientRect().height) + 28;
    if (hostWindow && h > 0 && h !== hostHeight) { hostHeight = h; postHost({ source: 'will-run', type: 'height', height: h }); }
  }

  // ---------------------------------------------------------------------
  // Start screen, local leaderboard and presentation modes
  // ---------------------------------------------------------------------
  const BOARD_KEY = 'will-run.leaderboard.v1';
  let leaderboard = { name: 'COURIER', runs: 0, entries: [] };
  function normalizeBoard(value) {
    const out = { name: 'COURIER', runs: 0, entries: [] };
    if (!value || typeof value !== 'object') return out;
    if (typeof value.name === 'string' && value.name.trim()) out.name = value.name.trim().slice(0, 12).toUpperCase();
    const runs = Number(value.runs);
    out.runs = Number.isFinite(runs) ? Math.max(0, Math.trunc(runs)) : 0;
    if (Array.isArray(value.entries)) {
      out.entries = value.entries.filter(e => e && typeof e === 'object').map(e => ({
        name: (typeof e.name === 'string' && e.name.trim() ? e.name.trim() : out.name).slice(0, 12).toUpperCase(),
        cash: Number.isFinite(Number(e.cash)) ? Math.trunc(Number(e.cash)) : 0,
        signs: Number.isFinite(Number(e.signs)) ? Math.max(0, Math.trunc(Number(e.signs))) : 0,
        windows: Number.isFinite(Number(e.windows)) ? Math.max(0, Math.trunc(Number(e.windows))) : 0,
        at: Number.isFinite(Number(e.at)) ? Number(e.at) : 0,
      })).sort((a, b) => b.cash - a.cash || b.signs - a.signs).slice(0, 5);
    }
    return out;
  }
  function loadBoard() {
    try {
      const raw = window.localStorage.getItem(BOARD_KEY);
      if (raw) return normalizeBoard(JSON.parse(raw));
    } catch (_error) { /* opaque sandbox origin: the host bridge below persists it instead */ }
    return { name: 'COURIER', runs: 0, entries: [] };
  }
  function saveBoard() {
    try { window.localStorage.setItem(BOARD_KEY, JSON.stringify(leaderboard)); } catch (_error) { /* host persists */ }
    postHost({ source: 'will-run', type: 'leaderboard', leaderboard });
  }
  function renderBoard() {
    if (courierInput && document.activeElement !== courierInput) courierInput.value = leaderboard.name || 'COURIER';
    const entries = leaderboard.entries || [];
    if (bestCashEl) bestCashEl.textContent = money(entries.length ? entries[0].cash : 0);
    if (bestSignsEl) bestSignsEl.textContent = String(entries.reduce((max, e) => Math.max(max, e.signs || 0), 0));
    if (runsEl) runsEl.textContent = String(leaderboard.runs || 0);
    if (startBoardEl) {
      while (startBoardEl.firstChild) startBoardEl.removeChild(startBoardEl.firstChild);
      if (!entries.length) {
        const li = document.createElement('li');
        li.className = 'wr-board-empty';
        li.textContent = 'No runs yet. Be the first courier.';
        startBoardEl.appendChild(li);
      } else {
        entries.forEach((entry, index) => {
          const li = document.createElement('li');
          const rank = document.createElement('span'); rank.className = 'wr-rank'; rank.textContent = String(index + 1).padStart(2, '0');
          const who = document.createElement('span'); who.className = 'wr-who'; who.textContent = entry.name || leaderboard.name || 'COURIER';
          const meta = document.createElement('small'); meta.textContent = (entry.signs || 0) + ' signs' + (entry.windows ? ' / ' + entry.windows + ' windows' : '');
          who.appendChild(meta);
          const score = document.createElement('span'); score.className = 'wr-board-score'; score.textContent = money(entry.cash || 0);
          li.appendChild(rank); li.appendChild(who); li.appendChild(score); startBoardEl.appendChild(li);
        });
      }
    }
    root.dataset.board = boardOpen ? 'on' : 'off';
    if (startBoardBtn) {
      startBoardBtn.textContent = boardOpen ? 'HIDE LEADERBOARD' : 'LEADERBOARD';
      startBoardBtn.setAttribute('aria-expanded', String(boardOpen));
    }
  }
  function recordRun() {
    if (runRecorded || demo) return;
    runRecorded = true;
    const s = sim.state, d = deliveries.state;
    const entry = {
      name: (leaderboard.name || 'COURIER').slice(0, 12),
      cash: Math.trunc(s.bankedScore || 0),
      signs: d.signsHit || 0,
      windows: d.windowsBroken || 0,
      at: Date.now(),
    };
    leaderboard.entries = [entry, ...(leaderboard.entries || [])].sort((a, b) => b.cash - a.cash || b.signs - a.signs).slice(0, 5);
    leaderboard.runs = (leaderboard.runs || 0) + 1;
    saveBoard();
    renderBoard();
  }
  function showStartScreen() {
    clearInputs(); demo = false; running = false; wasRunning = false; startVisible = true; runRecorded = false;
    sim.restart(); deliveries.reset(); tricks.reset(); lastThrowTime = -100; lastHitTime = -100;
    demoTargets.clear(); demoActions.clear(); demoTime = 0; demoLanded = false; lastBank = sim.state.bankedScore;
    root.dataset.start = 'true'; controlsExpanded = true; needsDraw = true;
    renderBoard(); changeMode(); updateHud(); syncHost(true);
  }
  function beginPlay(options={}) {
    if (!startVisible) return;
    startVisible = false; root.dataset.start = 'false'; needsDraw = true;
    if (options.demo) {
      if (labels.demo) labels.demo.click();
      return;
    }
    startManual();
    try { canvas.focus({preventScroll:true}); } catch (_error) { /* focus is best effort */ }
  }
  function applyPresentation(mode) {
    if (mode !== 'phone' && mode !== 'fullscreen' && mode !== 'normal') return;
    document.documentElement.dataset.wrMode = mode;
    if (mode === 'phone') { if (!boardUserToggled) boardOpen = false; }
    else if (mode === 'normal' && !boardUserToggled) { boardOpen = window.innerWidth > 900; }
    boardUserToggled = false;
    renderBoard();
    changeMode();
    try { resize(); } catch (_error) { /* not laid out yet */ }
    needsDraw = true;
    syncHeight();
  }
  leaderboard = loadBoard();
  root.dataset.start = startVisible ? 'true' : 'false';
  root.dataset.board = boardOpen ? 'on' : 'off';
  renderBoard();

  function say(text) { labels.status.textContent = text; }
  function updateSoundControls() {
    const ready = sound.isReady===true&&sound.enabled&&sound.context&&sound.context.state==='running';
    const musicOn = !!(ready&&running&&sound.musicEnabled&&sound.musicPlaying);
    const stateKey=[ready,musicOn,soundStarting,soundWanted,sound.audioStatus].join('|');
    if(stateKey===lastAudioUi)return;
    lastAudioUi=stateKey;
    labels.sound.textContent = soundStarting ? 'Starting sound' : ready ? 'Sound on' : soundWanted ? 'Enable sound' : 'Sound off';
    labels.sound.setAttribute('aria-pressed',String(!!ready));
    labels.music.textContent = soundStarting ? 'Starting…' : musicOn ? 'Music on' : 'Play music';
    labels.music.setAttribute('aria-pressed',String(musicOn));
    labels.music.setAttribute('aria-label',musicOn?'Mute the hip-hop music; keep bike and target sounds':'Play the original hip-hop music and start the ride');
  }
  async function ensureSound() {
    if(!soundWanted || soundStarting || (sound.isReady&&sound.enabled))return;
    soundStarting = true;updateSoundControls();
    try {
      await sound.enable();
      if(!soundWanted)sound.disable();
      if(soundWanted&&!sound.isReady)say('Tap Play music above the game to start audio.');
    } catch(error) {
      say('Sound could not start. Tap Play music above the game to try again.');
    } finally {
      soundStarting = false;sound.update(sim.state,0,{running});updateSoundControls();
    }
  }
  function updateDock() {
    root.dataset.running=String(running);
    root.dataset.docked=String(running);
    root.dataset.controlsExpanded=String(controlsExpanded);
    labels['controls-toggle'].setAttribute('aria-expanded',String(controlsExpanded));
    labels['controls-toggle'].textContent=controlsExpanded?'Hide controls':'Controls';
    const focused=document.activeElement;
    if(running&&!controlsExpanded&&root.contains(focused)&&!focused.getClientRects().length){
      labels['controls-toggle'].focus({preventScroll:true});
    }
  }
  function clearInputs() {
    pressedCodes.clear();tricks.releaseInputs();needsDraw=true;
    Object.keys(keyState).forEach(k => { keyState[k] = false; touchState[k].clear(); buttons[k].dataset.active = 'false'; });
    dragPointer = null; dragSteer = 0; dragging = false;
  }
  function changeMode() {
    if(running&&!wasRunning)controlsExpanded=false;
    if(!running)controlsExpanded=document.documentElement.dataset.wrMode==='phone'?false:true;
    wasRunning=running;
    updateDock();
    sound.update(sim.state,0,{running});
    updateSoundControls();
    labels.demo.setAttribute('aria-pressed', String(demo));
    labels.demo.textContent = demo ? 'Stop demo' : 'Watch demo';
    labels.pause.disabled = sim.state.crashed || (!running && sim.state.time === 0);
    labels.pause.textContent = running ? 'Pause' : 'Resume';
    labels.mode.textContent = sim.state.crashed ? 'Restart to ride again' : demo ? 'Demo · tricks / cash targets' : running ? 'Space · throttle    Enter · throw' : sim.state.time > 0 ? 'Paused' : 'Ready · click here, then use keys';
    syncHost(true);
  }
  function startManual() {
    runRecorded = false;
    if (sim.state.crashed) { sim.restart(); deliveries.reset(); tricks.reset(); lastThrowTime=-100; lastHitTime=-100; lastBank = sim.state.bankedScore; runRecorded=false; say('Fresh run. Cash balance kept. Feather Space to hold the sweet spot and release to land clean.'); }
    if (demo) { demo = false;tricks.releaseInputs();say('You have control. Feather Space to balance; release it to lower the front wheel.'); }
    running = true; active = true; ensureSound();changeMode();
  }
  function restart() {
    clearInputs(); demo = false; running = false; runRecorded=false; sim.restart(); deliveries.reset();tricks.reset();lastThrowTime=-100; lastHitTime=-100; demoTargets.clear();demoActions.clear();lastBank = sim.state.bankedScore;
    needsDraw = true;
    say('Ready for another run. Cash balance and window deductions are kept.'); changeMode(); updateHud();
  }
  function attachDeliveries() {
    sim.state.riderTricks=tricks.state;
    sim.state.deliveries = {targets:deliveries.targetSnapshot(sim.state),projectiles:deliveries.projectiles,effects:deliveries.effects};
    sim.state.throwAge = deliveries.state.time-lastThrowTime;
  }
  function throwPaper(targetId,automatic) {
    if (!automatic) startManual();
    if (sim.state.crashed || deliveries.state.cooldown>1e-8) return false;
    tricks.cancelTrick();sim.state.riderTricks=tricks.state;
    if(targetId!==null&&targetId!==undefined)deliveries.setAimTarget(targetId);
    const origin=renderer.getThrowOrigin?renderer.getThrowOrigin(sim.state):undefined;
    const shot = deliveries.throwPaper(sim.state,targetId,origin);
    if (shot.launched) {
      sound.throw();
      lastThrowTime=deliveries.state.time;
      needsDraw=true;
      if(!automatic) say('Left-hand throw. Signs earn cash; broken windows cost cash.');
      attachDeliveries();
      return true;
    }
    return false;
  }
  function deliveryEvents(events) {
    for(const event of events||[]) {
      if(event.type==='delivery-hit') {
        const glass=event.kind==='car-window'||event.kind==='house-window';
        if(glass)sound.breakGlass();else sound.hit();
        const cash=Math.trunc(Number(event.cashDelta)||0);
        sim.state.bankedScore+=cash;
        lastBank=sim.state.bankedScore;
        lastHitTime=deliveries.state.time;lastHitCash=cash;lastHitKind=event.kind;lastHitLabel=event.label;lastHitBonus=event.bonus;
        say((glass?'KAPOW! ':'')+event.label+' '+money(cash,true)+(event.bonus?' · sweet-spot bonus.':'.')+' Cash balance '+money(sim.state.bankedScore)+'.');
      } else if(event.type==='delivery-miss') {
        say('Miss. Aim at a highlighted sign and press Enter, or tap the target.');
      }
    }
  }
  function takeInput() {
    const down = k => keyState[k] || touchState[k].size > 0;
    return {throttle:down('throttle')?1:0,brake:0,steer:clamp((down('right')?1:0)-(down('left')?1:0)+dragSteer,-1,1)};
  }
  function demoInput(dt,now) {
    demoTime += dt;
    const schedule=[[2.2,'stand'],[3,'Snap'],[4.5,'Knee Knocker'],[6,'Switch'],[7.5,'Hand Drag'],[9,'sit']];
    for(const [at,name] of schedule)if(demoTime>=at&&!demoActions.has(name)){
      demoActions.add(name);
      if(name==='stand')tricks.stand();else if(name==='sit')tricks.sit();else tricks.trigger(name,now);
    }
    const s = sim.state;
    if (demoTime < 2) return {throttle:1,brake:0,steer:0};
    if (demoTime < 9) {
      const p=sim.options,targetPitch=(p.sweetMin+p.sweetMax)/2;
      const throttle = s.speed < p.minimumLiftSpeed+p.liftRampSpeed ? 1 : clamp((p.gravity+p.gravitySlope*s.pitch+3*(targetPitch-s.pitch))/p.liftStrength,0,1);
      const targetLane = 1.35 * Math.sin((demoTime - 2) * 1.45);
      const steer = clamp((targetLane-s.laneX)*0.75-s.heading*2.2,-0.65,0.65);
      return {throttle,brake:0,steer};
    }
    if (s.pitch > 0.5) return {throttle:0,brake:0,steer:0};
    demoLanded = true;
    return {throttle:0,brake:0,steer:0};
  }
  function updateHud() {
    const s = sim.state;
    labels.stand.setAttribute('aria-pressed',String(tricks.state.standing));
    labels.sit.setAttribute('aria-pressed',String(!tricks.state.standing));
    root.querySelectorAll('[data-trick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.trick===tricks.state.trickName&&tricks.state.active)));
    labels.camera.textContent=renderer.cameraMode==='chase'?'Full rider view':renderer.cameraMode==='transition'?'Camera moving':'First-person view';
    labels.speed.textContent = Math.round(s.speed*2.23694);
    labels.banked.textContent = money(s.bankedScore);
    labels.banked.dataset.negative=String(s.bankedScore<0);
    labels.live.textContent = money(s.liveScore);
    labels.delivered.textContent = deliveries.state.signsHit;
    labels.throw.dataset.ready=String(deliveries.targetSnapshot(s).some(t=>t.ready));
    labels.throw.disabled=s.crashed;
    labels.pitch.textContent = Math.round(s.pitch)+'°';
    labels.needle.style.left = clamp(s.pitch/sim.options.loopAngle*100,0,100)+'%';
    crashPanel.hidden = !s.crashed;
    if (s.crashed) {
      labels['crash-title'].textContent = /road|edge/i.test(s.crashReason||'') ? 'OFF ROAD' : 'LOOP OUT';
      labels.trick.textContent = 'RIDE CASH LOST'; labels['trick-note'].textContent = 'Cash balance kept';
    } else if(deliveries.state.time-lastHitTime<1.1) {
      labels.trick.textContent=(lastHitKind==='campaign-sign'?'SIGN ':lastHitKind==='mailbox'?'DELIVERED ':'WINDOW ')+money(lastHitCash,true);
      labels['trick-note'].textContent=lastHitBonus?'Sweet-spot bonus':lastHitLabel;
    } else if(tricks.state.trickName&&tricks.state.trickBlend>.05) {
      labels.trick.textContent=tricks.state.trickName.toUpperCase();labels['trick-note'].textContent='↓ Sit down';
    } else if (tricks.state.standing) {
      labels.trick.textContent='STANDING';labels['trick-note'].textContent='Hold ↑ + ← / → for tricks';
    } else if (s.sweetSpot) {
      labels.trick.textContent = 'SWEET SPOT ×2'; labels['trick-note'].textContent = sweetText+' balance zone';
    } else if (s.pitch >= 10) {
      labels.trick.textContent = s.pitch > 90 ? 'EASE IT DOWN' : s.pitch>sim.options.sweetMax ? 'DEEP WHEELIE' : 'WHEELIE';
      labels['trick-note'].textContent = s.pitch > 90 ? 'Release Space to recover' : 'Land clean to bank ride cash';
    } else if (s.liveScore > 0) {
      labels.trick.textContent = 'LAND CLEAN'; labels['trick-note'].textContent = 'Hold your line to bank';
    } else {
      labels.trick.textContent = s.speed > 0.5 ? 'RIDE' : 'READY'; labels['trick-note'].textContent = sweetText+' sweet spot';
    }
    if (s.bankedScore > lastBank) {
      say('Ride cash banked '+money(s.bankedScore-lastBank,true)+' · 1.2 seconds steady on the ground.');
    }
    lastBank = s.bankedScore;
    syncHost();
  }
  function frame(now) {
    if (!root.isConnected) { cancelAnimationFrame(raf); observer.disconnect(); hostObserver.disconnect(); if(renderer.dispose)renderer.dispose();sound.dispose(); return; }
    const dt = last ? Math.min((now-last)/1000,0.05) : 0;
    last = now;
    tricks.update(now,dt);sim.state.riderTricks=tricks.state;
    const advancing = running && dt > 0;
    if (advancing) {
      lastInput = demo ? demoInput(dt,now) : takeInput();
      sim.step(dt,lastInput);
      if(!sim.state.crashed) {
        deliveryEvents(deliveries.update(dt,sim.state).events);
        if(demo && demoTime<9 && !tricks.state.active) {
          const candidates=deliveries.targetSnapshot(sim.state).filter(t=>t.ready&&t.cashBase>0&&!demoTargets.has(t.id)&&t.z-sim.state.distance<=18);
          const target=candidates.find(t=>t.kind==='campaign-sign')||candidates[0];
          if(target&&throwPaper(target.id,true))demoTargets.add(target.id);
        }
      }
      if (sim.state.crashed) {
        sound.crash();
        running = false; demo = false; clearInputs();
        recordRun();
        say('Unbanked ride cash lost. Your cash balance, including window deductions, is kept. Press Restart to ride again.');
        changeMode();
      } else if (demo && demoLanded && demoTime > 11.5 && sim.state.liveScore < 0.01 && deliveries.projectiles.length===0) {
        demo = false; running = false;
        say('Demo complete. Hold Space for throttle; aim and press Enter to throw.'); changeMode();
      } else if (demo && demoTime > 22) {
        demo = false; running = false;
        say('Motion demo paused. Hold throttle to try it yourself.'); changeMode();
      }
    }
    if (advancing || needsDraw || renderer.needsAnimation || tricks.state.needsAnimation) {
      sim.state.steer = lastInput.steer;
      sim.state.hero = startVisible;
      attachDeliveries();
      renderer.render(sim.state, now);
      updateHud();
      needsDraw = false;
    }
    sound.update(sim.state,dt,{running});
    updateSoundControls();
    raf = requestAnimationFrame(frame);
  }
  function resize() {
    const b = view.getBoundingClientRect();
    renderer.resize(Math.max(1,b.width),Math.max(1,b.height),Math.min(window.devicePixelRatio||1,2));
    needsDraw = true;
  }
  const observer = new ResizeObserver(resize); observer.observe(view); resize();
  const hostObserver = new ResizeObserver(() => syncHeight()); hostObserver.observe(root);

  Object.keys(buttons).forEach(control => {
    const button = buttons[control];
    button.addEventListener('pointerdown', e => {
      e.preventDefault(); button.focus(); button.setPointerCapture(e.pointerId);
      touchState[control].add(e.pointerId); button.dataset.active='true'; startManual();
    });
    const release = e => { touchState[control].delete(e.pointerId); button.dataset.active=String(keyState[control]||touchState[control].size>0); };
    button.addEventListener('pointerup',release); button.addEventListener('pointercancel',release); button.addEventListener('lostpointercapture',release);
    button.addEventListener('contextmenu', e => e.preventDefault());
  });
  const gameKeys=new Set(['Space','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  const throwKeys=new Set(['Enter','NumpadEnter','KeyF']);
  function syncKeys(){
    const chord=pressedCodes.has('ArrowUp');
    keyState.throttle=pressedCodes.has('Space');
    keyState.left=pressedCodes.has('KeyA')||(!chord&&pressedCodes.has('ArrowLeft'));
    keyState.right=pressedCodes.has('KeyD')||(!chord&&pressedCodes.has('ArrowRight'));
    for(const k of Object.keys(buttons))buttons[k].dataset.active=String(keyState[k]||touchState[k].size>0);
  }
  root.addEventListener('pointerdown',()=>active=true);
  document.addEventListener('pointerdown',e=>{ if(!root.contains(e.target)) {active=false;clearInputs();} });
  window.addEventListener('keydown',e=>{
    if(!root.isConnected || !(active||root.contains(document.activeElement)))return;
    if(/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||''))return;
    if(startVisible)return;
    if(gameKeys.has(e.code)){
      e.preventDefault();if(e.repeat||pressedCodes.has(e.code))return;
      startManual();pressedCodes.add(e.code);tricks.keyDown(e.code,performance.now(),false);syncKeys();needsDraw=true;
    } else if(throwKeys.has(e.code)) {
      e.preventDefault();if(e.repeat||pressedCodes.has(e.code))return;
      pressedCodes.add(e.code);throwPaper();
    }
    else if(e.code==='KeyR') { e.preventDefault(); restart(); }
  });
  window.addEventListener('keyup',e=>{
    if(startVisible)return;
    if(throwKeys.has(e.code)){if(active)e.preventDefault();pressedCodes.delete(e.code);return;}
    if(!gameKeys.has(e.code))return;
    if(active)e.preventDefault();pressedCodes.delete(e.code);tricks.keyUp(e.code,performance.now());syncKeys();needsDraw=true;
  });
  window.addEventListener('blur',()=>{clearInputs();if(running){running=false;changeMode();say('Paused because focus left the game. Click the board, then press Resume or Space to keep riding.');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInputs();if(running){running=false;changeMode();say('Paused while this tab is hidden. Press Resume when you are back.');}}});
  labels.throw.addEventListener('click',()=>throwPaper());
  labels.stand.addEventListener('click',()=>{startManual();tricks.stand();needsDraw=true;say('Standing. Hold ↑ and use ← / → for tricks, or open Controls.');});
  labels.sit.addEventListener('click',()=>{startManual();tricks.sit();needsDraw=true;say('Seated. Space controls throttle.');});
  root.querySelectorAll('[data-trick]').forEach(button=>button.addEventListener('click',()=>{startManual();tricks.trigger(button.dataset.trick,performance.now());needsDraw=true;say(button.dataset.trick); }));
  canvas.addEventListener('pointerdown',e=>{
    if(dragPointer!==null)return;
    e.preventDefault(); active=true;
    dragPointer=e.pointerId;dragStartX=e.clientX;dragStartY=e.clientY;dragSteer=0;dragging=false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&dragPointer===null){
      const rect=canvas.getBoundingClientRect();
      deliveries.setAimTarget(renderer.hitTestTarget(e.clientX-rect.left,e.clientY-rect.top,sim.state));
      needsDraw=true;
    }
    if(e.pointerId!==dragPointer)return;
    const dx=e.clientX-dragStartX, dy=e.clientY-dragStartY;
    if(!dragging && Math.hypot(dx,dy)<8)return;
    dragging=true;e.preventDefault();
    dragSteer=clamp(dx/Math.max(60,Math.min(145,view.getBoundingClientRect().width*0.22)),-1,1);
    startManual();
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==dragPointer)return;
    if(!dragging) {
      const rect=canvas.getBoundingClientRect();
      const targetId=renderer.hitTestTarget(e.clientX-rect.left,e.clientY-rect.top,sim.state);
      if(targetId!==null&&targetId!==undefined){e.preventDefault();labels.throw.focus();throwPaper(targetId);}
    }
    dragPointer=null;dragSteer=0;dragging=false;
  });
  const cancelDrag=e=>{if(e.pointerId===dragPointer){dragPointer=null;dragSteer=0;dragging=false;}};
  canvas.addEventListener('pointercancel',cancelDrag);
  canvas.addEventListener('lostpointercapture',cancelDrag);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();clearInputs();running=false;changeMode();
    say('3D graphics paused. Wait for the view to recover, then press Resume.');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    resize();needsDraw=true;say('3D view restored. Press Resume to keep riding.');
  });
  labels.demo.addEventListener('click',()=>{
    clearInputs();active=true;
    if(demo){demo=false;running=false;say('Demo paused. Hold a control to ride.');}
    else{runRecorded=true;sim.restart();deliveries.reset();tricks.reset();lastThrowTime=-100;lastHitTime=-100;demoTargets.clear();demoActions.clear();lastBank=sim.state.bankedScore;demo=true;running=true;demoTime=0;demoLanded=false;say('Watching standing, all four tricks, deliveries and a throttle-only landing.');}
    if(running)ensureSound();changeMode();
  });
  labels.pause.addEventListener('click',()=>{clearInputs();running=!running;if(running)ensureSound();changeMode();say(running?'Rolling. Feather Space for the sweet spot; release to land clean.':'Paused. Click the board and press Resume or Space to keep riding.');});
  labels.restart.addEventListener('click',restart);
  labels.menu.addEventListener('click',showStartScreen);
  labels['controls-toggle'].addEventListener('click',()=>{
    controlsExpanded=!controlsExpanded;updateDock();
  });
  labels.music.addEventListener('click',()=>{
    if(startVisible){
      soundWanted=true;sound.setMusicEnabled(true);ensureSound();updateSoundControls();
      return;
    }
    if(sound.isReady&&running&&sound.musicEnabled&&sound.musicPlaying){
      sound.setMusicEnabled(false);
    }else{
      soundWanted=true;sound.setMusicEnabled(true);
      if(!running)startManual();else ensureSound();
      sound.update(sim.state,0,{running});
    }
    updateSoundControls();
  });
  labels.sound.addEventListener('click',()=>{
    if(sound.enabled||soundStarting){soundWanted=false;sound.disable();updateSoundControls();}
    else{soundWanted=true;ensureSound();}
  });
  // Play game starts the run in place. It never asks the browser for full
  // screen: the AI OS full-screen view is Player Mode (the plugin's Full screen
  // button switches the app to it), so the computer and AI OS launcher stay free.
  startPlayBtn.addEventListener('click',()=>beginPlay());
  startDemoBtn.addEventListener('click',()=>beginPlay({demo:true}));
  startBoardBtn.addEventListener('click',()=>{boardUserToggled=true;boardOpen=!boardOpen;renderBoard();});
  if(courierInput){
    courierInput.addEventListener('change',()=>{
      leaderboard.name = (courierInput.value || 'COURIER').trim().slice(0,12).toUpperCase() || 'COURIER';
      courierInput.value = leaderboard.name;
      saveBoard(); renderBoard();
    });
    courierInput.addEventListener('keydown',event=>{ if(event.key==='Enter'){ event.preventDefault(); courierInput.blur(); } });
  }
  window.addEventListener('resize',()=>{
    if(window.innerWidth<=640 && !boardUserToggled && boardOpen){ boardOpen=false; renderBoard(); }
  });
  // Local inspection hook for functional validation; no network or telemetry.
  root.__willRun={sim,deliveries,renderer,sound,tricks,get running(){return running;},get demo(){return demo;},get startVisible(){return startVisible;},get leaderboard(){return leaderboard;},restart,throwPaper,showStartScreen,beginPlay};
  if(startVisible && renderer){ renderer.externalBlend=1; renderer.cameraMode='hero'; sim.state.hero=true; }
  attachDeliveries();changeMode(); updateHud(); raf=requestAnimationFrame(frame);
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.source !== 'aios-host') return;
    if (data.type === 'hello') {
      if (data.leaderboard) { leaderboard=normalizeBoard(data.leaderboard); renderBoard(); }
      if (data.presentation) applyPresentation(data.presentation);
      syncHeight(); syncHost(true);
    } else if (data.type === 'presentation') {
      applyPresentation(data.presentation);
    }
  });
  window.setTimeout(() => { syncHeight(); syncHost(true); }, 160);
})();
