import type {Atlas, Part, SceneState} from './anatomy';

export function partVisibility(state:SceneState) {
  const selected = new Set(state.selected);
  const hidden = new Set(state.appearance?.hidden ?? []);
  const systems = new Set(state.visible);
  const scope = state.scope ? new Set(state.scope) : null;
  return (part:Part) => part.system !== 'pregnancy' && !hidden.has(part.id) &&
    (state.isolate ? selected.has(part.id) : selected.has(part.id) ||
      (systems.has(part.system) && (!state.region || part.region === state.region) && (!scope || scope.has(part.id))));
}

export function chunkPriorities(atlas:Atlas,state:SceneState) {
  const selected = new Set(state.selected);
  const visible = partVisibility(state);
  const priorities = new Map<number,number>();
  for (const part of atlas.parts) {
    if (visible(part)) priorities.set(part.chunk,Math.min(priorities.get(part.chunk)??2,selected.has(part.id)?0:1));
  }
  return [...priorities.keys()].sort((a,b)=>priorities.get(a)!-priorities.get(b)!);
}
