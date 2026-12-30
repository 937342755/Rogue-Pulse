// 32 格像素徽记。轮廓和颜色区分路线，外框颜色单独表示稀有度。
const marks = {
  集火: {
    color: '#54f6ff',
    paths: `
      <path fill="#13285e" d="M10 3h12v2h4v4h3v14h-3v4h-4v2H10v-2H6v-4H3V9h3V5h4z"/>
      <path fill="#278cff" fill-rule="evenodd" d="M10 3h12v2h4v3h2v4h2v8h-2v4h-2v3h-4v2H10v-2H6v-3H4v-4H2v-8h2V8h2V5h4zM11 7v2H8v4H6v6h2v4h3v2h10v-2h3v-4h2v-6h-2V9h-3V7z"/>
      <path fill="currentColor" d="M5 3h6v2H7v3H5v4H3V5h2zM21 3h6v2h2v7h-2V8h-2V5h-4zM3 20h2v4h2v3h4v2H5v-2H3zM27 20h2v7h-2v2h-6v-2h4v-3h2zM14 0h4v10h-4zM14 22h4v10h-4zM0 14h10v4H0zM22 14h10v4H22z"/>
      <path fill="#fff" d="M15 1h2v7h-2zM1 15h7v2H1zM24 15h7v2h-7zM15 24h2v7h-2zM14 10h4v2h2v2h2v4h-2v2h-2v2h-4v-2h-2v-2h-2v-4h2v-2h2z"/>
      <path fill="#00cdea" d="M14 13h4v2h1v3h-2v1h-3v-2h-1v-3h1z"/>`
  },
  诱爆: {
    color: '#ff69b8',
    paths: `
      <path fill="#ec397e" d="M1 11l8 3L5 3l11 8L26 2l-3 12 8-3-5 9 5 6-10-1-5 6-5-6-10 1 5-6z"/>
      <path fill="#ffce62" d="M0 5h2v2h2v2H2V7H0zM28 3h2v5h-2zM26 5h6v1h-6zM0 17h4v2H0zM28 17h4v2h-4zM5 28h3v2H5zM24 28h3v2h-3z"/>
      <path fill="#601552" d="M7 2h5v2h2v6h4V4h2V2h5v9h-2v2h3v3h2v8h-3v3h-5v2h-8v-2H7v-3H4v-8h2v-3h3v-2H7z"/>
      <path fill="currentColor" d="M8 3h4v2h1v7h6V5h1V3h4v7h-2v4h2v2h2v7h-3v2H9v-2H6v-7h2v-2h2v-4H8z"/>
      <path fill="#ffd9ec" d="M9 4h2v4H9zM21 4h2v4h-2zM11 12h10v2h3v2h2v3H6v-3h2v-2h3zM12 24h8v2h-8z"/>
      <path fill="#431746" d="M9 16h2v1h2v3h-3v-2H9zM21 16h2v2h-1v2h-3v-3h2zM15 20h2v2h-2z"/>
      <path fill="#fff" d="M13 12h6v2h-6zM8 14h3v2H8z"/>`
  },
  过载: {
    color: '#ffcb46',
    paths: `
      <path fill="#7e2c5a" d="M3 9h3V6h4V3h13v3h4v3h3v14h-3v3h-4v3H9v-3H5v-3H2V9z"/>
      <path fill="#ff791d" d="M1 11h3V7h3V4h6v3H9v3H6v12h3v3h2v3H7v-3H4v-4H1zM26 8h3v4h2v9h-3v4h-3v3h-7v-3h5v-3h2V11h-2V8z"/>
      <path fill="currentColor" d="M3 12h2V8h3V6h4v2H9v3H6v7H3zM25 15h4v5h-2v4h-3v2h-4v-2h3v-3h2zM15 1h11v2h-2v3h-2v3h-2v3h5v3h-2v2h-2v3h-3v3h-2v3h-3v3h-2v2H8v-4h2v-5h2v-4H7v-3h2v-3h2V8h2V4h2z"/>
      <path fill="#fffbe2" d="M16 3h6v2h-2v3h-2v3h-2v3h5v2h-2v2h-2v3h-2v2h-2v-3h1v-4h-4v-2h2v-3h2V7h2z"/>`
  }
};

export function routeIcon(route) {
  const mark = marks[route];
  if (!mark) return null;
  const icon = document.createElement('span');
  icon.className = 'talent-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.style.color = mark.color;
  icon.innerHTML = `<svg viewBox="0 0 32 32" shape-rendering="crispEdges">${mark.paths}</svg>`;
  return icon;
}
