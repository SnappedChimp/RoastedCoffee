import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../../js/constructor/catalog.js';
import { createInitialState } from '../../js/constructor/state.js';
import { calculateCapacity } from '../../js/constructor/engines/capacity.js';
import { calculatePricing } from '../../js/constructor/engines/pricing.js';
import { deriveResults } from '../../js/constructor/engines/validation.js';

test('Cappuccino volume and integer line pricing, without input mutation', () => {
    const state = createInitialState(), before = structuredClone(state);
    const result = deriveResults(state);
    assert.equal(result.isValid, true);
    assert.equal(result.capacity.totalVolumeMl, 155);
    assert.equal(result.capacity.selectedCup.id, 'cup-s');
    assert.equal(result.pricing.totalKop, 5884);
    assert.equal(result.pricing.lines.reduce((sum, line) => sum + line.amountKop, 0), 5884);
    assert.deepEqual(state, before);
});
test('exact usable boundaries and automatic size transitions', () => {
    const state = createInitialState();
    for (const [milk, water, expected] of [[150,0,'cup-s'],[155,0,'cup-m'],[250,0,'cup-m'],[255,0,'cup-l'],[300,50,'cup-l'],[300,55,null]]) {
        state.milk.volumeMl = milk; state.water.volumeMl = water;
        const result = calculateCapacity(state);
        assert.equal(result.selectedCup?.id ?? null, expected);
        assert.equal(result.isValid, expected !== null);
    }
});
test('ice and syrups contribute volume, dry extras do not', () => {
    const state = createInitialState();
    state.temperature = 'iced';
    state.syrups = [{ syrupId:'syrup-vanilla', volumeMl:10 }];
    state.extras = [{ extraId:'extra-cinnamon', amountG:1 }];
    const result = deriveResults(state);
    assert.equal(result.capacity.totalVolumeMl,225);
    assert.equal(result.capacity.selectedCup.id,'cup-m');
    assert.equal(result.pricing.totalKop,6784);
});
test('manual overflow suggests larger cup, largest overflow remains controlled', () => {
    const state = createInitialState();
    state.cup = { selectionMode:'manual', manualSizeId:'cup-s' };
    state.milk.volumeMl = 200;
    let result = deriveResults(state);
    assert.equal(result.isValid,false);
    assert.equal(result.capacity.suggestedCup.id,'cup-m');
    assert(result.errors.some(error => error.code === 'CUP_OVERFLOW'));
    assert(Number.isSafeInteger(result.pricing.totalKop));
    state.cup.manualSizeId='cup-l'; state.water.volumeMl=200;
    result=deriveResults(state);
    assert.equal(result.capacity.suggestedCup,null);
    assert.equal(result.isValid,false);
    state.cup={selectionMode:'auto',manualSizeId:null};
    result=deriveResults(state);
    assert.equal(result.pricing.totalKop,null);
    assert(result.errors.some(error=>error.code==='NO_FITTING_CUP'));
});
test('zero espresso is editable but blocks completion', () => {
    const state=createInitialState();state.coffee.shots=0;
    assert(deriveResults(state).errors.some(error=>error.code==='COFFEE_REQUIRED'));
});
test('malformed data, IDs, quantities and syrup limits never produce invalid numbers or throw', () => {
    for (const state of [null, undefined, {}, [], ...[NaN,Infinity,-1,0.5,'1'].map(shots=>({...createInitialState(),coffee:{shots}})),
        {...createInitialState(),milk:{typeId:'unknown',volumeMl:10}},
        {...createInitialState(),syrups:[{syrupId:'syrup-vanilla',volumeMl:25},{syrupId:'syrup-caramel',volumeMl:20}]},
        {...createInitialState(),extras:[null]}, {...createInitialState(),water:{volumeMl:7}}]) {
        const result=deriveResults(state);
        assert.equal(result.isValid,false);
        assert.equal(result.pricing.totalKop,null);
        assert.equal(result.capacity.totalVolumeMl,null);
    }
    assert.equal(deriveResults(createInitialState(),null).isValid,false);
});
test('missing required tariffs block price; absent optional water tariff is supported', () => {
    for (const remove of [
        c=>delete c.tariffs.preparation, c=>delete c.milks[0].tariff,
        c=>delete c.roastVariants.find(v=>v.id==='brazil-medium').tariff,
        c=>delete c.cups[0].tariff,
    ]) {
        const source=structuredClone(catalog);remove(source);
        const result=deriveResults(createInitialState(),source);
        assert.equal(result.pricing.totalKop,null);
        assert(result.errors.some(error=>error.code==='MISSING_TARIFF'));
    }
    const source=structuredClone(catalog),state=createInitialState();state.water.volumeMl=5;
    delete source.tariffs.water;
    assert.equal(calculatePricing(state,source).isValid,true);
    source.tariffs.water=null;
    assert.equal(calculatePricing(state,source).isValid,false);
});
test('each nonnegative price line rounds half up before summation', () => {
    const source=structuredClone(catalog),state=createInitialState();
    source.milks[0].tariff.amountKop=1;source.milks[0].tariff.quantity=10;
    state.milk.volumeMl=5;
    const result=calculatePricing(state,source);
    assert.equal(result.lines.find(line=>line.id==='milk').amountKop,1);
    assert.equal(result.totalKop,4635);
});
test('Classic ignores inactive specialty completely, specialty failures are controlled', () => {
    const state=createInitialState(),expected=calculatePricing(state).totalKop;
    for (const specialty of [null,{}, {components:[{roastVariantId:'unknown',percentage:100}]}]) {
        state.specialty=specialty;
        assert.equal(calculatePricing(state).totalKop,expected);
        assert.equal(deriveResults(state).isValid,true);
    }
    state.mode='specialty';assert.equal(deriveResults(state).isValid,false);
});
