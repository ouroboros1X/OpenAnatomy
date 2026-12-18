import { Box3, MathUtils, OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';

export type AtlasCamera = PerspectiveCamera | OrthographicCamera;
type CanvasRect = { left: number; top: number; width: number; height: number };

export interface FramingViewport {
  width: number;
  height: number;
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}
export interface CameraFit {
  position: Vector3;
  target: Vector3;
  zoom: number;
  /** Offsets for setViewOffset, expressed as fractions of the full canvas. */
  offsetX: number;
  offsetY: number;
}
export interface ZoomLimits {
  minDistance: number;
  maxDistance: number;
  minZoom: number;
  maxZoom: number;
}

const finiteVector = ({ x, y, z }: Vector3) => Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);

export function pointerNdc(clientX: number, clientY: number, rect: CanvasRect, out = new Vector2()) {
  const { left, top, width, height } = rect;
  if (![clientX, clientY, left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  const x = (clientX - left) / width;
  const y = (clientY - top) / height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return out.set(2 * x - 1, 1 - 2 * y);
}

/** Resolve a background pointer to the plane through the current orbit target. */
export function zoomAnchorOnTargetPlane(camera: AtlasCamera, ndc: Vector2, target: Vector3) {
  if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || !finiteVector(target)) return null;
  camera.updateWorldMatrix(true, false);
  const raycaster = new Raycaster();
  raycaster.setFromCamera(ndc, camera);
  const normal = camera.getWorldDirection(new Vector3());
  const plane = new Plane().setFromNormalAndCoplanarPoint(normal, target);
  const point = raycaster.ray.intersectPlane(plane, new Vector3());
  return point && finiteVector(point) ? point : null;
}

/** Apply a zoom with factor < 1 for zoom in. Both camera types preserve the anchor in screen space. */
export function zoomAtAnchor(camera: AtlasCamera, target: Vector3, anchor: Vector3, factor: number, limits: ZoomLimits) {
  if (!Number.isFinite(factor) || factor <= 0 || !finiteVector(target) || !finiteVector(anchor)) return false;
  camera.updateWorldMatrix(true, false);
  const position = camera.getWorldPosition(new Vector3());
  const nextPosition = position.clone();
  let nextZoom = camera.zoom;
  const nextTarget = target.clone();

  if (camera instanceof PerspectiveCamera) {
    const distance = position.distanceTo(target);
    const depth = anchor.clone().sub(position).dot(camera.getWorldDirection(new Vector3()));
    if (!(distance > 0) || !(depth > 0)) return false;
    const minDistance = Math.max(limits.minDistance, distance * camera.near * 2 / depth);
    if (minDistance > limits.maxDistance) return false;
    const bounded = MathUtils.clamp(distance * factor, minDistance, limits.maxDistance) / distance;
    // Uniform scaling about the anchor leaves the view direction and the anchor ray unchanged.
    nextPosition.lerp(anchor, 1 - bounded);
    nextTarget.lerp(anchor, 1 - bounded);
  } else {
    nextZoom = MathUtils.clamp(camera.zoom / factor, limits.minZoom, limits.maxZoom);
    if (!Number.isFinite(nextZoom) || nextZoom <= 0 || nextZoom === camera.zoom) return false;
    const ndc = anchor.clone().project(camera);
    // Changing projection scale alters x/y at a fixed depth. Move the eye and pivot by the difference.
    const oldZoom = camera.zoom;
    camera.zoom = nextZoom;
    camera.updateProjectionMatrix();
    const delta = anchor.clone().sub(ndc.unproject(camera));
    camera.zoom = oldZoom;
    camera.updateProjectionMatrix();
    nextPosition.add(delta);
    nextTarget.add(delta);
  }
  if (!finiteVector(nextPosition) || !finiteVector(nextTarget) ||
      (nextPosition.equals(position) && nextTarget.equals(target) && nextZoom === camera.zoom)) return false;
  camera.position.copy(camera.parent ? camera.parent.worldToLocal(nextPosition) : nextPosition);
  camera.zoom = nextZoom;
  target.copy(nextTarget);
  camera.updateProjectionMatrix();
  camera.updateWorldMatrix(true, false);
  return true;
}

/**
 * Fit world bounds while retaining the camera's looking direction. The optional half-height
 * function matches viewports that couple an orthographic base frustum to orbit distance.
 */
export function fitCameraBounds(
  camera: AtlasCamera,
  bounds: Box3,
  viewport: FramingViewport,
  comfortableFill = .78,
  orthographicHalfHeightAtDistance?: (distance: number) => number,
  minOrbitDistance = 0,
): CameraFit | null {
  const { width, height, left = 0, right = width, top = 0, bottom = height } = viewport;
  if (![width, height, left, right, top, bottom, comfortableFill, minOrbitDistance].every(Number.isFinite) ||
      width <= 0 || height <= 0 || left < 0 || right > width || top < 0 || bottom > height ||
      right <= left || bottom <= top || comfortableFill <= 0 || comfortableFill > 1 || minOrbitDistance < 0 ||
      bounds.isEmpty() || !finiteVector(bounds.min) || !finiteVector(bounds.max)) return null;

  const target = bounds.getCenter(new Vector3());
  const back = camera.getWorldDirection(new Vector3()).negate();
  const orientation = camera.getWorldQuaternion(camera.quaternion.clone());
  const cameraRight = new Vector3(1, 0, 0).applyQuaternion(orientation);
  const cameraUp = new Vector3(0, 1, 0).applyQuaternion(orientation);
  if (!finiteVector(target) || !finiteVector(back) || !finiteVector(cameraRight) || !finiteVector(cameraUp)) return null;

  const corners = [];
  const offset = new Vector3();
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        offset.set(x, y, z).sub(target);
        corners.push({ x: offset.dot(cameraRight), y: offset.dot(cameraUp), z: offset.dot(back) });
      }
    }
  }
  const usableX = (right - left) / width * comfortableFill;
  const usableY = (bottom - top) / height * comfortableFill;
  const extentX = Math.max(...corners.map(corner => Math.abs(corner.x)));
  const extentY = Math.max(...corners.map(corner => Math.abs(corner.y)));
  if (extentX === 0 && extentY === 0) return null;
  const safeDepth = Math.max(minOrbitDistance, Math.max(...corners.map(corner => corner.z)) + camera.near * 2);
  const aspect = width / height;
  let distance: number;
  let zoom = 1;
  let px: number[];
  let py: number[];

  if (camera instanceof PerspectiveCamera) {
    const tangentY = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const tangentX = tangentY * aspect;
    distance = Math.max(safeDepth, ...corners.map(corner => corner.z +
      Math.max(Math.abs(corner.x) / (tangentX * usableX), Math.abs(corner.y) / (tangentY * usableY))));
    px = corners.map(corner => corner.x / ((distance - corner.z) * tangentX));
    py = corners.map(corner => corner.y / ((distance - corner.z) * tangentY));
  } else {
    const expectedAspect = orthographicHalfHeightAtDistance ? aspect : (camera.right - camera.left) / (camera.top - camera.bottom);
    const requiredHalfHeight = Math.max(extentY / usableY, extentX / usableX / expectedAspect);
    if (orthographicHalfHeightAtDistance) {
      const unitHalfHeight = orthographicHalfHeightAtDistance(1);
      distance = Math.max(safeDepth, requiredHalfHeight / unitHalfHeight);
      zoom = orthographicHalfHeightAtDistance(distance) / requiredHalfHeight;
      px = corners.map(corner => corner.x / (requiredHalfHeight * expectedAspect));
      py = corners.map(corner => corner.y / requiredHalfHeight);
    } else {
      const nearDistance = camera.getWorldPosition(new Vector3()).sub(target).dot(back);
      distance = Math.max(safeDepth, nearDistance);
      zoom = (camera.top - camera.bottom) / 2 / requiredHalfHeight;
      const centerX = (camera.left + camera.right) * .5;
      const centerY = (camera.bottom + camera.top) * .5;
      px = corners.map(corner => (corner.x - centerX) / (requiredHalfHeight * expectedAspect));
      py = corners.map(corner => (corner.y - centerY) / requiredHalfHeight);
    }
  }

  const farthestDepth = distance - Math.min(...corners.map(corner => corner.z));
  if (!Number.isFinite(distance) || !Number.isFinite(zoom) || zoom <= 0 || farthestDepth >= camera.far ||
      !px.every(Number.isFinite) || !py.every(Number.isFinite)) return null;
  const position = target.clone().addScaledVector(back, distance);
  if (!finiteVector(position)) return null;
  // Center the projected bounds, accounting for perspective depth and any occluded viewport area.
  const offsetX = (Math.min(...px) + Math.max(...px)) / 4 + .5 - (left + right) / (2 * width);
  const offsetY = -(Math.min(...py) + Math.max(...py)) / 4 + .5 - (top + bottom) / (2 * height);
  return { position, target, zoom, offsetX, offsetY };
}
