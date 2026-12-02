/* ═══════════════════════════════════════════════════════════
   📅 受注A：賞味期限をえらぶ（2026-12-02 ひろみさん「OK 実装してください」）
   承認モック：mocks/mock_受注A_賞味期限をえらぶ_2026-12-02.html
   ゆかちゃん：「2028.11.11の商品をアプリに入れていただくことってできますか
   　　　　　　ここに載せる賞味期限を選べるようにできるでしょうか」
   ひろみさん：新ロット／旧ロットで分けず、賞味期限を並べて登録し、受注Aで選ぶ形に。

   見張ること（本物の関数を動かして答えを見る）
     ① 選べるのは、その商品のロットに登録されている賞味期限だけ（輸入予定は出さない・重ならない・名簿の文字そのまま）
     ② 発注書の3行目：えらんだ行はその日付／えらんでいない行は今までどおり自動
     ③ 倉庫D（pickup.html）もえらんだ日付を出す（発注書とそろえる）
     ④ 在庫の数は動かさない（expiryTextForLine は lots を書きかえない）
     ⑤ 画面：見出し「賞味期限」・選択肢「自動（いつもどおり）」・保存に expiry が入る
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
const pk = fs.readFileSync(path.join(LIVE, 'pickup.html'), 'utf8');

const LOTS = [
  {id:'a', pid:1, expiry:'2026.12',    stock:5,  status:'new'},
  {id:'b', pid:1, expiry:'2027.11.11', stock:40, status:'new'},
  {id:'c', pid:1, expiry:'2028.11.11', stock:0,  status:'new'},
  {id:'d', pid:1, expiry:'2027.11.11', stock:3,  status:'old'},
  {id:'e', pid:1, expiry:'2029.01.01', stock:9,  status:'incoming'},
  {id:'f', pid:11, expiry:'2027.11.11', stock:6, status:'new'}
];
const box = { console, JSON, String, Number, Math, Object, Array, parseInt, parseFloat,
  lots: JSON.parse(JSON.stringify(LOTS)),
  findProduct: function(id){ return {id:Number(id)}; }, findProductBySku: function(){ return null; } };
vm.createContext(box);
vm.runInContext(['esc','expiryChoicesForPid','expiryTextForLine'].map(n => H.cut(ix, n)).join('\n'), box);

/* ① */
eq('① オルガニック100ml相当：登録された賞味期限が早い順で全部（輸入予定は出さない・重ならない）',
   vm.runInContext('expiryChoicesForPid(1)', box), ['2026.12','2027.11.11','2028.11.11']);
eq('① メメジック2L相当：2027.11.11だけ', vm.runInContext('expiryChoicesForPid(11)', box), ['2027.11.11']);
eq('① 商品が無いときは空', vm.runInContext('expiryChoicesForPid("")', box), []);

/* ② */
eq('② えらんだ行は、その日付が発注書に出る', vm.runInContext('expiryTextForLine({productId:1, condition:"normal", expiry:"2028.11.11"})', box), '2028.11.11');
eq('② えらんでいない行は、今までどおり自動（在庫のある正規ロットを早い順）', vm.runInContext('expiryTextForLine({productId:1, condition:"normal", expiry:""})', box), '2026.12／2027.11.11');
eq('② 旧ロットの行も、えらんでいなければ今までどおり', vm.runInContext('expiryTextForLine({productId:1, condition:"old"})', box), '2027.11.11');
eq('② 古い注文（expiry が無い）も今までどおり', vm.runInContext('expiryTextForLine({productId:11, condition:"normal"})', box), '2027.11.11');

/* ④ */
vm.runInContext('expiryTextForLine({productId:1, expiry:"2028.11.11"}); expiryChoicesForPid(1);', box);
eq('④ 在庫の数は動かない（lots はそのまま）', vm.runInContext('JSON.stringify(lots)', box), JSON.stringify(LOTS));

/* ③ 倉庫D */
const box2 = { console, JSON, String, Number, Math, Object, Array,
  LOTS_BY_PID: { 1: LOTS.filter(x => x.pid === 1) }, resolveProduct: function(){ return {id:1}; } };
vm.createContext(box2);
vm.runInContext(H.cut(pk, 'lineExpiry'), box2);
eq('③ 倉庫D：えらんだ行はその日付', vm.runInContext('lineExpiry({expiry:"2028.11.11"})', box2), '2028.11.11');
eq('③ 倉庫D：えらんでいない行は今までどおり（いちばん古い在庫ありの正規ロット）', vm.runInContext('lineExpiry({})', box2), '2026.12');

/* ⑤ 画面と保存（モックの文言どおり） */
ok('⑤ 見出しに「賞味期限」（状態のとなり）', ix.indexOf('>状態</div>\'+') >= 0 && ix.indexOf('>賞味期限</div>\'+') > ix.indexOf('>状態</div>\'+'));
ok('⑤ 選択肢の最初は「自動（いつもどおり）」', H.cut(ix, 'refreshLineExpiry').indexOf('自動（いつもどおり）') >= 0);
ok('⑤ 保存する明細に expiry が入る', H.cut(ix, 'getRecipientLines').indexOf("expiry: String(((row.querySelector('[data-role=expiry]')") >= 0);
ok('⑤ 注文を直すときに、えらんだ賞味期限を消さない', ix.indexOf('if(srcLines[i].expiry){ refreshLineExpiry(row, srcLines[i].expiry); }') >= 0);
ok('⑤ 承認モックが mocks/ にある', fs.existsSync(path.join(LIVE, 'mocks', 'mock_受注A_賞味期限をえらぶ_2026-12-02.html')));

console.log('📅 受注A：賞味期限をえらぶ（2026-12-02）  PASS ' + pass + ' / FAIL ' + fail);
fails.forEach(f => console.log('  ✗ ' + f));
process.exit(fail ? 1 : 0);
