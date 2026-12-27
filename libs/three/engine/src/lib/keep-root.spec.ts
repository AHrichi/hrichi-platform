import { PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { keepRoot } from './keep-root';

/** The key listeners the page itself holds, whoever put them there. */
function countKeyListeners() {
  const held = new Set<unknown>();
  const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
  add.mockImplementation(function (this: EventTarget, type, listener) {
    if (this === document && type === 'keydown') held.add(listener);
  });
  const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
  remove.mockImplementation(function (this: EventTarget, type, listener) {
    if (this === document && type === 'keydown') held.delete(listener);
  });
  return held;
}

describe('keepRoot', () => {
  it('lets controls take their key listener off after the canvas has left the page', () => {
    const held = countKeyListeners();
    const canvas = document.body.appendChild(document.createElement('canvas'));
    keepRoot(canvas);
    const controls = new OrbitControls(new PerspectiveCamera(), canvas);
    expect(held.size).toBe(1);

    // The order Angular works in: the page goes first, then its clean-up.
    canvas.remove();
    controls.dispose();
    expect(held.size).toBe(0);
  });
});
