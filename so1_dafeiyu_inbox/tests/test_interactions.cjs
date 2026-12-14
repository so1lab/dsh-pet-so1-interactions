const test=require('node:test');
const assert=require('node:assert/strict');
const {create,actionsFor,allows}=require('../component/interactions.cjs');
const pet=classic=>({isDestroyed:()=>false,webContents:{
  on(){},send(){},isLoadingMainFrame:()=>false,
  executeJavaScript:async()=>({classic,clips:['猫待机','眨眼'],idle:'猫待机'})
}});
test('角色隔离、回退和重新加载',async()=>{
  const a=pet(true),b=pet(false),config={};
  const pets=new Map([['main',a],['cat',b]]);
  const api=create(pets,config,()=>{},['啊呜吞件','待机呼吸休闲']);
  await new Promise(setImmediate);
  assert.equal(allows(a,'prank'),true);assert.equal(allows(a,'chatPrank'),false);
  assert.equal(actionsFor(a).bite.clip,'啊呜吞件');
  assert.equal(actionsFor(b).bite.clip,'猫待机');
  api.update('cat',{flags:{drop:false},prompt:'温柔',mapping:{bite:'眨眼'}});
  assert.equal(actionsFor(b).bite.clip,'眨眼');
  assert.equal(allows(b,'drop'),false);assert.equal(allows(a,'drop'),true);
  assert.equal(api.style('main'),'');assert.equal(api.style('cat'),'温柔');
  assert.throws(()=>api.update('cat',{mapping:{bite:'../evil'}}));
  create(pets,JSON.parse(JSON.stringify(config)),()=>{},[]);
  await new Promise(setImmediate);
  assert.equal(actionsFor(b).bite.clip,'眨眼');
});
test('写盘失败保留原角色设置',async()=>{
  const p=pet(false);
  const api=create(new Map([['cat',p]]),{},()=>{throw Error('disk')},[]);
  await new Promise(setImmediate);
  assert.throws(()=>api.update('cat',{flags:{qq:false},prompt:'new'}));
  assert.equal(allows(p,'qq'),true);assert.equal(api.style('cat'),'');
});
