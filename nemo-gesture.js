'use strict';

function installNemoActivities(stage, hero, reducedMotion) {
  const find = (selector) => stage.querySelector(selector);
  const backdrop = find('.nemo-motion');
  const layers = backdrop.querySelectorAll('svg');
  const canvas = find('#nemo-morph');
  const morph = createNemoMorph(canvas);
  const maskCanvas = find('#nemo-video-mask');
  const videoMask = createNemoVideoMask(maskCanvas);
  const petVideo = find('#nemo-pet-video');
  const playVideo = find('#nemo-play-video');
  const feedVideo = find('#nemo-feed-video');
  const walkVideo = find('#nemo-walk-video');
  const videos = [petVideo, playVideo, feedVideo, walkVideo];
  const clips = {
    pet: { video: petVideo, pose: 'petRest', prepare: loadNemoVideo(petVideo, 'pet-reaction', videoMask.available, 6),
      assets: ['petRest', 'sleeve'], opening: 'Nemo 趴在草地上，等你摸摸', beat: 3.4, hand: petVideoHand },
    play: { video: playVideo, pose: 'playFrame', prepare: loadNemoVideo(playVideo, 'play-tennis', videoMask.available, 3),
      assets: ['playFrame'], stillTime: 0, opening: 'Nemo 低头看向网球', reply: 'Nemo 伸出前爪拨了拨网球', beat: 2.5 },
    feed: { video: feedVideo, pose: 'feedFrame', prepare: loadNemoVideo(feedVideo, 'feed-reaction', videoMask.available, 2),
      assets: ['feedFrame', 'feedingBowl'], stillTime: 2, opening: 'Nemo 转头看向食盆', reply: 'Nemo 舔了舔嘴',
      beat: 2.16, hand: feedVideoHand },
    walk: { video: walkVideo, pose: 'walkFrame', prepare: loadNemoVideo(walkVideo, 'walk-reaction', videoMask.available),
      assets: ['walkFrame'], stillTime: 2.4, opening: 'Nemo 起身走了几步', reply: 'Nemo 转了个身，慢慢走回来', beat: 2.58 },
  };
  const portrait = find('#nemo-pet');
  const status = find('#nemo-status');
  const controls = [...stage.querySelectorAll('[data-nemo-action]')];
  const poses = find('#nemo-poses');
  const frameA = find('#nemo-frame-a');
  const frameB = find('#nemo-frame-b');
  const handA = find('#nemo-hand');
  const handB = find('#nemo-hand-next');
  const toy = find('#nemo-ball');
  const toyShadow = find('#nemo-ball-shadow');
  const shadow = find('#nemo-moving-shadow');
  const baseline = 1140;
  const center = 400;
  const topPadding = 142;
  const idleMessage = '在草地上陪 Nemo 一会儿';
  const idleHold = { sit: 8000, 'nap~': 10000 };
  const idleFade = 180;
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
    petRest: { url: 'assets/site/video/pet-rest.webp?v=6', h: NEMO_PET_CLIP.height, floorOffset: NEMO_PET_CLIP.floorOffset, videoFrame: true },
    playFrame: { url: 'assets/site/video/play-frame.webp?v=3', h: 1080, floorOffset: 44, pivot: .39, videoFrame: true },
    feedFrame: { url: 'assets/site/video/feed-frame.webp?v=2', h: 1208, floorOffset: 19, pivot: .566, videoFrame: true },
    walkFrame: { url: 'assets/site/video/walk-frame.webp', h: 1208, floorOffset: 19, pivot: .566, videoFrame: true },
    sleeve: { url: 'assets/site/art/petting-hand.webp', anchor: [.033, .635] },
    feedingBowl: { url: 'assets/site/art/feeding-bowl.webp?v=2', anchor: [.127, .419], mask: 'nemo-feed-hand-edge' },
    reach: { anchor: [.13, .84] }, cup: { anchor: [.16, .82] },
    treat: { anchor: [.066, .634] }, empty: { anchor: [.13, .67] },
  };

  const petPoses = [[0, 'sit'], [130, 'sit'], [670, 'look'], [1030, 'look'], [1510, 'nuzzle'],
    [2050, 'nuzzle'], [2340, 'look'], [2840, 'nuzzle'], [3220, 'nuzzle'], [3600, 'look'], [4200, 'sit']];
  const petAtRestPoses = [[0, 'nap'], [460, 'nap'], [1170, 'lie'], [1930, 'lie'], [2770, 'nap']];
  const feedPoses = [[0, 'sit'], [130, 'sit'], [630, 'look'], [1130, 'sniff'], [1460, 'sniff'],
    [1770, 'look'], [2050, 'lick'], [2250, 'lick'], [3060, 'sit']];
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
    feed: { length: 3420, still: 2050, beat: 1450, render: offer,
      assets: [...assets(feedPoses), 'treat', 'empty'], opening: 'Nemo 凑过来闻了闻', reply: 'Nemo 吃了一小口，舔舔嘴' },
    walk: { length: walkStop + 830, still: walkStart + 540, beat: walkReturn, render: walk,
      assets: assets(gait, turns), opening: 'Nemo 沿着草地走了几步', reply: 'Nemo 转了个身，慢慢走回来' },
  };

  const returnPaths = {
    sit: [], look: ['sit'], sniff: ['look', 'sit'], nuzzle: ['look', 'sit'], lick: ['sit'],
    petRest: ['nap', 'lie', 'sit'], playFrame: ['sit'], feedFrame: ['sit'], walkFrame: ['sit'],
    nap: ['lie', 'sit'], lie: ['sit'], bow: ['lie', 'sit'], pounce: ['bow', 'lie', 'sit'],
    turn: ['sit'], step1: ['step2', 'sit'], step2: ['sit'], step3: ['step2', 'sit'], step4: ['step3', 'step2', 'sit'],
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
      const image = new Image();
      image.src = imageURL(name);
      const ready = image.decode().then(() => {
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
    const height = dog.height + top + 21 * scale;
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

  function drawPose(node, name, box, opacity) {
    if (!name || opacity <= .001) {
      assign(node, { opacity: 0 });
      return;
    }
    const x = box.direction === -1 ? -box.x - box.w : box.x;
    assign(node, { href: imageURL(base(name)), x, y: box.y, width: box.w, height: box.h, opacity,
      transform: box.direction === -1 ? 'scale(-1 1)' : '' });
  }

  function drawHand(node, name, hand, y, alpha) {
    if (!name || alpha < .015) {
      assign(node, { opacity: 0 });
      return;
    }
    const { x, angle } = hand;
    const material = drawings[name];
    const w = hand.size ?? 342;
    const h = w / material.ratio;
    const [holdX, holdY] = material.anchor;
    assign(node, { href: imageURL(name), x: x - w * holdX, y: y - h * holdY, width: w, height: h,
      opacity: alpha, mask: `url(#${material.mask ?? 'nemo-hand-edge'})`,
      transform: 'rotate(' + angle + ' ' + x + ' ' + y + ')' });
  }

  function morphPose(name, box, left, top) {
    return { name, image: drawings[base(name)].image, direction: box.direction,
      box: [(box.x - left) / NEMO_MORPH_SIZE, (box.y - top) / NEMO_MORPH_SIZE, box.w / NEMO_MORPH_SIZE, box.h / NEMO_MORPH_SIZE] };
  }

  function placeVideo(node, box, opacity) {
    node.style.width = box.w * scene.scale + 'px';
    node.style.height = box.h * scene.scale + 'px';
    node.style.transform = `translate(${(box.x - scene.left) * scene.scale}px, ${(box.y + topPadding) * scene.scale}px)`;
    node.style.opacity = opacity;
  }

  function paint(shot, now) {
    lastPaint = shot;
    lastPaintAt = now;
    if (!scene) return;
    const { a, b, blend = 0, x = center, floor = baseline, ball, hand, opacity = 1, still = false } = shot;
    const first = poseBox(a, x, floor);
    const next = b ? poseBox(b, x, floor) : first;
    const videoFrame = drawings[base(a)].videoFrame;
    const cut = b && (still || videoFrame || drawings[base(b)].videoFrame);
    const video = shot.video;
    const masked = video?.hasAttribute('data-nemo-mask');
    const hasVideoFrame = video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking;
    const maskDrawn = masked && hasVideoFrame && videoMask.draw(video);
    const showingVideo = maskDrawn || (hasVideoFrame && !masked);
    const actorOpacity = opacity * (cut ? mix(.22, 1, Math.abs(blend * 2 - 1)) : 1);
    const sleeping = mix(Number(a === 'nap'), Number((b ?? a) === 'nap'), blend);
    const breath = (1 - Math.cos(now * Math.PI * 2 / 3440)) / 2;
    const stretch = still || reducedMotion.matches || videoFrame || cut ? 1 : 1 + (.009 + .007 * sleeping) * breath;
    const left = x - NEMO_MORPH_SIZE / 2;
    const top = floor - NEMO_MORPH_SIZE;
    const drawn = !reducedMotion.matches && !showingVideo && !cut && b && blend > 0 && blend < 1 && morph.draw(
      morphPose(a, first, left, top),
      morphPose(b, next, left, top),
      blend,
      { left: (left - scene.left) * scene.scale, top: (floor - NEMO_MORPH_SIZE * stretch + topPadding) * scene.scale,
        scale: scene.scale, stretch },
    );
    // Keep the masked source in the viewport so inline playback can start on iOS.
    if (showingVideo || masked) placeVideo(video, first, masked ? 0 : actorOpacity);
    if (maskDrawn) placeVideo(maskCanvas, first, actorOpacity);
    for (const node of videos) {
      const hidden = node !== video || (!showingVideo && !masked);
      if (node.hidden !== hidden) node.hidden = hidden;
    }
    maskCanvas.hidden = !maskDrawn;
    canvas.hidden = !drawn;
    if (drawn) canvas.style.opacity = actorOpacity;
    assign(poses, { visibility: drawn || showingVideo ? 'hidden' : 'visible', opacity: actorOpacity });
    if (!drawn && !showingVideo) {
      // Follow the same outline before blending when displacement textures are unavailable.
      const box = { x: mix(first.x, next.x, blend), y: mix(first.y, next.y, blend),
        w: mix(first.w, next.w, blend), h: mix(first.h, next.h, blend) };
      const fade = ease(.28, .72, blend);
      if (cut) {
        const second = blend >= .5;
        drawPose(frameA, second ? b : a, second ? next : first, 1);
        drawPose(frameB, null, null, 0);
      } else {
        drawPose(frameA, a, { ...box, direction: first.direction }, 1 - fade);
        drawPose(frameB, b, { ...box, direction: next.direction }, fade);
      }
      assign(poses, { transform: 'translate(0 ' + (floor * (1 - stretch)) + ') scale(1 ' + stretch + ')' });
    }

    const lift = baseline - floor;
    assign(shadow, { cx: x, cy: baseline + 3, rx: mix(first.w, next.w, blend) * .57, ry: 39,
      opacity: 1 - clamp(lift / 240, 0, .4) });
    assign(toy, { opacity: ball?.alpha ?? 0, transform: ball ? 'translate(' + ball.x + ' ' + ball.y + ') rotate(' + ball.spin + ')' : '' });
    assign(toyShadow, { cx: ball?.x ?? 0, opacity: ball ? ball.alpha * clamp(1 - (baseline - 36 - ball.y) / 150, .28, 1) : 0 });
    const handY = hand ? floor - (floor - hand.y) * stretch : 0;
    drawHand(handA, hand?.name, hand, handY, (hand?.alpha ?? 0) * (1 - (hand?.blend ?? 0)));
    drawHand(handB, hand?.next, hand, handY, (hand?.alpha ?? 0) * (hand?.blend ?? 0));
    stage.classList.add('is-animated');
  }

  function poseAt(points, t, linear = false) {
    const next = points.findIndex(([time]) => time > t);
    if (next < 0) return { a: points.at(-1)[1] };
    if (next === 0) return { a: points[0][1] };
    const [start, a] = points[next - 1];
    const [end, b] = points[next];
    if (a === b || t === start) return { a };
    const blend = linear ? progress(start, end, t) : ease(start, end, t);
    return { a, b, blend };
  }

  function contact(shot, field) {
    const get = (name) => {
      const box = poseBox(name, shot.x ?? center, shot.floor ?? baseline);
      const [x, y] = drawings[name][field];
      return [box.x + box.w * x, box.y + box.h * y];
    };
    const a = get(shot.a);
    if (!shot.b) return a;
    const b = get(shot.b);
    return [mix(a[0], b[0], shot.blend), mix(a[1], b[1], shot.blend)];
  }

  function pet(t, run) {
    const shot = poseAt(run.petAtRest ? petAtRestPoses : petPoses, t);
    const reach = ease(30, 1020, t) * (1 - ease(3160, 4160, t));
    const touch = ease(870, 1330, t) * reach;
    const [x, y] = contact(shot, 'crown');
    const wave = Math.sin((t - 920) / 1080 * Math.PI * 2);
    shot.hand = {
      name: 'reach', next: 'cup', blend: ease(820, 1150, t) * (1 - ease(3130, 3530, t)),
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
    const a = index < 0 ? forehead.at(-1) : forehead[index - 1];
    const b = index < 0 ? a : forehead[index];
    const t = a === b ? 0 : progress(a[0], b[0], time);
    const x = center + width * (.5 - mix(a[1], b[1], t) / 672);
    const y = baseline + floorOffset - height + mix(a[2], b[2], t) * height / 510;
    const reach = ease(.54, 1.66, time) * (1 - ease(3.74, 4.68, time));
    const stroke = 18 * (ease(1.72, 2.26, time) - ease(2.45, 3.13, time));
    const lift = ease(2.42, 3.2, time) * (1 - ease(3.7, 4.25, time));
    return {
      name: 'sleeve', size: 535,
      x: mix(scene.right + 54, x - stroke + clamp(manual.x, -38, 38), reach),
      y: y - 126 * (1 - reach) + clamp(manual.y, -19, 20) * reach,
      angle: mix(-25, -18 + 7 * ease(1.72, 2.55, time) - 34 * lift, reach) + clamp(manual.x, -38, 38) / 7,
      alpha: ease(.48, .9, time) * (1 - ease(4.2, 4.72, time)),
    };
  }

  function feedVideoHand(time) {
    const box = poseBox('feedFrame', center, baseline);
    // Bowl position in the original 640 × 640 frames.
    const x = box.x + box.w * 420 / 640;
    const y = box.y + box.h * 298 / 640;
    const reach = ease(.18, 1.27, time) * (1 - ease(3.15, 4.37, time));
    const lift = ease(1.82, 2.27, time) * (1 - ease(2.65, 3.1, time));
    return {
      name: 'feedingBowl', size: 936,
      x: mix((scene?.right ?? 1100) + 98, x - 8 * lift, reach),
      y: y + 123 * (1 - reach) - 10 * lift,
      angle: mix(5, -2, reach) + lift,
      alpha: reach > 0 ? 1 : 0,
    };
  }

  function offer(t) {
    const shot = poseAt(feedPoses, t);
    const reach = ease(150, 1050, t) * (1 - ease(1640, 3110, t));
    const bite = ease(1440, 1585, t);
    const [x, y] = contact(shot, 'mouth');
    shot.hand = {
      name: 'treat', next: 'empty', blend: bite,
      x: mix((scene?.right ?? 1100) + 40, x + mix(10, 56, bite), reach),
      y: y - 82 * (1 - reach) + 16 * bite,
      angle: mix(-19, 7, reach) + 16 * ease(1510, 2110, t),
      alpha: ease(170, 560, t) * (1 - ease(2680, 3130, t)),
    };
    return shot;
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
      return { ...poseAt(gait, traveled * 1440 % 720, true), x: mix(center, far, traveled) };
    }
    if (t < walkReturn) return { ...poseAt(turns, t - walkTurn), x: far };
    if (t < walkStop) {
      const traveled = walkProgress(walkReturn, walkStop, t);
      return { ...poseAt(returningGait, traveled * 1440 % 720, true), x: mix(far, center, traveled) };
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

  function returnPath(from, to) {
    if (from === to) return [];
    if (from === 'petRest' && to === 'nap') return ['nap'];
    if (to === 'nap' && from === 'lie') return ['nap'];
    const names = returnPaths[base(from)];
    const path = from.endsWith('~') ? [...names.slice(0, -1).map((name) => name + '~'), 'turn', 'sit'] : names;
    return to === 'nap' ? [...path, 'lie', 'nap'] : path;
  }

  function enterFrom(previous, target) {
    if (!previous) return;
    const aim = previous.b && previous.blend >= .5 ? previous.b : previous.a;
    const segments = [];
    let length = 0;
    function append(a, b, start, end, duration) {
      segments.push({ a, b, start, end, at: length, duration });
      length += duration;
    }
    if (previous.b) append(previous.a, previous.b, previous.blend, aim === previous.b ? 1 : 0, 115);
    let from = aim;
    const path = previous.still && aim !== target ? [target] : returnPath(aim, target);
    for (const name of path) {
      const waking = from === 'nap' || from === 'lie' || name === 'lie' || name === 'nap';
      append(from, name, 0, 1, waking && from !== 'petRest' ? 320 : 220);
      from = name;
    }
    if (previous.x !== undefined && Math.abs(previous.x - center) > 5) length = Math.max(length, 400);
    if (previous.hand?.alpha > .015 || previous.ball?.alpha > .015) length = Math.max(length, 190);
    if (length) return { previous, segments, target, length };
  }

  function enterAt(entry, t) {
    const { previous, segments, target, length } = entry;
    const segment = segments.find(({ at, duration }) => t < at + duration);
    const shot = segment
      ? { a: segment.a, b: segment.b, blend: mix(segment.start, segment.end, ease(segment.at, segment.at + segment.duration, t)) }
      : { a: target };
    shot.still = previous.still;
    if (previous.video && segment?.at === 0 && shot.blend < .5) shot.video = previous.video;
    const settle = ease(0, length, t);
    shot.x = mix(previous.x ?? center, center, settle);
    shot.floor = mix(previous.floor ?? baseline, baseline, settle);
    const leave = ease(0, 190, t);
    if (previous.hand) shot.hand = { ...previous.hand, x: previous.hand.x + 90 * leave, alpha: previous.hand.alpha * (1 - leave) };
    if (previous.ball) shot.ball = { ...previous.ball, x: previous.ball.x + 70 * leave, alpha: previous.ball.alpha * (1 - leave) };
    return shot;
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
    canvas.hidden = true;
    maskCanvas.hidden = true;
    for (const video of videos) video.hidden = true;
    stage.classList.remove('is-animated');
  }

  function showIdle(pose, now) {
    idlePose = pose;
    idleSince = now;
    idlePausedAt = awake() ? undefined : now;
    if (status.textContent !== idleMessage) status.textContent = idleMessage;
    if (pose === 'sit' && reducedMotion.matches) showPortrait();
    else paint({ a: pose, still: true }, now);
  }

  function advanceIdle(now) {
    const next = idlePose === 'sit' ? 'nap~' : 'sit';
    const elapsed = now - idleSince - idleHold[idlePose];
    if (elapsed >= idleFade * 2) {
      showIdle(next, now);
    } else if (elapsed >= 0) {
      // Fade through one pose at a time, switching the image at the lowest opacity.
      const opacity = mix(.08, 1, ease(0, idleFade, Math.abs(elapsed - idleFade)));
      paint({ a: elapsed < idleFade ? idlePose : next, still: true, opacity }, now);
    }
  }

  function idleAfter(run) {
    return run.kind === 'pet' && (run.clip || run.petAtRest) && drawings.nap.image ? 'nap~' : 'sit';
  }

  function finish(run, now) {
    if (active !== run) return;
    run.clip?.video.pause();
    active = undefined;
    drag = undefined;
    selectControl();
    showIdle(idleAfter(run), now);
  }

  function showStill(run) {
    const clip = clips[run.kind];
    if (clip?.stillTime !== undefined && clip.assets.every((name) => drawings[name].image)) {
      paint({ a: clip.pose, hand: clip.hand?.(clip.stillTime, run.manual) }, performance.now());
      status.textContent = clip.opening;
    } else {
      const shot = run.plan.render(run.plan.still, run);
      paint({ ...shot, a: shot.blend >= .5 && shot.b ? shot.b : shot.a, b: undefined, blend: 0 }, performance.now());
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
    if (frameId || !awake()) return;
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

  function resumeIllustratedAction(run) {
    if (active !== run || !run.clip) return;
    run.clip.video.pause();
    run.clip = undefined;
    run.started = performance.now();
    run.entry = enterFrom(lastPaint, run.petAtRest ? 'nap' : 'sit');
    run.announced = false;
    status.textContent = run.plan.opening;
  }

  function advanceVideo(run, now, elapsed) {
    const { video, pose, hand, beat, reply } = run.clip;
    const fade = run.previous.a === pose ? 0 : 115;
    if (elapsed < fade) {
      const previous = run.previous;
      const remaining = 1 - ease(0, fade, elapsed);
      paint({ ...previous, opacity: (previous.opacity ?? 1) * mix(.22, 1, remaining),
        hand: previous.hand && { ...previous.hand, alpha: previous.hand.alpha * remaining },
        ball: previous.ball && { ...previous.ball, alpha: previous.ball.alpha * remaining } }, now);
      return;
    }
    if (video.ended && !video.seeking) {
      run.endedAt ??= now;
      const blend = ease(0, 240, now - run.endedAt);
      if (blend < 1) {
        paint({ a: pose, b: idleAfter(run), blend, still: true, video: blend < .5 ? video : undefined }, now);
        return;
      }
      finish(run, now);
      return;
    }
    const t = video.currentTime;
    run.stalled = t === run.videoTime ? (run.stalled ?? 0) + clamp(now - lastPaintAt, 0, 100) : 0;
    run.videoTime = t;
    if (video.error || run.stalled > 2400 || (video.hasAttribute('data-nemo-mask') && !videoMask.available())) {
      resumeIllustratedAction(run);
      return;
    }
    paint({ a: pose, video, hand: hand?.(t, run.manual),
      opacity: fade ? mix(.22, 1, ease(fade, fade + 150, elapsed)) : 1 }, now);
    if (!video.hidden && video.paused && !run.startingVideo) {
      run.startingVideo = true;
      video.play().catch(() => {
        if (awake()) resumeIllustratedAction(run);
      }).finally(() => { run.startingVideo = false; });
    }
    if (!run.announced && t >= beat) {
      run.announced = true;
      status.textContent = reply ?? run.plan.reply;
    }
  }

  function advance(now) {
    frameId = 0;
    if (!awake()) return;
    if (active) {
      const run = active;
      const entered = run.entry?.length ?? 0;
      const elapsed = Math.max(0, now - run.started);
      const t = elapsed - entered;
      if (!run.clip && t >= run.plan.length) {
        finish(run, now);
      } else {
        const weight = 1 - Math.exp(-Math.max(0, now - lastPaintAt) / 68);
        run.manual.x = mix(run.manual.x, run.target.x, weight);
        run.manual.y = mix(run.manual.y, run.target.y, weight);
        if (run.clip) {
          advanceVideo(run, now, elapsed);
        } else {
          const shot = t < 0 ? enterAt(run.entry, elapsed) : run.plan.render(t, run);
          paint(shot, now);
          if (!run.announced && t >= run.plan.beat) {
            run.announced = true;
            status.textContent = run.plan.reply;
          }
        }
      }
    } else {
      advanceIdle(now);
    }
    schedule();
  }

  async function start(kind) {
    if (kind === pending) return;
    if (kind === active?.kind) {
      request += 1;
      pending = undefined;
      return;
    }
    const plan = plans[kind];
    const choice = clips[kind];
    const number = ++request;
    pending = kind;
    if (!reducedMotion.matches) morph.preload();
    try {
      const wantsVideo = choice && !reducedMotion.matches;
      const videoReady = wantsVideo || choice?.stillTime !== undefined
        ? Promise.all([wantsVideo ? choice.prepare() : false, ...choice.assets.map(load)]).then(([ready]) => ready).catch(() => false)
        : false;
      const [canPlayVideo] = await Promise.all([videoReady, ...plan.assets.map(load)]);
      if (number !== request) return;
      clearTimeout(stillTimer);
      const petAtRest = kind === 'pet' && !active && lastPaint?.a === 'nap~';
      const clip = canPlayVideo && !reducedMotion.matches ? choice : undefined;
      active?.clip?.video.pause();
      if (clip && clip.video.currentTime !== 0) clip.video.currentTime = 0;
      const previous = lastPaint ?? { a: idlePose, still: true };
      const entry = clip || reducedMotion.matches ? undefined : enterFrom(previous, petAtRest ? 'nap' : 'sit');
      const run = { kind, plan, petAtRest, entry, clip, previous, started: performance.now(),
        manual: { x: 0, y: 0 }, target: { x: 0, y: 0 } };
      active = run;
      drag = undefined;
      selectControl();
      status.textContent = clip?.opening ?? plan.opening;
      if (reducedMotion.matches) showStill(run);
      else schedule();
    } catch {
      if (number === request) status.textContent = '这个动作还没加载好，可以再试一次';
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
      active?.clip?.video.pause();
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
      if (active?.clip) finish(active, now);
      else if (active) showStill(active);
      else showIdle(lastPaint?.a === 'nap~' ? 'nap~' : 'sit', now);
      visibilityChanged();
      return;
    }
    if (active?.static) {
      clearTimeout(stillTimer);
      finish(active, now);
    }
    morph.preload();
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
    if (!reducedMotion.matches) morph.preload();
    schedule();
  }).catch(() => {});
  load('nap').then(schedule).catch(() => {});
  Promise.all(plans.pet.assets.map(load)).catch(() => {});
}
