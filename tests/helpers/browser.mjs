import './playwright-path.mjs'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'

const port=Number(process.env.SKYBOUND_PORT??3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid SKYBOUND_PORT')
export const baseURL='http://localhost:'+port

export function launchBrowser({webgl=true}={}){
 // Leave executablePath unset to use Playwright's installed headless shell.
 const system='/usr/bin/chromium'
 const executablePath=process.env.SKYBOUND_CHROMIUM||(existsSync(system)?system:undefined)
 const args=['--no-sandbox']
 if(webgl)args.push('--enable-unsafe-swiftshader')
 if(process.env.SKYBOUND_IN_PROCESS_GPU==='1')args.push('--in-process-gpu')
 return chromium.launch({executablePath,args})
}

// Append inside the served module so probes share its lexical scope.
// Only the requesting Playwright page sees the extra code.
const bindings=`
import {T,hasLesson,teach,newLesson,lakeLevel,names,levelKey,canEnter,finish,best,clearTimes,completed,lavaY,OPEN_SUIT,OPEN_CHUTE,toast,formatTime,courses,routes,nearRoad,waterline,riverX,bankDistance,lakeRadius,RUN,WALK} from '/tests/helpers/probe-imports.js'
const {radar}=radarDisplay
const {pickups}=pickupSystem
const {practiceKey}=practiceRuns
const {setTouchSprint}=input
const {dashDots}=aim
const {sky}=lighting
const {guide,motionTrail}=avatar
const {gold,areas,coinAreas,sliceAreas}=collections
const {highland,pathLength,breaks,mountainPath,highlandDetail}=mountain
const {waterMesh,wet}=water
const {collectible}=decks
const {below,edgeReady}=collision
const {clearFlight,requestRespawn,spawn}=recovery
const {gateAt,gateLanding,checkProgress}=gates
const {pressJump,pressPower,releasePower,pressFlow}=charging
const {finishLanding,land}=landing
const {useEquipment,fly}=flightGearControls
// Equip an item for a probe. The suit opens by itself once it is readied and falling.
const wear=id=>{equipment.find(id);equipment.select(id)}
const readySuit=()=>{wear('wingsuit');player.prepared=true}
const openGlider=()=>{wear('glider');if(!player.flight)useEquipment()}
`
export async function injectMain(page,script){
 await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:await response.text()+bindings+script})
 })
}
