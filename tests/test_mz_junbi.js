/* ═══════════════════════════════════════════════════════════
   🇮🇹 輸入準備計算 ── モッジカートの表（2026-12-04 ひろみさん承認）
   承認モック：mocks/mock_輸入E_輸入準備_モッジカート_2026-12-04.html
   ひろみさん：「残したいに数字を入れるんじゃなくて、輸入したい、輸入予定数に数字を入れといてください」
              「数字は全部本数です」「ザイトゥン100とリモーネ100の品番…ZAI100、LIM100で入れておいてください」
              「サンプルの本数はそれぞれ1本ずつ」（DOP・IGP、どちらもビオ・無償）
   見張ること
     ① 商品6つ・入数はすべて1・初期の輸入予定数は発注書（2026-12-02）どおり
     ② 計算：残数＝現在庫−予約／最終本数＝輸入予定数／実際に残る＝残数＋最終本数
     ③ 保存は prepBuildState に mz として相乗り（ltc とノヴァヴェラはそのまま）／往復で戻る
     ④ 画面：農園ボタン3つ・見出しはモックどおり・サンプル欄・確定は farm:mozzicato・同じ年月は開くだけ
     ⑤ サンプルは品番なし・€0 の行として輸入ノートへ（原価に入らない）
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
const box = { console, JSON, String, Number, Math, Object, Array, parseFloat, isNaN };
vm.createContext(box);
vm.runInContext(H.cutVar(im, 'MZ_PRODUCTS') + '\n' + H.cutVar(im, 'MZ_SAMPLES') + '\nvar mzHistory=[];\n' + ['mzCalc','mzBuildState','mzApplyState'].map(n => H.cut(im, n)).join('\n'), box);

eq('① 商品6つ', vm.runInContext('MZ_PRODUCTS.map(function(p){return p.sku;})', box), ['PRI250','PRI100','ZAI250','ZAI100','AGR100','LIM100']);
eq('① 入数はすべて1（数字は全部本数）', vm.runInContext('MZ_PRODUCTS.map(function(p){return p.box;})', box), [1,1,1,1,1,1]);
eq('① 初期の輸入予定数は発注書どおり', vm.runInContext('MZ_PRODUCTS.map(function(p){return p.imp;})', box), [24,12,24,12,4,2]);
eq('① サンプルは DOP・IGP 1本ずつ €0', vm.runInContext('MZ_SAMPLES.map(function(x){return [x.id,x.n,x.eur];})', box), [['DOP',1,0],['IGP',1,0]]);

eq('② 在庫10・予約3・輸入予定24 → 残数7・24箱24本・実際に残る31', vm.runInContext('(function(){var c=mzCalc({stock:10,res:3,imp:24,box:1});return [c.remain,c.fb,c.fn,c.real];})()', box), [7,24,24,31]);
eq('② 輸入予定0なら0', vm.runInContext('(function(){var c=mzCalc({stock:5,res:0,imp:0,box:1});return [c.fb,c.fn,c.real];})()', box), [0,0,5]);

vm.runInContext('MZ_PRODUCTS[4].stock=3; MZ_PRODUCTS[4].imp=8; MZ_SAMPLES[1].eur=1; var _st=JSON.parse(JSON.stringify(mzBuildState())); MZ_PRODUCTS[4].stock=0; MZ_PRODUCTS[4].imp=0; MZ_SAMPLES[1].eur=0; mzApplyState(_st);', box);
eq('③ 保存→読み戻しで数字が戻る', vm.runInContext('[MZ_PRODUCTS[4].stock, MZ_PRODUCTS[4].imp, MZ_SAMPLES[1].eur]', box), [3,8,1]);
const build = H.cut(im, 'prepBuildState'), apply = H.cut(im, 'prepApplyState');
ok('③ prepBuildState は mz を足すだけ（ltc・ノヴァヴェラもそのまま）', build.indexOf('st.mz=mzBuildState()') >= 0 && build.indexOf('st.ltc=ltcBuildState()') >= 0 && build.indexOf('st.p[p.id]={s:p.stock,r:p.res,t:p.target,b:p.box') >= 0);
ok('③ prepApplyState は st.mz があるときだけ読む', apply.indexOf('if(st.mz && typeof mzApplyState') >= 0);

ok('④ 農園ボタン3つ', im.indexOf('>🇹🇷 ノヴァヴェラ</button>') >= 0 && im.indexOf('>🇮🇹 レ・トレ・コロンネ</button>') >= 0 && im.indexOf('>🇮🇹 モッジカート</button>') >= 0);
ok('④ モッジカートの表の見出し（モックどおり）', im.indexOf('<th>現在庫</th><th>予約数</th><th>残数</th>\n            <th style="background:#fffbe6">★輸入予定数</th>') >= 0 && im.indexOf('🇮🇹 モッジカート　── 黄色に「輸入予定数」を入れるだけ') >= 0);
ok('④ サンプル欄の見出し', im.indexOf('<th>サンプル名</th><th>容量</th><th>本数</th><th>単価（€）</th><th>メモ</th>') >= 0);
const fin = H.cut(im, 'mzFinalize');
ok('④ 確定は farm:mozzicato の輸入ノート（原価データには触らない）', fin.indexOf("farm:'mozzicato'") >= 0 && fin.indexOf('saveCostData') < 0);
ok('④ 同じ年月のカードがあれば作らずに開く', fin.indexOf("prepSendFindNote('mozzicato', ym)") >= 0);
ok('⑤ サンプルは品番なしの行', fin.indexOf("lines.push({ sku:'', eur:String(x.eur)") >= 0);
ok('④ ltcPickFarm は3農園を出し分ける', H.cut(im, 'ltcPickFarm').indexOf("['mz','ltc-t-mz']") >= 0);
ok('④ 承認モックが mocks/ にある', fs.existsSync(path.join(LIVE, 'mocks', 'mock_輸入E_輸入準備_モッジカート_2026-12-04.html')));
ok('品番 ZAI100・LIM100 が輸入ノートの選択肢にある', im.indexOf("{sku:'ZAI100', label:'zaitun（ザイトゥーン） 100ml'") >= 0 && im.indexOf("{sku:'LIM100', label:'limone（リモーネ） 100ml'") >= 0);

console.log('🇮🇹 輸入準備計算 モッジカートの表（2026-12-04）  PASS ' + pass + ' / FAIL ' + fail);
fails.forEach(f => console.log('  ✗ ' + f));
if (fail) process.exitCode = 1;
module.exports = { pass, fail };
