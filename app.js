'use strict';

const memories = [
  { file: '605', title: '笑得眼睛弯弯', alt: 'Nemo 戴着蓝色胸背带，在车里眯起眼睛笑。', star: [450, 399], focal: '50% 42%' },
  { file: '602', title: '太阳晒在脸上', alt: '蓝色的影子里，阳光照着穿蓝衣服的 Nemo，Nemo 闭着眼。', star: [325, 126], focal: '50% 48%' },
  { file: '604', title: '静静望着远处', alt: '穿着蓝衣服的 Nemo 站在树荫里，望向右边。', star: [575, 126], focal: '50% 43%' },
  { file: '603', title: '穿着蓝衣出门', alt: '从斜上方看穿着蓝衣服的 Nemo，身旁有一片蓝绿色的光。', star: [220, 293], focal: '52% 41%' },
  { file: '606', title: '打个大大的哈欠', alt: 'Nemo 在车里张大嘴巴打哈欠，阳光照着耳朵。', star: [680, 293], focal: '46% 44%' },
  { file: '601', title: '门边的小守候', alt: 'Nemo 在红色的门旁趴着，伸着前爪，耳朵竖起来。', star: [450, 587], focal: '48% 59%' },
  { file: '600', title: '趴在门边', alt: '隔着门框，看见 Nemo 把下巴贴在瓷砖上。', star: [450, 189], secondary: true, focal: '42% 60%' },
  { file: '599', title: '靠墙打个盹', alt: 'Nemo 靠着浅色墙壁，闭着眼睛打盹。', star: [367, 261], secondary: true, focal: '52% 46%' },
  { file: '598', title: '地板上的小倒影', alt: '花布前，Nemo 趴在光亮的地板上，地面映出它的倒影。', star: [533, 261], secondary: true, focal: '54% 64%' },
];

const constellationBeams = [[1, 2], [1, 3], [1, 0], [2, 0], [2, 4], [0, 5]];
const constellationBranches = [[1, 6], [2, 6], [3, 7], [4, 8], [7, 0], [8, 0]];

const byId = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const announcement = byId('announcement');
const svgNs = 'http://www.w3.org/2000/svg';

function icon(name) {
  const glyph = document.createElementNS(svgNs, 'svg');
  glyph.setAttribute('class', 'icon');
  glyph.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svgNs, 'use');
  use.setAttribute('href', `#i-${name}`);
  glyph.append(use);
  return glyph;
}

function addSkyLights() {
  const flies = document.createDocumentFragment();
  for (let i = 0; i < 27; i += 1) {
    const fly = document.createElement('span');
    fly.className = 'firefly';
    fly.style.setProperty('--x', `${(i * 43.71 + 3) % 99}%`);
    fly.style.setProperty('--y', `${43 + (i * 7.3) % 51}%`);
    fly.style.setProperty('--size', `${2 + i % 3}px`);
    fly.style.setProperty('--time', `${6 + i % 8}s`);
    fly.style.setProperty('--delay', `${-(i * 1.79) % 12}s`);
    fly.style.setProperty('--drift', `${(i % 2 ? 1 : -1) * (7 + (i * 3) % 17)}px`);
    flies.append(fly);
  }
  byId('fireflies').append(flies);

  const dust = document.createDocumentFragment();
  for (let i = 0; i < 94; i += 1) {
    const point = document.createElement('span');
    point.style.setProperty('--x', `${(i * 37.32 + 7) % 100}%`);
    point.style.setProperty('--y', `${(i * 25.87 + 9) % 100}%`);
    point.style.setProperty('--size', `${i % 13 === 0 ? 2 : i % 3 === 0 ? 1.4 : .8}px`);
    point.style.setProperty('--opacity', `${.14 + (i % 7) * .075}`);
    dust.append(point);
  }
  byId('map-dust').append(dust);
}

addSkyLights();

const hero = document.querySelector('.hero');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => hero.classList.toggle('is-outside', !entry.isIntersecting));
  observer.observe(hero);
}

const header = byId('site-header');
const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 22);
window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

function scatterLight(container, { x, y, count = 9, spread = 80 }) {
  if (reducedMotion.matches) return;
  const sparks = [];
  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('span');
    const angle = (i / count) * Math.PI * 2;
    const radius = spread * (.55 + Math.random() * .45);
    spark.className = 'pet-spark';
    spark.textContent = i % 3 ? '✦' : '·';
    spark.style.setProperty('--x', `${x + (Math.random() - .5) * 12}%`);
    spark.style.setProperty('--y', `${y + (Math.random() - .5) * 9}%`);
    spark.style.setProperty('--dx', `${Math.cos(angle) * radius}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * radius * .55 - 45}px`);
    spark.style.setProperty('--size', `${10 + i % 4 * 4}px`);
    spark.style.setProperty('--delay', `${i * 27}ms`);
    sparks.push(spark);
  }
  container.replaceChildren(...sparks);
  window.setTimeout(() => sparks.forEach((spark) => spark.remove()), 1750);
}

installNemoActivities(byId('nemo-stage'), hero, reducedMotion);

const audio = byId('ambience');
const soundButton = byId('sound-button');
audio.volume = .62;

function updateSoundButton() {
  const on = !audio.paused && !audio.ended;
  soundButton.setAttribute('aria-pressed', String(on));
  soundButton.title = on ? '背景音乐（播放中）' : '背景音乐（关闭）';
  soundButton.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-mute');
}

soundButton.addEventListener('click', async () => {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  try {
    await audio.play();
  } catch (error) {
    if (error.name !== 'AbortError') announcement.textContent = '暂时无法播放背景音乐。';
    updateSoundButton();
  }
});

for (const event of ['playing', 'pause', 'error', 'ended']) {
  audio.addEventListener(event, updateSoundButton);
}

const stars = byId('memory-stars');
const mapViewBox = byId('map-line').ownerSVGElement.viewBox.baseVal;
const filmstrip = byId('filmstrip');
const photo = byId('memory-photo');
const photoOpen = byId('photo-open');
const photoCaption = byId('photo-caption');
const photoCount = byId('photo-count');
const dialog = byId('photo-dialog');
const largePhoto = byId('lightbox-image');
const photoPath = (memory, thumbnail = false) => `assets/site/photos/${memory.file}${thumbnail ? '-thumb' : ''}.webp`;
const formattedCount = (index) => `${String(index + 1).padStart(2, '0')} / ${String(memories.length).padStart(2, '0')}`;
let currentMemory = 0;

function makeMemoryControl(memory, index, thumbnail) {
  const control = document.createElement('button');
  control.className = thumbnail ? 'thumb' : 'map-star';
  control.type = 'button';
  control.dataset.index = index;
  control.title = memory.title;
  control.setAttribute('aria-label', thumbnail ? `第 ${index + 1} 张，${memory.title}` : `第 ${index + 1} 颗星，${memory.title}`);

  if (thumbnail) {
    const preview = document.createElement('img');
    preview.src = photoPath(memory, true);
    preview.alt = '';
    preview.loading = 'lazy';
    preview.decoding = 'async';
    control.style.setProperty('--focal', memory.focal);
    control.append(preview);
  } else {
    control.style.setProperty('--x', `${(memory.star[0] - mapViewBox.x) / mapViewBox.width * 100}%`);
    control.style.setProperty('--y', `${(memory.star[1] - mapViewBox.y) / mapViewBox.height * 100}%`);
    control.classList.toggle('map-star-secondary', Boolean(memory.secondary));
    const rays = document.createElement('span');
    rays.className = 'map-star-rays';
    rays.setAttribute('aria-hidden', 'true');
    control.append(rays, icon('star'));
  }

  control.addEventListener('click', () => selectMemory(index, true));
  return control;
}

const starButtons = memories.map((memory, index) => makeMemoryControl(memory, index, false));
const thumbnails = memories.map((memory, index) => makeMemoryControl(memory, index, true));
stars.append(...starButtons);
filmstrip.append(...thumbnails);

const starSegment = ([from, to]) => `M${memories[from].star.join(' ')} L${memories[to].star.join(' ')}`;
const mapHighlight = byId('map-highlight');
byId('map-line').setAttribute('d', constellationBeams.map(starSegment).join(' '));
byId('map-branches').setAttribute('d', constellationBranches.map(starSegment).join(' '));

function lightConstellation(index, animate) {
  const links = [...constellationBeams, ...constellationBranches].filter((pair) => pair.includes(index));
  mapHighlight.setAttribute('d', links.map(([a, b]) => starSegment(a === index ? [a, b] : [b, a])).join(' '));
  mapHighlight.getAnimations().forEach((animation) => animation.cancel());
  if (animate && !reducedMotion.matches) {
    mapHighlight.animate([{ strokeDashoffset: 1, opacity: .08 }, { strokeDashoffset: 0, opacity: .92 }], { duration: 650, easing: 'ease-out' });
  }
}

function renderLargePhoto() {
  const memory = memories[currentMemory];
  largePhoto.src = photoPath(memory);
  largePhoto.alt = memory.alt;
  byId('lightbox-caption').textContent = memory.title;
  byId('lightbox-count').textContent = formattedCount(currentMemory);
}

function selectMemory(index, notify = false) {
  currentMemory = (index + memories.length) % memories.length;
  const memory = memories[currentMemory];
  const source = photoPath(memory);

  if (photo.getAttribute('src') !== source) {
    photo.classList.add('has-changed');
    photo.src = source;
  }
  photo.alt = memory.alt;
  photo.style.setProperty('--focal', memory.focal);
  photoOpen.setAttribute('aria-label', `放大照片，${memory.title}`);
  photoCaption.textContent = memory.title;
  photoCount.textContent = formattedCount(currentMemory);
  photoCount.setAttribute('aria-label', `第 ${currentMemory + 1} 张，共 ${memories.length} 张`);

  for (const controls of [starButtons, thumbnails]) {
    controls.forEach((button, i) => button.setAttribute('aria-pressed', String(i === currentMemory)));
  }
  lightConstellation(currentMemory, notify);

  if (dialog.open) renderLargePhoto();
  if (notify) {
    announcement.textContent = `第 ${currentMemory + 1} 张照片，${memory.title}。`;
    const selected = thumbnails[currentMemory].getBoundingClientRect();
    const strip = filmstrip.getBoundingClientRect();
    if (selected.left < strip.left || selected.right > strip.right) {
      filmstrip.scrollTo({ left: filmstrip.scrollLeft + (selected.left + selected.right - strip.left - strip.right) / 2, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
  }
}

photo.addEventListener('animationend', () => photo.classList.remove('has-changed'));
selectMemory(0);

for (const button of document.querySelectorAll('[data-memory-step]')) {
  button.addEventListener('click', () => selectMemory(currentMemory + Number(button.dataset.memoryStep), true));
}

function arrowDirection(key) {
  if (key === 'ArrowLeft') return -1;
  if (key === 'ArrowRight') return 1;
  return 0;
}

for (const [group, controls] of [[stars, starButtons], [filmstrip, thumbnails]]) {
  group.addEventListener('keydown', (event) => {
    if (!event.target.matches('button[data-index]')) return;
    const direction = arrowDirection(event.key);
    if (!direction) return;
    event.preventDefault();
    selectMemory(Number(event.target.dataset.index) + direction, true);
    controls[currentMemory].focus({ preventScroll: true });
  });
}

photoOpen.addEventListener('click', () => {
  renderLargePhoto();
  dialog.showModal();
});

byId('close-photo').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => photoOpen.focus({ preventScroll: true }));
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  }
});
dialog.addEventListener('keydown', (event) => {
  const direction = arrowDirection(event.key);
  if (!direction) return;
  event.preventDefault();
  selectMemory(currentMemory + direction, true);
});

let swipeStart;
largePhoto.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch' && event.isPrimary) swipeStart = { x: event.clientX, y: event.clientY };
});
largePhoto.addEventListener('pointercancel', () => { swipeStart = undefined; });
largePhoto.addEventListener('pointerup', (event) => {
  if (!swipeStart) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.35) selectMemory(currentMemory - Math.sign(dx), true);
});

const letterPrefix = 'nemo.garden.letter.';
const letterForm = byId('letter-form');
const letterText = byId('letter-text');
const letterSubmit = letterForm.querySelector('[type=submit]');
const letterInfoToggle = byId('letter-privacy-info');
const letterPrivacyInfo = letterInfoToggle.parentElement;
const letterPrivacyNote = byId('letter-privacy');
const letterStatus = byId('letter-status');
const letterSend = byId('letter-send');
const mailbox = byId('mailbox');
const mailboxContent = byId('mailbox-content');
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
let isSendingLetter = false;

function readLetters() {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(letterPrefix)).flatMap((key) => {
      try {
        const entry = JSON.parse(localStorage.getItem(key));
        if (typeof entry?.text === 'string' && Number.isFinite(entry?.date) && Number.isFinite(new Date(entry.date).getTime()) && !isBlockedLetterText(entry.text)) {
          return [{ ...entry, key }];
        }
      } catch {
        return [];
      }
      return [];
    }).sort((a, b) => b.date - a.date);
  } catch {
    return [];
  }
}

function renderMailbox() {
  const entries = readLetters();
  byId('mailbox-count').textContent = `${entries.length} 封`;
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'mailbox-empty';
    empty.textContent = '这里等着你的第一封信。';
    mailboxContent.replaceChildren(empty);
    return;
  }

  mailboxContent.replaceChildren(...entries.map((entry) => {
    const letter = document.createElement('article');
    letter.className = 'saved-letter';
    const words = document.createElement('p');
    words.textContent = entry.text;
    const meta = document.createElement('footer');
    const when = document.createElement('time');
    when.dateTime = new Date(entry.date).toISOString();
    when.textContent = dateFormat.format(entry.date);
    const remove = document.createElement('button');
    remove.className = 'remove-letter';
    remove.type = 'button';
    remove.textContent = '收回';
    remove.setAttribute('aria-label', `收回 ${when.textContent} 的信`);
    remove.addEventListener('click', () => {
      if (!window.confirm('要收回这封信吗？')) return;
      try {
        localStorage.removeItem(entry.key);
        renderMailbox();
        mailbox.querySelector('summary').focus({ preventScroll: true });
        letterStatus.textContent = '这封信已收回。';
      } catch {
        letterStatus.textContent = '当前浏览器无法收回这封信。';
      }
    });
    meta.append(when, remove);
    letter.append(words, meta);
    return letter;
  }));
}

const updateLetterCount = () => { byId('letter-count').textContent = `${letterText.value.length} / ${letterText.maxLength}`; };

async function foldAndSendLetter() {
  if (!letterSend || reducedMotion.matches) return;
  const faces = letterSend.querySelectorAll('.letter-fold-front');
  const ink = document.createElement('div');
  ink.className = 'letter-send-ink';
  const writing = document.createElement('p');
  writing.className = 'letter-send-writing';
  const words = document.createElement('span');
  words.textContent = letterText.value;
  words.style.transform = `translateY(${-letterText.scrollTop}px)`;
  writing.append(words);
  ink.append(letterForm.querySelector('.letter-salutation').cloneNode(true), writing);
  letterSend.style.setProperty('--letter-writing-height', `${letterText.clientHeight}px`);
  for (const face of faces) face.replaceChildren(ink.cloneNode(true));

  letterForm.classList.add('is-sending');
  letterSend.hidden = false;
  try {
    await letterSend.querySelector('.letter-send-flight').getAnimations()[0]?.finished;
  } catch {
    // A change to motion preferences can cancel the flight.
  } finally {
    letterSend.hidden = true;
    letterForm.classList.remove('is-sending');
    for (const face of faces) face.replaceChildren();
  }
}

function showLetterPrivacy(open) {
  letterPrivacyNote.hidden = !open;
  letterInfoToggle.setAttribute('aria-expanded', String(open));
}

letterPrivacyInfo.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse') showLetterPrivacy(true);
});
letterPrivacyInfo.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') showLetterPrivacy(false);
});
letterInfoToggle.addEventListener('click', (event) => {
  showLetterPrivacy(event.pointerType === 'mouse' || letterPrivacyNote.hidden);
});
letterInfoToggle.addEventListener('focus', () => {
  if (letterInfoToggle.matches(':focus-visible')) showLetterPrivacy(true);
});
letterInfoToggle.addEventListener('blur', () => showLetterPrivacy(false));
document.addEventListener('pointerdown', (event) => {
  if (!letterPrivacyNote.hidden && !letterPrivacyInfo.contains(event.target)) showLetterPrivacy(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !letterPrivacyNote.hidden) showLetterPrivacy(false);
});

letterText.addEventListener('input', () => {
  letterText.setCustomValidity('');
  updateLetterCount();
});

letterForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isSendingLetter) return;
  const text = letterText.value.trim();
  if (!text) {
    letterText.setCustomValidity('写下一点想对 Nemo 说的话吧。');
    letterText.reportValidity();
    return;
  }

  isSendingLetter = true;
  letterText.readOnly = true;
  letterSubmit.setAttribute('aria-disabled', 'true');
  letterStatus.textContent = '正在寄出这封信…';
  try {
    const response = await fetch('/api/letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout?.(15000),
    });
    if (response.status === 422) {
      letterStatus.textContent = '这封信未通过内容检查。请修改后再试。';
      return;
    }
    if (response.status !== 201) throw new Error('Letter submission failed');
    const { result, id, date } = await response.json();
    if (result !== 'accepted' || typeof id !== 'string' || !Number.isFinite(date)) {
      throw new Error('Invalid letter receipt');
    }

    try {
      localStorage.setItem(`${letterPrefix}${id}`, JSON.stringify({ text, date }));
    } catch {
      letterStatus.textContent = '信件已提交。当前浏览器无法保存，文字仍在输入框里。';
      return;
    }

    letterStatus.textContent = '';
    const flight = foldAndSendLetter();
    letterForm.reset();
    updateLetterCount();
    renderMailbox();
    await flight;
    letterStatus.textContent = '这封信已放进「我的信箱」。';
    scatterLight(byId('letter-glow'), { x: 86, y: 10, count: 8, spread: 54 });
  } catch {
    letterStatus.textContent = '暂时无法寄出这封信。文字仍在输入框里，请稍后重试。';
  } finally {
    isSendingLetter = false;
    letterSubmit.removeAttribute('aria-disabled');
    letterText.readOnly = false;
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === null || event.key.startsWith(letterPrefix)) renderMailbox();
});
renderMailbox();
updateLetterCount();

const remembranceButton = byId('remembrance-button');
const remembranceLabel = byId('remembrance-label');
const remembranceStatus = byId('remembrance-status');
const remembranceCount = byId('remembrance-count');
const remembranceNumber = new Intl.NumberFormat('zh-CN');
let remembrance;

async function updateRemembrance(send = false) {
  remembranceButton.setAttribute('aria-disabled', 'true');
  remembranceStatus.textContent = '';
  try {
    const response = await fetch('/api/remembrances', {
      method: send ? 'POST' : 'GET',
      headers: send ? { 'Content-Type': 'application/json' } : undefined,
      signal: AbortSignal.timeout?.(15000),
    });
    if (response.status === 409) {
      remembranceStatus.textContent = '请允许此站点使用 Cookie，再刷新页面。';
      return;
    }
    if (!response.ok) throw new Error('Remembrance request failed');
    const state = await response.json();
    if (!Number.isSafeInteger(state.count) || state.count < 0 || typeof state.remembered !== 'boolean') {
      throw new Error('Invalid remembrance count');
    }
    remembrance = state;
    remembranceCount.textContent = remembranceNumber.format(state.count);
    if (send && state.remembered) scatterLight(byId('remembrance-glow'), { x: 50, y: 50, count: 7, spread: 52 });
  } catch {
    remembranceStatus.textContent = send ? '暂时无法送出思念，请稍后重试。' : '暂时无法读取思念数。';
  } finally {
    remembranceLabel.textContent = remembrance?.remembered ? '已送出思念' : remembrance ? '思念 +1' : '重新载入';
    remembranceButton.setAttribute('aria-disabled', String(remembrance?.remembered ?? false));
  }
}

remembranceButton.addEventListener('click', () => {
  if (remembranceButton.getAttribute('aria-disabled') === 'false') updateRemembrance(Boolean(remembrance));
});
updateRemembrance();
