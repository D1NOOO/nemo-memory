'use strict';

function installNemoActivities(stage, hero, reducedMotion) {
  const find = (selector) => stage.querySelector(selector);
  const backdrop = find('.nemo-motion');
  const layers = backdrop.querySelectorAll('svg');
  const frameCanvas = find('#nemo-clip-frames');
  const drawFrame = createNemoFrameRenderer(frameCanvas);
  const videos = [];
  const feedLowerTime = 2.08;
  const feedLandTime = 3.12;
  const feedStillTime = 4.45;
  const feedReply = '食盆放在 Nemo 跟前了';
  const clips = {
    pet: { source: 'pet-reaction', version: 6, pose: 'petRest',
      assets: ['petRest', 'sleeve'], opening: 'Nemo 趴在草地上，等你摸摸', beat: 3.4,
      props: (time, manual) => ({ hand: petVideoHand(time, manual) }) },
    play: { source: 'play-tennis', version: 3, pose: 'playFrame',
      assets: ['playFrame'], stillTime: 0, opening: 'Nemo 低头看向网球', reply: 'Nemo 伸出前爪拨了拨网球', beat: 2.5 },
    feed: { source: 'feed-reaction', version: 2, pose: 'feedFrame',
      assets: ['feedFrame', 'feedingBowl', 'sleeve'], stillTime: feedStillTime, opening: 'Nemo 转头看向食盆',
      beat: feedLandTime, reply: feedReply, props: feedVideoProps },
    walk: { source: 'walk-reaction', pose: 'walkFrame',
      assets: ['walkFrame'], stillTime: 2.4, opening: 'Nemo 起身走了几步', reply: 'Nemo 转了个身，慢慢走回来', beat: 2.58 },
  };
  for (const clip of Object.values(clips)) {
    const video = createNemoVideo();
    if (!video) break;
    clip.video = video;
    clip.prepareVideo = loadNemoVideo(video, clip.source, clip.version);
    videos.push(video);
    backdrop.insertBefore(video, frameCanvas);
  }
  const portrait = find('#nemo-pet');
  const status = find('#nemo-status');
  const controls = [...stage.querySelectorAll('[data-nemo-action]')];
  const poseImage = find('#nemo-pose');
  const handImage = find('#nemo-hand');
  const toy = find('#nemo-ball');
  const toyShadow = find('#nemo-ball-shadow');
  const foodBowl = find('#nemo-food-bowl');
  const bowlArt = find('#nemo-bowl-art');
  const bowlShadow = find('#nemo-bowl-shadow');
  const bowlGrip = find('#nemo-bowl-grip');
  const bowlSleeve = find('#nemo-bowl-sleeve');
  const shadow = find('#nemo-moving-shadow');
  const baseline = 1140;
  const center = 400;
  const topPadding = 142;
  const bottomPadding = 80;
  const feedBowlWidth = 936;
  const sleeveWidth = 535;
  const idleMessage = '在草地上陪 Nemo 一会儿';
  const loadingMessage = 'Nemo 正在准备…';
  const actionUnavailable = '这个动作还没加载好，可以再试一次';
  const idleHold = { sit: 8000, 'nap~': 10000 };
  const drawings = {
    sit: { url: 'assets/site/art/nemo.webp', h: 1140, crown: [.41, .153], mouth: [.32, .36] },
    look: { h: 1127, crown: [.49, .145], mouth: [.71, .295] },
    sniff: { h: 1131, mouth: [.707, .143] },
    nuzzle: { h: 1127, crown: [.52, .104] },
    lick: { h: 1117, mouth: [.39, .348] },
    step1: { h: 890, pivot: .520 }, step2: { h: 889, pivot: .529 },
    step3: { h: 896, pivot: .482 }, step4: { h: 892, pivot: .474 },
    turn: { h: 892 },
    bow: { h: 832 }, pounce: { h: 756 },
    lie: { h: 756, crown: [.24, .15] },
    nap: { h: 456, crown: [.23, .27] },
    petRest: { url: 'assets/site/video/pet-rest.webp?v=6', h: NEMO_PET_CLIP.height, floorOffset: NEMO_PET_CLIP.floorOffset },
    playFrame: { url: 'assets/site/video/play-frame.webp?v=3', h: 1080, floorOffset: 44, pivot: .39 },
    feedFrame: { url: 'assets/site/video/feed-frame.webp?v=2', h: 1208, floorOffset: 19, pivot: .566 },
    walkFrame: { url: 'assets/site/video/walk-frame.webp', h: 1208, floorOffset: 19, pivot: .566 },
    sleeve: { url: 'assets/site/art/petting-hand.webp', anchor: [.033, .635] },
    feedingBowl: { url: 'assets/site/art/feeding-bowl.webp?v=2' },
    reach: { anchor: [.13, .84] }, cup: { anchor: [.16, .82] },
  };

  const petPoses = [[0, 'sit'], [130, 'sit'], [670, 'look'], [1030, 'look'], [1510, 'nuzzle'],
    [2050, 'nuzzle'], [2340, 'look'], [2840, 'nuzzle'], [3220, 'nuzzle'], [3600, 'look'], [4200, 'sit']];
  const petAtRestPoses = [[0, 'nap'], [460, 'nap'], [1170, 'lie'], [1930, 'lie'], [2770, 'nap']];
  const feedPoses = [[0, 'sit'], [130, 'sit'], [630, 'look'], [1130, 'sniff'], [feedLowerTime * 1000, 'sniff'],
    [2850, 'look'], [3200, 'lick'], [3460, 'lick'], [4600, 'sit']];
  const playPoses = [[0, 'sit'], [250, 'sit'], [910, 'lie'], [1340, 'bow'], [1480, 'bow'],
    [1720, 'pounce'], [1990, 'bow'], [2450, 'lie'], [3160, 'sit']];
  const gait = [[0, 'step2'], [180, 'step3'], [360, 'step4'], [540, 'step1'], [720, 'step2']];
  const returningGait = gait.map(([time, name]) => [time, name + '~']);
  const walkStart = 630;
  const walkTurn = walkStart + 1440;
  const walkReturn = walkTurn + 880;
  const walkStop = walkReturn + 1440;
  const turns = [[0, 'step2'], [380, 'turn'], [480, 'turn'], [880, 'step2~']];
  const walkEnd = [[0, 'step2~'], [340, 'turn'], [780, 'sit']];

  function base(name) { return name.endsWith('~') ? name.slice(0, -1) : name; }

  function assets(...tracks) {
    return [...new Set(tracks.flatMap((track) => track.map(([, name]) => base(name))))];
  }

  const plans = {
    pet: { length: 4270, still: 1760, beat: 1370, render: pet,
      assets: [...assets(petPoses, petAtRestPoses), 'reach', 'cup'], opening: 'Nemo 抬头看向你的手', reply: 'Nemo 眯着眼蹭了蹭你的手' },
    play: { length: 3540, still: 1720, beat: 1570, render: play,
      assets: assets(playPoses), opening: 'Nemo 盯住了滚过来的小球', reply: 'Nemo 伸出前爪扑向小球' },
    feed: { length: 4750, still: feedStillTime * 1000, beat: feedLandTime * 1000, render: offer,
      assets: [...assets(feedPoses), 'feedingBowl', 'sleeve'], opening: 'Nemo 凑过来闻了闻', reply: feedReply },
    walk: { length: walkStop + 830, still: walkStart + 540, beat: walkReturn, render: walk,
      assets: assets(gait, turns), opening: 'Nemo 沿着草地走了几步', reply: 'Nemo 转了个身，慢慢走回来' },
  };

  const loaded = new Map();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const progress = (from, to, value) => clamp((value - from) / (to - from), 0, 1);

  let idlePose = 'sit';
  let idleSince;
  let idlePausedAt;
  let idleTimer;
  let active;
  let pending;
  let request = 0;
  let frameId = 0;
  let stillTimer;
  let scene;
  let lastPaint;
  let lastPaintAt = 0;
  let visible = true;
  let drag;

  function ease(from, to, value) {
    const x = progress(from, to, value);
    return x * x * (3 - 2 * x);
  }

  function imageURL(name) { return drawings[name].url || 'assets/site/poses/' + name + '.webp'; }

  function load(name) {
    if (!loaded.has(name)) {
      const ready = loadNemoImage(imageURL(name)).then((image) => {
        drawings[name].image = image;
        drawings[name].ratio = image.naturalWidth / image.naturalHeight;
      }).catch((error) => {
        loaded.delete(name);
        throw error;
      });
      loaded.set(name, ready);
    }
    return loaded.get(name);
  }

  function readyAssets(names) {
    return Promise.all(names.map(load)).then(() => true, () => false);
  }

  function assign(node, attributes) {
    for (const [key, value] of Object.entries(attributes)) {
      const text = String(value);
      if (node.getAttribute(key) !== text) node.setAttribute(key, text);
    }
  }

  function measure() {
    const dog = portrait.getBoundingClientRect();
    const field = hero.getBoundingClientRect();
    const scale = dog.width / 801;
    if (!scale) return;
    const left = Math.min(dog.left - field.left, dog.width * .92);
    const width = field.right - dog.left + left;
    const top = topPadding * scale;
    const height = dog.height + top + bottomPadding * scale;
    backdrop.style.left = -left + 'px';
    backdrop.style.top = -top + 'px';
    backdrop.style.width = width + 'px';
    backdrop.style.height = height + 'px';
    const viewBox = [-left / scale, -topPadding, width / scale, height / scale].join(' ');
    for (const layer of layers) assign(layer, { viewBox });
    scene = { scale, left: -left / scale, right: (width - left) / scale };
    if (lastPaint) paint(lastPaint, lastPaintAt);
    schedule();
  }

  function poseBox(name, x, floor) {
    const drawing = drawings[base(name)];
    const w = drawing.h * drawing.ratio;
    const direction = name.endsWith('~') ? -1 : 1;
    const pivot = drawing.pivot ?? .5;
    return { x: x - w * (direction === -1 ? 1 - pivot : pivot), y: floor - drawing.h + (drawing.floorOffset ?? 0),
      w, h: drawing.h, direction };
  }

  function drawPose(name, box) {
    const x = box.direction === -1 ? -box.x - box.w : box.x;
    assign(poseImage, { href: imageURL(base(name)), x, y: box.y, width: box.w, height: box.h,
      transform: box.direction === -1 ? 'scale(-1 1)' : '' });
  }

  function drawHand(hand) {
    if (!hand || hand.alpha < .015) {
      assign(handImage, { opacity: 0 });
      return;
    }
    const { x, y, angle, name, alpha } = hand;
    const material = drawings[name];
    const w = hand.size ?? 342;
    const h = w / material.ratio;
    const [holdX, holdY] = material.anchor;
    assign(handImage, { href: imageURL(name), x: x - w * holdX, y: y - h * holdY, width: w, height: h,
      opacity: alpha,
      transform: 'rotate(' + angle + ' ' + x + ' ' + y + ')' });
  }

  function drawFeedingProp(node, prop) {
    if (prop) {
      const { x, y, angle } = prop;
      assign(node, { transform: `translate(${x} ${y}) rotate(${angle}) scale(${feedBowlWidth / 1200})` });
    }
    assign(node, { opacity: prop?.alpha ?? 0 });
  }

  function placeClip(node, box) {
    node.style.width = box.w * scene.scale + 'px';
    node.style.height = box.h * scene.scale + 'px';
    node.style.transform = `translate(${(box.x - scene.left) * scene.scale}px, ${(box.y + topPadding) * scene.scale}px)`;
  }

  function paint(shot, now) {
    lastPaint = shot;
    lastPaintAt = now;
    if (!scene) return;
    const { a, x = center, floor = baseline, ball, bowl, hand, video, frame } = shot;
    const box = poseBox(a, x, floor);
    const showingVideo = video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking;
    const showingFrames = drawFrame?.(frame);
    if (showingVideo) placeClip(video, box);
    if (showingFrames) placeClip(frameCanvas, box);
    for (const node of videos) {
      const hidden = node !== video || !showingVideo;
      if (node.hidden !== hidden) node.hidden = hidden;
    }
    frameCanvas.hidden = !showingFrames;
    assign(poseImage, { visibility: showingFrames || showingVideo ? 'hidden' : 'visible' });
    if (!showingFrames && !showingVideo) drawPose(a, box);

    const lift = baseline - floor;
    assign(shadow, { cx: x, cy: baseline + 3, rx: box.w * .57, ry: 39,
      opacity: 1 - clamp(lift / 240, 0, .4) });
    assign(toy, { opacity: ball?.alpha ?? 0, transform: ball ? 'translate(' + ball.x + ' ' + ball.y + ') rotate(' + ball.spin + ')' : '' });
    assign(toyShadow, { cx: ball?.x ?? 0, opacity: ball ? ball.alpha * clamp(1 - (baseline - 36 - ball.y) / 150, .28, 1) : 0 });
    if (bowl) assign(bowlArt, { href: imageURL('feedingBowl') });
    drawFeedingProp(foodBowl, bowl);
    assign(bowlShadow, { opacity: bowl?.shadow ?? 0 });
    const grip = hand?.name === 'bowlGrip' ? hand : undefined;
    if (grip) assign(bowlSleeve, { href: imageURL('sleeve') });
    drawFeedingProp(bowlGrip, grip);
    drawHand(grip ? undefined : hand);
    stage.classList.add('is-animated');
    return showingFrames;
  }

  function poseAt(points, t) {
    const next = points.findIndex(([time]) => time > t);
    if (next < 0) return { a: points[points.length - 1][1] };
    if (next === 0) return { a: points[0][1] };
    const [start, a] = points[next - 1];
    const [end, b] = points[next];
    return { a: t < (start + end) / 2 ? a : b };
  }

  function contact(shot, field) {
    const box = poseBox(shot.a, shot.x ?? center, shot.floor ?? baseline);
    const [x, y] = drawings[shot.a][field];
    return [box.x + box.w * x, box.y + box.h * y];
  }

  function pet(t, run) {
    const shot = poseAt(run.petAtRest ? petAtRestPoses : petPoses, t);
    const reach = ease(30, 1020, t) * (1 - ease(3160, 4160, t));
    const touch = ease(870, 1330, t) * reach;
    const [x, y] = contact(shot, 'crown');
    const wave = Math.sin((t - 920) / 1080 * Math.PI * 2);
    shot.hand = {
      name: t >= 985 && t < 3330 ? 'cup' : 'reach',
      x: mix((scene?.right ?? 1100) + 50, x, reach) + (wave * 39 + run.manual.x) * touch,
      y: y - 145 * (1 - reach) + (wave * 15 + run.manual.y) * touch,
      angle: mix(-27, 9, reach) + (wave * 14 + run.manual.x / 7) * touch,
      alpha: ease(45, 400, t) * (1 - ease(3730, 4230, t)),
      size: run.petAtRest ? 304 : 342,
    };
    return shot;
  }

  function petVideoHand(time, manual) {
    const { forehead, width, height, floorOffset } = NEMO_PET_CLIP;
    const index = forehead.findIndex(([at]) => at > time);
    const a = index < 0 ? forehead[forehead.length - 1] : forehead[Math.max(0, index - 1)];
    const b = index < 0 ? a : forehead[index];
    const t = a === b ? 0 : progress(a[0], b[0], time);
    const x = center + width * (.5 - mix(a[1], b[1], t) / 672);
    const y = baseline + floorOffset - height + mix(a[2], b[2], t) * height / 510;
    const reach = ease(.54, 1.66, time) * (1 - ease(3.74, 4.68, time));
    const stroke = 18 * (ease(1.72, 2.26, time) - ease(2.45, 3.13, time));
    const lift = ease(2.42, 3.2, time) * (1 - ease(3.7, 4.25, time));
    return {
      name: 'sleeve', size: sleeveWidth,
      x: mix(scene.right + 54, x - stroke + clamp(manual.x, -38, 38), reach),
      y: y - 126 * (1 - reach) + clamp(manual.y, -19, 20) * reach,
      angle: mix(-25, -18 + 7 * ease(1.72, 2.55, time) - 34 * lift, reach) + clamp(manual.x, -38, 38) / 7,
      alpha: ease(.48, .9, time) * (1 - ease(4.2, 4.72, time)),
    };
  }

  function feedVideoProps(time) {
    const box = poseBox('feedFrame', center, baseline);
    // Bowl position in the original 640 × 640 frames.
    return feedProps(time, box.x + box.w * 440 / 640, box.y + box.h * 332 / 640);
  }

  function feedProps(time, sniffX, sniffY) {
    const outside = (scene?.right ?? 1100) + 128;
    const reach = ease(.18, 1.27, time);
    const lower = ease(feedLowerTime, feedLandTime, time);
    const withdraw = ease(feedLandTime + .08, 4.36, time);
    const x = mix(outside, mix(sniffX, center + 165, lower), reach);
    const y = mix(sniffY + 123 * (1 - reach), baseline - 8, lower);
    const angle = mix(mix(5, -2, reach), 0, lower);
    const alpha = reach > 0 ? 1 : 0;
    const gripX = mix(x, outside, withdraw);
    // Slide the palm out from under the bowl before lifting it.
    const release = ease(feedLandTime + .08, 3.36, time);
    const lift = ease(200, 380, gripX - x);
    return {
      bowl: { x, y, angle, alpha, landed: time >= feedLandTime, shadow: ease(.9, 1, lower) },
      hand: { name: 'bowlGrip', x: gripX, y: y + 12 * release - 108 * lift,
        angle: angle - 12 * lift, alpha: alpha * (1 - ease(4.07, 4.36, time)) },
    };
  }

  function offer(t) {
    const shot = poseAt(feedPoses, t);
    const time = t / 1000;
    const [x, y] = contact(time <= feedLowerTime ? shot : { a: 'sniff' }, 'mouth');
    return { ...shot, ...feedProps(time, x + 126, y + 116) };
  }

  function hop(t, start, length, height) {
    const u = progress(start, start + length, t);
    return height * 4 * u * (1 - u);
  }

  function play(t) {
    const shot = poseAt(playPoses, t);
    const start = (scene?.right ?? 1100) + 44;
    const stop = Math.max((scene?.left ?? -490) + 56, -110);
    const chase = ease(1110, 1700, t) * (1 - ease(2100, 3050, t));
    shot.x = mix(center, clamp(stop + 390, center - 155, center), chase);
    shot.floor = baseline - hop(t, 1490, 395, 36);
    const roll = ease(65, 1640, t);
    const time = progress(1680, 3350, t);
    const rebound = time * (2 - time);
    const x = mix(start, stop, roll) + (start - stop) * rebound;
    const bounce = hop(t, 425, 365, 50) + hop(t, 790, 240, 19)
      + hop(t, 1680, 530, 121) + hop(t, 2210, 335, 49) + hop(t, 2545, 205, 16);
    shot.ball = { x, y: baseline - 36 - bounce, spin: (x - start) / 36 * 180 / Math.PI,
      alpha: 1 - ease(3050, 3390, t) };
    return shot;
  }

  function walk(t) {
    const far = Math.max((scene?.left ?? -490) + 575, -12);
    if (t < walkStart) return poseAt([[0, 'sit'], [90, 'sit'], [walkStart, 'step2']], t);
    if (t < walkTurn) {
      const traveled = walkProgress(walkStart, walkTurn, t);
      return { ...poseAt(gait, traveled * 1440 % 720), x: mix(center, far, traveled) };
    }
    if (t < walkReturn) return { ...poseAt(turns, t - walkTurn), x: far };
    if (t < walkStop) {
      const traveled = walkProgress(walkReturn, walkStop, t);
      return { ...poseAt(returningGait, traveled * 1440 % 720), x: mix(far, center, traveled) };
    }
    return poseAt(walkEnd, t - walkStop);
  }

  function walkProgress(from, to, t) {
    const distance = progress(from, to, t);
    const ramp = .14;
    const lead = Math.min(distance, ramp);
    const tail = Math.max(0, distance - (1 - ramp));
    return (distance - lead + (lead ** 2 - tail ** 2) / (2 * ramp)) / (1 - ramp);
  }

  function selectControl() {
    for (const control of controls) {
      const selected = control.dataset.nemoAction === active?.kind;
      assign(control, { 'aria-pressed': String(selected) });
    }
    stage.classList.toggle('is-petting', active?.kind === 'pet' && !reducedMotion.matches);
  }

  function showPortrait() {
    lastPaint = undefined;
    drawFrame?.();
    frameCanvas.hidden = true;
    for (const video of videos) video.hidden = true;
    stage.classList.remove('is-animated');
  }

  function showIdle(pose, now, bowl) {
    idlePose = pose;
    idleSince = now;
    idlePausedAt = awake() ? undefined : now;
    const message = pending ? loadingMessage : idleMessage;
    if (status.textContent !== message) status.textContent = message;
    if (pose === 'sit' && reducedMotion.matches && !bowl) showPortrait();
    else paint({ a: pose, bowl }, now);
  }

  function advanceIdle(now) {
    const next = idlePose === 'sit' ? 'nap~' : 'sit';
    showIdle(next, now, lastPaint?.bowl);
  }

  function idleAfter(run) {
    return run.kind === 'pet' && (run.playback || run.petAtRest) && drawings.nap.image ? 'nap~' : 'sit';
  }

  function finish(run, now, bowl = lastPaint?.bowl) {
    if (active !== run) return;
    run.playback?.video?.pause();
    active = undefined;
    drag = undefined;
    selectControl();
    showIdle(idleAfter(run), now, run.kind === 'feed' && bowl?.landed ? bowl : undefined);
    schedule();
  }

  function showStill(run) {
    const clip = run.clip;
    if (clip?.stillTime !== undefined && clip.assets.every((name) => drawings[name].image)) {
      paint({ a: clip.pose, ...clip.props?.(clip.stillTime, run.manual) }, performance.now());
      status.textContent = clip.stillTime >= clip.beat ? clip.reply ?? run.plan.reply : clip.opening;
    } else {
      paint(run.plan.render(run.plan.still, run), performance.now());
      status.textContent = run.plan.reply;
    }
    run.static = true;
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => finish(run, performance.now()), 1600);
  }

  function awake() {
    return visible && !document.hidden && !reducedMotion.matches && scene && drawings.sit.image;
  }

  function schedule() {
    if (frameId || !awake() || active?.playback?.loading) return;
    if (!active) {
      if (idleSince === undefined || !drawings.nap.image) return;
      const now = performance.now();
      if (idlePausedAt !== undefined) {
        idleSince += now - idlePausedAt;
        idlePausedAt = undefined;
      }
      const delay = idleSince + idleHold[idlePose] - now;
      if (delay > 0) {
        idleTimer ??= setTimeout(() => {
          idleTimer = undefined;
          schedule();
        }, delay);
        return;
      }
    }
    clearTimeout(idleTimer);
    idleTimer = undefined;
    frameId = requestAnimationFrame(advance);
  }

  async function resumeIllustratedAction(run) {
    if (run.kind === 'feed' && lastPaint?.bowl?.landed) {
      finish(run, performance.now());
      return;
    }
    run.playback = { loading: true };
    const ready = await run.planReady;
    if (active !== run) return;
    const now = performance.now();
    if (!ready) {
      finish(run, now);
      status.textContent = actionUnavailable;
      return;
    }
    run.playback = undefined;
    run.started = now;
    run.announced = false;
    status.textContent = run.plan.opening;
    paint(run.plan.render(0, run), now);
    schedule();
  }

  async function replaceVideo(run) {
    const video = run.playback?.video;
    if (active !== run || !video) return;
    const clip = run.clip;
    const time = clamp(video.currentTime, 0, NEMO_CLIP_DURATION);
    video.pause();
    video.removeAttribute('src');
    video.load();
    delete clip.prepareVideo;
    run.playback = { loading: true };
    paint({ a: clip.pose, ...clip.props?.(time, run.manual) }, performance.now());
    const frames = drawFrame && await loadNemoFrames(clip.source, clip.version, time);
    if (active !== run) return;
    if (!frames) {
      resumeIllustratedAction(run);
      return;
    }
    run.playback = { frames, time };
    schedule();
  }

  function announce(run, time, beat, reply) {
    if (!run.announced && time >= beat) {
      run.announced = true;
      status.textContent = reply;
    }
  }

  function advanceVideo(run, now) {
    const playback = run.playback;
    const { video } = playback;
    const { pose, props, beat, reply } = run.clip;
    const time = video.currentTime;
    if (video.ended && !video.seeking) {
      finish(run, now, props?.(time, run.manual).bowl);
      return;
    }
    if (time !== playback.time) {
      playback.time = time;
      playback.movingAt = now;
    }
    playback.movingAt ??= now;
    if (video.error || now - playback.movingAt > 2400) {
      replaceVideo(run);
      return;
    }
    paint({ a: pose, video, ...props?.(time, run.manual) }, now);
    if (!video.hidden && video.paused && !playback.starting) {
      playback.starting = true;
      video.play().catch(() => {
        if (awake()) replaceVideo(run);
      }).finally(() => { playback.starting = false; });
    }
    announce(run, time, beat, reply ?? run.plan.reply);
  }

  function advanceFrames(run, now) {
    const playback = run.playback;
    const { pose, props, beat, reply } = run.clip;
    const elapsed = clamp(now - (playback.tick ?? now), 0, 120);
    const time = Math.min(playback.time + elapsed / 1000, NEMO_CLIP_DURATION);
    playback.tick = now;
    const frame = playback.frames.frameAt(time);
    // Keep the last frame and its props on screen while the next sheet buffers.
    if (frame === undefined) return;
    if (!frame || !paint({ a: pose, frame, ...props?.(time, run.manual) }, now)) {
      resumeIllustratedAction(run);
      return;
    }
    playback.time = time;
    announce(run, time, beat, reply ?? run.plan.reply);
    if (time >= NEMO_CLIP_DURATION) finish(run, now);
  }

  function advance(now) {
    frameId = 0;
    if (!awake() || active?.playback?.loading) return;
    if (active) {
      const run = active;
      const t = Math.max(0, now - run.started);
      if (!run.playback && t >= run.plan.length) {
        finish(run, now);
      } else {
        const weight = 1 - Math.exp(-Math.max(0, now - lastPaintAt) / 68);
        run.manual.x = mix(run.manual.x, run.target.x, weight);
        run.manual.y = mix(run.manual.y, run.target.y, weight);
        if (run.playback?.video) {
          advanceVideo(run, now);
        } else if (run.playback?.frames) {
          advanceFrames(run, now);
        } else {
          paint(run.plan.render(t, run), now);
          announce(run, t, run.plan.beat, run.plan.reply);
        }
      }
    } else {
      advanceIdle(now);
    }
    schedule();
  }

  async function preparePlayback(clip) {
    if (await clip.prepareVideo?.()) return { video: clip.video };
    const frames = drawFrame && await loadNemoFrames(clip.source, clip.version);
    if (frames) return { frames, time: 0 };
  }

  async function start(kind) {
    if (kind === pending) return;
    if (kind === active?.kind) {
      request += 1;
      pending = undefined;
      return;
    }
    const plan = plans[kind];
    const clip = clips[kind];
    const number = ++request;
    pending = kind;
    if (!active) status.textContent = loadingMessage;
    try {
      const planReady = readyAssets(plan.assets);
      const animate = !reducedMotion.matches;
      const [canShowClip, prepared] = await Promise.all([
        (animate || clip.stillTime !== undefined) && readyAssets(clip.assets),
        animate && preparePlayback(clip),
      ]);
      const playback = !reducedMotion.matches && canShowClip ? prepared : undefined;
      const still = reducedMotion.matches && clip.stillTime !== undefined && canShowClip;
      if (!playback && !still && !await planReady) {
        if (number === request) status.textContent = actionUnavailable;
        return;
      }
      if (number !== request) return;
      clearTimeout(stillTimer);
      const petAtRest = kind === 'pet' && !active && lastPaint?.a === 'nap~';
      active?.playback?.video?.pause();
      if (playback?.video && playback.video.currentTime !== 0) playback.video.currentTime = 0;
      const run = { kind, plan, planReady, petAtRest, clip, playback, started: performance.now(),
        manual: { x: 0, y: 0 }, target: { x: 0, y: 0 } };
      active = run;
      drag = undefined;
      selectControl();
      status.textContent = playback ? clip.opening : plan.opening;
      if (reducedMotion.matches) showStill(run);
      else schedule();
    } catch {
      if (number === request) status.textContent = actionUnavailable;
    } finally {
      if (number === request) pending = undefined;
    }
  }

  portrait.addEventListener('click', () => start('pet'));
  for (const control of controls) control.addEventListener('click', () => start(control.dataset.nemoAction));
  portrait.addEventListener('pointerdown', (event) => {
    if (active?.kind !== 'pet' || reducedMotion.matches || !scene || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    portrait.setPointerCapture(event.pointerId);
  });
  portrait.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || active?.kind !== 'pet' || !scene) return;
    active.target.x = clamp((event.clientX - drag.x) / scene.scale, -104, 104);
    active.target.y = clamp((event.clientY - drag.y) / scene.scale, -58, 85);
  });
  portrait.addEventListener('lostpointercapture', (event) => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    if (active?.kind === 'pet') active.target = { x: 0, y: 0 };
  });

  window.addEventListener('resize', measure, { passive: true });
  function visibilityChanged() {
    if (!awake()) {
      const playback = active?.playback;
      if (playback) {
        playback.video?.pause();
        playback.tick = playback.movingAt = undefined;
      }
      clearTimeout(idleTimer);
      idleTimer = undefined;
      if (!active && idleSince !== undefined) idlePausedAt ??= performance.now();
    }
    schedule();
  }
  document.addEventListener('visibilitychange', visibilityChanged);
  reducedMotion.addEventListener('change', () => {
    selectControl();
    const now = performance.now();
    if (reducedMotion.matches) {
      drag = undefined;
      if (active?.playback) finish(active, now);
      else if (active) showStill(active);
      else showIdle(lastPaint?.a === 'nap~' ? 'nap~' : 'sit', now, lastPaint?.bowl);
      visibilityChanged();
      return;
    }
    if (active?.static) {
      clearTimeout(stillTimer);
      finish(active, now);
    }
    schedule();
  });
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(stage);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibilityChanged();
    }).observe(stage);
  }
  load('sit').then(() => {
    measure();
    if (!active && !lastPaint) showIdle(idlePose, performance.now());
    schedule();
  }).catch(() => {});
  load('nap').then(schedule).catch(() => {});
  Promise.all(plans.pet.assets.map(load)).catch(() => {});
}
