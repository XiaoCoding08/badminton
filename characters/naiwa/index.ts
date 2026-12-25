import {config} from './config.ts'
import type {Skill} from '../skill.ts'

// L is resolved before a normal racket contact in Match.castLaugh.
const ability:Skill={}
export default {...config,ability}
