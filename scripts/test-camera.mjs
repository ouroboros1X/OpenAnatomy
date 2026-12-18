import assert from 'node:assert/strict';
import { Box3, MathUtils, OrthographicCamera, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { fitCameraBounds, pointerNdc, zoomAnchorOnTargetPlane, zoomAtAnchor } from '../app/camera-math.ts';

const close = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be within ${tolerance} of ${expected}`);
};
const sameVector = (actual, expected, tolerance = 1e-9) => {
  assert.ok(actual.distanceTo(expected) <= tolerance, `${actual.toArray()} should match ${expected.toArray()}`);
};
const makePerspective = (aspect = 1.4) => new PerspectiveCamera(34, aspect, .005, 100);
const limits = { minDistance: .07, maxDistance: 40, minZoom: .1, maxZoom: 35 };
const lookFrom = (camera, position, target) => {
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateWorldMatrix(true, false);
  return camera;
};

const rect = { left: 700, top: 161, width: 390, height: 640 };
const reusable = new Vector2();
assert.equal(pointerNdc(895, 481, rect, reusable), reusable);
assert.deepEqual(reusable.toArray(), [0, 0]);
assert.deepEqual(pointerNdc(700, 161, rect).toArray(), [-1, 1]);
assert.deepEqual(pointerNdc(1090, 801, rect).toArray(), [1, -1]);
assert.equal(pointerNdc(699, 481, rect), null);
assert.equal(pointerNdc(895, 481, { ...rect, width: 0 }), null);
assert.equal(pointerNdc(Infinity, 481, rect), null);

for (const projection of ['perspective', 'orthographic']) {
  for (const [position, viewOffset] of [
    [new Vector3(.7, 1.1, 3.6), [0, 0]],
    [new Vector3(1.6, .8, -3.7), [63, -41]],
  ]) {
    const target = new Vector3(.2, .85, -.1);
    const camera = projection === 'perspective'
      ? makePerspective(1.4)
      : new OrthographicCamera(-1.4, 1.4, 1, -1, .005, 100);
    lookFrom(camera, position, target);
    camera.setViewOffset(840, 600, ...viewOffset, 840, 600);
    const anchor = new Vector3(-.42, .55, -.16);
    const start = anchor.clone().project(camera);
    const direction = camera.getWorldDirection(new Vector3());
    const pivot = target.clone();
    const fallbackNdc = new Vector2(.77, -.43);
    const fallback = zoomAnchorOnTargetPlane(camera, fallbackNdc, target);
    assert.ok(fallback);
    close(fallback.clone().sub(target).dot(direction), 0);
    const fallbackProjection = fallback.clone().project(camera);
    close(fallbackProjection.x, fallbackNdc.x);
    close(fallbackProjection.y, fallbackNdc.y);

    for (const factor of [.8, 1.25, .98, 1 / .98]) {
      assert.equal(zoomAtAnchor(camera, target, anchor, factor, limits), true);
      const result = anchor.clone().project(camera);
      close(result.x, start.x);
      close(result.y, start.y);
      sameVector(camera.getWorldDirection(new Vector3()), direction);
      sameVector(camera.position.clone().sub(target).normalize().negate(), direction);
    }
    sameVector(camera.position, position);
    sameVector(target, pivot);
    close(camera.zoom, 1);
    assert.equal(zoomAtAnchor(camera, target, anchor, NaN, limits), false);

    for (let step = 0; step < 400; step++) {
      zoomAtAnchor(camera, target, anchor, .9, limits);
    }
    const final = anchor.clone().project(camera);
    close(final.x, start.x, 1e-6);
    close(final.y, start.y, 1e-6);
    if (projection === 'orthographic') close(camera.zoom, limits.maxZoom);
    else assert.ok(camera.position.distanceTo(target) >= limits.minDistance - 1e-8);
  }
}

const nearTarget = new Vector3();
const nearCamera = lookFrom(makePerspective(), new Vector3(0, 0, 3), nearTarget);
const nearAnchor = new Vector3(.1, .2, 2.96);
assert.ok(zoomAtAnchor(nearCamera, nearTarget, nearAnchor, .001, limits));
close(nearAnchor.clone().sub(nearCamera.position).dot(nearCamera.getWorldDirection(new Vector3())), nearCamera.near * 2);
assert.equal(zoomAtAnchor(nearCamera, nearTarget, new Vector3(0, 0, 30), .8, limits), false);

const cornersOf = box => {
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    corners.push(new Vector3(x, y, z));
  }
  return corners;
};
const definitions = [
  { projection: 'perspective', view: new Vector3(2, 1, -4), viewport: { width: 1280, height: 720, left: 270, right: 950, top: 48, bottom: 620 } },
  { projection: 'perspective', view: new Vector3(-3, .5, .2), viewport: { width: 390, height: 700, left: 12, right: 380, top: 100, bottom: 390 } },
  { projection: 'orthographic', view: new Vector3(2, 1, -4), viewport: { width: 580, height: 700, left: 10, right: 565, top: 50, bottom: 560 } },
  { projection: 'orthographic', view: new Vector3(-3, .5, .2), viewport: { width: 820, height: 380, left: 75, right: 520, top: 22, bottom: 355 } },
];
const groups = [
  new Box3(new Vector3(.31, .12, -.08), new Vector3(.37, .17, -.04)),
  new Box3(new Vector3(-.84, .07, -.14), new Vector3(.91, .39, .26)),
  new Box3(new Vector3(-.04, .08, -.12), new Vector3(.13, 1.74, .05)),
  new Box3(new Vector3(-.52, .47, -.14), new Vector3(-.517, .473, -.137)),
];
const halfFov = Math.tan(MathUtils.degToRad(17));
const halfHeightAtDistance = distance => Math.max(.025, distance * halfFov);

for (const { projection, view, viewport } of definitions) {
  const { width, height, left, right, top, bottom } = viewport;
  const aspect = width / height;
  for (const box of groups) {
    const originalBounds = box.clone();
    const target = new Vector3(0, .7, 0);
    const camera = projection === 'perspective'
      ? makePerspective(aspect)
      : new OrthographicCamera(-aspect, aspect, 1, -1, .005, 100);
    lookFrom(camera, view, target);
    const originalDirection = camera.getWorldDirection(new Vector3());
    const fit = fitCameraBounds(camera, box, viewport, .78, halfHeightAtDistance, .07);
    assert.ok(fit, `Fit expected for ${projection}`);
    assert.ok(box.equals(originalBounds), 'Framing never changes source geometry bounds');
    sameVector(fit.target, originalBounds.getCenter(new Vector3()));
    assert.ok(fit.position.distanceTo(fit.target) >= .07 - 1e-8);
    camera.clearViewOffset();
    if (camera instanceof OrthographicCamera) {
      const h = halfHeightAtDistance(fit.position.distanceTo(fit.target));
      Object.assign(camera, { left: -h * aspect, right: h * aspect, top: h, bottom: -h });
    }
    camera.zoom = fit.zoom;
    lookFrom(camera, fit.position, fit.target);
    camera.setViewOffset(width, height, fit.offsetX * width, fit.offsetY * height, width, height);
    sameVector(camera.getWorldDirection(new Vector3()), originalDirection);
    const points = cornersOf(box).map(corner => corner.project(camera));
    const xs = points.map(point => (point.x + 1) * width / 2);
    const ys = points.map(point => (1 - point.y) * height / 2);
    close((Math.max(...xs) + Math.min(...xs)) / 2, (left + right) / 2, 1e-7);
    close((Math.max(...ys) + Math.min(...ys)) / 2, (top + bottom) / 2, 1e-7);
    assert.ok(Math.min(...xs) >= left && Math.max(...xs) <= right);
    assert.ok(Math.min(...ys) >= top && Math.max(...ys) <= bottom);
    assert.ok(points.every(point => point.z >= -1 && point.z < 1));
  }
}

const camera = lookFrom(makePerspective(), new Vector3(0, .8, 4), new Vector3(0, .7, 0));
assert.equal(fitCameraBounds(camera, new Box3(), { width: 900, height: 800 }), null);
assert.equal(fitCameraBounds(camera, new Box3(new Vector3(NaN, 0, 0), new Vector3(1, 1, 1)), { width: 900, height: 800 }), null);
assert.equal(fitCameraBounds(camera, groups[0], { width: 0, height: 800 }), null);
assert.equal(fitCameraBounds(camera, groups[0], { width: 900, height: 800, top: 850 }), null);
assert.equal(fitCameraBounds(camera, new Box3(new Vector3(), new Vector3()), { width: 900, height: 800 }), null);
console.log('Camera math passed: split viewport coordinates, anchored zoom, background plane, clamps, rotated fits, margins and invalid bounds.');
