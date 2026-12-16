import * as T from "./three.js";
const host = document.querySelector("#astro"),
  motion = matchMedia("(prefers-reduced-motion: reduce)");
const renderer = new T.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 100);
camera.position.z = 12;
const root = new T.Group(),
  head = new T.Group();
scene.add(root);
root.add(head);
const mat = (color, shine = 30) =>
  new T.MeshPhongMaterial({ color, shininess: shine, specular: 0x555566 });
const shell = mat(0xfaf5ff),
  purple = mat(0x8252ea),
  rim = mat(0x42348e),
  glass = mat(0x161034, 70),
  cyan = new T.MeshBasicMaterial({ color: 0x84faff }),
  pink = new T.MeshBasicMaterial({ color: 0xff96cd });
function ball(group, m, x, y, z, a, b = a, c = b) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), m);
  mesh.position.set(x, y, z);
  mesh.scale.set(a, b, c);
  group.add(mesh);
  return mesh;
}
function line(group, m, pts, r) {
  const mesh = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
      32,
      r,
      12,
      false,
    ),
    m,
  );
  group.add(mesh);
}
head.position.y = 0.48;
ball(head, shell, 0, 0, 0, 1.52, 1.28, 1.2);
ball(head, rim, 0, -0.08, 0.48, 1.39, 1.075, 0.85);
ball(head, glass, 0, -0.08, 0.55, 1.33, 1.02, 0.86);
const eyes = [];
for (const i of [-1, 1]) {
  const eye = ball(head, cyan, i * 0.49, -0.05, 1.34, 0.104, 0.229, 0.056);
  eye.rotation.y = i * 0.26;
  eyes.push(eye);
  ball(head, pink, i * 0.78, -0.32, 1.19, 0.13, 0.048, 0.048).rotation.y =
    i * 0.46;
  ball(head, rim, i * 1.41, 0, 0, 0.26, 0.56, 0.59);
  ball(head, purple, i * 1.56, 0, 0, 0.28, 0.49, 0.5);
  ball(head, shell, i * 1.71, 0, 0, 0.15, 0.32, 0.32);
  ball(head, purple, i * 1.82, 0, 0, 0.055, 0.15, 0.15);
  ball(root, shell, i * 0.48, -1.62, 0.26, 0.327, 0.48, 0.39).rotation.z =
    i * 0.36;
  ball(root, purple, i * 0.54, -1.78, 0.5, 0.26, 0.29, 0.2);
}
line(
  head,
  cyan,
  [
    [-0.18, -0.29, 1.39],
    [0, -0.385, 1.39],
    [0.18, -0.29, 1.39],
  ],
  0.037,
);
line(
  head,
  purple,
  [
    [-1.49, 0.12, 0],
    [-1.26, 0.9, 0],
    [-0.65, 1.32, 0],
    [0, 1.4, 0],
    [0.65, 1.32, 0],
    [1.26, 0.9, 0],
    [1.49, 0.12, 0],
  ],
  0.097,
);
line(
  head,
  rim,
  [
    [0.68, 1.13, 0],
    [0.84, 1.46, 0],
    [1.05, 1.66, 0],
  ],
  0.049,
);
ball(head, mat(0xff529e), 1.05, 1.66, 0, 0.198);
ball(root, shell, 0, -0.99, 0, 0.817, 0.76, 0.666);
ball(root, rim, 0, -0.99, 0.57, 0.45, 0.29, 0.124);
for (let i = -1; i <= 1; i++)
  ball(
    root,
    cyan,
    0.177 * i,
    -0.98,
    0.695,
    0.05,
    i === 0 ? 0.146 : 0.077,
    0.04,
  );
ball(root, shell, -1.09, -1.04, 0, 0.285, 0.526, 0.32).rotation.z = -0.52;
const hand = ball(root, shell, 1.41, -0.66, 0.35, 0.29, 0.54, 0.32);
hand.rotation.z = -0.82;
ball(root, purple, 1.1, -0.93, 0.27, 0.25, 0.16, 0.265).rotation.z = -0.82;
root.rotation.z = 0.19;
const light = (x, y, z, c, intensity) => {
  let l = new T.DirectionalLight(c, intensity);
  l.position.set(x, y, z);
  scene.add(l);
};
light(-4, 7, 3, 0xffeeee, 2.4);
light(3, 0, -3, 0x6bbaff, 4);
light(-3, -4, -1, 0xff81e5, 2.5);
scene.add(new T.HemisphereLight(0xffeeff, 0xa18cff, 1.26));
let x = 0.2,
  y = 0.08,
  frame = 0,
  last = -100,
  spin = -1e4;
function draw(t) {
  frame = 0;
  if (!host.offsetWidth) return;
  if (!motion.matches) frame = requestAnimationFrame(draw);
  if (t - last < 32) return;
  last = t;
  const u = motion.matches ? 0 : t / 1000;
  root.position.y = Math.sin(u * 1.8) * 0.127;
  root.rotation.y =
    0.23 +
    Math.sin(u) * 0.09 +
    (!motion.matches
      ? Math.PI * 2 * (1 - (1 - Math.min(1, (t - spin) / 950)) ** 3)
      : 0);
  head.rotation.y += (x - head.rotation.y) * 0.1;
  head.rotation.x += (y - head.rotation.x) * 0.1;
  hand.rotation.z = -0.79 + Math.sin(4 * u) * 0.18;
  eyes.forEach((e) => (e.scale.y = u % 4 > 3.86 ? 0.026 : 0.225));
  renderer.render(scene, camera);
}
function resize() {
  cancelAnimationFrame(frame);
  if (!host.offsetWidth) return;
  const size = Math.min(1100, host.offsetWidth * devicePixelRatio);
  renderer.setSize(size, size, false);
  last = -100;
  frame = requestAnimationFrame(draw);
}
host.append(renderer.domElement);
document.addEventListener("pointermove", (ev) => {
  if (!motion.matches) {
    x = (ev.clientX / innerWidth - 0.4) * 0.69;
    y = (ev.clientY / innerHeight - 0.5) * 0.49;
  }
});
host.onclick = () => (spin = performance.now());
new ResizeObserver(resize).observe(host);
motion.onchange = resize;
resize();
