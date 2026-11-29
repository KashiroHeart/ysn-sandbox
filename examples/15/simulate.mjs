// Run from the repository root with Node 22.7+ (no dependencies):
// node examples/15/simulate.mjs [random stages per mode] [seed]
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {CELL,COLS,ROWS,step} from './physics.js';
import {center,replay,offsets,jumps} from './jumps.js';
import {generateStage,evaluate,withGoal,rate,reserves,reserveStage,seeded} from './stage.js';

// Optional baseline: pass --legacy followed by a copy of the original game.js
// saved as an .mjs file. Rows 2–8 were the two independent upper bands.
if(process.argv[2]==='--legacy') {
  const {generateStage:legacy}=await import(pathToFileURL(process.argv[3]));
  Math.random=seeded(94803);
  let impossibleClimbs=0;
  for(let i=0;i<100;i++) {
    const rows=legacy().blocks.map(block=>block.y/CELL);
    const highestMain=Math.min(...rows.filter(row=>row>8));
    const lowestUpper=Math.max(...rows.filter(row=>row<=8));
    if(highestMain-lowestUpper>5) impossibleClimbs++;
  }
  console.log({stages:100,seed:94803,impossibleClimbs});
  process.exit(0);
}

const runs=Number(process.argv[2] ?? 20), seed=Number(process.argv[3] ?? 15);
assert(Number.isSafeInteger(runs) && runs>=0 && Number.isSafeInteger(seed));
const idle={left:false,right:false,jumpPressed:false,jumpHeld:false};

function verify(stage) {
  const {start,end,branch,score,mode}=stage;
  assert.notEqual(start,end);
  const occupied=new Set();
  for(const o of [...stage.blocks,...stage.hazards]) {
    assert(o.x>=0 && o.x<COLS*CELL && o.y>=0 && o.y<ROWS*CELL);
    const key=o.x+','+o.y;
    assert(!occupied.has(key));occupied.add(key);
  }
  assert.equal(stage.spawn.x,center(stage.pads[start]));
  const {edges}=evaluate({...stage,goal:null});
  const finalEdges=withGoal(stage,edges,end);
  assert.equal(rate(finalEdges,start,end),score);
  assert(mode==='Easy' ? score<=50 : score>=70 && score<=90);
  assert(replay(stage,finalEdges,{avoid:branch}),'main route');
  assert(replay(stage,finalEdges,{via:branch}),'upper detour');
  assert(replay(stage,finalEdges,{minSuccess:Math.round((1-score/100)*offsets.length*jumps.length)}),'rated route');
  return edges;
}

for(const [name,second] of [['single',null],['double',16],['late double',30]]) {
  const p={x:50,y:500,vy:0,grounded:true,jumps:1};
  const empty={blocks:[],hazards:[],goal:null};
  let rise=0,tick=0;
  do {
    step(empty,p,{...idle,right:true,jumpPressed:tick===0 || tick===second,
      jumpHeld:second===null || tick!==second-1});
    rise=Math.max(rise,500-p.y);tick++;
  } while(p.y<=500 && tick<90);
  console.log(name,{risePx:Math.round(rise),ticksToPassLaunchHeight:tick,travelPx:Math.round(p.x-50)});
}

const random=seeded(seed);
for(const mode of ['Easy','Hard']) {
  for(let i=0;i<reserves[mode].length;i++) {
    verify(reserveStage(mode,()=>(i+0.5)/reserves[mode].length));
  }
  const scores=[], layouts=new Set();
  let leftward=0,upward=0,restrictedByDiamonds=0;
  for(let i=0;i<runs;i++) {
    const stage=generateStage(mode,random);
    const edges=verify(stage);
    const uncluttered=evaluate({...stage,hazards:[],goal:null}).edges;
    if(edges.some((row,a)=>row.some((successes,b)=>successes<uncluttered[a][b]))) restrictedByDiamonds++;
    scores.push(stage.score);
    layouts.add(JSON.stringify([stage.pads,stage.hazards,stage.start,stage.end]));
    const origin=stage.pads[stage.start], destination=stage.pads[stage.end];
    if(center(destination)<center(origin)) leftward++;
    if(destination.row<origin.row) upward++;
  }
  console.log(mode,{verifiedReserves:reserves[mode].length,runs,seed,layouts:layouts.size,leftward,upward,restrictedByDiamonds,
    scoreRange:runs ? [Math.min(...scores),Math.max(...scores)] : []});
}
