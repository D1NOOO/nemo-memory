# Nemo 互动动效改造 Handoff

> 状态：只完成了方案验证和离线工具，站点代码（index.html / app.js / nemo-gesture.js / styles.css）一行都没改。

## 1. 目标
用户反馈：首页右侧 Nemo 的互动（摸摸 / 玩球 / 喂食 / 散步 / 趴着）不连贯、很僵硬，是静态图拼接出来的。想要灵动、真实、连续的动态效果。

## 2. 根因
- 逻辑在 nemo-gesture.js 的 installNemoActivities，由 app.js 调用。每个动作是一个时间轴函数（pet / offer / play / walk），返回 shot：{a, b, blend, x, floor, direction, ball, hand, blink}。
- keyPose() 只是在 assets/site/poses 里十几张独立插画之间做 smoothstep 淡入淡出，帧与帧之间没有任何中间动作，看起来就是在换图。
- 渲染是 index.html 里的 SVG：#nemo-frame-a / #nemo-frame-b 两张 image 交叉淡化，另有 #nemo-lids（眨眼）、#nemo-ball、#nemo-hand、#nemo-moving-shadow，由 paint(shot) 写属性。
- 场景坐标：baseline = 1140，center = 400；每张姿势的高度是 drawings[name].h，走路姿势用 pivot 定位，靠 direction = -1 镜像。

## 3. 已经做了什么
- tools/morph_test.py + tools/morph_test.png：可行性实验。用 PyTorch 在 CPU 上给两张姿势图做多尺度形变配准（网格 4/8/16/32 逐级叠加，Adam 优化，对称 warp，损失 = 双向 L1 + 平滑项），再按 t 双向 warp 并混合，得到真正的中间帧。
- 实验结论：相邻姿势效果明显好于淡入淡出：step1→step2（迈步）、bow→pounce（伸爪前扑）、sit→look（转头）都连贯自然。大跨度不行：sit→bow 中间帧出现两只狗的重影，lie→nap 头部附近有轻微重影。
- tools/build_morphs.py：正式批处理，写好但**从未运行、未验证**，可能有小 bug。它对 PAIRS 里 19 组姿势对求形变场（带 ~ 后缀表示左右镜像的姿势，用于走路回程），输出 assets/site/morph/flows.json 和检查图 tools/morph_sheet_N.png。可以只重算部分，例如 python tools/build_morphs.py 'sit|look'，结果会合并进已有的 flows.json。

## 4. flows.json 格式
{ canvas: 1200, grid: 48, quant: 16, pairs: { 'a|b': base64 } }
- 每个 base64 是 48x48x2 的小端 int16，行优先，每格 (dx, dy) 交错；实际位移 = 值 / 16，单位是 1200x1200 画布像素。
- 约定：f 是 a→b 的位移（a 中的点 p 对应 b 中的点 p+f）。第 t 帧 = (1-t) * a 在 (x - t*f) 处的采样 + t * b 在 (x + (1-t)*f) 处的采样，贴图用预乘 alpha 的 RGBA。形变场在网格之间双线性插值。
- 画布约定：每张姿势缩放到高度 drawings[name].h，底边贴画布底部（y = 1200），横向以 pivot（默认 0.5，step 姿势见脚本里的 PV）对齐到 x = 600。所以场景坐标 = 画布坐标 + (x - 600, floor - 1200)；带 ~ 的姿势是整张画布关于 x = 600 左右翻转。

## 5. 接下来要做（按顺序）
1. 运行 python tools/build_morphs.py（CPU，每对约 10 到 30 秒），查看 tools/morph_sheet_*.png。有重影的对（预计是 sit|bow、lie|nap）：补一张中间关键姿势，或者不用形变，改用遮挡或快速切换（例如让小球和手挡住切换瞬间）。
2. 浏览器端用 WebGL 取代 #nemo-frame-a/b：两张姿势贴图（预乘 alpha）加一张形变场贴图（48x48，JS 里把 int16 解码成 float 再上传，shader 里双线性采样），片元着色器实现上面的 morph(t)。没有形变场的姿势对继续淡入淡出。WebGL 不可用时退回现有 SVG 路径，prefers-reduced-motion 仍走静态。
3. 把 keyPose() 的淡入淡出改成沿形变对推进的连续 t（带缓动）。走路用 step1→2→3→4→1 循环，回程用 ~ 镜像对。
4. 叠加连续的次级动作，待机时也要有：呼吸（以脚底为原点 scaleY 约 1.00 到 1.012，周期约 3.2 秒）、尾巴摆动、耳朵抖动、偶尔转头或打哈欠、重心微移；眨眼沿用 nemo-eyes.webp。
5. 让物理更真实：小球改成带弹跳和滚动减速的运动；抚摸的手加缓动和轻微抖动，并跟随拖动；动作之间的切换加预备动作和回弹，不要突然跳帧。
6. 验证：用 python -m http.server 起静态服务，在浏览器里逐个动作过一遍，看帧率和重影，再测 prefers-reduced-motion。目前没有配置过浏览器自动化。
7. 收尾：README 的素材一节补上 morph 和 tools 的说明；确认 Dockerfile / .dockerignore / nginx.conf（我没读过）会带上 assets/site/morph 且 JSON 能正常提供，tools/ 不进镜像。

## 6. 环境提示
- Windows + PowerShell；Python 3.10 带 numpy、Pillow、torch，没有 cv2 / scipy / skimage；ffmpeg 可用。
- 运行 python 不要加 -I，它会屏蔽用户目录下的 Pillow。
- 不要用 python -c 写内联脚本，引号会被吃掉；写成文件再运行。
- 备选方案：如果形变效果达不到要求，可以把狗拆成头 / 身体 / 四肢 / 尾巴多层做骨骼式驱动（更稳但工作量大），或用 imagen 技能补生成更密的中间姿势。
