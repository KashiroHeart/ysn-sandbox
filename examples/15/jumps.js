import {CELL, newPlayer, step} from './physics.js';

export const center = pad => (pad.col + Math.floor(pad.width/2))*CELL + 1;
const footOffset = 30;
const flightTicks = 90;
export const standing = pad => ({x:center(pad), y:pad.row*CELL-footOffset, vy:0, grounded:true, jumps:1});

// Sample the island center, halfway to the lip, and the lip itself.
// Each profile varies the release or second press. The latter requires
// releasing the jump button on the preceding tick.
export const offsets = [0,0.5,1];
export const jumps = [
  {hold:0}, {hold:5}, {hold:Infinity},
  ...[8,12,16,20,24,28,32].map(second => ({hold:Infinity,second}))
];

export function attempt(stage,from,to,offset,jump,player=standing(from)) {
  const direction = Math.sign(center(to)-center(from));
  const lip = (direction>0 ? from.col+from.width : from.col)*CELL;
  const distanceToLip = Math.max(0,Math.abs(lip-(center(from)+15))-4);
  const walkTicks = Math.floor(distanceToLip*offset/4);
  const input = {left:false,right:false,jumpHeld:false,jumpPressed:false};
  const target = center(to), floor = to.row*CELL;
  let landed=false;
  for(let tick=-walkTicks;tick<flightTicks;tick++) {
    const travel = tick<0 ? direction : Math.sign(target-player.x);
    const moving = tick<0 || Math.abs(target-player.x)>2;
    input.left = moving && travel<0;
    input.right = moving && travel>0;
    input.jumpPressed = !landed && ((tick===0 && jump.hold>0) || tick===jump.second);
    input.jumpHeld = tick>=0 && tick<jump.hold && tick!==jump.second-1;
    const result = step(stage,player,input);
    if(result==='clear') return stage.goal.x===target-1 && stage.goal.y===floor-CELL;
    if(result==='miss') return false;
    if(tick<0) {
      if(!player.grounded) return false;
      continue;
    }
    if(player.grounded) {
      const atTarget = Math.abs(player.y+footOffset-floor)<0.001 &&
        player.x+26>to.col*CELL && player.x+4<(to.col+to.width)*CELL;
      landed=atTarget;
      if(atTarget && Math.abs(target-player.x)<0.001) return true;
      if(!atTarget && (jump.hold>0 || Math.abs(player.y+footOffset-from.row*CELL)>0.001)) return false;
    }
    if(player.y+footOffset>Math.max(floor,from.row*CELL)+2 && player.vy>0 && tick>=(jump.second ?? 0)) return false;
  }
  return false;
}

export function measureEdge(stage,from,to) {
  // A double jump rises 160 px. Include the entire takeoff island in
  // the horizontal bound because a trial can walk to its lip first.
  const horizontalLimit=from.width*CELL+flightTicks*4+CELL;
  if(from.row-to.row>5 || Math.abs(center(to)-center(from))>horizontalLimit) return 0;
  // Every sampled input travels inside this horizontal corridor.
  const left=Math.min(from.col*CELL,center(to))-CELL, right=Math.max((from.col+from.width)*CELL,center(to))+CELL;
  const inRange = o => o.x+CELL>=left && o.x<=right;
  const local = {blocks:stage.blocks.filter(inRange), hazards:stage.hazards.filter(inRange), goal:stage.goal};
  let successes=0;
  for(const offset of offsets) {
    for(const jump of jumps) {
      if(attempt(local,from,to,offset,jump)) successes++;
    }
  }
  return successes;
}

const idle={left:false,right:false,jumpPressed:false,jumpHeld:false};

// Search with the actual player state carried between jumps, including
// settling from spawn and walking to the next takeoff point.
export function replay(stage,edges,{via,avoid,minSuccess=1}={}) {
  const player=newPlayer(stage);
  if(step(stage,player,idle)==='miss' || !player.grounded) return false;
  const queue=[{at:stage.start,player,visitedBranch:false}];
  const seen=new Set();
  for(let i=0;i<queue.length;i++) {
    const state=queue[i];
    const key=state.at+','+state.visitedBranch;
    if(seen.has(key)) continue;
    seen.add(key);
    for(let to=0;to<edges.length;to++) {
      if(to===avoid || edges[state.at][to]<minSuccess) continue;
      const visited=state.visitedBranch || (to===via && stage.pads[to].row<stage.pads[state.at].row);
      if(to===stage.end && via!==undefined && !visited) continue;
      let landed=false;
      for(const offset of offsets) {
        for(const jump of jumps) {
          const p={...state.player};
          if(!attempt(stage,stage.pads[state.at],stage.pads[to],offset,jump,p)) continue;
          if(to===stage.end) return true;
          queue.push({at:to,player:p,visitedBranch:visited});
          landed=true;
          break;
        }
        if(landed) break;
      }
    }
  }
  return false;
}
