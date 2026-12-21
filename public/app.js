(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);

  // ベル：ド〜高いレ（C5〜D6）
  const BELLS = [
    ['C5', 'ド', 523.25, '#ff6b6b'], ['D5', 'レ', 587.33, '#ffa94d'], ['E5', 'ミ', 659.25, '#ffd43b'],
    ['F5', 'ファ', 698.46, '#8ce99a'], ['G5', 'ソ', 783.99, '#38d9a9'], ['A5', 'ラ', 880.0, '#4dabf7'],
    ['B5', 'シ', 987.77, '#9775fa'], ['C6', 'ド', 1046.5, '#f783ac'], ['D6', 'レ', 1174.66, '#ff8787'],
  ];
  const IDX = Object.fromEntries(BELLS.map((b, i) => [b[0], i]));

  // 曲（どれもパブリックドメイン）。[音, 拍]
  const SONGS = {
    jingle: {
      name: 'ジングルベル', bpm: 168,
      notes: 'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 1,E5 1,D5 1,D5 1,E5 1,D5 2,G5 2,'
        + 'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 1,G5 1,G5 1,F5 1,D5 1,C5 4',
    },
    joy: {
      name: 'もろびとこぞりて', bpm: 110,
      notes: 'C6 1.5,B5 .5,A5 1,G5 1.5,F5 .5,E5 1,D5 1,C5 2,G5 .5,A5 1.5,A5 .5,B5 1.5,B5 .5,C6 3,'
        + 'C6 .5,C6 .5,B5 .5,A5 .5,G5 .5,G5 .75,F5 .25,E5 .5,C6 .5,C6 .5,B5 .5,A5 .5,G5 .5,G5 .75,F5 .25,E5 .5,E5 .5,E5 .5,E5 .5,E5 .5,F5 .5,G5 1.5,F5 .5,E5 .5,D5 .5,D5 .5,D5 .5,E5 .5,F5 1.5,E5 .5,D5 .5,C5 .5,C6 1,A5 .5,G5 .75,F5 .25,E5 .5,F5 .5,E5 1,D5 1,C5 2',
    },
    silent: {
      name: 'きよしこの夜', bpm: 84,
      notes: 'G5 1.5,A5 .5,G5 1,E5 3,G5 1.5,A5 .5,G5 1,E5 3,D6 2,D6 1,B5 3,C6 2,C6 1,G5 3,'
        + 'A5 2,A5 1,C6 1.5,B5 .5,A5 1,G5 1.5,A5 .5,G5 1,E5 3,A5 2,A5 1,C6 1.5,B5 .5,A5 1,G5 1.5,A5 .5,G5 1,E5 3',
    },
  };
  for (const k in SONGS) SONGS[k].seq = SONGS[k].notes.split(',').map((s) => { const [n, b] = s.trim().split(' '); return [IDX[n], Number(b)]; });

  let mode = 'free';
  let pos = 0;
  let demoTimer = 0;
  let startedAt = 0, mistakes = 0;

  // ---------------- 音：ハンドベルらしい少しずれた倍音 ----------------
  let actx = null, master = null;
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      master = actx.createDynamicsCompressor();
      master.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume();
  }

  // スマホでは「指を離したとき」がはじめての操作として扱われるので、そこで音を使えるようにする（iOS Safari / Android Chrome）
  {
    const evs = ['pointerup', 'touchend', 'click', 'keydown'];
    const unlockAudio = () => {
      audio();
      if (!actx) return;
      try {
        // 古い iOS は無音を一度鳴らすと音が出せるようになる
        const s = actx.createBufferSource();
        s.buffer = actx.createBuffer(1, 1, 22050);
        s.connect(actx.destination);
        s.start(0);
      } catch { /* 鳴らせなくても続ける */ }
      if (actx.state === 'running') evs.forEach((t) => removeEventListener(t, unlockAudio, true));
    };
    evs.forEach((t) => addEventListener(t, unlockAudio, { capture: true, passive: true }));
  }
  const PARTIALS = [[1, 1, 2.6], [2.0, 0.5, 1.6], [3.01, 0.32, 1.0], [4.17, 0.2, 0.7], [5.43, 0.12, 0.45], [6.8, 0.06, 0.3]];
  let waiting = false;
  function ring(i, vol = 0.18) {
    audio();
    if (!actx) return;
    // スマホの最初のタップは、指を離すまで音を出せない。そのときは解禁されしだい鳴らす
    if (actx.state !== 'running') {
      if (!waiting) {
        waiting = true;
        actx.resume().then(() => { waiting = false; ring(i, vol); }).catch(() => { waiting = false; });
      }
      return;
    }
    const f = BELLS[i][2], t0 = actx.currentTime;
    for (const [m, a, dur] of PARTIALS) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol * a, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    }
  }

  // ---------------- ベルを描く ----------------
  const bellsEl = $('#bells');
  const bellEls = BELLS.map(([id, label, , color], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bell';
    b.style.setProperty('--c', color);
    b.setAttribute('aria-label', `${label}（${id}）のベル`);
    b.innerHTML = `
      <svg viewBox="0 0 100 130" aria-hidden="true">
        <rect x="42" y="0" width="16" height="26" rx="6" fill="#6b4226"/>
        <rect x="38" y="22" width="24" height="8" rx="3" fill="#c9a227"/>
        <path class="shell" d="M50 28 C26 28 22 52 20 78 C18 96 10 100 6 106 L94 106 C90 100 82 96 80 78 C78 52 74 28 50 28 Z"/>
        <path d="M6 106 L94 106 L92 114 L8 114 Z" fill="rgba(0,0,0,.18)"/>
        <path d="M34 44 C30 56 29 70 28 86" stroke="rgba(255,255,255,.55)" stroke-width="6" fill="none" stroke-linecap="round"/>
        <circle cx="50" cy="118" r="9" fill="#5b4a3a"/>
      </svg>
      <span class="lbl">${label}</span>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(i); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(i); } });
    bellsEl.appendChild(b);
    return b;
  });
  // パソコンのキーボードでも：A S D F G H J K L
  const KEYS = 'asdfghjkl';
  addEventListener('keydown', (e) => {
    const i = KEYS.indexOf(e.key.toLowerCase());
    if (i >= 0 && !e.repeat && !e.metaKey && !e.ctrlKey) hit(i);
  });

  function swing(i) {
    const b = bellEls[i];
    b.classList.remove('ring');
    void b.offsetWidth;
    b.classList.add('ring');
    const r = b.getBoundingClientRect();
    for (let k = 0; k < 4; k++) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = ['✨', '♪', '❄️', '♫'][(Math.random() * 4) | 0];
      s.style.left = `${r.left + r.width / 2}px`;
      s.style.top = `${r.top + r.height * 0.3}px`;
      document.body.appendChild(s);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, d = 40 + Math.random() * 50;
      s.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px))`, opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = () => s.remove();
    }
  }

  function hit(i) {
    ring(i);
    swing(i);
    if (navigator.vibrate) navigator.vibrate(6);
    if (mode === 'free' || demoTimer) return;
    const song = SONGS[mode];
    if (pos === 0 && !startedAt) startedAt = performance.now();
    if (i === song.seq[pos][0]) {
      pos++;
      if (pos >= song.seq.length) { renderSheet(); finish(); return; }
    } else {
      mistakes++;
      const b = bellEls[i];
      b.classList.remove('wrong');
      void b.offsetWidth;
      b.classList.add('wrong');
    }
    renderSheet();
  }

  // ---------------- 楽譜（次の音を表示） ----------------
  function renderSheet() {
    const sheet = $('#sheet');
    sheet.classList.toggle('free', mode === 'free');
    $('#actions').hidden = mode === 'free';
    bellEls.forEach((b) => b.classList.remove('next'));
    if (mode === 'free') {
      $('#guide').textContent = 'ベルをタップして、すきに鳴らしてみよう' + (matchMedia('(hover: hover) and (pointer: fine)').matches ? '（キーボードの A〜L キーでも鳴らせます）' : '');
      return;
    }
    const song = SONGS[mode];
    $('#guide').textContent = demoTimer ? `🎵 お手本：${song.name}` : `光っているベルをタップ！ ${song.name}（${pos}/${song.seq.length}）`;
    const notes = $('#notes');
    notes.textContent = '';
    // いまの音を中心に、少し前と少し先を並べる
    const from = Math.max(0, pos - 2), to = Math.min(song.seq.length, from + 9);
    for (let k = from; k < to; k++) {
      const [bi] = song.seq[k];
      const n = document.createElement('span');
      n.className = 'note' + (k === pos ? ' now' : k < pos ? ' done' : '');
      n.style.setProperty('--c', BELLS[bi][3]);
      n.textContent = BELLS[bi][1];
      notes.appendChild(n);
    }
    $('#bar').style.width = `${(pos / song.seq.length) * 100}%`;
    if (pos < song.seq.length) bellEls[song.seq[pos][0]].classList.add('next');
  }

  function selectSong(key) {
    stopDemo();
    mode = key;
    pos = 0;
    startedAt = 0;
    mistakes = 0;
    document.querySelectorAll('.song').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === key)));
    renderSheet();
  }

  function finish() {
    const sec = Math.round((performance.now() - startedAt) / 1000);
    const song = SONGS[mode];
    $('#doneTitle').textContent = mistakes === 0 ? 'ノーミスで えんそう！🌟' : 'えんそう できました！';
    $('#doneText').textContent = `「${song.name}」${song.seq.length}音を ${sec}秒でひきました。` + (mistakes ? `（まちがい ${mistakes}回）` : '');
    bellEls.forEach((b) => b.classList.remove('next'));
    $('#bar').style.width = '100%';
    // おわりの和音
    [0, 2, 4, 7].forEach((i, k) => setTimeout(() => { ring(i, 0.14); swing(i); }, 120 * k));
    setTimeout(() => { $('#done').hidden = false; }, 900);
  }

  // お手本：曲のテンポどおりに自動演奏
  function playDemo() {
    if (mode === 'free') return;
    stopDemo();
    const song = SONGS[mode];
    pos = 0;
    let k = 0;
    const beat = 60000 / song.bpm;
    const next = () => {
      if (k >= song.seq.length) { stopDemo(); pos = 0; renderSheet(); return; }
      const [bi, b] = song.seq[k];
      pos = k;
      renderSheet();
      ring(bi);
      swing(bi);
      k++;
      demoTimer = setTimeout(next, b * beat);
    };
    demoTimer = setTimeout(next, 10);
    $('#btnDemo').textContent = '■ とめる';
  }
  function stopDemo() {
    if (!demoTimer) return;
    clearTimeout(demoTimer);
    demoTimer = 0;
    $('#btnDemo').textContent = '▶ お手本をきく';
  }

  // ---------------- 曲えらび ----------------
  const songsEl = $('#songs');
  [['free', '🎹 フリー'], ...Object.entries(SONGS).map(([k, s]) => [k, s.name])].forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'song';
    b.dataset.k = k;
    b.textContent = label;
    b.addEventListener('click', () => { audio(); selectSong(k); });
    songsEl.appendChild(b);
  });
  $('#btnDemo').addEventListener('click', () => { audio(); if (demoTimer) { stopDemo(); pos = 0; renderSheet(); } else playDemo(); });
  $('#btnRestart').addEventListener('click', () => selectSong(mode));
  $('#btnAgain').addEventListener('click', () => { $('#done').hidden = true; selectSong(mode); });
  $('#btnFree').addEventListener('click', () => { $('#done').hidden = true; selectSong('free'); });

  selectSong('free');

  // 確認用
  window.handbell = { get pos() { return pos; }, get mode() { return mode; }, songs: SONGS, hit, selectSong };
})();
