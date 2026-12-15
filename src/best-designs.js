// Cheapest known design per level, written by `npm run tune -- --write`.
// The tests prove each level can earn 3 stars; the game shows it as "Compare" after you earn 3 stars.
export const BEST={
 tutorial:{"sup":[2,1],"sec":[2]},
 span:{"sup":[1,0,2],"sec":[3,3]},
 balcony:{"sup":[0,3,0,0],"sec":[0,4,2]},
 continuous:{"sup":[1,1,1,1,2],"sec":[1,1,1,1]},
 gerber:{"sup":[1,1,0,0,1,2],"sec":[1,1,0,1,1]},
 settle:{"sup":[1,2,1],"sec":[1,1]},
 portal:{"sup":[1,0,0,3],"sec":[1,3,2]},
 wind:{"sup":[3,0,0,2],"sec":[4,2,3]},
 bridge:{"sup":[2,0,0,0,1,0,0,0],"sec":[0,0,0,0,2,1,2,2,0,0,0,-1,1,0,-1]}
};
