// Offline regression checks for the public travel planner. No personal files or network.
const { strict: assert } = require('node:assert');
const { webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const folder = resolve(__dirname, '../Life/travel-planner');
const html = readFileSync(resolve(folder, 'index.html'), 'utf8');
const app = readFileSync(resolve(folder, 'app.js'), 'utf8');

function harness(address) {
  const nodes = {};
  for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
    assert(!nodes[id], 'Duplicate id ' + id);
    nodes[id] = {
      id, value:'', hidden: id === 'copySiteLinkButton', style:{}, events:{},
      addEventListener(kind, f) { this.events[kind] = f; },
      reset() {}, focus() {}, classList:{ toggle() {} },
    };
  }
  const env = {
    console, crypto:webcrypto, location:new URL(address), window:{},
    document:{
      querySelectorAll:query=>query==='[id]' ? Object.values(nodes) : [],
      addEventListener(){}
    },
    localStorage:{ setItem(k,s){env.writes.push(JSON.parse(s));}, getItem(){return null;} },
    navigator:{clipboard:{writeText(s){env.copied=s;}}},
    setTimeout(){}, confirm(m){env.questions.push(m); return env.agree;},
    alert(m){env.notes.push(m);}, writes:[], questions:[], notes:[], agree:false
  };
  const ctx=vm.createContext(env);
  const run = src=>vm.runInContext(src,ctx);
  run(app);
  run('cacheElements(); bindEvents(); state.payload=normalizePayload({trips:[{id:"old",name:"Original",type:"trip"}]});ensureSelection();render()');
  async function importData(input) {
    const target={value:'file',files:[{text:async()=>JSON.stringify(input)}]};
    await nodes.importJsonInput.events.change({target});
    assert.equal(target.value,'');
  }
  return {env,nodes,run,importData};
}

async function test(){
  const {env,nodes,run,importData}=harness('http://127.0.0.1:8788/');
  assert.equal(nodes.copySiteLinkButton.hidden,true);
  assert.equal(nodes.tripIdInput.value,'old');
  nodes.newTripButton.events.click();
  assert.equal(nodes.tripIdInput.value,'');
  assert.equal(run('state.selectedTripId'),'');
  nodes.tripNameInput.value='New';
  await nodes.tripForm.events.submit({preventDefault(){}});
  assert.equal(run('state.payload.trips.length'),2);
  assert.equal(run('state.payload.trips[1].name'),'Original');
  env.agree=true;
  await nodes.deleteTripButton.events.click();
  assert.equal(nodes.tripIdInput.value,'old');
  env.writes=[]; env.questions=[];
  for(const invalid of [{records:[]},[],{trips:[]},[{name:'Rent'}],{trips:[null]},
    {trips:[{name:'A',type:'trip',places:[null]}]},
    {schemaVersion:20,trips:[{name:'X',type:'trip'}]},
    {trips:[{name:'X',id:'a',type:'trip'},{name:'Y',id:'a',type:'trip'}]}]) {
    await importData(invalid);
    assert.equal(env.writes.length,0);
    assert.equal(run('getSelectedTrip().name'),'Original');
  }
  const trip={type:'trip',name:'Weekend',members:['A','B'],budgets:[{amount:160,currency:'CNY'}]};
  env.agree=false;
  await importData({trips:[trip]});
  assert.equal(env.questions.length,1);
  assert.equal(env.writes.length,0);
  env.agree=true;
  await importData({schemaVersion:1,trips:[trip]});
  assert.equal(env.writes[0].trips[0].name,'Weekend');
  assert.match(nodes.perPersonBudget.textContent,/80/);
  assert.equal(run('hasCoordinates({latitude:"",longitude:""})'),false);
  assert.equal(run('hasCoordinates({latitude:0,longitude:0})'),true);
  assert.equal(run('hasCoordinates({latitude:91,longitude:0})'),false);
  env.localStorage.setItem=()=>{throw Error('Quota');};
  await importData([{type:'trip',name:'Lost'}]);
  assert.equal(run('getSelectedTrip().name'),'Weekend');
  const hosted=harness('https://example.org/travel/?private=1#trip');
  await hosted.nodes.copySiteLinkButton.events.click();
  assert.equal(hosted.env.copied,'https://example.org/travel/');
  assert.equal(harness('file:///tmp/index.html').nodes.copySiteLinkButton.hidden,true);
  console.log('PASS: new trip, selection, import guards, cancellation, storage failure, budget, map and share link');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
