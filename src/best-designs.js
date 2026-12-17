// Cheapest known design per level, written by `npm run tune -- --write`.
// The tests prove each level can earn 3 stars; the game shows it as "Compare" after you earn 3 stars.
export const BEST={
 tutorial:{"sup":[2,1],"sec":[3]},
 span:{"sup":[1,0,2],"sec":[5,5]},
 balcony:{"sup":[0,3,0,0],"sec":[0,4,2]},
 continuous:{"sup":[1,1,1,1,2],"sec":[2,1,1,2]},
 crane:{"sup":[1,0,3,0,1],"sec":[0,5,5,0]},
 gerber:{"sup":[1,1,0,0,1,2],"sec":[2,2,1,2,2]},
 settle:{"sup":[1,1,2],"sec":[2,2]},
 portal:{"sup":[2,0,0,3],"sec":[1,4,3]},
 wind:{"sup":[2,0,0,3],"sec":[4,4,3]},
 threehinge:{"sup":[2,0,0,0,3],"sec":[4,4,4,4]},
 storey:{"sup":[2,0,0,2,0,0],"sec":[2,2,2,2,3,3,2,-1,-1,1]},
 rooftruss:{"sup":[2,0,0,0,1,0,0,0],"sec":[0,0,0,0,1,1,1,1,0,0,0,0,-1,0,-1]},
 warren:{"sup":[1,0,0,0,2,0,0,0,0],"sec":[0,1,1,0,2,2,2,2,0,0,0,0,0,0,2]},
 bridge:{"sup":[1,0,0,0,2,0,0,0],"sec":[0,0,0,0,2,2,2,2,0,0,0,-1,-1,0,0]},
 arch:{"sup":[2,0,0,0,0,0,2],"sec":[2,3,2,2,3,3]}
};
