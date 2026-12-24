/* 🧮 輸入準備計算室「🅱 輸入する本数から計算」の見張り（2026-11-04・承認済みモック mocks/mock_輸入E_準備計算_輸入本数から_2026-11-04.html）
   本物の import.html から prep* を抜き出して動かす。答え合わせの相手はモックの数字。
   使い方： node tests/test_prep_bottles.js */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const REPO = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(REPO, 'import.html'), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to){
  const a = html.indexOf(from); if(a < 0) throw new Error('not found: ' + from);
  const b = html.indexOf(to, a); if(b < 0) throw new Error('not found: ' + to);
  return html.slice(a, b);
}
let code = '';
code += slice('var PREP_PRODUCTS = [', 'function prepRender(){');
code += slice('function prepSetHowMode(', '/* ===== 保存：この端末');
code += slice('var PREP_LS_KEY=', 'function prepSaveLocal(){');
code += slice('function prepClearForNext(){', 'function prepGasStatus(');
code += slice('function prepMigNote(n){', '\n');
code += slice('var prepExpLots=[];', 'function prepExpFetch(){') + slice('function prepExpOverseas(v){', 'function prepUrlOf(p)');   /* ★2026-12-23 賞味期限 */

const calls = [];
const ctx = {
  console, Math, JSON, Number, String, Array, Object, Date, isNaN, parseInt,
  localStorage: { setItem(){}, removeItem(){}, getItem(){ return null; } },
  document: { getElementById(){ return null; } },
  window: {}, OOS_PRODUCTS: [],
  confirm(){ return true; }, alert(m){ calls.push('alert:'+m); },
  showSyncStatus(){}, prepGasSaveSoon(){ calls.push('gasSoon'); }, prepGasSave(){ calls.push('gasSave'); },
  prepRender(){ calls.push('render'); }, prepRenderHistory(){}, prepRenderTableMemo(){},
  prepMcell(id,f,l,v){ return String(v==null?'—':v); }, prepRemoveProduct(){}, prepSetManual(){}, prepManualOn(){}, prepManualOff(){},
};
vm.createContext(ctx);
vm.runInContext(code, ctx);
vm.runInContext('function prepSaveLocal(){ calls.push("saveLocal"); }', ctx);
ctx.calls = calls;

let pass = 0, fail = 0;
function ok(cond, msg){ if(cond){ pass++; console.log('  PASS ' + msg); } else { fail++; console.log('  FAIL ' + msg); } }
const run = (s) => vm.runInContext(s, ctx);

/* ── モックの例（入数は PREP_PRODUCTS のまま）── */
const MOCK = {
  ORG100:{imp:470, box:20, n:480, yobi:10, res:120, sell:360},
  ORG250:{imp:380, box:19, n:380, yobi:0,  res:300, sell:80},
  ORG500:{imp:61,  box:6,  n:72,  yobi:11, res:48,  sell:24},
  ORG750:{imp:23,  box:2,  n:24,  yobi:1,  res:24,  sell:0},
  ORG2L: {imp:18,  box:3,  n:18,  yobi:0,  res:18,  sell:0},
  ORG5L: {imp:null,box:0,  n:0,   yobi:0,  res:null,sell:0},
  MEM100:{imp:480, box:20, n:480, yobi:0,  res:72,  sell:408},
  MEM250:{imp:41,  box:3,  n:60,  yobi:19, res:40,  sell:20},
  MEM500:{imp:12,  box:1,  n:12,  yobi:0,  res:null,sell:12},
  MEM750:{imp:24,  box:2,  n:24,  yobi:0,  res:24,  sell:0},
  CHF250:{imp:20,  box:1,  n:20,  yobi:0,  res:40,  sell:-20},
  MISC002:{imp:72, box:6,  n:72,  yobi:0,  res:null,sell:72},
  ZAKURO:{imp:25,  box:2,  n:48,  yobi:23, res:null,sell:48},
};
console.log('テスト1：🅱 モックの数字がそのまま出る');
/* まっさら（0）から始めて、モックの数字だけ入れる。MISC002・ZAKURO は入数が無いので保存と同じ 12・24 を入れる */
run('prepClearForNext(); prepRemoved=[]; prepAdded=[]; prepHowMode="bottles";');
run('prepFind("MISC002").box=12; prepFind("ZAKURO").box=24;');
Object.keys(MOCK).forEach(id => { const m = MOCK[id]; run('prepFind('+JSON.stringify(id)+').impN='+JSON.stringify(m.imp)+'; prepFind('+JSON.stringify(id)+').res='+JSON.stringify(m.res)+';'); });
const rows = run('prepCalc()');
const by = {}; rows.forEach(r => by[r.p.id] = r);
Object.keys(MOCK).forEach(id => {
  const m = MOCK[id], r = by[id];
  ok(r && (r.finalBox||0) === m.box && r.finalN === m.n && r.yobi === m.yobi && r.sell === m.sell,
     id + '：'+(m.imp==null?'空':m.imp+'本')+' → ' + m.box + '箱・' + m.n + '本・予備' + m.yobi + '・販売できる数' + m.sell + '（実際 ' + (r?[(r.finalBox||0), r.finalN, r.yobi, r.sell].join('/'):'なし') + '）');
});
const sumNF = (f) => rows.filter(r => !r.noFarm).reduce((a, r) => a + (r[f]||0), 0);
ok(sumNF('impN') === 1626, '合計 ① 輸入する本数 1,626');
ok(rows.filter(r=>!r.noFarm).reduce((a,r)=>a+((r.finalBox!=null)?r.finalBox:0),0) === 85, '合計 最終箱数 85箱');
ok(sumNF('finalN') === 1690, '合計 最終本数 1,690');
ok(sumNF('yobi') === 64, '合計 予備 64本');
ok(rows.reduce((a,r)=>a+(r.res||0),0) === 686, '合計 予約数 686');
ok(rows.reduce((a,r)=>a+(r.sell||0),0) === 1004, '合計 販売できる数 1,004');
ok(by.YS100.noFarm === true && by.YS100.finalN === 0, 'セット品（農園に出さない）は 0 のまま');

console.log('テスト2：予備の文言');
const yobiHtml = (id) => run('prepYobiHtml(prepCalc().filter(function(r){return r.p.id==='+JSON.stringify(id)+';})[0])');
ok(yobiHtml('ORG750').indexOf('1本') >= 0 && yobiHtml('ORG750').indexOf('24 − 23（1本足りなかった分）') >= 0, 'ORG750 23本 → 「1本」「24 − 23（1本足りなかった分）」');
ok(yobiHtml('ZAKURO').indexOf('23本') >= 0 && yobiHtml('ZAKURO').indexOf('48 − 25（1本多かった分）') >= 0, 'ザクロ 25本 → 「23本」「48 − 25（1本多かった分）」');
ok(yobiHtml('MEM250').indexOf('19本') >= 0 && yobiHtml('MEM250').indexOf('60 − 41（1本多かった分）') >= 0, 'MEM250 41本 → 「19本」「60 − 41（1本多かった分）」');
ok(yobiHtml('ORG100').indexOf('10本') >= 0 && yobiHtml('ORG100').indexOf('480 − 470') >= 0 && yobiHtml('ORG100').indexOf('分）') < 0, 'ORG100 470本 → 「10本」「480 − 470」（理由なし）');
ok(yobiHtml('ORG250').indexOf('ぴったり') >= 0, 'ORG250 380本 → 「ぴったり」');
ok(yobiHtml('ORG5L').indexOf('—') >= 0, '空 → 「—」');

console.log('テスト3：表の列（モックと同じ順・同じ文言）');
const table = run('prepBottlesTableHtml(prepCalc())');
const ths = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1].replace(/<[^>]+>/g,'').replace(/\s+/g,''));
const want = ['商品名','品番','容量','容器','入数','①輸入する本数(入力)','🚚農園に発注＝輸入するのはここ⬇️','予備箱にぴったりでない分','②予約数(入力・あとから)③で引いた予約は入れない','③現在の在庫数(入力)倉庫在庫−予約−取り置き足りないときはマイナス','販売できる数最終本数＋現在の在庫数−予約数','①輸入する箱数(入力)','⬇️最終本数'];
ok(JSON.stringify(ths) === JSON.stringify(want), '見出し13個が順番どおり ' + JSON.stringify(ths));
ok(table.indexOf('🅱 の流れ：① <b>輸入する本数</b>か<b>箱数</b>を入れる → もう片方と予備はひとりでに出る → ② あとから<b>予約数</b>を入れる → ③ <b>現在の在庫数</b>を入れる → <b>販売できる数</b>が出る') >= 0, '流れの一文');
ok(table.indexOf('✏ 手で決める') >= 0 && table.indexOf('🗑') >= 0, '「✏ 手で決める」「🗑」はそのまま');
ok(table.indexOf('color:#c00') >= 0, '予約が多いときは赤いマイナス（CHF250 -20）');

console.log('テスト3の2：箱数⇔本数・現在の在庫数・セットの予約（承認済みモック 2026-12-22）');
ok(table.indexOf('農園に<br>発注しない') < 0 && table.indexOf('type="checkbox"') < 0, '「農園に発注しない」の列が無い');
ok(table.indexOf('⚠️ あと20本（1箱）足りません') >= 0, 'CHF250 -20 → あと20本（1箱）足りません');
const R = (id) => run('prepCalc().filter(function(r){return r.p.id==='+JSON.stringify(id)+';})[0]');
const st0 = run('JSON.stringify(prepBuildState())');
run('prepClearForNext(); prepSetBoxB("ORG100","5")');  ok(R('ORG100').impN === 120 && R('ORG100').finalN === 120 && R('ORG100').yobi === 0, '5箱 → 120本・ぴったり');
run('prepSetImpN("ORG100","100")');  ok(R('ORG100').finalBox === 5 && R('ORG100').finalN === 120 && R('ORG100').yobi === 20, '100本 → 5箱・120本・予備20');
run('prepSetBoxB("ORG100","４")');   ok(R('ORG100').impN === 96, '全角の４箱 → 96本');
run('prepSetBoxB("ORG100","-3")');   ok(R('ORG100').impN === 0, 'マイナスの箱は0');
run('prepSetBoxB("ORG100","")');     ok(run('prepFind("ORG100").impN') === null, '空にすると本数も空');
run('prepMode={ORG100:"down"}; prepSetImpN("ORG100","100")'); ok(R('ORG100').finalBox === 5, '🅰で切捨を選んでいても🅱は切り上げ');
run('prepMode={}; prepSetBoxB("ORG100","4"); prepSetHandB("ORG100","−60"); prepSetResB("YS100","20")');
ok(R('ORG100').sell === 16 && R('MEM100').sell === -20 && R('CHF100').sell === -20, '3本セット予約20 → オルガ96−60−20＝16、メメ・シェフズ −20');
run('prepSetHandB("YS100","-5")');   ok(R('MEM100').sell === -25, 'セットの③が−5 → さらに5本引く');
run('prepSetHandB("YS100","7")');    ok(R('MEM100').sell === -20, 'セットの③がプラスなら足さない（多めに見る）');
run('prepSetResB("YS250A","3")');    ok(R('ORG250').sell === -3 && R('MEM250').sell === -3, '2本セット予約3 → 250mlの2つから3本ずつ');
const t2 = run('prepBottlesTableHtml(prepCalc())');
ok(t2.indexOf('＋セット分 20') >= 0 && t2.indexOf('国内で組む<br>中身のオイルから引きます') >= 0, '「＋セット分」と「中身のオイルから引きます」が出る');
const pal = (n) => run('prepPalletRow('+n+',12)').replace(/<[^>]+>/g,'');
ok(t2.indexOf('1パレットに積める箱数') > t2.indexOf('合計 →'), '合計のすぐ下にパレットの目安');
ok(pal(15).indexOf('1枚の目安 90箱まで、あと75箱') >= 0 && pal(90).indexOf('ちょうど 1枚分') >= 0 && pal(100).indexOf('2枚の目安 180箱まで、あと80箱') >= 0 && pal(0).indexOf('箱数を入れると') >= 0, '15・90・100・0箱の出方（大きいパレット＝90箱・2026-12-24）');
ok(pal(79).indexOf('100×120cm）＝ 目安 90箱') >= 0 && pal(79).indexOf('80×120cm）＝ 目安 70箱') >= 0 && pal(79).indexOf('あと11箱') >= 0, '大小のパレットを両方出す。大は目安90箱・小は目安70箱');
run('prepApplyState('+st0+')');

console.log('テスト4：🅰 はそのまま／切り替えが共有保存に残る／まっさらで ① も消える');
run('prepHowMode="target"; prepFind("ORG100").stock=525; prepFind("ORG100").res=120; prepFind("ORG100").target=365;');
const a = run('prepCalc().filter(function(r){return r.p.id==="ORG100";})[0]');
ok(a.want === 0 && a.finalN === 0, '🅰 ORG100：在庫525・予約120・目標365 → 足りない分0（前回と同じ式）');
run('prepFind("ORG100").target=500;');
const a2 = run('prepCalc().filter(function(r){return r.p.id==="ORG100";})[0]');
ok(a2.want === 95 && a2.finalBox === 4 && a2.finalN === 96, '🅰 ORG100：目標500 → 95本 → 4箱 96本（前回と同じ式）');
run('prepSetHowMode("bottles")');
ok(run('prepBuildState().howMode') === 'bottles' && calls.indexOf('saveLocal') >= 0, '切り替えると保存される（howMode）');
ok(run('prepBuildState().p.ORG100.impN') === 470, '① 輸入する本数が保存に入る（impN）');
run('prepApplyState({v:1,howMode:"target",p:{ORG100:{impN:7}}})');
ok(run('prepHowMode') === 'target' && run('prepFind("ORG100").impN') === 7, '読み戻しで howMode と impN が戻る');
run('prepHowMode="bottles"; prepClearForNext();');
ok(run('prepCalc().every(function(r){return r.finalN===0 && (r.p.impN==null);})') && run('prepHowMode') === 'bottles', 'まっさらで ① も空・やり方は残る');

console.log('テスト5：並び（グループごと・容量の小さい順／2026-11-04 ひろみさん指示）');
run('prepRemoved=[]; prepAdded=[{id:"M_CHF500",sku:"CHF500",name:"シェフズブレンド 500ml",vol:"500ml",cont:"瓶",box:12,fromMeibo:true},{id:"M_CHF2L",sku:"CHF2L",name:"シェフズブレンド 2L",vol:"2000ml",cont:"缶",box:6,fromMeibo:true},{id:"M_ETC002",sku:"ETC002",name:"ザクロソース 100ｍｌ",vol:"100ml",cont:"瓶",box:24,fromMeibo:true},{id:"M_SET002",sku:"SET002",name:"国別人気オイルセット",vol:"",cont:"箱",box:2,fromMeibo:true,noFarm:true}];');
const seq = run('prepProducts().map(function(p){return p.sku;})');
const grp = (pre) => seq.filter(s => s.indexOf(pre) === 0);
ok(JSON.stringify(grp('ORG')) === JSON.stringify(['ORG100','ORG250','ORG500','ORG750','ORG2L','ORG5L']), 'オルガニック：100→250→500→750→2L→5L ' + JSON.stringify(grp('ORG')));
ok(JSON.stringify(grp('MEM')) === JSON.stringify(['MEM100','MEM250','MEM500','MEM750','MEM2L','MEM5L']), 'メメジック：100→250→500→750→2L→5L');
ok(JSON.stringify(grp('CHF')) === JSON.stringify(['CHF100','CHF250','CHF500','CHF2L']), 'シェフズブレンド：100→250→500→2L（名簿から足した500・2Lも同じ組に入る） ' + JSON.stringify(grp('CHF')));
ok(JSON.stringify(grp('ETC')) === JSON.stringify(['ETC002','ETC001']), 'ザクロソース：100ml(ETC002)→250ml(ETC001)');
const firstOf = (pre) => seq.findIndex(s => s.indexOf(pre) === 0);
ok(firstOf('ORG') < firstOf('MEM') && firstOf('MEM') < firstOf('CHF') && firstOf('CHF') < firstOf('YS') && firstOf('YS') < firstOf('MISC') && firstOf('MISC') < firstOf('ETC') && firstOf('ETC') < firstOf('SET'), 'グループの順はいままでの表の順（ORG→MEM→CHF→YS→MISC→ETC→SET）');
ok(grp('ORG').every((s,i,a)=>i===0 || seq.indexOf(a[i-1])===seq.indexOf(s)-1), 'オルガニック6つは離れずに続けて並ぶ');
ok(seq.length === run('PREP_PRODUCTS.length + prepAdded.length'), '並べ替えで行が増えたり減ったりしない（' + seq.length + '行）');
ok(run('prepCalc().map(function(r){return r.p.sku;}).join()') === seq.join(), 'prepCalc（表・農園向け表・ノートに送る中身）も同じ順');
ok(run('prepVolMl({vol:"100ml×3"})') === 100 && run('prepVolMl({vol:"2000ml"})') === 2000 && run('prepVolMl({vol:""})') === null, '容量の読み取り：100ml×3→100・2000ml→2000・空→読めない');

/* ★2026-12-23 賞味期限：空欄に古い「2027.11.11」が黙って入らない（ひろみさん「メメジックが2027年になってる」「ザクロソースは統合マスターを見ればわかる」） */
console.log('\n■ 賞味期限');
run('OOS_PRODUCTS=[{id:87,sku:"ETC001"},{id:93,sku:"ETC002"},{id:11,sku:"MEM2L"}]; prepExpLots=[]');
ok(run('prepExpKihon(new Date(2026,11,23))')==='2028.11.11' && run('prepExpKihon(new Date(2026,7,18))')==='2027.11.11' && run('prepExpKihon(new Date(2027,8,1))')==='2028.11.11' && run('prepExpKihon(new Date(2027,11,1))')==='2029.11.11', '空欄のオイル：2026年12月→2028／2026年8月→2027／2027年9月→2028／2027年12月→2029（11.11）');
ok(run('prepExpOf({sku:"MEM2L",exp:""})')===run('prepExpKihon()'), 'メメジック2L（空欄）はルールの日付');
ok(run('prepExpOf({sku:"MEM2L",exp:"01.02.2030"})')==='01.02.2030', '手で入れた日付がいちばん強い');
ok(run('prepExpOf({sku:"ETC001",exp:""})')==='', 'ザクロソース：統合マスタが読めないときは空欄（まちがった日付を入れない）');
run('prepExpLots=[{pid:"87",status:"new",expiry:"2028.9.15"},{pid:"87",status:"incoming",expiry:"2030.1.1"},{pid:"87",status:"old",expiry:"2031.1.1"},{pid:"93",status:"new",expiry:"2028.09.25"},{pid:"11",status:"new",expiry:"2027.11.11"}]');
ok(run('prepExpOverseas(prepExpOf({sku:"ETC001",exp:""}))')==='15.09.2028' && run('prepExpOverseas(prepExpOf({sku:"ETC002"}))')==='25.09.2028', 'ザクロソース：250ml→15.09.2028・100ml→25.09.2028（現ロットだけを見る）');
ok(run('prepExpOf({sku:"",name:"テーブルオリーブ緑",exp:""})')==='', 'テーブルオリーブ：空欄にしたら空欄のまま（日付を勝手に入れない）');
ok(run('prepPrintOf({cont:"缶",vol:"2000ml"})+prepColorOf({cont:"缶",vol:"5000ml"})')==='JapanB&W' && run('prepPrintOf({cont:"瓶",vol:"250ml"})+prepColorOf({cont:"瓶",vol:"250ml"})')==='TurkeyColor' && run('prepPrintOf({cont:"缶",vol:"2000ml",lblPrint:"Turkey"})')==='Turkey', '2L・5L缶の初めの値は日本・白黒／瓶は今までどおり／手で選んだものが優先');
run('prepMig={}; prepAdded=[{id:"U1",enName:"table olove green "},{id:"U2",enName:"tabele olive black"},{id:"U3",enName:"Organik"}]; prepOrderNotes=[{cat:"書類",ja:"もとの備考"}]; prepMigrate20261223(); prepMigrate20261223();');
ok(run('prepAdded.map(function(a){return a.enName}).join("/")')==='Table olives (green)/Table olives (black)/Organik' && run('prepOrderNotes.length')===2 && run('prepOrderNotes[0].ja')==='もとの備考', '1回だけの直し：つづり2つ＋備考1行。2回呼んでも増えない・ほかは触らない');
run('prepOrderNotes.pop(); prepMigrate20261223();');
ok(run('prepOrderNotes.length')===1, '足した備考を消したら、戻ってこない');
ok(html.indexOf("?p.exp:'2027.11.11'")<0 && html.indexOf('id="prep-bulk-exp" value="2027.11.11"')<0, '書きっぱなしの 2027.11.11 が戻っていない');

console.log('\n結果: PASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
