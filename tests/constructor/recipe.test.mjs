import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../../js/constructor/catalog.js';
import { presets } from '../../js/constructor/presets.js';
import { createInitialState, createStore } from '../../js/constructor/state.js';
import { applyPreset, createFromScratch, resetConfiguration, getRecipeStatus, getRecipeName, sameRecipeParameters } from '../../js/constructor/engines/recipe.js';
import { parseControlNumber } from '../../js/constructor/ui/events.js';

for (const preset of presets) test(`atomically apply ${preset.id}, preserving mode and complete specialty`, () => {
    const store = createStore();
    store.dispatch({ type: 'SET_MODE', mode: 'specialty' });
    store.dispatch({ type: 'CREATE_FROM_SCRATCH' });
    const before = store.getState(); let updates = 0;
    store.subscribe(() => updates++);
    const next = store.dispatch({ type: 'APPLY_PRESET', recipeId: preset.id });
    for (const key of Object.keys(preset.configuration)) assert.deepEqual(next[key], preset.configuration[key]);
    assert.equal(next.mode, 'specialty'); assert.equal(next.specialty, before.specialty);
    assert.equal(next.recipeId, preset.id); assert.equal(getRecipeStatus(next), 'original');
    assert.equal(updates, 1);
});

test('identity is derived, reversible and unaffected by mode/specialty/cup', () => {
    const store = createStore();
    store.dispatch({ type: 'SET_WATER_VOLUME', volumeMl: 10 });
    assert.equal(store.getState().recipeId, 'recipe-cappuccino');
    assert.equal(getRecipeStatus(store.getState()), 'modified');
    assert.match(getRecipeName(store.getState()), /Модифікований рецепт/);
    store.dispatch({ type: 'SET_WATER_VOLUME', volumeMl: 0 });
    store.dispatch({ type: 'SET_MODE', mode: 'specialty' });
    store.dispatch({ type: 'SET_CUP_MODE', selectionMode: 'manual' });
    assert.equal(getRecipeStatus(store.getState()), 'original');
    assert.equal(getRecipeName(store.getState()), 'Капучино');
    const state = structuredClone(store.getState()); state.specialty.components.reverse();
    assert.equal(getRecipeStatus(state), 'original');
});

test('semantic comparison ignores syrup order and zero-quantity ingredient entries', () => {
    const a = createInitialState();
    a.syrups = [{ syrupId:'syrup-vanilla',volumeMl:5 }, { syrupId:'syrup-caramel',volumeMl:10 }];
    a.extras = [{ extraId:'extra-cinnamon',amountG:1 }];
    const b = structuredClone(a); b.syrups.reverse(); b.extras.reverse();
    b.syrups.push({ syrupId:'syrup-hazelnut',volumeMl:0 });
    b.extras.push({ extraId:'extra-cinnamon',amountG:0 });
    assert(sameRecipeParameters(a,b));
    b.syrups[0].volumeMl += 5; assert(!sameRecipeParameters(a,b));
});

test('scratch starts empty, preserves specialty, permits zero espresso and remains custom', () => {
    const store = createStore(); store.dispatch({type:'SET_MODE',mode:'specialty'});
    const before = store.getState(); const next = store.dispatch({type:'CREATE_FROM_SCRATCH'});
    assert.equal(next.recipeId,null); assert.equal(next.coffee.shots,0);
    assert.deepEqual(next.milk,{typeId:null,volumeMl:0}); assert.equal(next.water.volumeMl,0);
    assert.deepEqual(next.syrups,[]); assert.deepEqual(next.extras,[]);
    assert.equal(next.temperature,'hot'); assert.deepEqual(next.cup,{selectionMode:'auto',manualSizeId:null});
    assert.equal(next.mode,'specialty'); assert.equal(next.specialty,before.specialty);
    assert.equal(getRecipeStatus(next),'custom'); assert.equal(getRecipeName(next),'Власний рецепт');
});

for (const recipeId of ['recipe-latte', null]) test(`PD-022 reset ${recipeId ?? 'scratch'} restores only recipe fields`, () => {
    const store = createStore();
    store.dispatch(recipeId ? {type:'APPLY_PRESET',recipeId} : {type:'CREATE_FROM_SCRATCH'});
    store.dispatch({type:'SET_MODE',mode:'specialty'}); const expected = store.getState();
    store.dispatch({type:'SET_COFFEE_SHOTS',shots:3});
    store.dispatch({type:'SET_MILK_VOLUME',volumeMl:50});
    store.dispatch({type:'SET_MILK_TYPE',typeId:'milk-oat'});
    store.dispatch({type:'SET_WATER_VOLUME',volumeMl:40});
    store.dispatch({type:'SET_SYRUP_VOLUME',syrupId:'syrup-vanilla',volumeMl:10});
    store.dispatch({type:'TOGGLE_EXTRA',extraId:'extra-cinnamon',enabled:true});
    store.dispatch({type:'SET_TEMPERATURE',temperature:'iced'});
    store.dispatch({type:'SET_CUP_MODE',selectionMode:'manual'});
    store.dispatch({type:'SET_MANUAL_CUP',sizeId:'cup-l'});
    let calls=0; store.subscribe(()=>calls++);
    const result=store.dispatch({type:'RESET_CONFIGURATION'});
    assert.deepEqual(result,expected); assert.equal(result.specialty,expected.specialty); assert.equal(calls,1);
});

test('espresso accepts integer boundaries and rejects fractional, negative and nonnumeric shots', () => {
    const store=createStore();
    for(const shots of [0,3,2,1])assert.equal(store.dispatch({type:'SET_COFFEE_SHOTS',shots}).coffee.shots,shots);
    const before=store.getState();let calls=0;store.subscribe(()=>calls++);
    for(const shots of [-1,4,.5,NaN,Infinity,-Infinity,'2',null,undefined])assert.equal(store.dispatch({type:'SET_COFFEE_SHOTS',shots}),before);
    assert.equal(calls,0);
});

test('milk from zero selects catalog default, changes type without volume changes, and clears at zero', () => {
    const store=createStore();store.dispatch({type:'APPLY_PRESET',recipeId:'recipe-espresso'});
    const empty=store.getState();assert.equal(store.dispatch({type:'SET_MILK_TYPE',typeId:'milk-oat'}),empty);
    assert.deepEqual(store.dispatch({type:'SET_MILK_VOLUME',volumeMl:5}).milk,{typeId:catalog.defaultMilkId,volumeMl:5});
    assert.deepEqual(store.dispatch({type:'SET_MILK_TYPE',typeId:'milk-soy'}).milk,{typeId:'milk-soy',volumeMl:5});
    const before=store.getState();assert.equal(store.dispatch({type:'SET_MILK_TYPE',typeId:'unknown'}),before);
    assert.deepEqual(store.dispatch({type:'SET_MILK_VOLUME',volumeMl:0}).milk,{typeId:null,volumeMl:0});
});

for(const [type,key] of [['SET_MILK_VOLUME','milk'],['SET_WATER_VOLUME','water']])test(`${key} range, steps and malformed values`,()=>{
    const store=createStore();
    for(const volumeMl of [0,300,125])assert.equal(store.dispatch({type,volumeMl})[key].volumeMl,volumeMl);
    const before=store.getState();let calls=0;store.subscribe(()=>calls++);
    for(const volumeMl of [-5,305,1,12.5,NaN,Infinity,'5',null])assert.equal(store.dispatch({type,volumeMl}),before);
    assert.equal(calls,0);
});

test('multiple syrups have independent quantities, unique IDs, replacement and zero removal',()=>{
    const store=createStore();const set=(syrupId,volumeMl)=>store.dispatch({type:'SET_SYRUP_VOLUME',syrupId,volumeMl});
    set('syrup-vanilla',15);set('syrup-caramel',25);const full=store.getState();
    assert.equal(full.syrups.length,2);assert.equal(full.syrups.reduce((sum,item)=>sum+item.volumeMl,0),40);
    let calls=0;store.subscribe(()=>calls++);
    for(const [id,n] of [['syrup-vanilla',45],['syrup-vanilla',7],['unknown',0],['syrup-vanilla',Infinity]])assert.equal(set(id,n),full);
    assert.equal(calls,0);
    set('syrup-vanilla',40);
    assert.deepEqual(store.getState().syrups,[{syrupId:'syrup-caramel',volumeMl:25},{syrupId:'syrup-vanilla',volumeMl:40}]);
    set('syrup-caramel',10);set('syrup-vanilla',20);
    assert.equal(store.getState().syrups.length,2);
    set('syrup-vanilla',0);assert.deepEqual(store.getState().syrups,[{syrupId:'syrup-caramel',volumeMl:10}]);
});

test('extras are one catalog-defined standard portion and idempotent checkbox actions',()=>{
    const store=createStore();
    for(const extra of catalog.extras){
        store.dispatch({type:'TOGGLE_EXTRA',extraId:extra.id,enabled:true});
        assert.equal(store.getState().extras.find(item=>item.extraId===extra.id).amountG,extra.standardPortionG);
    }
    const selected=store.getState();assert.equal(store.dispatch({type:'TOGGLE_EXTRA',extraId:'extra-cinnamon',enabled:true}),selected);
    assert.equal(store.dispatch({type:'TOGGLE_EXTRA',extraId:'unknown',enabled:true}),selected);
    assert.equal(store.dispatch({type:'TOGGLE_EXTRA',extraId:'extra-cinnamon',enabled:'true'}),selected);
    store.dispatch({type:'TOGGLE_EXTRA',extraId:'extra-cinnamon',enabled:false});assert.equal(store.getState().extras.length,0);
});

test('temperature and manual cup transitions never change ingredients',()=>{
    const store=createStore();const initial=store.getState();
    store.dispatch({type:'SET_TEMPERATURE',temperature:'iced'});
    assert.equal(store.getState().milk,initial.milk);assert.equal(store.getState().coffee,initial.coffee);
    assert.equal(getRecipeStatus(store.getState()),'modified');
    store.dispatch({type:'SET_TEMPERATURE',temperature:'hot'});assert.equal(getRecipeStatus(store.getState()),'original');
    assert.deepEqual(store.dispatch({type:'SET_CUP_MODE',selectionMode:'manual'}).cup,{selectionMode:'manual',manualSizeId:'cup-s'});
    assert.equal(store.dispatch({type:'SET_MANUAL_CUP',sizeId:'cup-l'}).cup.manualSizeId,'cup-l');
    assert.deepEqual(store.dispatch({type:'SET_CUP_MODE',selectionMode:'auto'}).cup,{selectionMode:'auto',manualSizeId:null});
    const before=store.getState();assert.equal(store.dispatch({type:'SET_MANUAL_CUP',sizeId:'cup-m'}),before);
    for(const action of [{type:'SET_MANUAL_CUP',sizeId:'unknown'},{type:'SET_CUP_MODE',selectionMode:'unknown'},{type:'SET_TEMPERATURE',temperature:90},{type:'APPLY_PRESET',recipeId:'unknown'}])assert.equal(store.dispatch(action),before);
});

test('engine functions, Store snapshots and templates are immutable across all recipe operations',()=>{
    const store=createStore(),initial=store.getState(),serialized=JSON.stringify(initial),templates=JSON.stringify(presets);
    for(const next of [applyPreset(initial,'recipe-latte'),createFromScratch(initial),resetConfiguration(initial)])assert.notEqual(next,initial);
    assert.equal(applyPreset(initial,'unknown'),initial);
    store.dispatch({type:'SET_SYRUP_VOLUME',syrupId:'syrup-vanilla',volumeMl:10});const withSyrup=store.getState();
    store.dispatch({type:'SET_SYRUP_VOLUME',syrupId:'syrup-vanilla',volumeMl:20});assert.equal(withSyrup.syrups[0].volumeMl,10);
    assert.throws(()=>{store.getState().syrups[0].volumeMl=40;},TypeError);
    assert.equal(JSON.stringify(initial),serialized);assert.equal(JSON.stringify(presets),templates);
});

test('number conversion never coerces empty or invalid HTML values to zero',()=>{
    for(const raw of ['', ' ', 'NaN','Infinity','0x10','12ml',null,undefined])assert.equal(parseControlNumber(raw),null);
    assert.equal(parseControlNumber('0'),0);assert.equal(parseControlNumber('125'),125);
    assert.equal(parseControlNumber('2.5'),2.5); // reducer rejects unsupported steps
});
