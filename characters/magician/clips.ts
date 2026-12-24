// One name per complete rig drawing. The four action strips use the
// same 1-based drawing order as motion/magician/*/pose.cjs.
export const actions={
  idle:['idle'],
  steps:['pressToe','bringKnee','catchStep','carryStep','trailStep','shiftBack','rockBack','reachBack',
    'catchRight','catchLeft','gatherFeet','plantLeft','balance'],
  approach:['gather','closeStride','setHeel','plantStep','gatherR','closeStrideR','setHeelR','plantStepR'],
  run:['extendR','heelR','plantR','compressR','passR','pushR','liftR','floatR',
    'extendL','heelL','plantL','compressL','passL','pushL','liftL','floatL'],
  ground:['readyStep','raiseHead','openChest','pointUp','loadArm','elbowUp','unfold',
    'top','snapForward','meet','press','flatArc','swingDown','downArc','hipArc','turnWrist',
    'finishTurn','releaseElbow','returnLow','guideGrip','returnFlat','liftGrip','returnUp','square'],
  lift:['liftReady','loosen','drawBack','fullyDrawn','sendArm','lag','liftLow','liftSend',
    'liftFlat','liftUp','bend','liftHold','liftRelease','liftLower','liftRelax','liftReset'],
  smash:['load','dip','shift','brake','coil','pushOff','spring','rise','raise','open',
    'rack','aim','stretchUp','float','arch','lead','draw','pass','cock','whip','vertical',
    'strikeHigh','switchKnees','driveKnee','kneeLead','relaxAnkle','cross','tuck','descend',
    'toe','turn','land','absorb','unwind','level','reset'],
  backhand:['dig','behind','backhand'],
  reach:['guard','push','lunge','stretch','scoop'],
  defence:['block','drop','low','skim'],
  drive:['reach','overhead','drive','serve','closeTop'],
  air:['jumpBlock','swing','deep','snap']
} as const
export type Frame=typeof actions[keyof typeof actions][number]
