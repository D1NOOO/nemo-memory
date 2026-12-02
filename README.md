# Nemo 的星光花园

一座写给八岁柴犬 Nemo 的纪念花园。点 Nemo 或选「摸摸」「玩球」「喂食」，就能陪它待一会儿。抚摸时在 Nemo 身上拖动，可以改变虚拟手的角度。空闲时，Nemo 会在草地上的坐姿和趴姿之间淡出淡入。

柴犬头像上的九颗星各对应一张照片。点开大图后，可以用左右方向键或在手机上左右轻扫切换。

右上角可以手动开启背景音乐。写给 Nemo 的信通过内容检查后保存在当前浏览器的「我的信箱」，刷新后仍可以读到。同一浏览器中的不同站点地址各有自己的信箱。

## Docker 部署

在项目目录执行下面的命令即可启动。

```sh
docker compose up -d --build
```

打开 [星光花园](http://localhost:18082)。默认监听 `0.0.0.0:18082`。可在项目目录的 `.env` 中用 `NEMO_PORT` 修改端口，用 `NEMO_BIND_ADDRESS` 指定监听地址。由同机反向代理提供访问时，可以将 `NEMO_BIND_ADDRESS` 设为 `127.0.0.1`。

用下面的命令停止服务。

```sh
docker compose down
```

## 写信过滤与发送记录

访客可以直接写信。通过检查的信可以在发送时使用的浏览器中查看和收回。发送记录由有部署权限的管理员查看。

默认检查常见的中英文辱骂和威胁用语。可编辑 `letter-filter.js` 调整规则，然后重新构建服务。信箱里的旧信在当前浏览器内使用同一套规则检查。

后台为每封提交的信记录时间、来源 IP、浏览器标识（User-Agent）和检查结果。通过与拦截的发送记录都保存在 Docker 数据卷 `garden-data` 中。首次提交后，可在部署目录查看最近 30 条记录。

```sh
docker compose exec -T api tail -n 30 /var/lib/nemo-garden/submissions.jsonl
```

默认记录站点所见的连接 IP。如果站点通过反向代理提供访问，可让该代理设置 `X-Forwarded-For`，并在 `.env` 中将 `NEMO_TRUSTED_PROXY` 设为站点所见的代理 IP 或 CIDR。如果代理与其他连接共用转发地址，应限制站点端口仅接受该代理的连接。

## 思念计数

「思念 +1」显示全站累计次数。每个浏览器凭匿名 Cookie 可记一次，计数保存在 Docker 数据卷 `garden-data` 中。

## 素材

- `assets/images` 是九张原始照片。网页使用 `assets/site/photos` 内的 WebP 照片和缩略图。
- `assets/site/art/meadow.webp` 和 `assets/site/art/nemo.webp` 由内置图像生成工具制作。Nemo 的插画以戴蓝色胸背带的照片为参考。
- `assets/site/video/pet-reaction.webm` 由 `assets/videos/摸摸2.mp4` 裁切、统一朝向并抠绿幕而成。用 [RIFE 4.25 Lite](https://github.com/hzwer/Practical-RIFE) 将颜色和透明度一起补帧至 60 fps。「摸摸」按视频时间同步绘制可拖动的虚拟手，播放后从趴姿恢复空闲轮换。
- 「摸摸」「玩球」「喂食」「散步」优先播放透明 WebM。浏览器无法解码透明 WebM 时，使用同名的 `-mask.mp4`。每帧上半部分是颜色，下半部分是灰度透明遮罩，由 WebGL 合成。视频和遮罩不可用时，播放插画版动作。
- `assets/site/poses` 存放 Nemo 的关键姿势和无袖虚拟手。散步用 `turn.webp` 衔接转身。`nemo-pet.gif` 是早期抚摸动作的导出版本。
- `assets/site/morph/flows.json` 存放由 `tools/build_morphs.py` 生成的姿势位移场。网页用 WebGL 实时生成中间帧，并用 SVG 绘制手部和小球。WebGL 不可用时，SVG 会插值姿势的轮廓尺寸和位置。开启减少动态效果后，每个动作会呈现一张静态姿势。
- `assets/site/art/nemo.webp` 和 `assets/site/poses/nap.webp` 是空闲时轮换的两张静态图。
- `assets/site/art/nemo-constellation.webp` 是参考 Nemo 的照片生成的星图线稿。网页为线稿着色，并绘制可点亮的星点和光束。
- `assets/site/audio/garden.mp3` 是为网页合成的循环背景音乐。字体许可附在 `assets/site/fonts` 中。

重新生成形变数据需要 Python 3.10 或更新版本，以及 PyTorch、NumPy 和 Pillow。也可以加 `--preview-dir` 输出检查图。

```sh
python tools/build_morphs.py
```

<details>
<summary>插画生成提示词</summary>

**暮色草地**

> Create a wide 16:9, edge-to-edge cinematic environment painting for a small Chinese memorial website called Nemo’s starlight garden. This image is only the backdrop. A quiet wildflower meadow and distant overlapping mountain ridges just after sunset. Rich ink-indigo upper sky with tiny scattered stars, a small delicate ivory crescent moon at x=73%, y=22%, a band of dust-rose and pale apricot light at the horizon on the right. A subtle sweep of Milky Way high on the right. Keep the left 45% broad, low-contrast indigo sky and dark field so ivory HTML text can sit there. Horizon about 53% of frame, layered heather-purple hills along the base; the right third opens onto a gentle path and a mostly level patch of dusk grass in the lower-middle, where a separate sitting dog illustration will be composited. A few loosely painted cosmos, lavender grasses and soft tiny warm fireflies in the foreground at the far edges. Mature hand-painted storybook cover, fine textured gouache and oil with soft film grain, natural varied brushwork and an expansive, gentle sense of place; art direct the color in deep navy #14182e, dusk mauve, muted slate lavender and small accents of dusty coral and honey gold. Calm and softly luminous, natural scale, beautiful sweeping visual depth. Leave plenty of darkness under the horizon with rich visible brush detail. No dog, animal, person, building, text, borders, symbols or watermark.

**Nemo**

> Create a transparent isolated full-body character painting of the real Shiba Inu Nemo in the supplied reference photo. Purpose: a separate interactive character composited onto a hand-painted dusk landscape. Keep his recognizable tilted broad face, relaxed squinting almond eyes, cinnamon-orange fur, soft cream cheeks and bib, dark brown nose, smiling open mouth and little pink tongue, and the real teal-blue woven chest harness with tiny pale orange and gold dashes visible in the reference. Imagine him seated at rest with both front paws planted, facing just slightly toward the LEFT of frame with face visible, body at a subtle three-quarter angle. Keep body proportions those of an adult Shiba Inu, curved curled tail clearly visible behind the haunch on the RIGHT, all paws and ear tips in frame, close comfortable framing with equal small margins. Fine, realistic individual wisps of fur and subtle gouache/oil-paint texture, natural face proportions and intimate expression, warm subtle apricot rimlight from the right, gentle violet-blue dusk shadow on the left, detailed rich honey-colored fur. The dog should be recognizably the same animal as the reference, drawn with sophisticated painterly realism for an heirloom storybook. Only the dog and harness, no ground or scene, no shadow beyond the dog, true alpha transparency, no other objects, no text, no border, no watermark.

**手部**

> Make a single isolated animation asset: an adult human hand and a long fabric-sleeved forearm, entering from the RIGHT and gently reaching toward the LEFT to stroke the forehead of a small dog. Horizontal wide composition with camera at hand height, dorsal side of the hand facing the viewer at a three-quarter angle, palm facing DOWN as if resting on a domed forehead. The fingers point LEFT, are relaxed and curved gently downward, naturally aligned and overlapping slightly. The back of the hand and the fingertip contact area must be legible in silhouette. One hand, normal anatomy, natural short nails, no jewelry. The bare fingers fill the left 31% of the picture, the wrist and textured muted slate-plum knit cuff near the center, then a horizontal long soft dark slate-plum sleeve extends entirely to the RIGHT edge, intentionally cropped at that edge so it can connect to the screen boundary. The arm gently slopes upward toward the right, keeping forearm and fingertips mostly on the same horizontal level. Sophisticated painterly realism, soft lavender-blue dusk shadows with a restrained peach rim light, harmonious with the supplied dog illustration used only as a style and lighting reference. Hand and forearm only. Real alpha transparency around the full silhouette. No dog, no text, no objects, no cast shadow, no glow or motion lines. Wide landscape aspect ratio.

**闭眼**

> Edit this transparent painting asset of Nemo for a blink animation. Use the input as a fixed canvas at its existing proportions. Change ONLY the two very small eye regions: gently lower both upper eyelids so the Shiba Inu closes his eyes in a relaxed happy squint, each with the curved thin closed eyelid crease located exactly where its open eye is now. The dog is enjoying a gentle touch. Strict pixel registration is crucial: maintain the identical framing, head size, head angle, positions of both eyes, fur and eyebrows, mouth and tongue, ears, nose, harness, body, feet, margins, lighting, and transparent background. Reproduce the original precisely everywhere outside the two eye regions. Do not add anything to the dog or background. Return one image with real alpha transparency.

**星图线稿**

> Create an original two-dimensional constellation emblem line drawing of the red Shiba Inu Nemo. Input image 1, the wolf constellation, is a reference exclusively for the sparseness, contour weight and elegant celestial line drawing medium. Input image 2 is Nemo's photograph and supplies appearance only. Depict a different shape from the wolf: broad front-facing Shiba Inu head only, with short rounded upright ears, clear tapered ear interior line, broad fluffy cheeks shaped by two elegant short fur notches, narrowed gentle almond eyes, delicately drawn broad short dog muzzle and a lightly curved smile. Finish in a slightly pointed ruff at the chin. Graceful and handsome animal anatomy with sparse engraved shapes, delicate intentional symmetry and finely tapered curves. Make this strictly a flat contour line drawing. One single color of thin warm champagne lines on a pure perfectly black canvas, like precise two-dimensional monoline vector paths, around 2 to 4 pixel-wide strokes at 1024 by 1024. More than 92 percent of the canvas is black, including all interiors of the ears, nose, eyes, cheeks and mouth. Simple single lines or very occasional paired lines only. Deliberate empty black areas between the contours so glowing stars can be composited over the face later. No fill color, no gradients inside the face, no texture, no shading, no 3D, no embossing, no golden metallic object, no facial realism or large filled detailed regions, no drop shadow, no halo, no stars, no dot, no chart lines, no lettering. Square, centered. Let the silhouette occupy about 82 percent of the width and height of the square. The result should resemble a polished thin-line astronomical icon on a flat black card, clean enough to use as linework beneath a bright constellation.

**坐姿和表情帧**

> Create one alpha-transparent 2 by 2 animation contact sheet with FOUR different fully redrawn in-between key poses of this SAME real red Shiba Inu Nemo. Use the first image as the exact character design and proportions in a painterly realistic storybook. The second supplies the real face likeness, teal-and-gold woven chest harness, squint, and cinnamon-cream fur. Grid: equal 2x2 square cells, clean generous transparent gutters, each animal fully contained in its own cell, no overlap, no crop, same frame scale and front paws and hips consistently PLANTED in the same position as the reference, same body silhouette seated facing viewer, but actually turn and redraw the skull and face at different angles. Top left: the same Nemo hears something from the right side of the page, closes mouth softly and turns nose to the page RIGHT, eyes clearly looking upward right, ears attentive. Top right: he lifts his nose higher and turns head further to page RIGHT, stretching his neck naturally, pursing his closed mouth as he sniffs a treat just above his nose, one visible eye. Bottom left: he tips his cheek toward RIGHT with eyes shut in a relaxed nuzzle, nose slightly up, mouth closed in a soft smile, ear gently folded back, cheek looks physically from a different angle than top left. Bottom right: front three-quarter face on the way back, mouth just open, a small tongue brushing the upper lip, happy eyes half open, relaxed slightly lower chin. Fine same warm apricot highlights and dusk lavender shadow, expressive accurate dog anatomy, real fur. Strong consistency across four key drawings. Only isolated dogs with harness separated on true alpha. No human, no props, no background, no text, no grid lines or borders, no shadow. Square overall sprite sheet.

**走路帧**

> A square alpha-transparent 2 by 2 sprite sheet of four successive frames of the SAME red Shiba Inu Nemo at a walking pace, inspired closely by the reference face, adult realistic red and cream coat, broad Shiba head, short legs, real teal woven chest harness with gold dashes, curved tightly curled tail, exact same scale, proportions, color and lighting in all four. Every frame is a full profile walking to the LEFT of the page and slightly toward the camera, long axis perfectly horizontal, ears and paws fully inside each equal cell, no overlap between cells, transparent gutters, all paws meet the same imagined horizontal floor between frames. Natural relaxed dog walking expression, soft tongue and dark friendly eyes, mature painterly photoreal storybook illustration and lavender dusk shadows matching reference. Top left: near foreleg reaching clearly forward, opposite hindleg reaching forward, other legs farther back. Top right: midpoint pose with near foreleg planted below chest, far foreleg bending to pass, hind legs closer together. Bottom left: alternate step with far foreleg reaching ahead and near hindleg stepping ahead, opposites back. Bottom right: other passing position with near foreleg lifted with bent wrist and far foreleg planted, hindquarters level. The differences must be clearly visible in paws, shoulders, knees, and tail angle; consistent anatomy. Isolated entire dog only, true transparent background, no scenery, no floor shadow, no text, no frames, no illustration of more than one dog per cell. 2x2 grid with equal cells.

**转身帧（内置 ImageGen）**

> Edit Nemo's transparent, near-front turning pose using the walking frame as the reference for his build. Match the walking dog's lean adult proportions with a narrower chest and shoulders, a tucked waist, slightly lighter cheek fur and defined legs. Keep the familiar squint, head tilt, small open smile, tawny coat and teal woven harness with gold stitches. Draw the front paws staggered and the curled tail mostly hidden behind the body. Use the same painterly fur and warm apricot dusk lighting. Center the full body on transparent alpha, with no ground, shadow, props or text.

**玩球和趴睡帧**

> A 2 by 2 square transparent contact sheet of four NEW poses for the same beloved eight-year-old red Shiba Inu Nemo. First reference supplies the subtle realistic storybook art style, identifiable face, body size and teal woven harness with small gold markings; second reference is the actual dog's likeness. Equal adjacent square cells separated by clear transparent gutters. Each dog fully in its cell from ear tips through all paws and curled tail, no contact between tiles, consistent character proportions and soft apricot sunset fur, lavender shade. Top left: playful bow, three-quarter facing viewer and the page LEFT, elbows down and forepaws extended toward the left, rump and curled tail raised, ears up and looking toward a ball offscreen, sweet excited expression. Top right: short low playful pounce forward LEFT from the bow, front paws both slightly lifted and reaching forward to catch, chest leaning forward and rear legs pushing, ecstatic open mouth, no airborne high jump. Bottom left: restful down pose with belly on the ground, both forelegs extended naturally, slightly three-quarter facing front-left, head upright and alert, tail tucked beside the hip, mouth softly closed. Bottom right: same low lying position and body placement as bottom left, relaxed chin actually touching the forepaws, eyes fully closed in an afternoon nap, pronounced relaxed shoulders and curled tail. All four must be clearly different drawings with realistic anatomy, not transformations of the source. No ball or hands or other props, no shadows outside the silhouettes, no background, lettering, grid lines or borders. True alpha transparency.

**无袖虚拟手帧**

> A true alpha-transparent 2×2 sprite sheet for a warm realistic illustrated website. FOUR isolated individual poses of the same small friendly bare human RIGHT HAND, fingertips pointing left or diagonally down-left and wrist always on the right. IMPORTANT only the hand from fingertips to immediately behind the wrist joint, no arm/forearm, no sleeves, no clothing, no fabric, no cuffs, no jewelry, no nail polish. Let the very short wrist end in a slight soft fade into true transparency, no severed or visible cross-section. Four equal square cells in one square image, wide empty transparent gutters, hands centered so none touch edges or each other. Top left an open relaxed hand entering from the upper right, dorsal side, fingers almost extended down-left, four natural fingers and thumb. Top right a hand turning inward to gently cup and caress the forehead and cheek of a small dog, lateral view with fingertips curled down-left, visibly different angle and finger silhouette, thumb relaxed. Bottom left a side view of thumb and index finger gently pinching ONE very small golden brown piece of dry dog kibble clearly visible between the fingertips, other fingers relaxed and folded. Bottom right an empty hand with the same pinch opening into a relaxed palm and no kibble. Mature painterly-realistic storybook illustration with warm apricot highlight and muted lavender dusk shadows, realistic clean anatomy, fine subtle skin texture. Exactly four cutouts only, no animal, no background, no checkered pattern, no shadow outside the hand, no extra objects, no words. Blank areas MUST be true transparency (RGBA alpha zero).

</details>
