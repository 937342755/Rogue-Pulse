import { titleArt } from './config.js';

const embedded = typeof __TITLE_PNG__ === 'undefined' ? null : __TITLE_PNG__;
// 网页与单文件离线版均可加 ?titleArt=legacy 单独回滚首页形象。
const legacy = typeof location !== 'undefined'
  && new URLSearchParams(location.search).get('titleArt') === 'legacy';
// 模块初始化时就请求立绘。等待期间只画城市，避免旧角色闪现。
let status = titleArt.enabled && !legacy ? 'loading' : 'legacy';
let portrait;
if (status === 'loading' && typeof Image !== 'undefined') {
  portrait = new Image(titleArt.width, titleArt.height);
  portrait.fetchPriority = 'high';
  portrait.onload = () => { status = 'ready'; };
  portrait.onerror = () => {
    status = 'legacy';
    console.warn('首页形象加载失败，已使用原像素形象');
  };
  portrait.src = embedded ?? titleArt.source;
}

export const portraitReady = new Promise(resolve => {
  if (!portrait || portrait.complete) return resolve();
  portrait.addEventListener('load', resolve, { once: true });
  portrait.addEventListener('error', resolve, { once: true });
});

export function drawTitleArt(ctx, bob) {
  if (status === 'ready') {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(portrait, titleArt.position.x - titleArt.anchor.x,
      titleArt.position.y - titleArt.anchor.y + bob, titleArt.width, titleArt.height);
  }
  return status;
}
