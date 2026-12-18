import type {CameraBookmark} from './anatomy';

type CameraRef = {current: CameraBookmark | null};
const subscribers = new WeakMap<CameraRef, Set<() => void>>();

export function subscribeCamera(ref: CameraRef, listener: () => void) {
 const listeners = subscribers.get(ref) ?? new Set<() => void>();
 subscribers.set(ref, listeners);
 listeners.add(listener);
 return () => {
  listeners.delete(listener);
  if (!listeners.size) subscribers.delete(ref);
 };
}

export function publishCamera(ref: CameraRef, bookmark: CameraBookmark) {
 ref.current = bookmark;
 for (const listener of subscribers.get(ref) ?? []) listener();
}
