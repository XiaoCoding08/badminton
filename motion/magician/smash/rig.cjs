// Keep the jump-smash entry point usable by standalone pose inspectors.
const rig=require('../rig.cjs')
const {skeleton}=require('./pose.cjs')
module.exports={...rig,createRig:()=>rig.createRig(skeleton)}
