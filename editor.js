const point = (x, y) => ({ x, y });
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const corners = (left, bottom, right, top) => [
  point(left, bottom), point(right, bottom), point(right, top), point(left, top),
];

function readPoints(values) {
  const points = [];
  for (let index = 0; index < values.length; index += 2) {
    points.push(point(values[index], values[index + 1]));
  }
  return points;
}

function rectangleFromPoints(...values) {
  const points = readPoints(values);
  const x = points.map((vertex) => vertex.x);
  const y = points.map((vertex) => vertex.y);
  const vertices = corners(Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y));
  const hasAllCorners = vertices.every((corner) => points.some(
    (vertex) => vertex.x === corner.x && vertex.y === corner.y,
  ));

  if (new Set(x).size !== 2 || new Set(y).size !== 2 || !hasAllCorners) {
    throw new Error('Enter the four distinct corners of a rectangle parallel to the axes.');
  }
  return { vertices };
}

function triangleFromPoints(...values) {
  const vertices = readPoints(values);
  const [a, b, c] = vertices;
  const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
  if (!area) throw new Error('Choose three points that are not on the same line.');
  return { vertices, area };
}

function heartFromBounds(left, bottom, right, top) {
  if (left >= right || bottom >= top) {
    throw new Error('The upper-right point must be above and to the right of the lower-left point.');
  }
  const width = right - left;
  const height = top - bottom;
  return { center: point(left + width / 2, bottom + height / 2), width, height };
}

const baseHeight = [
  ['Base', 6, true],
  ['Height', 4, true],
];
const vertexFields = [
  ['A · X', 0], ['A · Y', 0], ['B · X', 6], ['B · Y', 0],
  ['C · X', 6], ['C · Y', 4], ['D · X', 0], ['D · Y', 4],
];
const shapes = {
  rectangle: [
    ['Base and height', baseHeight, (width, height) => ({ vertices: corners(0, 0, width, height) })],
    ['Four vertices', vertexFields, rectangleFromPoints],
  ],
  circle: [
    ['Center and radius', [['Center X', 1], ['Center Y', 1], ['Radius', 3, true]],
      (x, y, radius) => ({ center: point(x, y), radius })],
    ['Diameter endpoints', [['A · X', -2], ['A · Y', 1], ['B · X', 4], ['B · Y', 1]],
      (x1, y1, x2, y2) => {
        const radius = distance(point(x1, y1), point(x2, y2)) / 2;
        if (!radius) throw new Error('Choose two different endpoints for the diameter.');
        return { center: point((x1 + x2) / 2, (y1 + y2) / 2), radius };
      }],
  ],
  triangle: [
    ['Base and height (right triangle)', baseHeight,
      (width, height) => triangleFromPoints(0, 0, width, 0, 0, height)],
    ['Three vertices', [...vertexFields.slice(0, 4), ['C · X', 2], ['C · Y', 4]], triangleFromPoints],
  ],
  heart: [
    ['Center, width and height', [['Center X', 0], ['Center Y', 0], ['Width', 6, true], ['Height', 6, true]],
      (x, y, width, height) => ({ center: point(x, y), width, height })],
    ['Bounding corners', [['Lower-left X', -3], ['Lower-left Y', -3], ['Upper-right X', 3], ['Upper-right Y', 3]],
      heartFromBounds],
  ],
};

const kind = document.body.dataset.shape;
const methods = shapes[kind];
const method = document.querySelector('#method');
const parameters = document.querySelector('#parameters');
const createForm = document.querySelector('#create-shape');
const moveForm = document.querySelector('#move-shape');
const creationStatus = document.querySelector('#creation-status');
const movementStatus = document.querySelector('#movement-status');
const transformForm = document.querySelector('#transform-shape');
const transformStatus = document.querySelector('#transform-status');
const snap = document.querySelector('#snap');
const showOriginal = document.querySelector('#show-original');
const plot = document.querySelector('#plot');
const measurements = document.querySelector('#measurements');
const coordinates = document.querySelector('#coordinates');
const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 7 });
let geometry;
let offset = point(0, 0);
let factor = 1;
let rotation = 0;
let view;
let drag;

function formatPoint({ x, y }) {
  return `(${number.format(x)}, ${number.format(y)})`;
}

function svg(tag, attributes, content = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.textContent = content;
  plot.append(element);
}

function geometryCenter() {
  if (geometry.center) return geometry.center;
  const vertices = geometry.vertices;
  return point(
    vertices.reduce((sum, vertex) => sum + vertex.x, 0) / vertices.length,
    vertices.reduce((sum, vertex) => sum + vertex.y, 0) / vertices.length,
  );
}

function currentGeometry() {
  const vertices = geometry.vertices;
  const center = geometryCenter();
  const movedCenter = point(center.x + offset.x, center.y + offset.y);
  if (!vertices) {
    return geometry.radius === undefined
      ? { center: movedCenter, width: geometry.width * factor, height: geometry.height * factor }
      : { center: movedCenter, radius: geometry.radius * factor };
  }
  const radians = rotation * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { vertices: vertices.map((vertex) => {
    const dx = (vertex.x - center.x) * factor;
    const dy = (vertex.y - center.y) * factor;
    return point(movedCenter.x + dx * cos - dy * sin, movedCenter.y + dx * sin + dy * cos);
  }) };
}

function boundsOf(shape) {
  if (shape.vertices) return shape.vertices;
  const halfWidth = shape.radius ?? shape.width / 2;
  const halfHeight = shape.radius ?? shape.height / 2;
  const { x, y } = shape.center;
  return corners(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight);
}

function makeView(bounds) {
  const left = Math.min(0, ...bounds.map(({ x }) => x));
  const right = Math.max(0, ...bounds.map(({ x }) => x));
  const bottom = Math.min(0, ...bounds.map(({ y }) => y));
  const top = Math.max(0, ...bounds.map(({ y }) => y));
  const scale = Math.min(540 / Math.max(8, right - left), 340 / Math.max(6, top - bottom));
  const x = (value) => 320 + (value - (left + right) / 2) * scale;
  const y = (value) => 220 - (value - (bottom + top) / 2) * scale;
  const targetStep = 50 / scale;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const step = [1, 2, 5, 10].find((multiple) => multiple * magnitude >= targetStep) * magnitude;
  return { x, y, scale, left, bottom, step };
}

function drawShape(shape, { x, y, scale }, className) {
  if (shape.vertices) {
    const points = shape.vertices.map((vertex) => `${x(vertex.x)},${y(vertex.y)}`).join(' ');
    svg('polygon', { points, class: className });
  } else if (shape.radius !== undefined) {
    svg('circle', { cx: x(shape.center.x), cy: y(shape.center.y), r: shape.radius * scale, class: className });
  } else {
    const cx = x(shape.center.x);
    const cy = y(shape.center.y);
    const w = shape.width * scale;
    const h = shape.height * scale;
    const lobeY = cy - h / 6;
    const d = `M ${cx - w / 2} ${lobeY} A ${w / 4} ${h / 3} 0 0 1 ${cx} ${lobeY}
      A ${w / 4} ${h / 3} 0 0 1 ${cx + w / 2} ${lobeY} L ${cx} ${cy + h / 2} Z`;
    svg('path', { d, class: className });
  }
}

function measure(shape) {
  if (shape.vertices) {
    const sides = shape.vertices.map((vertex, index, list) => distance(vertex, list[(index + 1) % list.length]));
    return { Area: shape.area ?? sides[0] * sides[1], Perimeter: sides.reduce((sum, side) => sum + side, 0) };
  }
  if (shape.radius !== undefined) {
    const { radius } = shape;
    return { Radius: radius, Area: Math.PI * radius ** 2, Circumference: 2 * Math.PI * radius };
  }
  const { width, height } = shape;
  return { Width: width, Height: height, Area: width * height * (1 / 3 + Math.PI / 12) };
}

function render() {
  const current = currentGeometry();
  const { vertices, center } = current;
  const compare = offset.x !== 0 || offset.y !== 0 || factor !== 1 || rotation % 360 !== 0;
  const bounds = [...boundsOf(current)];
  if (compare && showOriginal.checked) bounds.push(...boundsOf(geometry));
  if (!drag) view = makeView(bounds);
  const { x, y, scale, left, bottom, step } = view;
  plot.replaceChildren();

  for (let tick = Math.ceil((left + (0 - x(left)) / scale) / step) * step; x(tick) < 640; tick += step) {
    svg('line', { x1: x(tick), x2: x(tick), y1: 0, y2: 440, class: 'plot-grid' });
    if (tick) svg('text', { x: x(tick) + 4, y: y(0) + 19, class: 'plot-label' }, number.format(tick));
  }
  for (let tick = Math.ceil((bottom + (y(bottom) - 440) / scale) / step) * step; y(tick) > 0; tick += step) {
    svg('line', { x1: 0, x2: 640, y1: y(tick), y2: y(tick), class: 'plot-grid' });
    if (tick) svg('text', { x: x(0) + 5, y: y(tick) - 5, class: 'plot-label' }, number.format(tick));
  }
  svg('line', { x1: 0, x2: 640, y1: y(0), y2: y(0), class: 'plot-axis' });
  svg('line', { x1: x(0), x2: x(0), y1: 0, y2: 440, class: 'plot-axis' });
  svg('text', { x: 620, y: y(0) - 7, class: 'plot-label' }, 'X');
  svg('text', { x: x(0) + 7, y: 20, class: 'plot-label' }, 'Y');

  drawShape(current, view, 'plot-shape');
  if (compare && showOriginal.checked) drawShape(geometry, view, 'plot-original');

  for (const vertex of vertices ?? [center]) {
    svg('circle', { cx: x(vertex.x), cy: y(vertex.y), r: 3.5, class: 'plot-point' });
  }

  measurements.replaceChildren();
  for (const [label, value] of Object.entries(measure(geometry))) {
    const multiplier = label === 'Area' ? factor ** 2 : factor;
    const item = document.createElement('div');
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = label;
    definition.textContent = number.format(value * multiplier);
    item.append(term, definition);
    if (factor !== 1) {
      const original = document.createElement('dd');
      original.textContent = `Original: ${number.format(value)}`;
      item.append(original);
    }
    measurements.append(item);
  }
  coordinates.textContent = vertices
    ? `Vertices: ${vertices.map(formatPoint).join(' · ')}`
    : `Center: ${formatPoint(center)}`;
}

function showFields() {
  const [, fields] = methods[Number(method.value)];
  parameters.replaceChildren();
  for (const [name, value, positive] of fields) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    label.textContent = name;
    input.type = 'number';
    input.step = 'any';
    input.required = true;
    input.min = positive ? '0.01' : '-10000';
    input.max = '10000';
    input.value = value;
    label.append(input);
    parameters.append(label);
  }
  creationStatus.textContent = '';
}

for (const [index, [name]] of methods.entries()) method.add(new Option(name, index));
method.addEventListener('change', showFields);
showFields();
geometry = methods[0][2](...methods[0][1].map(([, value]) => value));
render();
document.querySelector('#editor').hidden = false;

createForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = Array.from(parameters.querySelectorAll('input'), (input) => input.valueAsNumber);
  try {
    geometry = methods[Number(method.value)][2](...values);
  } catch (error) {
    creationStatus.textContent = error.message;
    return;
  }
  offset = point(0, 0);
  moveForm.reset();
  transformForm.reset();
  factor = 1;
  rotation = 0;
  movementStatus.textContent = '';
  transformStatus.textContent = '';
  render();
  creationStatus.textContent = `${kind[0].toUpperCase()}${kind.slice(1)} drawn.`;
});

moveForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const dx = moveForm.elements.namedItem('dx').valueAsNumber;
  const dy = moveForm.elements.namedItem('dy').valueAsNumber;
  const next = point(offset.x + dx, offset.y + dy);
  if (Math.abs(next.x) > 10000 || Math.abs(next.y) > 10000) {
    movementStatus.textContent = 'Keep the total movement on each axis within 10,000 units.';
    return;
  }
  offset = next;
  render();
  movementStatus.textContent = `Total movement: ${formatPoint(offset)}.`;
});

document.querySelector('#reset-position').addEventListener('click', () => {
  offset = point(0, 0);
  moveForm.reset();
  render();
  movementStatus.textContent = 'Original position restored.';
});

transformForm.addEventListener('submit', (event) => {
  event.preventDefault();
  factor = transformForm.elements.namedItem('factor').valueAsNumber / 100;
  const angle = transformForm.elements.namedItem('rotation');
  rotation = angle?.valueAsNumber ?? 0;
  render();
  transformStatus.textContent = 'Transformation applied.';
});

document.querySelector('#reset-transform').addEventListener('click', () => {
  transformForm.reset();
  factor = 1;
  rotation = 0;
  render();
  transformStatus.textContent = 'Original size and angle restored.';
});

showOriginal.addEventListener('change', render);

function pointerPosition(event, inverse) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
}

plot.addEventListener('pointerdown', (event) => {
  if (drag || event.button !== 0 || !event.target.classList.contains('plot-shape')) return;
  const inverse = plot.getScreenCTM()?.inverse();
  if (!inverse) return;
  drag = { id: event.pointerId, start: pointerPosition(event, inverse), offset, inverse };
  plot.setPointerCapture(event.pointerId);
  plot.classList.add('is-dragging');
});

plot.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  const cursor = pointerPosition(event, drag.inverse);
  const dx = (cursor.x - drag.start.x) / view.scale;
  const dy = (drag.start.y - cursor.y) / view.scale;
  const center = geometryCenter();
  const snapToGrid = (value, origin) => snap.checked
    ? Math.round((origin + value) / view.step) * view.step - origin : value;
  const limit = (value) => Math.max(-10000, Math.min(10000, value));
  offset = point(limit(snapToGrid(drag.offset.x + dx, center.x)), limit(snapToGrid(drag.offset.y + dy, center.y)));
  render();
});

function endDrag(event) {
  if (drag?.id !== event.pointerId) return;
  if (event.type === 'pointercancel') offset = drag.offset;
  drag = undefined;
  plot.classList.remove('is-dragging');
  render();
  movementStatus.textContent = `Total movement: ${formatPoint(offset)}.`;
}

for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  plot.addEventListener(event, endDrag);
}
