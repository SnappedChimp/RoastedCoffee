import { deepFreeze } from './immutable.js';

// All commercial, sensory and technological values below are illustrative,
// not verified prices, batch specifications or preparation recommendations.
const tariff = (amountKop, per, quantity = 1) => ({ amountKop, currency: 'UAH', per, quantity, demonstration: true });
const sensory = (acidity, sweetness, bitterness, body, aroma) => ({ acidity, sweetness, bitterness, body, aroma });

export const catalog = deepFreeze({
    metadata: {
        version: 1,
        demonstration: true,
        notice: 'Демонстраційні дані: тарифи, параметри та характеристики не підтверджені для реальних партій зерна.',
        money: { unit: 'kopiyka', rounding: 'Nearest integer kopiyka per charge line; half rounds up; sum rounded lines.' },
        sensoryScale: { min: 1, max: 5 },
    },
    modes: ['classic', 'specialty'],
    blendTypes: [
        { id: 'single-origin', label: 'Одне походження' },
        { id: 'signature-blend', label: 'Бленд кав’ярні' },
        { id: 'custom-blend', label: 'Власний бленд' },
    ],
    cupSelectionModes: ['auto', 'manual'],
    capacity: { iceVolumeMl: { hot: 0, iced: 60 }, reserveMl: 20, demonstration: true },
    defaultMilkId: 'milk-cow',
    limits: { totalSyrupVolumeMl: 40, demonstration: true },
    defaultBlendId: 'blend-house-standard',
    roastLevels: [
        { id: 'roast-light', label: 'Світле' },
        { id: 'roast-medium', label: 'Середнє' },
        { id: 'roast-dark', label: 'Темне' },
    ],
    beans: [
        { id: 'bean-ethiopia-yirgacheffe', label: 'Ethiopia — Yirgacheffe', country: 'Ефіопія', region: 'Yirgacheffe', processingMethod: 'Митий', description: 'Умовний квітково-цитрусовий профіль; приклад для конструктора.', roastVariantIds: ['ethiopia-light', 'ethiopia-medium'] },
        { id: 'bean-colombia-huila', label: 'Colombia — Huila', country: 'Колумбія', region: 'Huila', processingMethod: 'Митий', description: 'Умовний карамельно-фруктовий профіль; приклад для конструктора.', roastVariantIds: ['colombia-light', 'colombia-medium'] },
        { id: 'bean-brazil-santos', label: 'Brazil — Santos', country: 'Бразилія', region: 'Santos', processingMethod: 'Натуральний', description: 'Умовний горіхово-шоколадний профіль; географічне позначення та обробка демонстраційні.', roastVariantIds: ['brazil-medium', 'brazil-dark'] },
        { id: 'bean-guatemala-antigua', label: 'Guatemala — Antigua', country: 'Гватемала', region: 'Antigua', processingMethod: 'Митий', description: 'Умовний пряно-шоколадний профіль; приклад для конструктора.', roastVariantIds: ['guatemala-medium', 'guatemala-dark'] },
    ],
    roastVariants: [
        { id: 'ethiopia-light', beanId: 'bean-ethiopia-yirgacheffe', roastLevelId: 'roast-light', available: true, tariff: tariff(160, 'gram'), sensory: sensory(5, 4, 1, 2, 5) },
        { id: 'ethiopia-medium', beanId: 'bean-ethiopia-yirgacheffe', roastLevelId: 'roast-medium', available: true, tariff: tariff(160, 'gram'), sensory: sensory(4, 4, 2, 3, 5) },
        { id: 'colombia-light', beanId: 'bean-colombia-huila', roastLevelId: 'roast-light', available: true, tariff: tariff(140, 'gram'), sensory: sensory(4, 4, 2, 3, 4) },
        { id: 'colombia-medium', beanId: 'bean-colombia-huila', roastLevelId: 'roast-medium', available: true, tariff: tariff(140, 'gram'), sensory: sensory(3, 4, 3, 4, 4) },
        { id: 'brazil-medium', beanId: 'bean-brazil-santos', roastLevelId: 'roast-medium', available: true, tariff: tariff(120, 'gram'), sensory: sensory(2, 4, 3, 4, 3) },
        { id: 'brazil-dark', beanId: 'bean-brazil-santos', roastLevelId: 'roast-dark', available: true, tariff: tariff(120, 'gram'), sensory: sensory(1, 3, 5, 5, 3) },
        { id: 'guatemala-medium', beanId: 'bean-guatemala-antigua', roastLevelId: 'roast-medium', available: true, tariff: tariff(150, 'gram'), sensory: sensory(3, 4, 3, 4, 4) },
        { id: 'guatemala-dark', beanId: 'bean-guatemala-antigua', roastLevelId: 'roast-dark', available: false, tariff: tariff(150, 'gram'), sensory: sensory(2, 3, 4, 5, 4) },
    ],
    blends: [
        { id: 'blend-house-standard', label: 'Стандартний бленд кав’ярні', available: true, components: [
            { roastVariantId: 'brazil-medium', percentage: 70 },
            { roastVariantId: 'colombia-medium', percentage: 30 },
        ] },
    ],
    coffeeBases: [
        { id: 'base-espresso', label: 'Еспресо', volumeMlPerShot: 30, beanDoseGPerShot: 9, demonstration: true, tariff: tariff(1200, 'shot') },
    ],
    shotOptions: [
        { id: 'shots-zero', label: 'Без еспресо', count: 0 },
        { id: 'shots-one', label: '1 порція', count: 1 },
        { id: 'shots-two', label: '2 порції', count: 2 },
        { id: 'shots-three', label: '3 порції', count: 3 },
    ],
    milks: [
        { id: 'milk-cow', label: 'Коров’яче', available: true, tariff: tariff(1000, 'ml', 100) },
        { id: 'milk-lactose-free', label: 'Безлактозне', available: true, tariff: tariff(1200, 'ml', 100) },
        { id: 'milk-oat', label: 'Вівсяне', available: true, tariff: tariff(1600, 'ml', 100) },
        { id: 'milk-almond', label: 'Мигдалеве', available: true, tariff: tariff(1800, 'ml', 100) },
        { id: 'milk-soy', label: 'Соєве', available: true, tariff: tariff(1500, 'ml', 100) },
    ],
    syrups: [
        { id: 'syrup-vanilla', label: 'Ваніль', available: true, tariff: tariff(600, 'ml', 10) },
        { id: 'syrup-caramel', label: 'Карамель', available: true, tariff: tariff(600, 'ml', 10) },
        { id: 'syrup-hazelnut', label: 'Фундук', available: true, tariff: tariff(700, 'ml', 10) },
        { id: 'syrup-chocolate', label: 'Шоколад', available: true, tariff: tariff(700, 'ml', 10) },
    ],
    extras: [
        { id: 'extra-cinnamon', label: 'Кориця', standardPortionG: 1, available: true, tariff: tariff(200, 'gram') },
        { id: 'extra-cocoa', label: 'Какао', standardPortionG: 2, available: true, tariff: tariff(250, 'gram') },
    ],
    temperatures: [{ id: 'hot', label: 'Гаряча' }, { id: 'iced', label: 'З льодом' }],
    cups: [
        { id: 'cup-s', label: 'S — 200 мл', capacityMl: 200, tariff: tariff(300, 'cup') },
        { id: 'cup-m', label: 'M — 300 мл', capacityMl: 300, tariff: tariff(400, 'cup') },
        { id: 'cup-l', label: 'L — 400 мл', capacityMl: 400, tariff: tariff(500, 'cup') },
    ],
    ranges: {
        demonstration: true,
        shots: { min: 0, max: 3, step: 1, unit: 'shot' },
        milkVolumeMl: { min: 0, max: 300, step: 5, unit: 'ml' },
        waterVolumeMl: { min: 0, max: 300, step: 5, unit: 'ml' },
        syrupVolumeMl: { min: 0, max: 40, step: 5, unit: 'ml' },
        extraAmountG: { min: 0, max: 5, step: 0.5, unit: 'gram' },
        blendPercentage: { min: 10, max: 90, step: 10, unit: 'percent' },
    },
    tariffs: {
        preparation: tariff(2000, 'drink'),
        water: tariff(100, 'ml', 100),
        note: 'Тариф еспресо описує приготування порції без вартості зерна. MVP: окремо додаються приготування напою, порції та зерно; демонстраційна доза зерна — 9 г на порцію.',
    },
});
