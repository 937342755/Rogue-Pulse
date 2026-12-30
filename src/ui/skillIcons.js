// 24 格像素图。三个动作分别用三连发、飞出的兔耳帽和回转弹匣表示。
const sprites = {
  attack: `
    <path fill="#2987ec" d="M1 13h6v2H1zM4 17h9v1H4zM3 6h7v1H3z"/>
    <g id="burst-shell">
      <path fill="#1789c3" d="M7 9h10v1h3v1h2v2h-2v1h-3v1H7z"/>
      <path fill="#52edff" d="M7 9h10v1h3v1h2v1H7zM8 13h7v1H8z"/>
      <path fill="#f0ffff" d="M7 10h8v1H7zM17 10h2v1h-2z"/>
      <path fill="#164781" d="M9 9h1v6H9zM15 9h1v6h-1z"/>
    </g>
    <use href="#burst-shell" transform="translate(-1 -4) scale(.8)"/>
    <use href="#burst-shell" transform="translate(-1 9) scale(.8)"/>`,
  e: `
    <path fill="#ff619e" d="M2 14h6v1H2zM1 11h5v1H1zM4 18h7v1H4z"/>
    <path fill="#a23e81" d="M6 3h4v2h1v3h4V3h1V2h3v1h1v6h1v2h1v5h-3v3H7v-2H5v-6h1V9h2V7H7V5H6z"/>
    <path fill="#ff8ab7" d="M7 3h2v1h1v2h1v3h5V3h3v7h1v2h1v3H6v-4h1v-1h2V7H8V5H7z"/>
    <path fill="#ffe3ec" d="M8 4h1v2h1v2H9V6H8zM17 4h1v4h-1zM9 10h6v1H9zM7 11h2v1H7zM6 14h15v1H6z"/>
    <path fill="#ff528e" d="M7 15h15v2h-7v1H8z"/>
    <path fill="#622f6b" d="M11 12h2v2h-2zM17 12h2v2h-2z"/>
    <path fill="#ffdb87" d="M3 5h1v3H3zM2 6h3v1H2zM20 18h1v4h-1zM19 19h3v2h-3z"/>`,
  r: `
    <path fill="#ff9933" d="M2 13V8h1V6h2V4h3V3h7V1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1V6H8v1H6v2H5v4zM22 11v5h-1v2h-2v2h-3v1H9v2H8v-1H7v-1H6v-1H5v-1h1v-1h1v-1h1v-1h1v2h7v-1h2v-2h1v-4z"/>
    <path fill="#fff599" d="M3 8h1V6h2V5h2V4h8V3h1v1h1v1H8v1H6v1H5v2H4v3H3zM20 12h1v4h-1v2h-2v1h-2v1H8v1H7v-2h9v-1h2v-1h1v-2h1z"/>
    <path fill="#8299ff" d="M9 8h7v5h-1v3H8v-4h1z"/>
    <path fill="#404797" d="M10 9h5v4h-1v2H9v-3h1z"/>
    <path fill="#ffdf5c" d="M12 7h3l-2 4h2l-5 6 1-4H9z"/>
    <path fill="white" d="M12 8h2l-2 3h-1zM12 11h2l-2 2z"/>`
};

export function skillIcon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">${sprites[key]}</svg>`;
}
