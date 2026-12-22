// 四个入口只指定设备与版本。测试价与正式价分别保留原始数值。
const isMobileVersion = document.documentElement.dataset.device === 'mobile';
const isTestVersion = document.documentElement.dataset.edition === 'test';
const editionCost = (test, release) => isTestVersion ? test : release;
const playerUpgradeBase = editionCost(250, 1250);
const maxGameSpeed = isTestVersion ? 16 : 8;
