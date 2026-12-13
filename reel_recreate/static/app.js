'use strict';
const $ = id => document.getElementById(id);
const STEPS = {get: 'Downloading video', sound: 'Extracting audio', cuts: 'Making cuts', words: 'Reading text', measure: 'Matching text timing', effects: 'Adding effects', text: 'Adding texts', build: 'Building Premiere file'};
let token = document.documentElement.dataset.token;
let state = null, shown = null, timer = null, result = null, offline = false;

async function call(path, data, options) {
  const send = () => fetch(path, options || data ? {method: 'POST', ...(options || {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)}),
    headers: {...(options ? options.headers : {'Content-Type': 'application/json'}), 'X-Token': token}} : undefined)
    .catch(() => { throw Object.assign(new Error('Kali Nagin has stopped. Start it again.'), {offline: true}); });
  let r = await send(), body = await r.json().catch(() => ({}));
  if (body.reload) {  // The app was restarted while this page stayed open, so fetch its new token.
    const page = await fetch('/').then(p => p.text()).catch(() => '');
    token = (page.match(/data-token="([^"]+)"/) || [])[1] || token;
    r = await send();
    body = await r.json().catch(() => ({}));
  }
  if (!r.ok) throw Object.assign(new Error(body.error || 'Something went wrong. Try again.'), {detail: body.detail});
  return body;
}

function el(tag, name, text) {
  const n = document.createElement(tag);
  if (name) n.className = name;
  if (text !== undefined) n.textContent = text;
  return n;
}

function problem(message, detail, canRetry) {
  $('problem').hidden = !message;
  $('problemText').textContent = message || '';
  $('problemMore').hidden = !detail;
  $('problemDetail').textContent = detail || '';
  $('retry').hidden = !canRetry;
}

function clock(s) {
  s = Math.max(0, Math.round(s));
  return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's';
}

async function refresh() {
  clearTimeout(timer);
  try {
    const next = await call('/api/state');
    if (offline) problem('');
    offline = false;
    draw(next);
  } catch (e) {
    offline = !!e.offline;
    problem(e.message);
  }
  timer = setTimeout(refresh, state && state.job && state.job.state === 'running' ? 600 : 3000);
}

/* The step cards. at is the running step, or the number of steps when everything is finished. */
function steps(title, at, share, times, seconds, running) {
  const names = Object.values(STEPS), keys = Object.keys(STEPS), total = names.length;
  $('workPanel').hidden = false;
  $('workTitle').textContent = title;
  const pct = Math.round((at + (share || 0)) / total * 100);
  $('bigPct').textContent = pct + '%';
  $('workCount').textContent = pct + '% · ' + `${at}/${total} steps done` + (at < total ? ` · ${total - at} left` : '');
  $('workTime').textContent = seconds == null ? '' : (running ? 'Elapsed ' : 'Took ') + clock(seconds);
  $('wholeFill').style.width = (at + (share || 0)) / total * 100 + '%';
  $('stop').hidden = !running;
  if ($('stages').children.length !== total) $('stages').replaceChildren(...names.map(name => {
    const li = el('li'), bar = el('span', 'bar');
    bar.append(el('span', 'fill'));
    li.append(el('b', '', name), bar, el('span', 'state'));
    return li;
  }));
  [...$('stages').children].forEach((li, i) => {
    const done = i < at, now = i === at, time = times[keys[i]];
    const kind = done ? 'done' : now && running ? 'now' + (share ? '' : ' waiting') : '';
    if (now && running && !li.classList.contains('now')) $('stages').scrollTo({left: li.offsetLeft - $('stages').offsetLeft - 60, behavior: 'smooth'});
    if (li.className !== kind) li.className = kind;
    li.querySelector('.fill').style.width = now && share ? share * 100 + '%' : '';
    li.querySelector('.state').textContent = done ? 'Done' + (time == null ? '' : ' · ' + (time < 1 ? '<1s' : time < 60 ? Math.round(time) + 's' : clock(time)))
      : now && running ? (share ? Math.round(share * 100) + '% · ' : '') + 'Working' : now ? 'Stopped' : 'Waiting';
  });
}

function draw(next) {
  state = {...state, ...next};
  const s = state.settings, now = s.providers[s.provider], job = state.job;
  $('aiButton').classList.toggle('ready', s.ready);
  $('aiName').textContent = s.ready ? now.label + ' · ' + now.model : 'Add API key';
  const running = job && job.state === 'running';
  $('startPanel').hidden = !!running;
  if (job && (running || shown !== job.id)) {
    const at = Object.keys(STEPS).indexOf(job.stage);
    if (running && at < 0) return location.reload();  // This page is older than the app.
    if (running) {
      problem('');
      $('result').hidden = true;
      steps(job.stopping ? 'Stopping after this step…' : STEPS[job.stage] + '…', at, job.share, job.steps, Date.now() / 1000 - job.started, true);
    } else {
      shown = job.id;
      if (job.state === 'done') open(job.result);
      else steps(job.state === 'failed' ? 'Could not finish' : 'Stopped', at, 0, job.steps, null, false);
      if (job.state === 'failed') problem(job.error, job.detail, true);
    }
  }
  const names = JSON.stringify(state.history);
  if (templates.history !== names) {
    templates.history = names;
    templates();
  }
}

/* A short message at the bottom of the screen. */
function say(text, bad) {
  clearTimeout(say.timer);
  $('toast').textContent = text;
  $('toast').className = bad ? 'bad' : '';
  $('toast').hidden = !text;
  say.timer = setTimeout(() => { $('toast').hidden = true; }, bad ? 12000 : 6000);
}

/* The editor logos. Premiere opens directly; the rest build a real pack. */
function apps(name) {
  return [['premiere', 'Premiere Pro'], ['aftereffects', 'After Effects'], ['resolve', 'DaVinci Resolve'], ['capcut', 'CapCut'], ['vn', 'VN Video Editor']].map(([id, title]) => {
    const button = el('button'), logo = el('img');
    button.type = 'button';
    button.title = title;
    button.setAttribute('aria-label', 'Open in ' + title);
    logo.src = 'apps/' + id + '.png';
    logo.alt = '';
    button.append(logo);
    button.onclick = async () => {
      button.disabled = true;
      say(id === 'premiere' ? 'Opening in Premiere Pro…' : title + ' pack ban raha hai…');
      try {
        say((await call(id === 'premiere' ? '/api/premiere' : '/api/export', {name, app: id})).message);
      } catch (e) {
        say(e.message, true);
      }
      button.disabled = false;
    };
    return button;
  });
}

function preview(name, title) {
  $('previewName').textContent = title;
  $('previewVideo').src = '/video/' + encodeURIComponent(name);
  $('preview').showModal();
  $('previewVideo').play().catch(() => {});
}

/* Everything made here, then the user's own collections. */
async function templates() {
  if (!templates.mine) templates.mine = await call('/api/library').catch(() => []);
  const reels = {name: 'Templates history', templates: state.history.map(h => ({...h, formats: [{id: h.name, label: h.wide ? 'Horizontal' : 'Vertical', aspect: h.wide ? '16:9' : '9:16', preview: true}]}))};
  const groups = [reels, ...templates.mine].filter(g => g.templates.length);
  const shut = [...$('templates').children].filter(d => !d.open).map(d => d.dataset.name), first = !$('templates').children.length;
  $('templates').hidden = !groups.length;
  $('templates').replaceChildren(...groups.map((g, i) => {
    const box = el('details'), head = el('summary', '', g.name);
    box.dataset.name = g.name;
    box.open = first ? i === 0 : !shut.includes(g.name);
    head.append(el('span', '', g.templates.length + (g.templates.length === 1 ? ' template' : ' templates')));
    box.append(head, ...g.templates.map(t => {
      const row = el('article', 'template'), cover = el('img'), text = el('div');
      cover.src = '/cover/' + encodeURIComponent(t.formats[0].id) + '?v=2';
      cover.alt = '';
      cover.loading = 'lazy';
      text.append(el('h3', '', t.name), el('p', '', [t.seconds && +t.seconds.toFixed(1) + 's', t.clips > 1 && t.clips + ' clips'].filter(Boolean).join(' · ')));
      row.append(cover, text, ...t.formats.map(f => {
        const line = el('div', 'format'), label = el('span', '', f.label), watch = el('button', '', 'Preview'), folder = el('button', '', 'Open folder'), logos = el('div', 'apps'), edit = el('button', 'editnow', 'Edit Now');
        watch.type = folder.type = edit.type = 'button';
        watch.disabled = !f.preview;
        watch.onclick = () => preview(f.id, t.name + (t.formats.length > 1 ? ' · ' + f.label : ''));
        folder.onclick = () => act('/api/open', {name: f.id});
        edit.onclick = () => openEditor(f.id, t.name, t.clips);
        label.append(el('small', '', f.aspect));
        logos.append(...apps(f.id));
        line.append(label, watch, folder, logos, edit);
        return line;
      }));
      return row;
    }));
    return box;
  }));
}

async function open(name) {
  try {
    result = await call('/api/result/' + encodeURIComponent(name));
  } catch (e) {
    return problem(e.message);
  }
  problem('');
  steps('Completed', Object.keys(STEPS).length, 0, result.steps, result.seconds, false);
  $('result').hidden = false;
  $('video').src = '/video/' + encodeURIComponent(name);
  $('resultApps').replaceChildren(...apps(name));
  $('fontBox').hidden = !result.fonts.length;
  $('fontText').textContent = 'Install for an exact match: ' + result.fonts.join(', ') + '. A similar font is used until then.';
  $('workPanel').scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
}

async function act(path, data) {
  problem('');
  try {
    draw(await call(path, data));
    refresh();
    return true;
  } catch (e) {
    problem(e.message, e.detail);
  }
}

function needAI() {
  if (state && state.settings.ready) return false;
  openSettings('Add your API key first. It stays on this computer.');
  return true;
}

$('linkForm').onsubmit = async e => {
  e.preventDefault();
  if (!$('link').value.trim()) return problem('Paste a reel link first, or choose a video.');
  if (needAI()) return;
  if (await act('/api/start', {link: $('link').value})) $('link').value = '';
};

async function send(file) {
  if (!file || needAI()) return;
  problem('');
  const label = $('drop').querySelector('span'), before = label.innerHTML;
  label.textContent = 'Adding ' + file.name + '…';
  try {
    draw(await call('/api/upload', null, {headers: {'X-Name': encodeURIComponent(file.name)}, body: file}));
    refresh();
  } catch (e) {
    problem(e.message, e.detail);
  }
  label.innerHTML = before;
}
$('file').onchange = e => { send(e.target.files[0]); e.target.value = ''; };
for (const kind of ['dragover', 'drop', 'dragleave']) $('drop').addEventListener(kind, e => {
  e.preventDefault();
  $('drop').classList.toggle('over', kind === 'dragover');
  if (kind === 'drop') send(e.dataTransfer.files[0]);
});
for (const kind of ['dragover', 'drop']) window.addEventListener(kind, e => e.preventDefault());

$('previewClose').onclick = () => $('preview').close();
$('preview').onclose = () => $('previewVideo').removeAttribute('src') || $('previewVideo').load();
$('stop').onclick = () => act('/api/stop', {});
$('retry').onclick = () => needAI() || act('/api/retry', {});
$('openFolder').onclick = () => act('/api/open', {name: result.name});
$('checkFont').onclick = async () => {
  if (await act('/api/rebuild', {name: result.name})) open(result.name);
};
$('problemSettings').onclick = () => openSettings();
$('aiButton').onclick = () => openSettings();

function note(text, kind) {
  $('settingsNote').textContent = text || '';
  $('settingsNote').className = kind || 'muted';
}

function fillSettings() {
  const p = state.settings.providers[$('provider').value];
  $('urlRow').hidden = !p.can_change_url;
  $('url').value = p.can_change_url ? p.url : '';
  $('key').value = '';
  $('key').placeholder = p.has_key ? 'Saved. Type to replace it' : p.needs_key ? 'Paste your key' : 'Only if your service needs one';
  $('keyHelp').hidden = !p.help;
  if (p.help) $('keyHelp').href = p.help;
  $('model').value = p.model;
  $('modelList').replaceChildren(...p.models.map(m => Object.assign(el('option'), {value: m})));
  $('forget').hidden = !p.has_key;
}

function openSettings(message) {
  if (!state) return;
  const s = state.settings;
  $('provider').replaceChildren(...Object.entries(s.providers).map(([k, p]) => Object.assign(el('option', '', p.label), {value: k})));
  $('provider').value = s.provider;
  fillSettings();
  note(message || 'Use a model that can read pictures. Stronger models read text better.');
  if (!$('settings').open) $('settings').showModal();
}
$('provider').onchange = () => { fillSettings(); note(''); };
$('closeSettings').onclick = () => $('settings').close();
const typed = () => ({provider: $('provider').value, model: $('model').value, key: $('key').value || null, url: $('url').value || null});

$('loadModels').onclick = async () => {
  $('loadModels').disabled = true;
  note('Loading…');
  try {
    const {models} = await call('/api/models', typed());
    $('modelList').replaceChildren(...models.map(m => Object.assign(el('option'), {value: m})));
    note(models.length ? 'Connected. ' + models.length + (models.length === 1 ? ' model' : ' models') + ' found. Choose one in the Model box.' : 'Connected, but no models were found.', 'ok');
    if (models.length && !models.includes($('model').value)) { $('model').value = ''; $('model').focus(); }
  } catch (e) {
    note(e.message, 'bad');
  }
  $('loadModels').disabled = false;
};

$('settingsForm').onsubmit = async e => {
  e.preventDefault();
  if (!$('model').value.trim()) return note('Choose a model. Load list shows what your key can use.', 'bad');
  try {
    draw(await call('/api/settings', typed()));
    if (!state.settings.ready) return note('Paste your API key to finish.', 'bad');
    $('key').value = '';
    $('settings').close();
  } catch (err) {
    note(err.message, 'bad');
  }
};
$('forget').onclick = async () => {
  try {
    draw(await call('/api/forget', {provider: $('provider').value}));
    fillSettings();
    note('Key removed.');
  } catch (e) {
    note(e.message, 'bad');
  }
};
/* ---- Edit Now: hamari online editing window (client-side preview).
   Backend waisa hi hai; yahan clip replace + text sirf preview mein dikhta hai. ---- */
let editorClips = [], editorAt = 0, editorOriginal = '';
function openEditor(name, title, clips) {
  const count = Math.max(1, Math.min(60, clips || 8));
  editorClips = Array.from({length: count}, () => ({text: '', replaced: '', url: '', kind: ''}));
  editorAt = 0;
  editorOriginal = '/video/' + encodeURIComponent(name);
  $('editorName').textContent = title || name;
  $('editorTimeline').replaceChildren(...editorClips.map((c, i) => {
    const b = el('button', 'tl-clip');
    b.type = 'button';
    b.append(el('b', '', 'Clip ' + (i + 1)), el('span', 'meta', 'original clip'));
    b.onclick = () => pickClip(i);
    return b;
  }));
  pickClip(0);
  $('editor').showModal();
}
function showClipMedia() {
  const c = editorClips[editorAt], video = $('editorVideo'), image = $('editorImage');
  if (c && c.kind === 'image') {
    video.pause(); video.hidden = true;
    image.src = c.url; image.hidden = false;
  } else {
    image.hidden = true; image.removeAttribute('src');
    video.hidden = false;
    const src = c && c.url ? c.url : editorOriginal;
    if (video.dataset.src !== src) { video.dataset.src = src; video.src = src; }
    video.play().catch(() => {});
  }
}
function pickClip(i) {
  editorAt = i;
  [...$('editorTimeline').children].forEach((b, j) => b.classList.toggle('sel', j === i));
  $('editorClipName').value = 'Clip ' + (i + 1);
  $('editorClipText').value = editorClips[i].text;
  drawEditorText();
  showClipMedia();
}
function drawEditorText() {
  const o = $('editorTextOverlay');
  o.textContent = editorClips[editorAt] ? editorClips[editorAt].text : '';
  o.style.color = $('editorTextColor').value;
  o.style.fontSize = $('editorTextSize').value + 'px';
  $('editorTextSizeLbl').textContent = $('editorTextSize').value;
}
$('editorClipText').oninput = e => {
  editorClips[editorAt].text = e.target.value;
  const meta = $('editorTimeline').children[editorAt].querySelector('.meta');
  meta.textContent = editorClips[editorAt].replaced || e.target.value || 'original clip';
  drawEditorText();
};
$('editorTextColor').oninput = drawEditorText;
$('editorTextSize').oninput = drawEditorText;
$('editorReplace').onchange = e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : '';
  if (!kind) return say('Sirf video ya photo chuno.', true);
  const clip = editorClips[editorAt];
  if (clip.url) URL.revokeObjectURL(clip.url);
  clip.url = URL.createObjectURL(file);
  clip.kind = kind;
  clip.replaced = 'replace: ' + file.name;
  const box = $('editorTimeline').children[editorAt];
  const meta = box.querySelector('.meta');
  meta.textContent = clip.replaced;
  meta.classList.add('rep');
  let thumb = box.querySelector('img');
  if (!thumb) { thumb = el('img'); thumb.alt = ''; box.prepend(thumb); }
  if (kind === 'image') {
    thumb.src = clip.url;
  } else {
    const probe = document.createElement('video');
    probe.muted = true; probe.src = clip.url;
    probe.onloadeddata = () => { probe.currentTime = Math.min(0.5, probe.duration / 2 || 0); };
    probe.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 240; canvas.height = Math.round(240 * probe.videoHeight / (probe.videoWidth || 240)) || 135;
      canvas.getContext('2d').drawImage(probe, 0, 0, canvas.width, canvas.height);
      thumb.src = canvas.toDataURL('image/jpeg', 0.8);
    };
  }
  showClipMedia();
  say('Clip ' + (editorAt + 1) + ' replace ho gaya: ' + file.name);
};
$('editorClose').onclick = () => $('editor').close();
$('editor').onclose = () => {
  $('editorVideo').pause();
  $('editorVideo').removeAttribute('src');
  delete $('editorVideo').dataset.src;
  $('editorVideo').load();
  editorClips.forEach(c => c.url && URL.revokeObjectURL(c.url));
};
$('editNowResult').onclick = () => result && openEditor(result.name, result.name, result.clips);
refresh();
