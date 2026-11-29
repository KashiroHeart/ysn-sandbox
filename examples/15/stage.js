import {CELL,COLS} from './physics.js';
import {center, standing, measureEdge, offsets, jumps, replay} from './jumps.js';

const samples = offsets.length*jumps.length;
const bands = {Easy:[0,50], Hard:[70,90]};
const difficultyScore = window => Math.round(100*(1-window/samples));
const integer = (random,min,max) => min+Math.floor(random()*(max-min+1));

function terrain(random,mode) {
  const roll = (min,max) => integer(random,min,max);
  const pads=[], blocks=[], hazards=[];
  function addPad(col,row,width) {
    if(pads.some(p=>Math.abs(p.row-row)<=2 &&
      col<=p.col+p.width && p.col<=col+width)) return;
    pads.push({col,row,width});
    const thick=row<20 && roll(0,1);
    for(let i=0;i<width;i++) {
      blocks.push({x:(col+i)*CELL,y:row*CELL});
      if(thick && i>0 && i<width-1) blocks.push({x:(col+i)*CELL,y:(row+1)*CELL});
    }
  }

  if(mode==='Easy' && roll(0,4)!==0) {
    // A gentler spine leaves room over the takeoff points. Side ledges
    // are placed relative to neighboring islands, then tested both ways.
    let row=roll(10,17);
    for(let lane=0;lane<5;lane++) {
      const offset=roll(0,1);
      addPad(lane*5+offset,row,roll(3,4-offset));
      row=Math.max(7,Math.min(19,row+roll(-2,2)));
    }
    const spine=pads.slice();
    const branchParity=roll(0,1);
    for(let i=1+branchParity;i<spine.length;i+=2) {
      const a=spine[i-1], b=spine[i];
      const col=Math.floor((a.col+b.col)/2)+roll(0,1);
      addPad(col,Math.min(a.row,b.row)-roll(2,4),roll(2,4));
      if(roll(0,2)===0) addPad(col,Math.min(21,Math.max(a.row,b.row)+roll(2,4)),roll(2,4));
    }
  } else {
    const base=roll(16,20), tiers=roll(4,5), phase=roll(0,1);
    const spacing=mode==='Easy' ? roll(4,5) : 5;
    const margin=roll(0,Math.max(0,COLS-4*spacing-4));
    let row=base;
    for(let tier=0;tier<tiers;tier++) {
      // Stagger successive tiers so jumps can climb, cross, or turn back.
      for(let lane=(tier+phase)%2;lane<5;lane+=2) {
        if(tier>0 && tier<tiers-1 && roll(0,9)===0) continue;
        const width=roll(mode==='Easy' ? 3 : 2,5);
        const col=Math.max(0,Math.min(COLS-width,margin+lane*spacing+roll(-1,1)));
        addPad(col,Math.max(2,row+roll(-1,1)),width);
      }
      row-=roll(2,mode==='Easy' ? 3 : 4);
    }
  }
  const count=mode==='Easy' ? roll(1,4) : roll(2,8);
  for(let i=0;i<count;i++) {
    const pad=pads[roll(0,pads.length-1)], side=roll(0,1) ? 1 : -1;
    const col=side>0 ? pad.col+pad.width-1+roll(0,2) : pad.col-roll(0,2);
    const hazard={x:col*CELL,y:(pad.row-roll(1,3))*CELL};
    if(col<0 || col>=COLS || hazard.y<0) continue;
    if([...blocks,...hazards].some(o=>o.x===hazard.x && o.y===hazard.y)) continue;
    if(pads.some(p=>Math.abs(center(p)+15-hazard.x-16)<CELL && hazard.y===(p.row-1)*CELL)) continue;
    hazards.push(hazard);
  }
  return {pads,blocks,hazards};
}

// Widest path: each route is rated by its least forgiving jump, and the
// player can choose the route with the widest such window.
function paths(edges,start) {
  const best=edges.map(()=>0), distance=edges.map(()=>Infinity);
  best[start]=samples;
  distance[start]=0;
  const queue=[start];
  for(let k=0;k<queue.length;k++) {
    const from=queue[k];
    edges[from].forEach((count,to)=>{
      if(!count) return;
      const window=Math.min(best[from],count);
      const hops=distance[from]+1;
      if(window>best[to] || hops<distance[to]) {
        best[to]=Math.max(window,best[to]);
        distance[to]=Math.min(hops,distance[to]);
        queue.push(to);
      }
    });
  }
  return {best,distance};
}

export function evaluate(board) {
  const {pads}=board;
  const edges=pads.map((from,i)=>pads.map((to,j)=>i===j ? 0 : measureEdge(board,from,to)));
  return {edges,routes:pads.map((_,i)=>paths(edges,i))};
}

function inBand(score,mode) {
  const [min,max]=bands[mode];
  return score>=min && score<=max;
}

const goalAt = pad => ({x:center(pad)-1,y:(pad.row-1)*CELL});

// Touching the goal in flight is enough. Re-measure incoming jumps with
// the live goal hitbox, and make the goal terminal when evaluating detours.
export function withGoal(board,edges,end) {
  const stage={...board,goal:goalAt(board.pads[end])};
  return edges.map((row,from)=>{
    const outgoing=row.slice();
    if(from===end) return outgoing.fill(0);
    const source=board.pads[from];
    board.pads.forEach((target,to)=>{
      const left=Math.min(source.col*CELL,center(target))-CELL;
      const right=Math.max((source.col+source.width)*CELL,center(target))+CELL;
      if(to===end || (outgoing[to] && stage.goal.x+CELL>=left && stage.goal.x<=right &&
        source.row-board.pads[end].row<=5 && board.pads[end].row<=Math.max(source.row,target.row)+1)) {
        outgoing[to]=measureEdge(stage,source,target);
      }
    });
    return outgoing;
  });
}

export function rate(edges,start,end) {
  const route=paths(edges,start);
  if(!route.best[end] || route.distance[end]<3) return null;
  return difficultyScore(route.best[end]);
}

function detour(pads,edges,start,end) {
  return pads.findIndex((pad,b)=>{
    if(b===start || b===end || !paths(edges,b).best[end]) return false;
    const without=edges.map(row=>row.map((count,to)=>to===b ? 0 : count));
    const reachable=paths(without,start).best;
    return reachable[end]>0 && pads.some((p,a)=>reachable[a] && p.row>pad.row && edges[a][b]);
  });
}

function candidate(mode,random=Math.random) {
  const board=terrain(random,mode);
  const {edges,routes}=evaluate(board);
  const ends=board.pads.map((_,i)=>i);
  while(ends.length) {
    const end=ends.splice(integer(random,0,ends.length-1),1)[0];
    // A goal touch can widen the last jump window. First discard goals
    // that cannot be challenging enough even when requiring a landing.
    if(!routes.some(r=>r.distance[end]>=3 && r.best[end] &&
      difficultyScore(r.best[end])>=bands[mode][0])) continue;
    const finalEdges=withGoal(board,edges,end);
    const choices=[];
    for(let start=0;start<board.pads.length;start++) {
      const score=rate(finalEdges,start,end);
      if(score===null || !inBand(score,mode)) continue;
      const branch=detour(board.pads,finalEdges,start,end);
      if(branch!==-1) choices.push({start,score,branch});
    }
    while(choices.length) {
      const choice=choices.splice(integer(random,0,choices.length-1),1)[0];
      const stage=finish(board,mode,end,choice);
      const minSuccess=Math.round(samples*(1-choice.score/100));
      if(replay(stage,finalEdges,{minSuccess}) &&
        replay(stage,finalEdges,{avoid:choice.branch}) &&
        replay(stage,finalEdges,{via:choice.branch})) return stage;
    }
  }
  return null;
}

function finish(board,mode,end,{start,score,branch}) {
  const {x,y}=standing(board.pads[start]);
  return {...board,spawn:{x,y},goal:goalAt(board.pads[end]),mode,score,start,end,branch};
}

export function seeded(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

// Verified seeds bound generation time on slower devices. The simulator
// checks each [seed, start, end, upper detour, score] against live physics.
export const reserves = {
  Easy: [[2,0,4,2,47],[6,0,4,5,40],[11,1,3,5,40],[13,4,0,2,23],[14,0,5,3,40],[19,4,0,1,47]],
  Hard: [[0,7,4,2,83],[3,3,11,4,73],[4,4,9,7,90],[5,6,2,1,90],[7,8,2,4,83],[8,4,8,1,90]]
};

export function reserveStage(mode,random=Math.random) {
  const [seed,start,end,branch,score]=reserves[mode][integer(random,0,reserves[mode].length-1)];
  return finish(terrain(seeded(seed),mode),mode,end,{start,branch,score});
}

export function generateStage(mode='Easy',random=Math.random) {
  for(let attempt=0;attempt<8;attempt++) {
    const stage=candidate(mode,random);
    if(stage) return stage;
  }
  return reserveStage(mode,random);
}
