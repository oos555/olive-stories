/* ═══════════════════════════════════════════════════════════
   📅 賞味期限：セットも選べる・自分で入力できる（2026-12-17 ひろみさん「おっけー！実装して」）
   承認モック：mocks/mock_受注A_賞味期限_セットと手入力_2026-12-17.html
   ゆかちゃん：「アプリでyour storyなどセット品も2028年を選べるようにできると助かります」
   ひろみさん：「他の商品も同様に選べるようにして、自分で賞味期限もかけるようにして」
   　　　　　　「いま入力されてるものなどは一切変えないでね」

   見張ること（本物の関数を動かして答えを見る）
     ① セット商品は、中に入っているオイルのロットの賞味期限から選べる（輸入予定は出さない・重ならない）
     ② 単品の選び方は今までと同じ（セットのロジックが単品に混ざらない）
     ③ セットの「中身：…」は在庫（ロット）のあるオイルだけを名前で並べる
     ④ どの商品も「✏️ 自分で入力する」が選べる（受注A・RT取込）
     ⑤ 印（__own__）は日付として保存しない／書いた日付はそのまま発注書に出る
     ⑥ 在庫の数は動かさない
     ⑦ 前に選んだ日付（名簿に無い日付・自分で書いた日付）は消さない
   ═══════════════════════════════════════════════════════════ */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const LIVE = H.LIVE;
let pass = 0, fail = 0; const fails = [];
function eq(name, a, b){ if(JSON.stringify(a) === JSON.stringify(b)){ pass++; } else { fail++; fails.push(name + '  期待:' + JSON.stringify(b) + '  実際:' + JSON.stringify(a)); } }
function ok(name, c){ eq(name, !!c, true); }
const ix = fs.readFileSync(path.join(LIVE, 'index.html'), 'utf8');

const PRODUCTS = [
  {id:1,  sku:'ORG100', name:'オルガニック 100ml'},
  {id:2,  sku:'MEM100', name:'メメジック 100ml'},
  {id:3,  sku:'CHF100', name:'シェフズブレンド 100ml'},
  {id:9,  sku:'BOX-YS3', name:'ギフト箱'},
  {id:11, sku:'MEM2L', name:'メメジック 2L'},
  {id:50, sku:'YS100', name:'your story 100ml×3本セット', isSet:true,
   components:[{sku:'ORG100',qty:1},{sku:'MEM100',qty:1},{sku:'CHF100',qty:1},{sku:'BOX-YS3',qty:1}]}
];
const LOTS = [
  {id:'a', pid:1, expiry:'2027.11.11', stock:40, status:'new'},
  {id:'b', pid:1, expiry:'2028.11.11', stock:10, status:'new'},
  {id:'c', pid:2, expiry:'2028.11.11', stock:5,  status:'new'},
  {id:'d', pid:3, expiry:'2027.11.11', stock:6,  status:'new'},
  {id:'e', pid:3, expiry:'2029.11.11', stock:9,  status:'incoming'},
  {id:'f', pid:11, expiry:'2027.11.11', stock:6, status:'new'}
];
const box = { console, JSON, String, Number, Math, Object, Array, parseInt, parseFloat,
  PRODUCTS: JSON.parse(JSON.stringify(PRODUCTS)),
  lots: JSON.parse(JSON.stringify(LOTS)) };
vm.createContext(box);
vm.runInContext(['esc','findProduct','findProductBySku','expiryChoicesForPid','expirySetNoteForPid','expiryTextForLine',
  'rtLineExpiryHint_','rtLineExpiryHtml','rtLineExpiryStyle_','rtLineExpiryChanged','rtLineExpiryOwnKaita'].map(n => H.cut(ix, n)).join('\n'), box);

/* ① セット */
eq('① セット（Your Story 3姉妹）：中のオイルの賞味期限が早い順・重ならない・輸入予定は出さない',
   vm.runInContext('expiryChoicesForPid(50)', box), ['2027.11.11','2028.11.11']);
eq('① 画面の値（文字の"50"）でも同じ', vm.runInContext('expiryChoicesForPid("50")', box), ['2027.11.11','2028.11.11']);
/* ② 単品は今までどおり */
eq('② 単品：その商品のロットだけ', vm.runInContext('expiryChoicesForPid(11)', box), ['2027.11.11']);
eq('② 単品：オルガニック', vm.runInContext('expiryChoicesForPid(1)', box), ['2027.11.11','2028.11.11']);
eq('② 商品が無いときは空', vm.runInContext('expiryChoicesForPid("")', box), []);
/* ③ 中身 */
eq('③ セットの中身：在庫（ロット）のあるオイルだけ（箱は出さない）', vm.runInContext('expirySetNoteForPid(50)', box), '中身：オルガニック 100ml・メメジック 100ml・シェフズブレンド 100ml');
eq('③ 単品は中身を出さない', vm.runInContext('expirySetNoteForPid(1)', box), '');

/* ④ 受注A：「✏️ 自分で入力する」・入力欄・中身の入れもの */
const gyou = H.cut(ix, 'addRecipientLine');
ok('④ 受注A：賞味期限は入れもの（ol-exp）の中に select と入力欄', gyou.indexOf('<div class="ol-exp"><select data-role="expiry" onchange="expirySelKawatta(this)">') >= 0 && gyou.indexOf('data-role="expiryOwn"') >= 0);
ok('④ 受注A：入力欄は最初はしまってある', /data-role="expiryOwn"[^>]*style="display:none"/.test(gyou));
ok('④ 受注A：選択肢を作り直すとき「✏️ 自分で入力する」を必ず足す', H.cut(ix, 'refreshLineExpiry').indexOf('<option value="__own__">✏️ 自分で入力する</option>') >= 0);
ok('④ スマホでも賞味期限の場所に置く（.ol-exp に grid-area:exp）', ix.indexOf('.order-line .ol-exp{grid-area:exp}') >= 0);
/* ④ RT取込 */
box.rtParsed = { lines: [ { productId:50, matched:true } ] };
const r0 = vm.runInContext('rtLineExpiryHtml(rtParsed.lines[0], 0)', box);
const opts = (r0.match(/<option[^>]*>[^<]*<\/option>/g) || []).map(o => o.replace(/<[^>]+>/g, ''));
eq('④ RT取込：セットも選べる＋いちばん下に「✏️ 自分で入力する」', opts, ['自動（いつもどおり）','2027.11.11','2028.11.11','✏️ 自分で入力する']);
ok('④ RT取込：セットの中身が小さく出る', r0.indexOf('中身：オルガニック 100ml・メメジック 100ml・シェフズブレンド 100ml') >= 0);
ok('④ RT取込：入力欄は最初はしまってある', /data-role="rt-expiry-own"[^>]*display:none/.test(r0));

/* ⑤ RT：自分で入力 */
const fakeOwn = { value:'', style:{ display:'none', cssText:'' }, focus:function(){} };
const fakeSel = { value:'__own__', style:{ cssText:'' }, parentNode:{ querySelector:function(q){ return q.indexOf('own') >= 0 ? fakeOwn : fakeSel; } } };
fakeOwn.parentNode = fakeSel.parentNode;
box.fakeSel = fakeSel; box.fakeOwn = fakeOwn;
vm.runInContext('rtLineExpiryChanged(0, fakeSel)', box);
eq('⑤ RT：「自分で入力する」を選んだだけでは日付は空（印 __own__ を日付にしない）', box.rtParsed.lines[0].expiry, '');
eq('⑤ RT：入力欄が出る', fakeOwn.style.display, '');
fakeOwn.value = '2028.12.01';
vm.runInContext('rtLineExpiryOwnKaita(0, fakeOwn)', box);
eq('⑤ RT：書いた日付をそのまま持つ', box.rtParsed.lines[0].expiry, '2028.12.01');
eq('⑤ 書いた日付はそのまま発注書に出る', vm.runInContext('expiryTextForLine({productId:50, expiry:rtParsed.lines[0].expiry})', box), '2028.12.01');
const r1 = vm.runInContext('rtLineExpiryHtml(rtParsed.lines[0], 0)', box);
ok('⑤ RT：作り直しても「自分で入力する」が選ばれたまま・書いた日付が入ったまま', r1.indexOf('<option value="__own__" selected>') >= 0 && r1.indexOf('value="2028.12.01"') >= 0);
fakeSel.value = '2027.11.11';
vm.runInContext('rtLineExpiryChanged(0, fakeSel)', box);
ok('⑤ RT：ふつうの日付にもどすと入力欄はしまう・日付はその日付', box.rtParsed.lines[0].expiry === '2027.11.11' && fakeOwn.style.display === 'none' && box.rtParsed.lines[0].expiryOwnMode === false);
ok('⑤ 受注A：保存するとき印 __own__ は日付にしない', H.cut(ix, 'getRecipientLines').indexOf("expiry: String(((row.querySelector('[data-role=expiry]')||{}).value) || '').replace(/^__own__$/,'')") >= 0);

/* ⑥ 在庫 */
vm.runInContext('expiryChoicesForPid(50); expirySetNoteForPid(50); expiryTextForLine({productId:50, expiry:"2028.11.11"});', box);
eq('⑥ 在庫の数は動かない（lots はそのまま）', vm.runInContext('JSON.stringify(lots)', box), JSON.stringify(LOTS));

/* ⑦ 前に選んだ日付は消さない */
box.rtParsed.lines[0] = { productId:1, expiry:'2026.05' };
ok('⑦ RT：名簿に無い日付（前に自分で書いた日付）も選択肢に残す', vm.runInContext('rtLineExpiryHtml(rtParsed.lines[0], 0)', box).indexOf('<option value="2026.05" selected>2026.05</option>') >= 0);
ok('⑦ 受注A：前に選んだ日付は選択肢に残す（作り直しで消さない）', H.cut(ix, 'refreshLineExpiry').indexOf('if(cur && list.indexOf(cur) < 0) list.push(cur);') >= 0);
ok('⑦ 受注A：注文を直すときに、えらんだ賞味期限を消さない（12/2のまま）', ix.indexOf('if(srcLines[i].expiry){ refreshLineExpiry(row, srcLines[i].expiry); }') >= 0);

console.log('📅 賞味期限：セットも選べる・自分で入力できる（2026-12-17）  PASS ' + pass + ' / FAIL ' + fail);
if(fail){ console.log('--- FAIL の中身 ---'); fails.forEach(f => console.log('  ✗ ' + f)); process.exit(1); }
