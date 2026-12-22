const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, 'editor.js'), 'utf8');

class Element {
  children = [];
  handlers = {};
  value = '0';
  textContent = '';
  classList = { add() {}, remove() {}, contains: (name) => name === this.class };

  add() {}
  getAttribute(name) {return this[name];}
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this[name] = value; }
  replaceChildren() { this.children = []; }
  addEventListener(name, callback) { this.handlers[name] = callback; }
  querySelectorAll() { return this.children.map((label) => label.children[0]); }
  trigger(name, details) { this.handlers[name]({ type: name, preventDefault() {}, ...details }); }
  getScreenCTM() { return { inverse: () => ({}) }; }
  setPointerCapture() {}
  reset() {}
}

function openEditor(kind) {
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const transform = element('#transform-shape');
  const transformValues = {
    factor: { valueAsNumber: 200 },
    rotation: ['rectangle', 'triangle'].includes(kind) ? { valueAsNumber: 90, parentElement:{} } : null,
  };
  transform.elements = { namedItem: (name) => transformValues[name] };
  vm.runInNewContext(source, { window:new Element(),
    document: {
      body: { dataset: { shape: kind } },
      querySelector: element,
      createElement: (tag) => Object.assign(new Element(), { tag }),
      createElementNS: (_, tag) => Object.assign(new Element(), { tag }),
    },
    DOMPoint: class {
      constructor(x, y) { Object.assign(this, { x, y }); }
      matrixTransform() { return this; }
    },
    Option: class {},
  });
  const plot = element('#plot');
  const area = () => element('#measurements').children
    .find((item) => item.children[0].textContent === 'Area').children[1].textContent;
  const coordinates = () => element('#coordinates').textContent;
  const shape = () => plot.children.find((child) => child.class === 'plot-shape');
  return { element, transform, plot, area, coordinates, shape };
}

for (const kind of ['rectangle', 'circle', 'triangle', 'heart']) {
  test(`${kind}: doubling scale quadruples area and can be reset`, () => {
    const { element, transform, area } = openEditor(kind);
    const original = Number(area());
    transform.trigger('submit');
    assert.ok(Math.abs(Number(area()) - original * 4) < 0.001);
    element('#reset-transform').trigger('click');
    assert.equal(Number(area()), original);
  });

  test(`${kind}: dragging changes position and preserves area`, () => {
    const { element, plot, area, coordinates, shape } = openEditor(kind);
    const original = coordinates();
    const originalArea = area();
    element('#snap').checked = true;
    plot.trigger('pointerdown', { pointerId: 1, button: 0, target: shape(), clientX: 0, clientY: 0 });
    plot.trigger('pointermove', { pointerId: 1, clientX: 100, clientY: 100 });
    plot.trigger('pointerup', { pointerId: 1 });
    assert.notEqual(coordinates(), original);
    assert.equal(area(), originalArea);
    element('#reset-position').trigger('click');
    assert.equal(coordinates(), original);
  });
}

test('rectangle: a 90° rotation keeps the center and rotates the vertices', () => {
  const { element, transform, coordinates } = openEditor('rectangle');
  transform.elements.namedItem('factor').valueAsNumber = 100;
  element('#show-original').checked = true;
  transform.trigger('submit');
  assert.equal(coordinates(), 'Vertices: (5, -1) · (5, 5) · (1, 5) · (1, -1)');
  assert.ok(element('#plot').children.some((child) => child.class === 'plot-original'));
});

for (const kind of ['rectangle','triangle','heart','circle']) {
  test(kind + ': stretching after transformation changes area and resets', () => {
    const {element,transform,plot,area} = openEditor(kind);
    const initial = area();
    transform.trigger('submit');
    const before = area();
    const target = plot.children.find(child => child.class === 'handle');
    target.getAttribute = key => target[key];
    plot.trigger('pointerdown',{pointerId:2,button:0,target,clientX:0,clientY:0});
    plot.trigger('pointermove',{pointerId:2,clientX:30,clientY:15});
    plot.trigger('pointerup',{pointerId:2});
    assert.notEqual(area(),before);
    assert.ok(Number(area()) > 0);
    element('#reset-transform').trigger('click');
    assert.equal(area(),initial);
  });
}

test('multiple figures retain separate colors and measurements', () => {
  const {element,plot,area}=openEditor('circle');
  const first=area();
  for (const [clientX,clientY] of [[30,40],[100,40],[130,80],[90,110],[30,100]]) {
    plot.trigger('dblclick',{clientX,clientY});
  }
  element('#finish').trigger('click');
  assert.equal(plot.children.filter(n=>n.class==='plot-shape').length,2);
  assert.equal(plot.children.filter(n=>n.class==='handle').length,5);
  const input=element('#paint');
  input.value='#204060';
  input.trigger('input');
  const choose=value=>element('#objects').trigger('change',{target:{value}});
  choose(1);
  assert.equal(area(),first);
  assert.equal(input.value,'#c77a9b');
  choose(2);
  assert.equal(input.value,'#204060');
  element('#remove').trigger('click');
  assert.equal(area(),first);
});
