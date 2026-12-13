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
  setAttribute(){}, getAttribute(){return null;}, addEventListener(){}, focus(){},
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
const today = run("localDateKey()");
function reset() {
  storage.clear();
  run(`save=defaultSave();currentScreen="home";selectedPetFood="fish";pendingUnlocks=[];sdk=null;save.soundEnabled=false;save.musicEnabled=false;save.vibrationEnabled=false;save.lastPetDailyGiftDate="${today}";save.petDailyQuestDate="${today}";save.petDailyQuest="matches";save.petRewardedAdsDate="${today}";`);
}

const tests = [];
function test(name, fn){tests.push([name,fn]);}

test("в новой игре открыта только классическая тема",()=>{reset();assert.deepEqual([...run("save.unlockedThemes")],["classic"]);assert.equal(run("save.selectedTheme"),"classic");});
test("сохраняет разблокированные темы при обновлении сохранения",()=>{reset();storage.set("ticTacToeChaosSave",JSON.stringify({saveVersion:3,selectedTheme:"sun-moon",unlockedThemes:["classic","sun-moon"],totalGamesPlayed:2}));const migrated=run("loadSave()");assert.ok(migrated.unlockedThemes.includes("sun-moon"));assert.equal(migrated.selectedTheme,"sun-moon");});
test("возвращает классическую тему, если выбранная не существует",()=>{reset();storage.set("ticTacToeChaosSave",JSON.stringify({selectedTheme:"missing",unlockedThemes:["classic","missing"]}));assert.equal(run("loadSave().selectedTheme"),"classic");});
test("добавляет начальные данные питомца в старое сохранение",()=>{reset();storage.set("ticTacToeChaosSave",JSON.stringify({saveVersion:3,selectedTheme:"classic",unlockedThemes:["classic"]}));const migrated=run("loadSave()");assert.equal(migrated.petFriendshipPoints,0);assert.equal(migrated.petFriendshipLevel,1);assert.deepEqual([...migrated.unlockedPetAccessories],[]);assert.equal(migrated.selectedPetAccessory,null);});
test("разблокирует темы при выполнении условий достижений",()=>{reset();run("save.totalGamesPlayed=3;save.totalWinsAgainstBot=3;save.disappearingBestStreak=3;save.strategicStats.wins=1;save.infiniteStats.wins=1;evaluateUnlocks()");assert.deepEqual(new Set(run("save.unlockedThemes")),new Set(["classic","sun-moon","cloud-star","cat-yarn","fire-water","space","forest"]));assert.ok(!run("save.unlockedThemes").includes("coffee-donut"));run("save.totalWinsAgainstBot=5;evaluateUnlocks()");assert.ok(run("save.unlockedThemes").includes("coffee-donut"));});
test("начисляет за победу, ничью и поражение 3, 2 и 1 лапку; за игру с другом — 1",()=>{assert.equal(run('petMatchPoints("bot","X")'),3);assert.equal(run('petMatchPoints("bot","draw")'),2);assert.equal(run('petMatchPoints("bot","O")'),1);assert.equal(run('petMatchPoints("friend","X")'),1);});
test("после поражения не отнимает очки дружбы и выбирает поддерживающее настроение",()=>{reset();run(`save.petDailyQuestDate="${today}";save.lastPetDailyGiftDate="${today}";save.petRewardedAdsDate="${today}";save.petDailyQuest="matches";game={mode:"classic",opponent:"bot"};awardPetMatch("O")`);assert.equal(run("save.petFriendshipPoints"),1);assert.equal(run("save.petMood"),"supportive");});
test("начисляет одну лапку за игру с другом",()=>{reset();run(`save.petDailyQuestDate="${today}";save.lastPetDailyGiftDate="${today}";save.petDailyQuest="matches";game={mode:"classic",opponent:"friend"};awardPetMatch("X")`);assert.equal(run("save.petFriendshipPoints"),1);});
test("при 10 лапках повышает уровень и даёт сундук",()=>{reset();run("save.petFriendshipPoints=9;addPetPoints(1)");assert.equal(run("save.petFriendshipLevel"),2);assert.equal(run("save.petFriendshipPoints"),0);assert.equal(run("save.unopenedPetChest"),true);});
// Фиксируем бросок редкости и выбираем первый вариант, чтобы тест не зависел от случайности.
function openChestWithRoll(roll) {
  const random = run("Math.random");
  let first = true;
  context.__testRandom = () => {
    if (!first) return 0;
    first = false;
    return roll;
  };
  run("Math.random = __testRandom");
  try { run("openPetChest()"); }
  finally {
    context.__originalRandom = random;
    run("Math.random = __originalRandom");
    delete context.__testRandom;
    delete context.__originalRandom;
  }
}

test("редкие сундуки открывают разные настроения", () => {
  reset();
  const before = [...run("save.unlockedPetMoods")];
  const expected = [...run("PET_MOODS.filter(mood => mood.art && !save.unlockedPetMoods.includes(mood.id)).map(mood => mood.id)")].slice(0, 2);
  assert.equal(expected.length, 2);
  for (let i = 0; i < 2; i++) {
    run("save.petFriendshipPoints = 9; addPetPoints(1)");
    openChestWithRoll(0.99);
    assert.equal(run("save.unopenedPetChest"), false);
  }
  assert.deepEqual([...run("save.unlockedPetMoods")], [...before, ...expected]);
  assert.equal(run("save.petChestRewardCount"), 2);
});

test("когда все настроения открыты, сундук даёт печенье один раз", () => {
  reset();
  run("save.unlockedPetMoods = PET_MOODS.filter(mood => mood.art).map(mood => mood.id); save.unopenedPetChest = true");
  const before = run("save.petFoodInventory.cookie");
  openChestWithRoll(0.99);
  openChestWithRoll(0.99);
  assert.equal(run("save.petFoodInventory.cookie") - before, 1);
  assert.equal(run("save.petFriendshipPoints"), 0);
  assert.equal(run("save.petChestRewardCount"), 1);
  assert.equal(run("save.unopenedPetChest"), false);
});

test("при кормлении расходует еду и начисляет лапки",()=>{reset();run("save.petFoodInventory.cake=1;selectedPetFood='cake';feedPet()");assert.equal(run("save.petFoodInventory.cake"),0);assert.equal(run("save.petFriendshipPoints"),3);});
test("даёт лапку только за первое поглаживание в сеансе",()=>{reset();run("petPet();petPet()");assert.equal(run("save.petFriendshipPoints"),1);assert.equal(run("save.petFirstPettingSessionClaimed"),true);});
test("выдаёт ежедневный подарок один раз в день",()=>{reset();run("save.lastPetDailyGiftDate='';ensurePetDay(false)");const once={points:run("save.petFriendshipPoints"),food:run("Object.values(save.petFoodInventory).reduce((a,b)=>a+b,0)")};run("ensurePetDay(false)");assert.equal(run("save.petFriendshipPoints"),once.points);assert.equal(run("Object.values(save.petFoodInventory).reduce((a,b)=>a+b,0)"),once.food);assert.equal(once.points,2);assert.equal(once.food,1);});
test("сохраняет ежедневное задание в пределах дня",()=>{reset();run("save.petDailyQuestDate='';ensurePetDay(false)");const id=run("save.petDailyQuest");run("ensurePetDay(false)");assert.equal(run("save.petDailyQuest"),id);});
test("начисляет награду за ежедневное задание один раз",()=>{reset();run(`save.petDailyQuestDate="${today}";save.lastPetDailyGiftDate="${today}";save.petDailyQuest="matches";save.petDailyQuestProgress.matches=2;game={mode:"classic",opponent:"bot"};updatePetQuestAfterGame("O")`);const once={points:run("save.petFriendshipPoints"),food:run("Object.values(save.petFoodInventory).reduce((a,b)=>a+b,0)")};run("updatePetQuestAfterGame('O')");assert.equal(run("save.petFriendshipPoints"),once.points);assert.equal(run("Object.values(save.petFoodInventory).reduce((a,b)=>a+b,0)"),once.food);assert.equal(run("save.petDailyQuestCompleted"),true);});
test("не выдаёт награду при ошибке рекламы",()=>{reset();run(`save.petDailyQuestDate="${today}";save.lastPetDailyGiftDate="${today}";save.petRewardedAdsDate="${today}";sdk={adv:{showRewardedVideo:({callbacks})=>callbacks.onError()}};claimRewardedTreat()`);assert.equal(run("save.petFriendshipPoints"),0);assert.equal(run("save.petFoodInventory.cookie"),0);});
test("ограничивает рекламные награды тремя",()=>{reset();run(`save.petDailyQuestDate="${today}";save.lastPetDailyGiftDate="${today}";save.petRewardedAdsDate="${today}";sdk={adv:{showRewardedVideo:({callbacks})=>{callbacks.onRewarded();callbacks.onClose()}}};claimRewardedTreat();claimRewardedTreat();claimRewardedTreat();claimRewardedTreat()`);assert.equal(run("save.petRewardedAdsToday"),3);assert.equal(run("save.petFoodInventory.cookie"),3);assert.equal(run("save.petFriendshipPoints"),6);});
test("восстанавливает положение и масштаб камеры на бесконечном поле",()=>{reset();run("game=createGame('infinite','friend','medium');game.moves.set('2,-3','X');game.zoom=1.42;game.offsetX=123;game.offsetY=-45;var cameraSave=serializeCurrentGame();var cameraRestored=restoreGame(cameraSave)");assert.equal(run("cameraRestored.zoom"),1.42);assert.equal(run("cameraRestored.offsetX"),123);assert.equal(run("cameraRestored.offsetY"),-45);assert.equal(run("cameraRestored.moves.get('2,-3')"),"X");});

let passed=0;
for(const [name,fn] of tests){try{fn();passed++;console.log(`PASS ${name}`);}catch(error){console.error(`FAIL ${name}`);throw error;}}
console.log(`\n${passed}/${tests.length} tests passed`);
