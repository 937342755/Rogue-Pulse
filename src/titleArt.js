import { titleArt } from './data/titleArt.js';

const embedded = typeof __TITLE_PNG__ === 'undefined' ? null : __TITLE_PNG__;
// 网页与单文件离线版均可加 ?titleArt=legacy 单独回滚首页形象。
const legacy = typeof location !== 'undefined'
  && new URLSearchParams(location.search).get('titleArt') === 'legacy';
let portrait;

export function drawTitleArt(ctx, bob) {
  if (!titleArt.enabled || legacy) return false;
  if (!portrait) {
    portrait = new Image(titleArt.width, titleArt.height);
    portrait.onerror = () => console.warn('首页形象加载失败，已使用原像素形象');
    portrait.src = embedded ?? titleArt.source;
  }
  if (!portrait.complete || !portrait.naturalWidth) return false;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(portrait, titleArt.position.x - titleArt.anchor.x,
    titleArt.position.y - titleArt.anchor.y + bob, titleArt.width, titleArt.height);
  return true;
}
