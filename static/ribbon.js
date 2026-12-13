(() => {
  "use strict";

  const canvas = document.getElementById("ribbon");
  const context = canvas.getContext("2d");
  if (!context || !window.ResizeObserver) {
    canvas.classList.add("fallback");
    canvas.removeAttribute("tabindex");
    return;
  }

  const add = (left, right, scale = 1) => left.map((value, index) => value + scale * right[index]);
  const delta = (end, start) => add(end, start, -1);
  const unit = vector => vector.map(value => value / Math.hypot(...vector));
  const dot = (left, right) => left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
  const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const strips = [];

  function ribbon(steps, sample) {
    const points = Array.from({ length: steps + 1 }, (_, index) => sample(index / steps));
    for (let index = 1; index <= steps; index++) {
      const [start, left] = points[index - 1];
      const [end, right] = points[index];
      const normal = left && unit(cross(delta(end, start), add(left, right)));
      const corners = left
        ? [add(start, left), add(end, right), delta(end, right), delta(start, left)]
        : [start, end];
      strips.push({ corners, normal, center: add(start, delta(end, start), 0.5) });
    }
    return [points[0][0], points[steps][0]];
  }

  function coil(start, end, turns, radius, phase) {
    const span = delta(end, start);
    const axis = unit(span);
    const side = unit(cross(axis, [0, 0, 1]));
    const depth = cross(side, axis);
    const width = Math.hypot(...span) / turns * 0.29;
    return ribbon(Math.ceil(turns * 56), fraction => {
      const angle = fraction * turns * 2 * Math.PI + phase;
      const radial = add(side.map(value => value * Math.cos(angle)), depth, Math.sin(angle));
      const bend = Math.sin(fraction * Math.PI);
      const midline = add(add(add(start, span, fraction), side, radius * bend * 0.45), depth, bend * 24);
      const center = add(midline, radial, radius * (1 + 0.12 * Math.sin(angle * 0.4)));
      const taper = Math.min(1, fraction * 16, (1 - fraction) * 16);
      const edge = add(axis, radial, 0.13).map(value => value * (1.5 + width * taper));
      return [center, edge];
    });
  }

  function strand(start, end, bend, twist) {
    const span = delta(end, start);
    const side = unit(cross(span, [0, 0, 1]));
    const depth = cross(side, unit(span));
    return ribbon(80, fraction => {
      const center = add(add(start, span, fraction), bend, Math.sin(Math.PI * fraction));
      const angle = fraction * 2.1 + twist;
      const width = fraction < 0.85 ? 11 : (1 - fraction) * 126;
      return [center, add(side.map(value => value * width * Math.cos(angle)), depth, width * Math.sin(angle))];
    });
  }

  function loop(start, first, second, end) {
    ribbon(48, fraction => {
      const rest = 1 - fraction;
      return [start.map((value, index) => value * rest ** 3 + first[index] * 3 * rest ** 2 * fraction
        + second[index] * 3 * rest * fraction ** 2 + end[index] * fraction ** 3)];
    });
  }

  const upper = coil([-108, -55, -52], [105, -103, 19], 4.6, 24, 0.8);
  const left = coil([-196, 78, 5], [-147, -32, 65], 3.3, 24, 2.6);
  const lower = coil([-141, 85, 74], [22, 114, 6], 3.9, 21, 0);
  const right = coil([83, 63, 50], [189, -30, -15], 3.5, 22, 0.9);
  const tip = coil([153, -116, 22], [204, -135, -2], 1.6, 14, 3);
  const back = coil([-116, 16, -73], [22, 58, -81], 3.4, 20, 1.9);
  const first = strand([-119, 56, 12], [120, -81, 24], [-9, -16, 13], -1.68);
  const middle = strand([158, -74, 51], [-90, 75, 42], [-2, 5, 16], -1.98);
  const last = strand([-65, 78, -8], [121, -23, 39], [16, 12, 44], -1.5);
  loop(upper[1], [158, -134, 12], [99, -86, 38], tip[0]);
  loop(tip[1], [250, -159, -26], [234, -37, -68], middle[0]);
  loop(middle[1], [-147, 108, 19], [-51, -1, 97], upper[0]);
  loop(first[1], [188, -127, -87], [26, -76, -109], back[1]);
  loop(back[0], [-72, -165, -54], [-173, -136, -13], left[1]);
  loop(left[0], [-292, 142, 30], [-117, 132, -49], first[0]);
  loop(last[1], [194, -8, 70], [265, -96, 10], right[1]);
  loop(right[0], [39, 50, 51], [91, 138, 21], lower[1]);
  loop(lower[0], [-214, 148, -9], [-71, 194, -43], last[0]);

  const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  let basis = identity;
  let frame;

  function draw() {
    frame = null;
    const { width, height } = canvas;
    const faces = strips.map(({ corners, center, normal }) => ({
      corners, normal, depth: dot(center, basis[2]),
    })).sort((left, right) => left.depth - right.depth);
    let extent = 152;
    for (const face of faces) {
      for (const point of face.corners) extent = Math.max(extent, Math.abs(dot(point, basis[1])));
    }
    const scale = Math.min(width / 500, height / (extent * 2 + 12));
    context.setTransform(scale, 0, 0, scale, width / 2, height / 2);
    context.clearRect(-width / scale, -height / scale, width * 2 / scale, height * 2 / scale);
    context.lineJoin = context.lineCap = "round";
    const light = add(add(basis[2], basis[1], -0.76), basis[0], -0.42);
    for (const { corners, depth, normal } of faces) {
      const points = corners.map(point => [dot(point, basis[0]), dot(point, basis[1])]);
      context.beginPath();
      for (const point of points) context.lineTo(...point);
      if (!normal) {
        context.strokeStyle = `hsl(222 62% ${52 + depth * 0.09}%)`;
        context.lineWidth = 3.8;
        context.stroke();
        continue;
      }
      const facing = Math.sign(dot(normal, basis[2]));
      const shine = Math.max(0, dot(normal, light) * facing) / 1.32;
      const tone = 30 + 56 * shine ** 1.6 + depth * 0.06;
      context.closePath();
      context.strokeStyle = context.fillStyle = `hsl(${226 - shine * 7} 82% ${tone}%)`;
      context.lineWidth = 1;
      context.fill();
      context.stroke();
      context.beginPath();
      context.moveTo(...points[0]);
      context.lineTo(...points[1]);
      context.moveTo(...points[2]);
      context.lineTo(...points[3]);
      context.strokeStyle = "#16378ec0";
      context.lineWidth = 0.9;
      context.stroke();
    }
  }

  function refresh() {
    canvas.parentElement.classList.toggle("rotated", basis !== identity);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function rotate(horizontal, vertical) {
    const spin = (firstAxis, secondAxis, angle) => {
      const first = basis[firstAxis];
      const second = basis[secondAxis];
      basis[firstAxis] = first.map((value, index) => value * Math.cos(angle) + second[index] * Math.sin(angle));
      basis[secondAxis] = second.map((value, index) => value * Math.cos(angle) - first[index] * Math.sin(angle));
    };
    basis = [...basis];
    spin(0, 2, horizontal);
    spin(1, 2, vertical);
    refresh();
  }

  function reset() {
    basis = identity;
    refresh();
  }

  let pointer;
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointer) return;
    pointer = event;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer?.pointerId) return;
    const sensitivity = Math.PI / canvas.clientWidth;
    rotate((event.clientX - pointer.clientX) * sensitivity, (event.clientY - pointer.clientY) * sensitivity);
    pointer = event;
  });
  canvas.addEventListener("lostpointercapture", () => { pointer = null; });
  canvas.addEventListener("dblclick", reset);
  canvas.addEventListener("keydown", event => {
    const steps = { ArrowUp: [0, -0.2], ArrowDown: [0, 0.2], ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0] };
    if (event.key === "Home") reset();
    else if (Object.hasOwn(steps, event.key)) rotate(...steps[event.key]);
    else return;
    event.preventDefault();
  });
  const recenter = document.getElementById("recenter");
  recenter.addEventListener("click", reset);
  recenter.addEventListener("pointerup", event => {
    if (event.pointerType === "touch") reset();
  });
  new ResizeObserver(() => {
    const resolution = Math.min(2, window.devicePixelRatio);
    canvas.width = Math.round(canvas.clientWidth * resolution);
    canvas.height = Math.round(canvas.clientHeight * resolution);
    draw();
    canvas.classList.add("ready");
    document.querySelector(".rotation").hidden = false;
  }).observe(canvas);
})();
