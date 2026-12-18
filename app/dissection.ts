export interface History {past:string[][]; hidden:string[]; future:string[][]}
export const emptyHistory:History = {past:[],hidden:[],future:[]};
export type DissectionAction =
  | {type:'hide'|'show'|'restore'; ids:string[]}
  | {type:'undo'|'redo'|'reset'|'clear'};
export function dissect(state:History,action:DissectionAction):History {
  if(action.type==='clear')return emptyHistory;
  if (action.type==='undo') {
    const previous=state.past.at(-1);
    return previous ? {past:state.past.slice(0,-1),hidden:previous,future:[state.hidden,...state.future]} : state;
  }
  if (action.type==='redo') {
    const next=state.future[0];
    return next ? {past:[...state.past,state.hidden],hidden:next,future:state.future.slice(1)} : state;
  }
  const set=new Set(state.hidden);
  if (action.type==='reset') set.clear();
  else if ('ids' in action) {
    if (action.type==='restore') { set.clear(); action.ids.forEach(id=>set.add(id)); }
    else action.ids.forEach(id=>action.type==='hide'?set.add(id):set.delete(id));
  }
  const hidden=[...set].sort();
  return hidden.length===state.hidden.length&&hidden.every((id,i)=>id===state.hidden[i]) ? state :
    {past:[...state.past.slice(-49),state.hidden],hidden,future:[]};
}
