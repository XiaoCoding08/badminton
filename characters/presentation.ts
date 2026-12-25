import type {Hero} from './registry'
import type {DrawBody} from './common/render'
import type {Ctx} from '../client/pixels'
import * as naiwa from './naiwa/renderer'
import {awaken as naiwaAwaken} from './naiwa/effects'
import * as storm from './storm/renderer'
import {awaken as stormAwaken} from './storm/effects'
import * as magician from './magician/renderer'
import {awaken as magicianAwaken} from './magician/effects'
import * as engineer from './engineer/renderer'
import {awaken as engineerAwaken} from './engineer/effects'

type Presentation={
  prepare:(sheets:Record<string,CanvasImageSource>)=>void
  draw:DrawBody
  awaken:(c:Ctx,t:number,color:string,pulse:number)=>void
}

// Keep browser-only code out of the simulation and its Node tests.
export const presentation:Record<Hero,Presentation>={
  naiwa:{prepare:naiwa.prepare,draw:naiwa.draw,awaken:naiwaAwaken},
  storm:{prepare:storm.prepare,draw:storm.draw,awaken:stormAwaken},
  magician:{prepare:magician.prepare,draw:magician.draw,awaken:magicianAwaken},
  engineer:{prepare:engineer.prepare,draw:engineer.draw,awaken:engineerAwaken}
}
