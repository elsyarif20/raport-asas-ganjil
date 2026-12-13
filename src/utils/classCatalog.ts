import type {ClassItem} from '../types';

export function mergeMissingClasses(saved:ClassItem[],catalog:ClassItem[]):ClassItem[]{
  const result=[...saved];
  const known=new Set(result.map(item=>item.id));
  for(let index=0;index<catalog.length;index++){
    const item=catalog[index];
    if(known.has(item.id))continue;
    const next=catalog.slice(index+1).find(candidate=>known.has(candidate.id));
    const position=next?result.findIndex(candidate=>candidate.id===next.id):result.length;
    result.splice(position,0,{...item});
    known.add(item.id);
  }
  return result;
}
