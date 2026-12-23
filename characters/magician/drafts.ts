import {frame} from '../common/frames.ts'

// Each row describes a complete drawing. Source bounds, baseline and
// string centre in original pixels. No separate limbs or racket sprites.
export const gallery={
  idle:frame('guard',50,0,523,623,303,612,10,466,142,-.76),
  guard:frame('guard',641,70,1190,622,883,609,10,1136,207,-.75),
  push:frame('guard',27,633,618,1241,264,1227,9.8,562,880,0),
  lunge:frame('guard',571,790,1252,1219,798,1207,9.8,1199,1137,.44),

  heelR:frame('flight',18,24,590,623,316,610,10.52,526,176,-.78),
  compressR:frame('passing',34,30,593,612,314,592,10.12,519,195,-.8),
  pushR:frame('passing',632,30,1196,612,912,593,10.05,1126,187,-.8),
  floatR:frame('flight',632,630,1220,1172,932,1206,10.43,1153,777,-.78),
  heelL:frame('flight',18,634,590,1225,311,1211,10.52,526,777,-.78),
  compressL:frame('passing',31,641,601,1215,314,1195,10.03,533,788,-.8),
  pushL:frame('passing',633,641,1198,1215,909,1197,9.96,1129,789,-.8),
  floatL:frame('flight',632,24,1220,570,929,608,10.38,1153,176,-.78),
  extendR:frame('run',42,51,607,605,319,621,10,521,196,-.78),
  plantR:frame('stride',39,49,573,601,312,586,10,518,194,-.8),
  passR:frame('run',649,56,1176,611,916,596,10,1119,183,-.81),
  liftR:frame('stride',642,50,1182,610,905,595,10,1123,184,-.8),
  extendL:frame('run',42,665,620,1190,316,1218,10,569,780,-.73),
  plantL:frame('stride',38,660,586,1208,312,1196,10,528,789,-.8),
  passL:frame('run',648,651,1187,1230,908,1215,10,1132,772,-.8),
  liftL:frame('stride',637,650,1184,1140,906,1206,10,1124,784,-.8),

  // Keep the belt at a consistent height above the simulated position.
  // The feet can tuck or extend without lifting the whole sprite twice.
  load:frame('takeoff',122,48,455,575,311,563,9.2,241,101,-1.57),
  pushOff:frame('float',106,63,451,566,309,555,9.45,226,114,-1.62),
  spring:frame('float',700,45,1117,580,913,569,9.6,819,97,-1.7),
  lift:frame('float',105,659,519,1226,335,1217,9.65,214,710,-1.77),
  float:frame('float',713,645,1136,1211,951,1204,9.65,824,694,-1.76),
  // Register the four aiming drawings at the belt so the off hand can
  // reach higher without making the racket or torso bob at the apex.
  rise:frame('aim',104,16,534,619,332,612,10,190,66,-1.75),
  coil:frame('aim',695,15,1139,598,948,587,9.7,789,64,-2.07),
  arch:frame('aim',76,632,522,1217,339,1207,9.7,159,679,-2.18),
  lead:frame('aim',698,643,1158,1223,964,1216,9.7,749,688,-2.67),
  draw:frame('uncoil',67,29,550,592,349,582,9.7,123,94,-3.01),
  pass:frame('uncoil',681,28,1077,599,961,582,9.7,741,105,-3.13),
  cock:frame('accelerate',93,67,485,577,361,573,9.25,157,115,-2.85),
  whip:frame('accelerate',706,20,1097,578,974,573,9.25,814,63,-2.45),
  vertical:frame('accelerate',91,621,485,1236,361,1230,9.25,291,672,-1.62),
  tipForward:frame('accelerate',706,615,1097,1236,974,1230,9.25,970,662,-1.21),
  reachHigh:frame('uncoil',87,616,447,1225,336,1215,9.65,378,657,-.82),
  strikeHigh:frame('uncoil',692,616,1109,1234,906,1224,9.2,1058,657,-.76),
  smash:frame('takeoff',659,579,1074,1202,867,1192,9.2,1022,622,-.72),
  swing:frame('landing',48,31,626,572,298,600,9.7,571,154,-.3),
  snap:frame('landing',644,32,1153,571,874,589,9.6,1105,421,.94),
  // The knee leads the exchange. Keep the relaxed boot below the knee
  // as the trailing heel drops, with the belt registered to the jump arc.
  switchKnees:frame('scissor',72,5,570,598,295,588,9.65,514,47,-.54),
  driveKnee:frame('scissor',643,24,1181,567,865,580,9.65,1122,147,-.22),
  kneeLead:frame('scissor',25,637,595,1156,254,1185,9.65,535,788,-.05),
  relaxAnkle:frame('scissor',637,638,1198,1187,854,1196,9.65,1140,911,.42),
  sweep:frame('wrap',45,10,572,578,260,589,9.7,518,398,.73),
  fold:frame('wrap',644,10,1056,585,861,589,9.7,1014,446,1.36),
  cross:frame('wrap',19,629,402,1208,274,1191,9.7),
  tuck:frame('wrap',649,630,1032,1214,912,1195,9.7),
  trail:frame('descent',68,12,458,540,294,551,9.3),
  lower:frame('descent',689,13,1085,566,948,553,9.3),
  descend:frame('descent',70,640,462,1212,320,1197,9.4),
  toe:frame('descent',707,640,1086,1241,955,1228,9.8),
  turn:frame('landing',75,650,477,1205,335,1191,9.6),
  land:frame('landing',654,653,1077,1205,903,1189,9.6),
  absorb:frame('recover',65,78,491,592,301,577,9.7),
  unwind:frame('recover',649,75,1139,592,897,577,9.7,1086,467,.74),
  level:frame('recover',53,660,596,1216,311,1201,9.7,535,936,0),
  reset:frame('recover',655,653,1166,1216,895,1201,9.7,1108,831,-.61),

  // Register planted strokes between the two boots, so the shifting
  // shoulders and belt don't drag the feet along the floor.
  raiseHead:frame('guarding',635,611,1152,1241,959,1224,10.2,1031,690,-1.41),
  unfold:frame('through',73,20,520,650,345,639,9.04,230,74,-2.16),
  snapForward:frame('through',636,0,1082,650,916,638,8.8,1026,40,-.80),
  swingDown:frame('through',32,667,620,1246,316,1227,9.54,562,884,.2),
  turnWrist:frame('through',628,657,1100,1246,875,1227,9.68,1049,1139,1.35),
  finishTurn:frame('release',65,42,538,606,329,595,10.07),
  releaseElbow:frame('release',640,40,1090,606,889,595,10.05,1023,497,1.31),
  guideGrip:frame('guarding',32,34,560,612,316,597,9.96,493,376,.3),
  liftGrip:frame('release',631,625,1177,1236,896,1221,10.18,1106,861,-.16),
  readyStep:frame('plant',48,20,558,618,319,606,9.7,505,154,-.73),
  openChest:frame('plant',646,16,1194,618,938,606,9.7,802,91,-1.7),
  pointUp:frame('plant',28,632,560,1248,338,1232,9.8,110,677,-2.41),
  loadArm:frame('plant',635,640,1146,1248,973,1232,9.8,692,726,-3.1),
  elbowUp:frame('whip',77,80,478,642,329,633,8.6,180,121,-2.41),
  top:frame('whip',659,0,1053,642,895,633,8.6,919,43,-1.57),
  meet:frame('whip',78,646,578,1240,324,1229,8.8,531,679,-.62),
  press:frame('whip',635,702,1209,1240,881,1230,8.8,1160,740,-.38),
  highArc:frame('brush',12,4,592,620,277,607,10,539,74,-.43),
  flatArc:frame('brush',602,16,1242,620,870,606,10,1183,173,-.03),
  downArc:frame('brush',1,632,624,1228,266,1215,10,569,962,.45),
  hipArc:frame('brush',632,631,1209,1228,890,1215,10,1159,1112,.91),
  across:frame('recenter',77,49,526,607,329,595,10.07),
  returnLow:frame('recenter',635,55,1178,607,885,595,10,1124,457,.65),
  returnFlat:frame('guarding',639,22,1166,608,915,597,10.02,1084,296,0),
  returnUp:frame('recenter',641,626,1144,1234,903,1222,10,1088,770,-.73),
  skim:frame('flick',31,139,609,581,270,559,9.8,557,521,.53),
  liftLow:frame('flick',635,107,1196,581,874,559,9.8,1143,437,.38),
  liftFlat:frame('flick',31,679,633,1218,283,1196,9.8,576,898,0),
  liftUp:frame('flick',648,663,1189,1218,892,1196,9.8,1134,756,-.68),

  overhead:frame('shots',78,0,496,634,307,622,9.05,448,41,-.86),
  drive:frame('shots',640,85,1215,636,786,622,9.3,1158,203,-.08),
  stretch:frame('shots',24,750,724,1199,241,1184,9.35,676,886,0),
  scoop:frame('shots',725,754,1167,1199,924,1185,9.4,1115,1153,.73),
  dig:frame('saves',12,131,605,539,310,530,9.6,74,484,2.67),
  behind:frame('saves',639,12,1170,541,941,533,9.5,697,264,-3.12),
  backhand:frame('saves',64,676,495,1245,322,1230,9.55,186,778,-2.49),
  reach:frame('saves',689,547,1120,1247,930,1234,9.25,818,597,-1.62),
  block:frame('block',47,2,467,625,316,613,10,355,246,0),
  drop:frame('block',647,85,1072,621,895,610,9.7,912,498,1.4),
  jumpBlock:frame('block',32,631,473,1150,306,1176,9.65,414,684,-1.56),
  low:frame('block',593,696,1228,1239,811,1227,9.5,1167,1054,.5)
}

export const options={
  clips:{
    push:[540,970,gallery.push.right,gallery.push.bottom],
    lunge:[gallery.lunge.left,gallery.lunge.top,625,962]
  } as Record<string,[number,number,number,number]>
}
