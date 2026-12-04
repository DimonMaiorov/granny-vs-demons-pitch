'use strict';
const $ = (selector) => document.querySelector(selector);
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scenePlayer = $('#scene-player');
const dialog = $('#film-dialog');
const filmPlayer = $('#film-player');
const hostedVideoBase = location.origin === 'https://dimonmaiorov.github.io' && location.pathname.startsWith('/granny-vs-demons-pitch/')
  ? 'https://raw.githubusercontent.com/DimonMaiorov/granny-vs-demons-pitch/main/' : '';

function setVideoSources(video, path) {
  const urls = hostedVideoBase ? [hostedVideoBase + path, path] : [path];
  video.replaceChildren(...urls.map(url => {
    const source = document.createElement('source');
    source.type = 'video/mp4';
    source.src = url;
    return source;
  }));
  video.load();
}

if (hostedVideoBase) {
  for (const source of document.querySelectorAll('video > source[src]')) {
    setVideoSources(source.parentElement, source.getAttribute('src'));
  }
}
const inRussian = document.documentElement.lang === 'ru';
const gameplayTitle = inRussian ? 'Забег на бабулиной ферме' : 'A run on Granny’s farm';
const languageSwitch = $('.language-switch');
const chapters = Array.from(document.querySelectorAll('main > section'));
function keepChapterWhenSwitching() {
  const headerBottom = $('.bar').offsetHeight;
  const linked = chapters.find(section => section.id && '#' + section.id === location.hash);
  if (linked) {
    const bounds = linked.getBoundingClientRect();
    if (bounds.top < innerHeight * .75 && bounds.bottom > headerBottom + 80) {
      languageSwitch.hash = linked.id;
      return;
    }
  }
  const readingLine = headerBottom + Math.min(120, innerHeight * .15);
  const chapter = chapters.find(section => section.getBoundingClientRect().bottom > readingLine);
  languageSwitch.hash = chapter?.id || '';
}
for (const event of ['focus', 'pointerdown', 'click']) {
  languageSwitch.addEventListener(event, keepChapterWhenSwitching);
}
const scenes = Array.from(document.querySelectorAll('[data-scene]'));
let trigger = null;
const play = video => { const result = video.play(); if (result) result.catch(() => {}); };
function labelToggle(button, video) {
  button.dataset.paused = String(video.paused);
  const action = inRussian
    ? (video.paused ? 'Включить видео' : 'Приостановить видео')
    : (video.paused ? 'Play preview' : 'Pause preview');
  button.setAttribute('aria-label', action + '. ' + video.getAttribute('aria-label'));
}
const clips = new Map();
function syncClip(clip) {
  if (clip.allowed && clip.visible && !dialog.open && !document.hidden) {
    if (clip.video.paused) play(clip.video);
  } else {
    clip.video.pause();
  }
}
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    const clip = clips.get(entry.target);
    clip.visible = entry.isIntersecting;
    syncClip(clip);
  }
}) : null;
for (const button of document.querySelectorAll('.clip-preview')) {
  const video = button.querySelector('video');
  const clip = {video, allowed: !motion.matches, visible: !observer};
  clips.set(video, clip);
  const update = () => labelToggle(button, video);
  video.addEventListener('play', update);
  video.addEventListener('pause', update);
  update();
  button.addEventListener('click', () => {
    clip.allowed = video.paused;
    syncClip(clip);
  });
  if (observer) observer.observe(video);
  else syncClip(clip);
}
motion.addEventListener('change', () => {
  for (const clip of clips.values()) {
    clip.allowed = !motion.matches;
    syncClip(clip);
  }
});
document.addEventListener('visibilitychange', () => {
  clips.forEach(syncClip);
  if (document.hidden) filmPlayer.pause();
});
for (const button of scenes) {
  button.addEventListener('click', () => {
    const id = button.dataset.scene;
    const title = button.querySelector('b').textContent;
    for (const item of scenes) item.setAttribute('aria-pressed', String(item === button));
    $('#scene-label').textContent = title;
    scenePlayer.setAttribute('aria-label', title);
    scenePlayer.poster = 'media/' + id + '.webp';
    setVideoSources(scenePlayer, 'media/' + id + '.mp4');
    clips.get(scenePlayer).allowed = true;
    labelToggle(scenePlayer.parentElement, scenePlayer);
    if (window.matchMedia('(max-width:650px)').matches) {
      const bounds = scenePlayer.getBoundingClientRect();
      if (bounds.bottom > innerHeight || bounds.top < $('.bar').offsetHeight) {
        scenePlayer.scrollIntoView({block:'center', behavior:motion.matches ? 'instant' : 'smooth'});
      }
    }
    syncClip(clips.get(scenePlayer));
  });
}
for (const button of document.querySelectorAll('[data-weapon]')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('[data-weapon]')) other.setAttribute('aria-pressed', String(other === button));
    const {weapon, name, mag} = button.dataset;
    $('#weapon-img').src = 'media/gun-' + weapon + '.webp';
    $('#weapon-img').alt = name;
    $('#weapon-name').textContent = name;
    $('#mag').textContent = mag;
    const plural = new Intl.PluralRules(document.documentElement.lang).select(Number(mag));
    const units = inRussian ? {one:'патрон', few:'патрона', many:'патронов', other:'патрона'} : {one:'round', other:'rounds'};
    $('#mag').nextElementSibling.textContent = units[plural];
  });
}
const metaDetail = $('#meta-detail');
for (const link of document.querySelectorAll('[data-film], [data-meta-shot]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    trigger = link;
    const isScreenshot = link.hasAttribute('data-meta-shot');
    filmPlayer.hidden = isScreenshot;
    metaDetail.hidden = !isScreenshot;
    if (isScreenshot) {
      $('#film-title').textContent = link.querySelector('h3').firstChild.textContent;
      metaDetail.alt = link.querySelector('img').alt;
      metaDetail.src = link.href;
    } else {
      $('#film-title').textContent = gameplayTitle;
      filmPlayer.setAttribute('aria-label', gameplayTitle);
      filmPlayer.poster = 'media/gameplay.webp';
      setVideoSources(filmPlayer, link.getAttribute('href'));
    }
    document.body.classList.add('has-film');
    dialog.showModal();
    clips.forEach(syncClip);
    $('#close-film').focus();
    if (!isScreenshot) play(filmPlayer);
  });
}
$('#close-film').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  if (!filmPlayer.hidden) {
    filmPlayer.pause();
    filmPlayer.replaceChildren();
    filmPlayer.load();
  }
  metaDetail.removeAttribute('src');
  document.body.classList.remove('has-film');
  if (trigger) trigger.focus({preventScroll:true});
  clips.forEach(syncClip);
});
if ('IntersectionObserver' in window) {
  const nav = Array.from(document.querySelectorAll('.bar nav a'));
  const chapterObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of nav) {
        if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
    }
  }, {rootMargin:'-10% 0px -65% 0px'});
  for (const section of chapters) chapterObserver.observe(section);
}

