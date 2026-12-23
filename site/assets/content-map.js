const groups = [
  { key: 'blog', position: [.23, .30], color: '#d0ef6c', title: '博客', unit: '篇' },
  { key: 'note', position: [.78, .36], color: '#76d8b2', title: '随想', unit: '篇' },
  { key: 'project', position: [.67, .80], color: '#afbcf6', title: '项目', unit: '个' },
];

const tau = 2 * Math.PI;
const steps = 40;
const sample = (pointAt) => Array.from({ length: steps + 1 }, (_, index) => pointAt(index / steps * tau));
const latitudes = [-.98, -.67, -.34, 0, .34, .67, .98].map((latitude) =>
  sample((angle) => [Math.cos(latitude) * Math.cos(angle), Math.sin(latitude), Math.cos(latitude) * Math.sin(angle)]),
);
const meridians = Array.from({ length: 12 }, (_, index) => {
  const longitude = index / 12 * tau;
  return sample((angle) => {
    const latitude = angle / 2 - Math.PI / 2;
    return [Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude)];
  });
});
const wireframe = [...latitudes, ...meridians];

export function renderContentMap(root, site) {
  const plane = root.querySelector('.map-plane');
  const canvas = plane.querySelector('canvas');
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const counts = { blog: 0, note: 0, project: site?.projects.length ?? 0 };
  for (const post of site?.posts ?? []) counts[post.type]++;
  const nodes = groups.map((group) => {
    const link = plane.querySelector('[data-node="' + group.key + '"]');
    const [x, y] = group.position;
    link.style.setProperty('--node-x', x * 100 + '%');
    link.style.setProperty('--node-y', y * 100 + '%');
    if (site) {
      link.querySelector('.map-count').textContent = counts[group.key];
      link.setAttribute('aria-label', group.title + '，' + counts[group.key] + ' ' + group.unit);
    }
    return { ...group, link };
  });
  if (!context) return;

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let active = '';
  let visible = true;
  let frame = 0;
  let phase = 0;
  let previousTime = 0;

  function draw(time) {
    frame = 0;
    if (!width || !height) return;
    if (!motion.matches && active === '' && previousTime) phase += Math.min(time - previousTime, 40) / 4800;
    previousTime = time;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    const x = width * .49;
    const y = height * .48;
    const radius = Math.min(width * .18, height * .275);
    const brightest = nodes.find((node) => node.key === active)?.color || '#c8ee65';

    const glow = context.createRadialGradient(x, y, radius * .25, x, y, radius * 2);
    glow.addColorStop(0, brightest + '22');
    glow.addColorStop(1, brightest + '00');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    for (const node of nodes) {
      const [nodeX, nodeY] = [width * node.position[0], height * node.position[1]];
      context.strokeStyle = node.color + (node.key === active ? 'd9' : '66');
      context.lineWidth = node.key === active ? 1.6 : 1;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (nodeX - x) * .58, nodeY);
      context.lineTo(nodeX, nodeY);
      context.stroke();
    }

    context.strokeStyle = brightest + '65';
    context.lineWidth = 1;
    context.beginPath();
    context.ellipse(x, y, radius * 1.72, radius * .64, -.37, 0, tau);
    context.stroke();
    context.strokeStyle = brightest + '3d';
    context.beginPath();
    context.ellipse(x, y, radius * 1.33, radius * 1.31, 0, 0, tau);
    context.stroke();

    const sine = Math.sin(.7 + phase);
    const cosine = Math.cos(.7 + phase);
    const project = ([px, py, pz]) => {
      const horizontal = px * cosine + pz * sine;
      const depth = pz * cosine - px * sine;
      const tilt = py * .952 - depth * .306;
      const z = py * .306 + depth * .952;
      const scale = radius * 3.7 / (3.7 - z);
      return [x + horizontal * scale, y + tilt * scale, z];
    };
    const paths = wireframe.map((line) => line.map(project));
    for (const front of [false, true]) {
      context.beginPath();
      for (const line of paths) {
        for (let index = 1; index < line.length; index++) {
          const [sx, sy, sz] = line[index - 1];
          const [ex, ey, ez] = line[index];
          if ((sz + ez >= 0) !== front) continue;
          context.moveTo(sx, sy);
          context.lineTo(ex, ey);
        }
      }
      context.strokeStyle = brightest + (front ? 'b5' : '34');
      context.lineWidth = front ? .78 : .65;
      context.stroke();
    }
    context.strokeStyle = brightest + 'bd';
    context.beginPath();
    context.arc(x, y, radius * 1.04, 0, tau);
    context.stroke();

    if (visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    if (frame) cancelAnimationFrame(frame);
    draw(performance.now());
  }

  function resize() {
    width = plane.clientWidth;
    height = plane.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    refresh();
  }

  for (const node of nodes) {
    const syncActive = () => {
      const hit = nodes.find(({ link }) => link.matches(':focus-visible, :hover'));
      active = hit?.key || '';
      root.dataset.nodeActive = active;
      refresh();
    };
    for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) node.link.addEventListener(event, syncActive);
  }
  new ResizeObserver(resize).observe(plane);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(root);
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  resize();
}
