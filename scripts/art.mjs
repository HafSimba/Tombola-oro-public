import { writeFileSync } from "node:fs";
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const grad = (id, colors, rad = false, attr = "") => {
  let tag = rad ? "radialGradient" : "linearGradient";
  return `<${tag} id="${id}" ${attr}>${colors
    .split(" ")
    .map(
      (c, i, a) => `<stop offset="${i / (a.length - 1)}" stop-color="#${c}"/>`,
    )
    .join("")}</${tag}>`;
};
const c = (r, fill, y = 0, attr = "") =>
  `<circle cy="${y}" r="${r}" fill="${fill.startsWith("#") ? fill : "url(#" + fill + ")"}" ${attr}/>`;
const defs = `<defs>
${grad("gold", "743000 e7a137 fff5a9 b96812 f4b748 fff9be f8ab27 853506 ffd362", false, 'x2=".83" y2=".6"')}
${grad("shade", "562005 b46c10 faab21 73320b d29530 6f2803")}
${grad("edge", "fffac0 d88c2e 5e1b06", false, 'x2="0" y2="1"')}
${grad("wood", "150e0b b74109 451709 823011 35120a 8a280e 4b1009")}
${grad("lamp", "ffffff fffbb7 ffcc41 aa4900", true)}
${grad("inside", "0a201f 043d36 0a2922 000f0c", true)}
${grad("ivory", "ffffff fff5ce f9db99 e8ad57 8c390e", true, 'cx=".34" cy=".2" r=".8"')}
${grad("red", "ffae80 ff4529 c91812 850509 3d0504", true, 'cx=".28" cy=".24" r=".77"')}
${grad("green", "82ffe0 0b9a7f 00644d 01382c 001913", true, 'cx=".28" cy=".2" r=".78"')}
${grad("yellow", "fff6a4 ffd049 f29004 cb5303 7f2803", true, 'cx=".23" cy=".23" r=".83"')}
<radialGradient id="shadow"><stop stop-opacity=".94"/><stop offset="1" stop-opacity="0"/></radialGradient>
<radialGradient id="glow"><stop stop-color="#fff"/><stop offset=".25" stop-color="#ffffac" stop-opacity=".5"/><stop offset="1" stop-color="#ffac17" stop-opacity="0"/></radialGradient>
<g id="spark">${c(35, "glow")}<path fill="#fffad5" d="M0 -43Q3 -2 32 0Q3 2 0 43Q-3 2 -32 0Q-3 -2 0 -43"/></g>
</defs>`;
const nums = [
  90, 17, 3, 44, 52, 16, 31, 9, 65, 21, 6, 81, 39, 2, 70, 23, 11, 45, 19, 57,
  15, 67, 13, 56, 28, 8, 43, 5, 50, 12, 24, 1, 69, 32, 14, 33,
];
const wheel = `${c(276, "shade", 17)}${c(277, "wood", 9)}${c(277, "gold")}${c(270, "edge")}${c(266, "wood")}${c(246, "gold")}${c(240, "#3f1809")}
${repeat(48, (i) => `<g transform="rotate(${i * 7.5}) translate(0 -256)">${c(8, "shade")}${c(6, "lamp")}${c(16, "glow")}</g>`)}
${repeat(36, (i) => `<g transform="rotate(${i * 10})"><path d="M-20.8 -237 A238 238 0 0 1 20.8 -237 L14.5 -168 H-14.5Z" fill="${i % 2 ? "#191c1b" : "#ba1911"}" stroke="#f8c56d" stroke-width="1.25"/><text y="-204" text-anchor="middle" fill="#fff6d8" font-family="Georgia,serif" font-size="24" font-weight="bold">${nums[i]}</text><path d="M-16 -195H16L14 -169H-14Z" fill="#000" opacity=".34"/></g>`)}
${c(171, "gold")}${c(162, "shade")}${c(158, "inside")}${c(137, "gold")}${c(135, "inside")}${c(97, "wood")}${c(89, "gold")}${c(82, "inside")}${c(69, "gold")}${c(66, "#63190b")}${c(61, "red")}`;
const ball = (
  x,
  y,
  n,
  col,
  s,
  rot,
) => `<ellipse cx="${x + 4}" cy="${y + s * 0.91}" rx="${s * 1.35}" ry="${s * 0.36}" fill="url(#shadow)"/><g transform="translate(${x} ${y}) rotate(${rot}) scale(${s / 100})">
${c(101, "edge")}${c(100, col)}${c(76, "shade", 1)}${c(74, "gold")}${c(70, "ivory")}${c(62, "#fff3d4", 0, 'stroke="#b48949" stroke-width="1.6"')}
<text y="32" fill="#35140e" font-size="${n > 9 ? 88 : 98}" font-weight="900" font-family="Georgia,serif" text-anchor="middle" letter-spacing="-3">${n}</text>
<ellipse cx="-18" cy="-85" rx="38" ry="7" transform="rotate(-16)" fill="white" opacity=".58"/></g>`;
const chip = (
  x,
  y,
  s,
  ang,
  col,
) => `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${s} ${s * 0.48})">
${c(57, "shade", 13)}${c(57, col, 7)}${c(57, col, 0, 'stroke="#ffcf71" stroke-width="2"')}${c(49, col, 0, 'stroke="#ffedbd" stroke-width="13" stroke-dasharray="17 21.48"')}${c(40, "gold")}${c(37, col)}${c(32, "gold")}${c(30, col)}
<path d="M0 -24L7 -7 25 -7 10 5 15 22 0 12 -15 22 -10 5 -25 -7 -7 -7Z" fill="#ffe59e"/></g>`;
const hero = `<ellipse cx="400" cy="454" rx="407" ry="125" fill="url(#shadow)"/><g transform="translate(400 265) scale(1.09 .87) rotate(-8)">${wheel}</g>
${chip(91, 204, 0.79, -47, "green")}${chip(684, 103, 0.71, 39, "red")}${chip(205, 73, 0.49, 20, "yellow")}
${repeat(7, (i) => chip(666, 444 - i * 14, 1.14, 0, "red"))}${repeat(4, (i) => chip(144, 465 - i * 14, 1.1, 0, "green"))}
${ball(257, 369, 7, "green", 104, -21)}${ball(548, 362, 42, "yellow", 112, 17)}${ball(397, 418, 90, "red", 127, -6)}
${chip(580, 492, 1, 14, "green")}${chip(208, 515, 0.83, -8, "red")}
${[
  [100, 337, 1],
  [224, 259, 0.6],
  [572, 80, 1],
  [362, 317, 0.56],
  [645, 478, 0.8],
  [716, 263, 0.48],
  [306, 53, 1.12],
  [487, 488, 0.72],
  [50, 420, 0.37],
  [497, 207, 0.5],
  [242, 430, 0.64],
]
  .map(
    ([x, y, s]) =>
      `<use href="#spark" transform="translate(${x} ${y}) scale(${s})"/>`,
  )
  .join("")}`;
const svg = (v, s) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v}">${defs}${s}</svg>`;
writeFileSync("public/tavolo.svg", svg("0 0 800 570", hero));
writeFileSync(
  "public/ruota.svg",
  svg(
    "-300 -300 600 600",
    wheel.replace(/<text [^>]+>.*?<\/text>/g, "").replace(
      /<g transform="rotate\(0\)"><path d="M-20.8[^]*?(?=<circle cy="0" r="171")/,
      repeat(
        90,
        (i) =>
          `<g transform="rotate(${i * 4})"><path d="M-8.3 -237H8.3L6 -168H-6Z" fill="${i % 2 ? "#191c1b" : "#ba1911"}" stroke="#f8c56d" stroke-width=".8"/><circle cy="-220" r="3" fill="#ffda87"/></g>`,
      ),
    ),
  ),
);
