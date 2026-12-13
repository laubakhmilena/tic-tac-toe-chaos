"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const classNames = new Set();
const element = {
  innerHTML:"", textContent:"", src:"", alt:"", hidden:false, disabled:false,
  dataset:{}, style:{ width:"", setProperty(){} }, offsetWidth:1, scrollTop:0,
  classList:{ add(...names){names.forEach(n=>classNames.add(n));}, remove(...names){names.forEach(n=>classNames.delete(n));}, toggle(name,on){on?classNames.add(name):classNames.delete(name);}, contains(name){return classNames.has(name);} },
  setAttribute(){}, getAttribute(){return null;}, hasAttribute(){return false;}, addEventListener(){}, focus(){},
  querySelector(){return element;}, querySelectorAll(){return[];},
  getContext(){return{};}, getBoundingClientRect(){return{width:400,height:400,left:0,top:0,right:400,bottom:400};}
};
const storage = new Map();
const localStorage = { getItem:k=>storage.has(k)?storage.get(k):null, setItem:(k,v)=>storage.set(k,String(v)), removeItem:k=>storage.delete(k), clear:()=>storage.clear() };
const document = { querySelector:()=>element, querySelectorAll:()=>[], documentElement:element, body:element, hidden:false, addEventListener(){} };
const context = {
  console, document, localStorage, location:{hostname:""}, navigator:{}, performance:{now:()=>0},
  setTimeout:()=>0, clearTimeout(){}, requestAnimationFrame:fn=>{fn();return 0;}, cancelAnimationFrame(){},
  ResizeObserver:class{observe(){}}, devicePixelRatio:1, addEventListener(){}
};
context.window=context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,"..","script.js"),"utf8"),context,{filename:"script.js"});
const run = code => vm.runInContext(code,context);
function reset(){ storage.clear(); run('save=defaultSave();game=null;selectedMode="classic";setupOpponent="friend";setupDifficulty="medium";botThinking=false;inputLocked=false;sdk=null;save.soundEnabled=false;save.musicEnabled=false;save.vibrationEnabled=false;'); }

const tests=[];
function test(name,fn){tests.push([name,fn]);}

test("начинает классическую партию с пустым полем 3×3",()=>{reset();const g=run('createGame("classic","friend","medium")');assert.equal(g.board.length,9);assert.ok(g.board.every(v=>v===""));assert.equal(g.turn,"X");});
test("распознаёт все восемь выигрышных линий в классическом режиме",()=>{reset();const lines=run('WIN3.map(line=>line.slice())');for(const line of lines){const board=Array(9).fill("");line.forEach(i=>board[i]="X");context.boardForTest=board;const result=run('check3(boardForTest)');assert.equal(result.winner,"X");assert.deepEqual([...result.line],[...line]);}});
test("не определяет победителя на поле без выигрышной линии",()=>{reset();context.boardForTest=["X","O","X","O","X","O","O","X",""];assert.equal(run('check3(boardForTest)'),null);});
test("сложный бот делает ход, который сразу выигрывает партию",()=>{reset();run('game=createGame("classic","bot","hard");game.board=["O","O","","X","X","","","",""]');assert.equal(run('chooseClassicBot()'),2);});
test("средний бот блокирует победу игрока следующим ходом",()=>{reset();run('game=createGame("classic","bot","medium");game.board=["X","X","","O","","","","",""]');assert.equal(run('chooseClassicBot()'),2);});
test("хранит порядок ходов игроков раздельно в исчезающем режиме",()=>{reset();const g=run('createGame("disappearing","friend","medium")');assert.deepEqual([...g.queues.X],[]);assert.deepEqual([...g.queues.O],[]);assert.notEqual(g.queues.X,g.queues.O);});
test("разрешает ход только на активном мини-поле",()=>{reset();run('game=createGame("strategic","friend","medium");game.activeMini=4');const moves=run('strategicValidMoves()');assert.equal(moves.length,9);assert.ok(moves.every(([mini])=>mini===4));});
test("принимает корректное и отклоняет повреждённое сохранение стратегического режима",()=>{reset();run('game=createGame("strategic","friend","medium");var strategicSave=serializeCurrentGame()');assert.equal(run('validateUnfinished(strategicSave,"strategic")'),true);run('strategicSave.boards[0]=["X"]');assert.equal(run('validateUnfinished(strategicSave,"strategic")'),false);});
test("распознаёт пять знаков в ряд по трём направлениям",()=>{reset();for(const entries of [
  [[0,0],[1,0],[2,0],[3,0],[4,0]],
  [[0,0],[0,1],[0,2],[0,3],[0,4]],
  [[0,0],[1,1],[2,2],[3,3],[4,4]],
  [[0,0],[1,-1],[2,-2],[3,-3],[4,-4]]
]){context.entriesForTest=entries;const length=run('var m=new Map(entriesForTest.map(p=>[`${p[0]},${p[1]}`,"X"]));infiniteWinAt(entriesForTest[2][0],entriesForTest[2][1],"X",m)?.length||0');assert.equal(length,5);}});
test("начинает бесконечное поле с центра и не предлагает занятые клетки",()=>{reset();run('game=createGame("infinite","friend","medium")');assert.deepEqual([...run('infiniteCandidates()[0]')],[0,0]);run('game.moves.set("0,0","X")');const candidates=run('infiniteCandidates()');assert.ok(candidates.length>0);assert.ok(!candidates.some(([x,y])=>x===0&&y===0));});
test("бот выбирает выигрышный ход на бесконечном поле",()=>{reset();run('game=createGame("infinite","bot","hard");for(let x=0;x<4;x++)game.moves.set(`${x},0`,"O")');const move=run('chooseInfiniteBot()');assert.ok((move[0]===-1||move[0]===4)&&move[1]===0);});
test("отклоняет сохранение с числом ходов больше 1200",()=>{reset();run('game=createGame("infinite","friend","medium");for(let i=0;i<1201;i++)game.moves.set(`${i},0`,i%2?"O":"X")');assert.equal(run('serializeCurrentGame()'),null);});
test("восстанавливает мини-поля независимо друг от друга",()=>{reset();run('game=createGame("strategic","friend","medium");game.boards[0][0]="X";var savedStrategic=serializeCurrentGame();var restoredStrategic=restoreGame(savedStrategic);restoredStrategic.boards[0][0]="O"');assert.equal(run('savedStrategic.boards[0][0]'),"X");});

let passed=0;
for(const [name,fn] of tests){try{fn();passed++;console.log(`PASS ${name}`);}catch(error){console.error(`FAIL ${name}`);throw error;}}
console.log(`\n${passed}/${tests.length} tests passed`);
