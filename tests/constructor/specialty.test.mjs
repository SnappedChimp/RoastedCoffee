import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createInitialState } from '../../js/constructor/state.js';
import { catalog } from '../../js/constructor/catalog.js';
import { validateBlend, changeBlend, describeBlend } from '../../js/constructor/engines/blend.js';
import { calculateSensory } from '../../js/constructor/engines/sensory.js';
import { deriveResults } from '../../js/constructor/engines/validation.js';
import { previewLayers } from '../../js/constructor/ui/preview.js';

const specialtyStore = () => { const store=createStore();store.dispatch({type:'SET_MODE',mode:'specialty'});return store; };
test('Single Origin is one available roast at 100%, with proportional bean pricing', () => {
    const store=specialtyStore();
    store.dispatch({type:'SET_BLEND_TYPE',blendType:'single-origin'});
    store.dispatch({type:'SET_BLEND_COMPONENT',index:0,roastVariantId:'ethiopia-light'});
    const state=store.getState(), result=deriveResults(state);
    assert.deepEqual(state.specialty.components,[{roastVariantId:'ethiopia-light',percentage:100}]);
    assert.equal(result.pricing.totalKop,6190);
    assert.equal(result.pricing.lines.filter(line=>catalog.roastVariants.some(v=>v.id===line.id)).length,1);
    assert.equal(result.sensory.acidity,5);
});
test('Signature restores exact catalog template and cannot be edited', () => {
    const store=specialtyStore();
    store.dispatch({type:'SET_BLEND_TYPE',blendType:'custom-blend'});
    store.dispatch({type:'SET_BLEND_TYPE',blendType:'signature-blend'});
    const before=store.getState();
    store.dispatch({type:'SET_BLEND_COMPONENT',index:0,roastVariantId:'ethiopia-light'});
    store.dispatch({type:'SET_BLEND_SHARE',percentage:50});
    assert.equal(store.getState(),before);
    assert.deepEqual(before.specialty.components,catalog.blends[0].components);
});
for (const percentage of [10,50,90]) test('Custom Blend '+percentage+'/'+(100-percentage), () => {
    const store=specialtyStore();
    store.dispatch({type:'SET_BLEND_TYPE',blendType:'custom-blend'});
    assert.deepEqual(store.getState().specialty.components.map(c=>c.percentage),[50,50]);
    store.dispatch({type:'SET_BLEND_SHARE',percentage});
    assert.deepEqual(store.getState().specialty.components.map(c=>c.percentage),[percentage,100-percentage]);
    assert.equal(deriveResults(store.getState()).isValid,true);
    assert.equal(deriveResults(store.getState()).pricing.totalKop,6010-1.8*percentage);
});
test('invalid IDs, duplicate roasts and invalid shares are no-ops without notifications', () => {
    const store=specialtyStore();store.dispatch({type:'SET_BLEND_TYPE',blendType:'custom-blend'});
    const before=store.getState();let calls=0;store.subscribe(()=>calls++);
    for (const roastVariantId of ['unknown','guatemala-dark',before.specialty.components[1].roastVariantId]) {
        store.dispatch({type:'SET_BLEND_COMPONENT',index:0,roastVariantId});
    }
    for (const percentage of [NaN,Infinity,-10,0,15,100,'50']) store.dispatch({type:'SET_BLEND_SHARE',percentage});
    assert.equal(store.getState(),before);assert.equal(calls,0);
    for (const components of [
        [{roastVariantId:'brazil-medium',percentage:50},{roastVariantId:'brazil-medium',percentage:50}],
        [{roastVariantId:'brazil-medium',percentage:40},{roastVariantId:'colombia-medium',percentage:40}],
        [{roastVariantId:'guatemala-dark',percentage:100}]
    ]) assert(validateBlend({blendType:'custom-blend',components}).length);
});
test('weighted sensory profile is independent of milk, syrup and extras', () => {
    const state=createInitialState();state.mode='specialty';
    assert.deepEqual(calculateSensory(state.specialty),{acidity:2.3,sweetness:4,bitterness:3,body:4,aroma:3.3});
    const before=deriveResults(state).sensory;
    state.milk.volumeMl=200;state.syrups=[{syrupId:'syrup-vanilla',volumeMl:10}];
    assert.deepEqual(deriveResults(state).sensory,before);
    state.coffee.shots=0;assert.equal(deriveResults(state).sensory,null);
    const source=structuredClone(catalog);source.roastVariants.find(v=>v.id==='brazil-medium').sensory.aroma=NaN;
    assert.equal(calculateSensory(state.specialty,source),null);
});
test('Preserve & Suspend and Recipe Reset retain specialty, snapshots stay immutable', () => {
    const store=specialtyStore();store.dispatch({type:'SET_BLEND_TYPE',blendType:'custom-blend'});
    store.dispatch({type:'SET_BLEND_COMPONENT',index:0,roastVariantId:'ethiopia-light'});
    store.dispatch({type:'SET_BLEND_SHARE',percentage:90});
    const snapshot=store.getState(),saved=structuredClone(snapshot.specialty);
    store.dispatch({type:'SET_MODE',mode:'classic'});
    assert.equal(deriveResults(store.getState()).pricing.totalKop,5884);
    store.dispatch({type:'RESET_CONFIGURATION'});
    store.dispatch({type:'SET_MODE',mode:'specialty'});
    assert.deepEqual(store.getState().specialty,saved);
    assert.deepEqual(snapshot.specialty,saved);
    assert.notEqual(deriveResults(store.getState()).pricing.totalKop,5884);
    const invalid={...store.getState(),specialty:null,coffee:{shots:0}};
    assert(deriveResults(invalid).errors.some(e=>e.code==='INVALID_BLEND'));
});
test('schematic layer heights follow volume; empty cup and overflow stay within bounds', () => {
    const store=createStore();
    let state=store.getState(),result=deriveResults(state),preview=previewLayers(state,result.capacity);
    assert.equal(preview.layers[0].height,168*30/200);
    assert.equal(preview.layers[1].height,168*125/200);
    store.dispatch({type:'CREATE_FROM_SCRATCH'});
    state=store.getState();preview=previewLayers(state,deriveResults(state).capacity);
    assert(preview.layers.every(layer=>layer.height===0));
    store.dispatch({type:'SET_WATER_VOLUME',volumeMl:300});store.dispatch({type:'SET_MILK_VOLUME',volumeMl:300});
    state=store.getState();preview=previewLayers(state,deriveResults(state).capacity);
    assert.equal(preview.fallback,true);assert.equal(preview.scaleMl,400);
    assert.equal(preview.layers.reduce((sum,layer)=>sum+layer.height,0),168);
    assert(preview.layers.every(layer=>layer.height>=0 && layer.y>=56));
});
test('blend transforms are pure and return a fresh valid configuration', () => {
    const before=createInitialState().specialty, copy=structuredClone(before);
    const next=changeBlend(before,{type:'SET_BLEND_TYPE',blendType:'custom-blend'});
    assert.deepEqual(before,copy);assert.notEqual(next,before);
});

test('derived component masses and price lines use the same catalog dose', () => {
    const state=createInitialState();state.mode='specialty';state.coffee.shots=2;
    const blend=describeBlend(state);
    assert.equal(blend.totalMassG,18);assert.equal(blend.totalPercentage,100);
    assert.deepEqual(blend.components.map(c=>c.massG),[12.6,5.4]);
    const pricing=deriveResults(state).pricing;
    for (const component of blend.components)
        assert.equal(pricing.lines.find(line=>line.id===component.roastVariantId).quantity,component.massG);
    const source=structuredClone(catalog);source.coffeeBases[0].beanDoseGPerShot=10;
    assert.equal(describeBlend(state,source).totalMassG,20);
});
test('sensory corruption is informational, while invalid blend or tariff blocks completion', () => {
    const state=createInitialState();state.mode='specialty';
    const source=structuredClone(catalog);
    source.roastVariants.find(v=>v.id==='brazil-medium').sensory.body=Infinity;
    let result=deriveResults(state,source);
    assert.equal(result.sensory,null);assert.equal(result.isValid,true);
    assert(result.warnings.some(w=>w.code==='INVALID_SENSORY'));
    delete source.roastVariants.find(v=>v.id==='brazil-medium').tariff;
    result=deriveResults(state,source);
    assert.equal(result.pricing.totalKop,null);assert.equal(result.isValid,false);
    for (const blend of [
        {blendType:'unknown',components:state.specialty.components},
        {blendType:'single-origin',components:state.specialty.components},
        {blendType:'custom-blend',components:[]},
        {blendType:'single-origin',components:[{roastVariantId:'guatemala-dark',percentage:100}]}
    ]) assert(validateBlend(blend).length);
});
