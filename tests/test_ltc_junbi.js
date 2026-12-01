/* ═══════════════════════════════════════════════════════════
   🇮🇹 輸入準備計算 ── 農園ごとの表（レ・トレ・コロンネ）（2026-12-01 ひろみさん承認「OKそれでおねがい」）
   承認モック：mocks/mock_輸入E_輸入準備_農園ごと_2026-12-01.html
   ひろみさん：「準備は農園ごとにこの準備の表を持っておきたい」「商品名はアルモニア500ml、アルモニア3リットル、唐辛子オイル100ml以上3商品だけ」
              「唐辛子は入り数は35本　アルモニア3LTは入り数は1個」

   見張ること
     ① 商品は3つだけ・入数は 6／1／35
     ② 計算：残数＝現在庫−予約／輸入したい＝max(残したい−残数,0)／最終箱数＝切り上げ／実際に残る＝残数＋最終本数
     ③ 保存は prepBuildState に ltc として相乗り。ノヴァヴェラの項目（p・history など）は1つも変わらない
     ④ 読み戻すとレ・トレ・コロンネの数字が戻る／ltc の無い古い保存を読んでもノヴァヴェラはそのまま
     ⑤ 画面：農園ボタン2つ・ノヴァヴェラの中身は prep-farm-nv で包んだだけ・確定は farm:letrecolonne の輸入ノートへ
     ⑥ 輸入ノートの保存は「消してから書く」をしない（2026-12-01 安全な方法）
   ═══════════════════════════════════════════════════════════ */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const LIVE = H.LIVE;
let pass = 0, fail = 0; const fails = [];
function eq(name, a, b){ if(JSON.stringify(a) === JSON.stringify(b)){ pass++; } else { fail++; fails.push(name + '  期待:' + JSON.stringify(b) + '  実際:' + JSON.stringify(a)); } }
function ok(name, c){ eq(name, !!c, true); }
const im = fs.readFileSync(path.join(LIVE, 'import.html'), 'utf8');

/* 本物の関数を抜き出して動かす */
const box = { console, JSON, String, Number, Math, Object, Array, parseFloat, isNaN, localStorage:{ getItem(){return null;}, setItem(){} } };
vm.createContext(box);
vm.runInContext(H.cutVar(im, 'LTC_PRODUCTS') + '\nvar ltcHistory=[];\n' + ['ltcCalc','ltcBuildState','ltcApplyState'].map(n => H.cut(im, n)).join('\n'), box);

/* ① */
eq('① 商品は3つ（アルモニア500ml・アルモニア3L・唐辛子オイル100ml）', vm.runInContext('LTC_PRODUCTS.map(function(p){return p.sku;})', box), ['ARM500','ARM3L','TGR100']);
eq('① 入数は 6／1／35（ひろみさん指定）', vm.runInContext('LTC_PRODUCTS.map(function(p){return p.box;})', box), [6,1,35]);

/* ② */
eq('② 唐辛子：在庫57・予約0・残したい60 → 輸入したい3 → 1箱35本 → 実際に残る92',
   vm.runInContext('(function(){var c=ltcCalc({stock:57,res:0,target:60,box:35});return [c.remain,c.want,c.fb,c.fn,c.real];})()', box), [57,3,1,35,92]);
eq('② アルモニア500ml：在庫12・予約10・残したい24 → 残数2 → 輸入したい22 → 4箱24本',
   vm.runInContext('(function(){var c=ltcCalc({stock:12,res:10,target:24,box:6});return [c.remain,c.want,c.fb,c.fn,c.real];})()', box), [2,22,4,24,26]);
eq('② アルモニア3L（1個入り）：在庫4・残したい6 → 2箱2個',
   vm.runInContext('(function(){var c=ltcCalc({stock:4,res:0,target:6,box:1});return [c.fb,c.fn];})()', box), [2,2]);
eq('② 在庫で足りるときは0', vm.runInContext('(function(){var c=ltcCalc({stock:100,res:0,target:60,box:35});return [c.want,c.fb,c.fn];})()', box), [0,0,0]);

/* ④ 往復 */
vm.runInContext('LTC_PRODUCTS[2].stock=57; LTC_PRODUCTS[2].target=60; var _st=JSON.parse(JSON.stringify(ltcBuildState())); LTC_PRODUCTS[2].stock=0; LTC_PRODUCTS[2].target=0; ltcApplyState(_st);', box);
eq('④ 保存→読み戻しで数字が戻る', vm.runInContext('[LTC_PRODUCTS[2].stock, LTC_PRODUCTS[2].target]', box), [57,60]);

/* ③ prepBuildState / prepApplyState の変更は1行ずつだけ */
const build = H.cut(im, 'prepBuildState'), apply = H.cut(im, 'prepApplyState');
ok('③ prepBuildState は ltc を足すだけ（ノヴァヴェラの p の項目はそのまま）', build.indexOf('st.ltc=ltcBuildState()') >= 0 && build.indexOf('st.p[p.id]={s:p.stock,r:p.res,t:p.target,b:p.box') >= 0);
ok('④ prepApplyState は st.ltc があるときだけ読む（古い保存でも壊れない）', apply.indexOf('ltcApplyState(st.ltc)') >= 0);

/* ⑤ 画面 */
ok('⑤ 農園ボタン2つ', im.indexOf('>🇹🇷 ノヴァヴェラ</button>') >= 0 && im.indexOf('>🇮🇹 レ・トレ・コロンネ</button>') >= 0);
ok('⑤ ノヴァヴェラの中身は prep-farm-nv で包んである', im.indexOf('<div id="prep-farm-nv">') >= 0 && im.indexOf('</div><!-- /prep-farm-nv -->') >= 0);
ok('⑤ レ・トレ・コロンネの表の見出し（モックどおり）', /<th>商品名<\/th><th>品番<\/th><th>容量<\/th><th>容器<\/th><th>入数<\/th>/.test(im) && im.indexOf('<th>現在庫</th><th>予約数</th><th>残数</th>') >= 0 && im.indexOf('>★残したい</th><th>輸入したい</th>') >= 0 && im.indexOf('>⬇️最終箱数</th>') >= 0 && im.indexOf('>⬇️最終本数</th><th>実際に残る</th>') >= 0);
ok('⑤ 確定は farm:letrecolonne の輸入ノート（原価データには触らない）', H.cut(im, 'ltcFinalize').indexOf("farm:'letrecolonne'") >= 0 && H.cut(im, 'ltcFinalize').indexOf('saveCostData') < 0);
ok('⑤ 同じ年月のカードがあれば作らずに開く', H.cut(im, 'ltcFinalize').indexOf("prepSendFindNote('letrecolonne', ym)") >= 0);
ok('⑤ 承認モックが mocks/ にある', fs.existsSync(path.join(LIVE, 'mocks', 'mock_輸入E_輸入準備_農園ごと_2026-12-01.html')));

/* ⑥ */
ok('⑥ 輸入ノートの保存は消してから書かない', H.cut(im, 'ynPersist').indexOf("action:'deleteImportBatch'") < 0);

console.log('🇮🇹 輸入準備計算 農園ごとの表（レ・トレ・コロンネ・2026-12-01）  PASS ' + pass + ' / FAIL ' + fail);
fails.forEach(f => console.log('  ✗ ' + f));
process.exit(fail ? 1 : 0);
