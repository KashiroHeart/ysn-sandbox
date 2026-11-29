export const CELL = 32, COLS = 25, ROWS = 22;
export function newPlayer(stage) {
  return {...stage.spawn,vy:0,grounded:false,jumps:1};
}

// Separating axes for the player triangle against a 32px block or diamond.
const triangle = [[15,4],[26,30],[4,30]];
function collisionAxes(shape) {
  const axes = [];
  for (const polygon of [triangle,shape]) {
    polygon.forEach(([x,y],i) => {
      const [nextX,nextY] = polygon[(i+1)%polygon.length];
      const nx = nextY-y, ny = x-nextX;
      const project = points => points.map(([px,py]) => nx*px+ny*py);
      const player = project(triangle), object = project(shape);
      axes.push([nx,ny,Math.min(...object)-Math.max(...player),
        Math.max(...object)-Math.min(...player)]);
    });
  }
  return axes;
}
const square = collisionAxes([[0,0],[32,0],[32,32],[0,32]]);
const rhombus = collisionAxes([[16,0],[32,16],[16,32],[0,16]]);

function intersects(x,y,object,axes,touch) {
  const dx=x-object.x, dy=y-object.y;
  if(dx < -26 || dx > 28 || dy < -30 || dy > 28) return false;
  for(const [nx,ny,low,high] of axes) {
    const projection=nx*dx+ny*dy;
    if(touch ? projection<low || projection>high : projection<=low || projection>=high) return false;
  }
  return true;
}

function contact(x,y,objects,axes,touch=false) {
  return objects.some(object => intersects(x,y,object,axes,touch));
}

function move(player,axis,amount,stage) {
  const origin=player[axis];
  player[axis]=origin+amount;
  if(!contact(player.x,player.y,stage.blocks,square)) return false;
  let low=0, high=1;
  for(let i=0;i<16;i++) {
    const mid=(low+high)/2;
    player[axis]=origin+amount*mid;
    if(contact(player.x,player.y,stage.blocks,square)) high=mid;
    else low=mid;
  }
  player[axis]=origin+amount*low;
  return true;
}

// One simulation tick is 1/60 s, independent of display refresh rate.
export function step(stage,p,input) {
  let event;
  if(input.jumpPressed && (p.grounded || p.jumps>0)) {
    p.jumps=p.grounded ? 1 : 0;
    p.vy=-10.3125;
    p.grounded=false;
    event='jump';
  }
  if(!input.jumpHeld && p.vy < -3.8) p.vy=-3.8;
  p.vy=Math.min(14,p.vy+.625);
  const dx=4*(Number(input.right)-Number(input.left));
  const parts=Math.ceil(Math.max(1,Math.abs(dx),Math.abs(p.vy))/2);
  p.grounded=false;
  for(let i=0;i<parts;i++) {
    if(dx) move(p,'x',dx/parts,stage);
    p.x=Math.max(-4,Math.min(COLS*CELL-26,p.x));
    if(p.vy && move(p,'y',p.vy/parts,stage)) {
      if(p.vy>0) {p.grounded=true;p.jumps=1}
      p.vy=0;
    }
    if(p.y+30>ROWS*CELL || contact(p.x,p.y,stage.hazards,rhombus,true)) return 'miss';
    if(stage.goal && intersects(p.x,p.y,stage.goal,square,true)) return 'clear';
  }
  return event;
}
