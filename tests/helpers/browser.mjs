import './playwright-path.mjs'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'

const port=Number(process.env.SKYBOUND_PORT??3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid SKYBOUND_PORT')
export const baseURL='http://localhost:'+port

// The game waits for its loading screen to paint, but tests expect a built game at the page's
// load event. An open document holds that event back until the game is built or has failed.
const holdLoad=()=>addEventListener('DOMContentLoaded',()=>{
 const screen=document.getElementById('loading')
 // Versions before the Play button used a popover, and the full check compares with those.
 const ready=()=>screen.matches(':modal,[popover],.failed')
 if(!screen||ready())return
 const frame=document.createElement('iframe')
 frame.hidden=true
 document.body.append(frame)
 frame.contentDocument.open()
 new MutationObserver((_,observer)=>{
  if(!ready())return
  observer.disconnect()
  frame.remove()
 }).observe(screen,{attributes:true})
})

// Tests start with the loading screen gone, so it never covers a screenshot.
// Pass loading to keep it.
export async function launchBrowser({webgl=true,loading=false}={}){
 // Leave executablePath unset to use Playwright's installed headless shell.
 const system='/usr/bin/chromium'
 const executablePath=process.env.SKYBOUND_CHROMIUM||(existsSync(system)?system:undefined)
 const args=['--no-sandbox']
 const mac=process.platform==='darwin'
 // Drawing on the processor is many times slower, so only do it where there may be no graphics card.
 if(webgl)args.push(...mac?['--use-angle=metal','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader'])
 // On macOS a separate GPU process can stall while the game loads.
 if((process.env.SKYBOUND_IN_PROCESS_GPU??(mac?'1':'0'))==='1')args.push('--in-process-gpu')
 const browser=await chromium.launch({executablePath,args})
 // Playwright's browser.newPage() calls newContext() too.
 const newContext=browser.newContext.bind(browser)
 browser.newContext=async options=>{
  const context=await newContext(options)
  await context.addInitScript(holdLoad)
  if(!loading)await context.addInitScript(()=>addEventListener('load',()=>document.getElementById('loading')?.remove()))
  return context
 }
 return browser
}

// Append inside the served module so probes share its lexical scope.
// Only the requesting Playwright page sees the extra code.
const bindings=`
import {T,hasLesson,teach,newLesson,lakeLevel,names,levelKey,canEnter,finish,best,clearTimes,completed,lavaY,OPEN_SUIT,OPEN_CHUTE,OPEN_DOME,parachuteCarry,toast,formatTime,courses,routes,nearRoad,waterline,riverX,bankDistance,lakeRadius,RUN,WALK} from '/tests/helpers/probe-imports.js'
const {radar}=radarDisplay
const {pickups}=pickupSystem
const {practiceKey}=practiceRuns
const {setTouchSprint}=input
const {dashDots}=aim
const {sky}=lighting
const {guide}=avatar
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
