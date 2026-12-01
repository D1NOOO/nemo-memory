'use strict';

const NEMO_PET_CLIP = {
  width: 940,
  height: 940 * 510 / 672,
  floorOffset: 35,
  // Seconds and forehead coordinates in the 672 × 510 source before mirroring.
  forehead: [
    [0, 151, 300], [1.25, 151, 300], [1.625, 151, 298], [1.875, 156, 285],
    [2.125, 166, 249], [2.375, 170, 198], [2.625, 169, 140], [2.875, 168, 100],
    [3.125, 194, 66], [3.375, 206, 60], [3.625, 205, 64], [3.875, 194, 69],
    [4.125, 182, 96], [4.375, 181, 145], [4.625, 170, 214], [5, 151, 300],
  ],
};

function loadNemoVideo(video, source) {
  let pending;
  let supportsAlpha;

  function prepare() {
    if (supportsAlpha !== undefined) return Promise.resolve(supportsAlpha);
    if (!video.canPlayType('video/webm; codecs="vp9"')) return Promise.resolve(false);
    pending ??= new Promise((resolve) => {
      const timeout = setTimeout(() => complete(false), 2600);
      function complete(ready) {
        clearTimeout(timeout);
        video.removeEventListener('loadeddata', verify);
        video.removeEventListener('error', failed);
        resolve(ready);
      }
      function verify() {
        try {
          const sample = document.createElement('canvas');
          sample.width = sample.height = 1;
          const context = sample.getContext('2d');
          // A decoder can recognize VP9 and still omit the alpha plane.
          context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
          supportsAlpha = context.getImageData(0, 0, 1, 1).data[3] <= 5;
        } catch {
          supportsAlpha = false;
        }
        complete(supportsAlpha);
      }
      function failed() { complete(false); }
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        verify();
      } else {
        video.addEventListener('loadeddata', verify);
        video.addEventListener('error', failed);
        if (!video.getAttribute('src') || video.error) {
          video.preload = 'auto';
          video.src = source;
          video.load();
        }
      }
    }).finally(() => { pending = undefined; });
    return pending;
  }

  return prepare;
}
