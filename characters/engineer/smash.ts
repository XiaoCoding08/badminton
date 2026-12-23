// Frames selected from the rig's 60 Hz timeline, in atlas order.
// Half ticks add elbow lead and downward extension without slowing the hit.
export const contactPalms=['strike','driveThrough','press','snap'] as const
export const trailPoses=['cock','whip',...contactPalms,'cross'] as const
export const smashTicks=[0,2,4,6,8,9,10,11,12,13,14,15,17,19,23,24,25,26,27,27.5,28,
  29,29.5,30,31,32,33,35,36,37,38,39,41,44,47,52] as const
export const takeoff=[
  [0,'load'],[1,'dip'],[4,'compress'],[7,'coil'],[10,'boost'],[13,'ignite'],[16,'driveUp'],
  [19,'pushOff'],[22,'rise'],[25,'raise'],[28,'liftArms'],[31,'float'],[34,'aim'],
  [37,'sight'],[42,'arch']
] as const
export const windup=[[-.14,'arch'],[-.12,'draw'],[-.1,'pull'],[-.08,'loadPalm'],
  [-.06,'lead'],[-.04,'cock'],[-.02,'whip']] as const
export const strikeArc=[...contactPalms,'cross','tuck','turn','lower','brake','toe'] as const
export const landingSteps=[[0,'land'],[2,'cushion'],[5,'absorb'],[8,'rebound'],[13,'reset']] as const
export const settleDuration=15/60
export const smashFrames=[...takeoff.map(([,name])=>name),...windup.slice(1).map(([,name])=>name),
  ...strikeArc,...landingSteps.map(([,name])=>name)]
