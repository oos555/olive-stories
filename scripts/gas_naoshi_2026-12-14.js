/* ══════════════════════════════════════════════════════════════════════
   🛠 GAS（コード.js）の直し ── 2026-12-14
   ──────────────────────────────────────────────────────────────────────
   承認済みモック：mocks/mock_RT取込_書類が入りましたのお知らせ_2026-12-14.html（ひろみさん承認）
   ひろみさん：「一回一回LINEでゆかちゃんに連絡させるのやめたいの。だけど、倉庫も混乱しないようにしたいの」

   やること（3つ。どれも「目印の文字がちょうど1回」見つかったときだけ直す。見つからなければ何も変えずに止まる）
     ① 🔵にしたときの倉庫LINE（oosSoukoMatomeSend）の最後に、RTの注文で発注書のV列にまだ発注伝票が
        貼られていないときだけ、モックのオレンジの一文を足す：
          「※この注文の伝票・納品書は、あとからスプシに入ります。入ったらLINEでお知らせします。」
        目印：  if(!text) text = oosSoukoMatomeBun_();
        （tests/test_souko_renraku_tome.js ⑪ が、この1行が oosSoukoMatomeSend にあることを見張っている）
        → この1行は消さずに、そのすぐ下に1行足すだけ。
     ② doPost の振り分けに、受注Ａの「📄 書類2つを貼る」のあとに呼ぶ窓口 oosShoruiHaittaLine を足す。
        目印：  'rtIkki') return oosRtIkki(
        （tests/test_gas.js 1往復⑦ が見張っている行）
        → その行をまるごと写して、名前だけ oosShoruiHaittaLine に変えた行を【すぐ上】に足す。
          受注Ａは rtIkki と同じ形（{ action, payload }）で送るので、引数の書き方も rtIkki とまったく同じでよい。
     ③ 末尾に足す：
        OOS_SHORUI_ATO_BUN       … ①の一文（モックの一字一句どおり）
        oosShoruiAtoTsuki_       … ①の本体（失敗しても、いつものLINEはそのまま送る）
        oosShoruiHaittaBun_      … ②の文面（モックの一字一句どおり。受注Ａの rtAtoShiraseBun_ と同じ形）
        oosShoruiHaittaLine      … ②の本体（V列に📄納品書と📄発注伝票が2つともあるときだけ、倉庫グループへ1回だけ送る）
        oosShoruiHaittaCheck     … ★読むだけ：送り先・①②がつながっているか・最後に送った記録。何も送らない

   ★送り先：倉庫グループ（LINE_GROUP_ID ＝ Cd300fca34e5ec3331888c9066fa9c747）。新しく書かない・プロパティに置かない。
     画面と返事には OOS_LINE_WAREHOUSE_NAME（OOS出荷依頼グループ（倉庫））を出す。
   ★止め木（OOS_SOUKO_RENRAKU_OFF）との関係（要確認・下の「迷った点」）：
     ②は、🔵の一文（oosSoukoMatomeSend）と同じく「承認された一文だけ止め木を通さずに送る」形にしてある。
     そのため tests/test_souko_renraku_tome.js ⑪ の「倉庫のLINEへ直接送る場所」は 3か所 → 4か所 になる（見張りも直した）。

   使い方（ひろみさんのPC・PowerShell）：
     cd C:\Users\cucin\OneDrive\ドキュメント\olive-stories
     git pull
     cd C:\Users\cucin\OneDrive\ドキュメント\olive-stories-gas
     npx.cmd @google/clasp pull
     node C:\Users\cucin\OneDrive\ドキュメント\olive-stories\scripts\gas_naoshi_2026-12-14.js コード.js
     npx.cmd @google/clasp push --force
     → そのあと Apps Script の編集画面で oosShoruiHaittaCheck を「実行」して、ログを見る（何も送らない）
     → ②は受注Ａ（Webアプリ）から呼ばれるので【デプロイが要る】：
        「デプロイ」→「デプロイを管理」→ いつもの（URLが AKfycbwRNgyNZ3… の）デプロイの鉛筆 →「新バージョン」→「デプロイ」
        ★「新しいデプロイ」は押さない（URLが変わって全アプリが止まる）
     → ①は発注書の🔵（見張り＝onEdit・タイマー）から動くので push だけで効く。
        ただし見張りの「導入」が Head でないと効かない（koushin-ni-tsuite 2026-10-19）。
   直す前に コード_before_shorui_2026-12-14.js.bak を同じフォルダに残します。
   ══════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const TSUIKA = `

/* ══════════════════════════════════════════════════════════════════════
   📤 RTの書類「あとから入ります」「入りました」── 2026-12-14 ひろみさん承認
   承認済みモック：mocks/mock_RT取込_書類が入りましたのお知らせ_2026-12-14.html
   ──────────────────────────────────────────────────────────────────────
   ひろみさん「一回一回LINEでゆかちゃんに連絡させるのやめたいの。だけど、倉庫も混乱しないようにしたいの」
   ① 🔵の倉庫LINE（oosSoukoMatomeSend）：RTの注文で、発注書のV列にまだ📄発注伝票が無い行があれば、
      最後に OOS_SHORUI_ATO_BUN を1回だけ足す。それ以外は今までどおり（1文字も変えない）。
   ② 受注Ａの［📄 この注文に、書類2つを貼る］で貼れたあと、☑が入っていれば受注Ａが oosShoruiHaittaLine を呼ぶ。
      GASがもう一度V列を読み、📄納品書と📄発注伝票が2つともあるときだけ、倉庫グループへ1回だけ送る。
   ★送り先は LINE_GROUP_ID（倉庫グループ）だけ。ここに新しく書かない・スクリプトプロパティに置かない。
   ★②は「人が押したとき」だけ動く（受注Ａのボタン）。見張り（タイマー）からは呼ばない。
   ══════════════════════════════════════════════════════════════════════ */
var OOS_SHORUI_ATO_BUN = '※この注文の伝票・納品書は、あとからスプシに入ります。入ったらLINEでお知らせします。';
var OOS_SHORUI_HAITTA_PROP = 'OOS_SHORUI_HAITTA_';   /* 送った印（転記キーごと。二度は送らない） */

/* rows の1つから行番号を取り出す（数でも {row:…} でも読む。読めなければ 0 ＝その行は見ない） */
function oosShoruiGyou_(x){
  if(typeof x === 'number') return x > 1 ? x : 0;
  if(typeof x === 'string' && /^\\d+$/.test(x)) return Number(x) > 1 ? Number(x) : 0;
  if(x && typeof x === 'object'){
    var n = Number(x.row || x.gyou || x.r || 0);
    return n > 1 ? n : 0;
  }
  return 0;
}
/* ① いつもの🔵のLINEの最後に、一文を足すか決める。★失敗しても text をそのまま返す（いつものLINEは必ず送る） */
function oosShoruiAtoTsuki_(sh, rows, text){
  try{
    if(!text || !sh || !rows || !rows.length) return text;
    if(String(text).indexOf(OOS_SHORUI_ATO_BUN) >= 0) return text;
    for(var i = 0; i < rows.length; i++){
      var r = oosShoruiGyou_(rows[i]);
      if(!r) continue;
      var v = sh.getRange(r, 1, 1, 22).getDisplayValues()[0];
      var bangou = String(v[1] || '').trim();          /* B列：注文番号（RTは「RT-…」＋2行目に伝票番号） */
      var vretsu = String(v[21] || '');                /* V列：書類（📄 納品書（ひらく）／📄 発注伝票（ひらく）） */
      if(/^RT-\\d{8}-\\d+/.test(bangou) && vretsu.indexOf('発注伝票') < 0){
        return text + '\\n\\n' + OOS_SHORUI_ATO_BUN;
      }
    }
    return text;
  }catch(e){
    Logger.log('oosShoruiAtoTsuki_：一文を足すか決められませんでした（いつものLINEはそのまま送ります）' + e);
    return text;
  }
}
/* ② 文面（モックの一字一句どおり。★受注Ａ index.html の rtAtoShiraseBun_ と同じ形にしておくこと） */
function oosShoruiHaittaBun_(gyou, atena, num){
  return '【書類が入りました】\\n発注書' + gyou + '行目　' + atena + '様宛（' + num + '）の伝票と納品書をスプシに入れました。\\nV列からダウンロードして、同梱をお願いします。';
}
/* ② 受注Ａの［📄 書類2つを貼る］のあとに呼ばれる窓口。p = { gyou, atena, num, yukaKey } */
function oosShoruiHaittaLine(p){
  p = p || {};
  var key = String(p.yukaKey || '').trim();
  var gyou = String(p.gyou || '').replace(/[^0-9]/g, '');
  var num = String(p.num || '').trim();
  var atena = String(p.atena || '').replace(/[\\r\\n]+/g, ' ').trim().slice(0, 80);
  var saki = (typeof OOS_LINE_WAREHOUSE_NAME !== 'undefined' && OOS_LINE_WAREHOUSE_NAME) ? OOS_LINE_WAREHOUSE_NAME : 'OOS出荷依頼グループ（倉庫）';
  if(!key || !gyou || !num || !atena) return { status:'error', message:'お知らせに要る中身（行・宛名・注文番号）がそろっていません。送っていません。' };
  if(!/^RTG?-\\d{8}-\\d+$/.test(num)) return { status:'error', message:'RTの注文番号ではありません（' + num + '）。送っていません。' };
  var lock = LockService.getScriptLock();
  try{ lock.waitLock(20000); }catch(eL){ return { status:'error', message:'混み合っています。少し待ってから、もう一度押してください。送っていません。' }; }
  try{
    var props = PropertiesService.getScriptProperties();
    var sumi = props.getProperty(OOS_SHORUI_HAITTA_PROP + key);
    if(sumi) return { status:'ok', mou:true, to:saki, at:sumi };   /* もう送った（二度は送らない） */
    /* 書類が貼れたと【GASでも】確かめる：V列に2つともあるときだけ送る */
    var v = (typeof oosRtIkkiVretsu_ === 'function') ? (oosRtIkkiVretsu_(key) || []) : [];
    var nN = (typeof OOS_RT_IKKI_NOUHIN !== 'undefined') ? OOS_RT_IKKI_NOUHIN : '📄 納品書（ひらく）';
    var nD = (typeof OOS_RT_IKKI_DENPYOU !== 'undefined') ? OOS_RT_IKKI_DENPYOU : '📄 発注伝票（ひらく）';
    var aru = function(na){ return v.some(function(x){ return String((x && x['文字']) || '').trim() === na; }); };
    if(!aru(nN) || !aru(nD)) return { status:'error', message:'発注書のV列に書類が2つそろっていません。送っていません。' };
    var text = oosShoruiHaittaBun_(gyou, atena, num);
    var r = sendLineGroupMessage(text, LINE_GROUP_ID);
    if(!r || r.status !== 'ok') return { status:'error', message:'LINEを送れませんでした（' + ((r && (r.message || r.status)) || '不明') + '）' };
    var at = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm');
    props.setProperty(OOS_SHORUI_HAITTA_PROP + key, at);
    props.setProperty(OOS_SHORUI_HAITTA_PROP + 'SAIGO', at + ' ｜ ' + key + ' ｜ ' + num + ' ｜ ' + gyou + '行目');
    return { status:'ok', to:saki, at:at };
  } finally { try{ lock.releaseLock(); }catch(eR){ Logger.log('oosShoruiHaittaLine：鍵を外せませんでした ' + eR); } }
}
/* ★読むだけ（何も送らない・何も変えない）：貼ったあとに実行して、ログを見る */
function oosShoruiHaittaCheck(){
  var out = [];
  /* 送り先のIDはここに書き写さない（1か所に固定）。ログの値が Cd300fca… で始まれば倉庫グループ（renraku-rules の実測表） */
  out.push('送り先 LINE_GROUP_ID：' + (typeof LINE_GROUP_ID !== 'undefined' ? LINE_GROUP_ID : '★ありません') + '（Cd300fca… なら倉庫グループ）');
  out.push('送り先の名前：' + (typeof OOS_LINE_WAREHOUSE_NAME !== 'undefined' ? OOS_LINE_WAREHOUSE_NAME : '（OOS_LINE_WAREHOUSE_NAME がありません。画面には「OOS出荷依頼グループ（倉庫）」と出します）'));
  try{ out.push('① 🔵のLINEに一文を足す場所：' + (String(oosSoukoMatomeSend).indexOf('oosShoruiAtoTsuki_') >= 0 ? 'つながっています' : '★つながっていません')); }catch(e1){ out.push('① 読めませんでした ' + e1); }
  try{ out.push('② doPost の窓口：' + (String(doPost).indexOf('oosShoruiHaittaLine') >= 0 ? 'doPost に直接あります' : 'doPost には直接ありません（振り分けの関数の中にあるはず。下を見てください）')); }catch(e2){ out.push('② doPost を読めませんでした ' + e2); }
  try{ out.push('② V列を読む部品 oosRtIkkiVretsu_：' + (typeof oosRtIkkiVretsu_ === 'function' ? 'あります' : '★ありません（送れません）')); }catch(e3){ out.push('② 読めませんでした ' + e3); }
  try{ out.push('止め木 OOS_SOUKO_RENRAKU_OFF：' + (typeof OOS_SOUKO_RENRAKU_OFF !== 'undefined' ? String(OOS_SOUKO_RENRAKU_OFF) : 'ありません') + '（②は🔵の一文と同じく、この止め木を通らずに送ります）'); }catch(e4){ out.push('止め木：読めませんでした ' + e4); }
  try{ out.push('最後に送った記録：' + (PropertiesService.getScriptProperties().getProperty(OOS_SHORUI_HAITTA_PROP + 'SAIGO') || 'まだありません')); }catch(e5){ out.push('記録：読めませんでした ' + e5); }
  var t = out.join('\\n'); Logger.log(t); return t;
}
`;

module.exports = { TSUIKA };
if(require.main !== module) return;

const file = process.argv[2] || path.join(__dirname, 'コード.js');
if(!fs.existsSync(file)){ console.error('見つかりません：' + file); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
const moto = src;

if(src.indexOf('function oosShoruiHaittaLine(') >= 0){
  console.log('もう直してあります（oosShoruiHaittaLine があります）。何もしませんでした。');
  process.exit(0);
}
for(const need of ['function oosSoukoMatomeSend(', 'function oosRtIkki(', 'function oosRtIkkiVretsu_(', 'function sendLineGroupMessage(', "LINE_GROUP_ID = 'Cd300fca34e5ec3331888c9066fa9c747'"]){
  if(src.indexOf(need) < 0){ console.error('先に入っているはずのものがありません：' + need + '　何も変えていません。'); process.exit(1); }
}

const kaeta = [];
function kosuu(a){ return src.split(a).length - 1; }
try{
  /* ① 🔵のLINE：目印の1行は消さずに、すぐ下に1行足す */
  const m1 = 'if(!text) text = oosSoukoMatomeBun_();';
  if(kosuu(m1) !== 1) throw new Error('① 目印が ' + kosuu(m1) + ' 回見つかりました（1回のはず）。何も変えていません。\n目印：' + m1);
  const i1 = src.indexOf(m1);
  const gyouAtama1 = src.lastIndexOf('\n', i1) + 1;
  const indent1 = (src.slice(gyouAtama1, i1).match(/^[ \t]*/) || [''])[0];
  const owari1 = src.indexOf('\n', i1);
  const tasu1 = '\n' + indent1 + "/* ★2026-12-14 承認済みモック：RTで発注伝票がまだのときだけ、最後に「あとからスプシに入ります」の一文（失敗してもいつものLINEは送る） */"
              + '\n' + indent1 + "if(typeof oosShoruiAtoTsuki_ === 'function') text = oosShoruiAtoTsuki_((typeof sh !== 'undefined') ? sh : null, (typeof rows !== 'undefined') ? rows : null, text);";
  src = src.slice(0, owari1 < 0 ? src.length : owari1) + tasu1 + src.slice(owari1 < 0 ? src.length : owari1);
  /* 目印の行が oosSoukoMatomeSend の中にあることを確かめる（ほかの関数の中なら戻して止まる） */
  {
    const fA = src.indexOf('function oosSoukoMatomeSend(');
    const fB = src.indexOf('\nfunction ', fA + 10);
    const j = src.indexOf('oosShoruiAtoTsuki_((typeof sh');
    if(!(fA >= 0 && j > fA && (fB < 0 || j < fB))) throw new Error('① 目印が oosSoukoMatomeSend の中にありませんでした。何も変えていません。');
  }
  kaeta.push('① 🔵の倉庫LINE（oosSoukoMatomeSend）の文面を作った直後に、一文を足すか決める1行');

  /* ② doPost の振り分け：rtIkki の行を写して名前だけ変え、すぐ上に足す */
  const m2 = "'rtIkki') return oosRtIkki(";
  if(kosuu(m2) !== 1) throw new Error('② 目印が ' + kosuu(m2) + ' 回見つかりました（1回のはず）。何も変えていません。\n目印：' + m2);
  const i2 = src.indexOf(m2);
  const gyouAtama2 = src.lastIndexOf('\n', i2) + 1;
  const gyouOwari2 = src.indexOf('\n', i2);
  const gyou2 = src.slice(gyouAtama2, gyouOwari2 < 0 ? src.length : gyouOwari2);
  if(/^\s*\}?\s*else\b/.test(gyou2)) throw new Error('② rtIkki の行が else でつながる形でした（' + gyou2.trim() + '）。写すと形が崩れるので、何も変えていません。手で足してください（報告の「要確認」）。');
  const atarashii2 = gyou2.replace(m2, "'oosShoruiHaittaLine') return oosShoruiHaittaLine(");
  src = src.slice(0, gyouAtama2)
      + gyou2.match(/^[ \t]*/)[0] + '/* ★2026-12-14 受注Ａ［📄 書類2つを貼る］のあとの「書類が入りました」（承認済みモック）。引数は rtIkki と同じ形 */\n'
      + atarashii2 + '\n' + src.slice(gyouAtama2);
  kaeta.push('② doPost の振り分けに oosShoruiHaittaLine（rtIkki の行の写し・名前だけ変更）');
}catch(e){ console.error(String(e.message || e)); process.exit(1); }

src = src.replace(/\s*$/, '') + '\n' + TSUIKA;
kaeta.push('③ 末尾に OOS_SHORUI_ATO_BUN・oosShoruiAtoTsuki_・oosShoruiHaittaBun_・oosShoruiHaittaLine・oosShoruiHaittaCheck を足す');

const bak = path.join(path.dirname(file), 'コード_before_shorui_2026-12-14.js.bak');
fs.writeFileSync(bak, moto, 'utf8');
fs.writeFileSync(file, src, 'utf8');
console.log('直しました：');
kaeta.forEach(k => console.log('　・' + k));
console.log('元のファイルは ' + path.basename(bak) + ' に残しました。');
console.log('次：npx.cmd @google/clasp push --force → 編集画面で oosShoruiHaittaCheck を実行（読むだけ）');
console.log('　　→ ②のために「デプロイを管理 → 鉛筆 → 新バージョン」（新しいデプロイは押さない）');
