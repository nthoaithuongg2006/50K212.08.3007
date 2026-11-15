const floorPositions={
  1:{A1:[1,1,2],A2:[1,3,2],A3:[1,5,2],A4:[2,2,2],A5:[2,4,2]},
  2:{B1:[1,1],B4:[1,2],B5:[1,3],B6:[1,4],B2:[2,1],B7:[2,4],B3:[3,1]},
  3:{C1:[1,1,2],C2:[1,3,2],C3:[1,5,2],C4:[1,7,2],C5:[1,9,2],C6:[1,11,2],C9:[2,2,3],C10:[2,5,3],C11:[2,8,3],C7:[2,11,2],C8:[3,11,2]}
};
export const planColumns=24, planStep=12;
export function deskLayout(t,f,index) {
  const position=floorPositions[f][t.id];
  const unit=f===2?4:2;
  return t.layout||(position?{x:(position[1]-1)*unit,y:(position[0]-1)*7,w:(position[2]||1)*unit,h:6}:{x:index%5*4,y:21+Math.floor(index/5)*7,w:4,h:6});
}
