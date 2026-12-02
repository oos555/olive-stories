/* ══════════════════════════════════════════════════════════════════════
   🛠 GAS（コード.js）の直し ── 2026-12-02
   ──────────────────────────────────────────────────────────────────────
   原さん（バサラ）の依頼：発送日がシートに入ったら、お知らせ（リマインダー）がほしい。
   ひろみさん（2026-12-02）：「1番でいこう。自動で送って例外にして、上の3つの安全策付きでお願いします」
     ・メールで送る（宛先は原さん hara@basarastar.com ＝ 既にある BASARA_FROM をそのまま使う。新しく書かない）
     ・発送日が入ったら【すぐ・自動】で送る（renraku-rules の「人が押してから」の2つ目の例外）
     ・安全策① 同じ注文には1回だけ（倉庫さんが日付を直しても、もう一度は送らない）
     ・安全策② 送ったら本部LINE（ゆか＆ひろみ）に必ず知らせる（止め木を通らない道 oosLineToHonbuAlways_）
     ・安全策③ 非常停止スイッチ「⛔全部止める」で止まる。加えてこの知らせだけ止める1行（OOS_HASSOU_MAIL_ON）

   やること
     ① oosTrackFanout_ の中、原さんのシートに発送日を入れた直後に、1行だけ足す（文字どおりの置き換え）
     ② 末尾に足す：
        OOS_HASSOU_MAIL_ON     … この知らせだけ止めるスイッチ（true＝動く）
        OOS_HASSOU_MAIL_START  … この日より前の発送日には送らない（導入前の注文の日付を直しても飛ばないように）
        oosHassouMail_         … 本体（1回だけ・止められる・本部へ知らせる）
        oosHassouMailCheck     … ★読むだけ：スイッチ・宛先・テスト中か・送った記録の最後5件。何も送らない
        oosHassouMailTest      … ★人が実行したときだけ：office@ にだけ、見本のメールを1通

   使い方（ひろみさんのPC・PowerShell）：
     cd C:\Users\cucin\OneDrive\ドキュメント\olive-stories
     git pull
     cd C:\Users\cucin\OneDrive\ドキュメント\olive-stories-gas
     npx.cmd @google/clasp pull
     node C:\Users\cucin\OneDrive\ドキュメント\olive-stories\scripts\gas_naoshi_2026-12-02.js コード.js
     npx.cmd @google/clasp push --force
   ★push だけで効きます（発送日の書き込みは発注書の onEdit から）。デプロイは不要です。
   ★見張り（トリガー）の「導入」が Head でないと効きません（koushin-ni-tsuite 2026-10-19）。
   直す前に コード_before_hassoumail_2026-12-02.js.bak を同じフォルダに残します。
   ══════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const path = require('path');

const TSUIKA = `

/* ══════════════════════════════════════════════════════════════════════
   📤 発送のお知らせメール（原さん）── 2026-12-02 ひろみさん決定
   ──────────────────────────────────────────────────────────────────────
   原さんの依頼「発送日が入ったらリマインダーがほしい」。
   ひろみさん「自動で送って例外にして、上の3つの安全策付きでお願いします」。
   ★renraku-rules「外に出る連絡は人が押してから」の【2つ目の例外】（1つ目は欠品のお知らせ）。
   ★宛先は BASARA_FROM（原さん）・CC は office@（basaraTo_ / basaraCc_ をそのまま使う）。
     ここに宛先を書き足さないこと（送り先は1か所に固定）。
   ★安全策（どれも外さないこと）
     ① 同じ注文（転記キー）には1回だけ。記録はメインスプシ「バサラ発送メール記録」。
     ② 送ったら本部LINEに必ず知らせる（oosLineToHonbuAlways_）。
     ③ 「⛔全部止める」（oosAutoState_().all）で止まる。この知らせだけ止めるなら OOS_HASSOU_MAIL_ON = false。
   ══════════════════════════════════════════════════════════════════════ */
var OOS_HASSOU_MAIL_ON = true;
var OOS_HASSOU_MAIL_START = '2026/12/03';
var OOS_HASSOU_MAIL_LOG = 'バサラ発送メール記録';

function oosHassouMailLogSheet_(){
  var ss = SpreadsheetApp.openById(SHEET_ID_MAIN);
  var sh = ss.getSheetByName(OOS_HASSOU_MAIL_LOG);
  if(!sh){
    sh = ss.insertSheet(OOS_HASSOU_MAIL_LOG);
    sh.getRange(1,1,1,7).setValues([['送った日時','転記キー','お届け先','発送日','送り状NO.','宛先','結果']]);
    sh.getRange(1,1,1,7).setFontWeight('bold');
  }
  return sh;
}
function oosHassouMailSumi_(sh, key){
  if(sh.getLastRow() < 2) return false;
  var keys = sh.getRange(2,2,sh.getLastRow()-1,1).getDisplayValues();
  for(var i=0;i<keys.length;i++){ if(String(keys[i][0]) === String(key)) return true; }
  return false;
}
function oosHassouMailBun_(d, day, track){
  var lines = [];
  [[2,3],[4,5],[6,7],[8,9]].forEach(function(p){
    var lb = String(d[p[0]]||'').trim(); var q = Number(d[p[1]])||0;
    if(lb && q > 0) lines.push('　・' + lb + '　× ' + q);
  });
  var name = String(d[OOS_BC.name-1]||'').trim();
  var subject = '【発送のお知らせ】' + name + ' 様（' + day + ' 発送）／オリーブオイル・ストーリーズ';
  var body =
    '原様\\n\\n' +
    'いつもお世話になっております。\\nオリーブオイル・ストーリーズです。\\n\\n' +
    '下記のご注文を発送いたしました。\\n\\n' +
    '■お届け先：' + name + ' 様\\n' +
    '■発送日：' + day + '\\n' +
    '■送り状NO.：' + track + '\\n' +
    (lines.length ? '■商品：\\n' + lines.join('\\n') + '\\n' : '') +
    '\\n発注シートにも同じ内容が入っております。\\n' +
    'どうぞよろしくお願いいたします。\\n\\n' +
    '株式会社オリーブオイル・ストーリーズ\\n' +
    '※このメールは、発送日が入ったときに自動でお送りしています。';
  return { subject: subject, body: body, name: name };
}
/* 本体。oosTrackFanout_ が原さんのシートに発送日を入れた直後に呼ぶ。
   返す形：送ったら 'sent'、送らなかった理由の文字（ログ用） */
function oosHassouMail_(bsh, brow, key){
  if(!OOS_HASSOU_MAIL_ON) return 'off';
  try{ if(oosAutoState_().all === false) return 'zenbu_tome'; }catch(eS){}
  if(!key) return 'nokey';
  var dcol = oosBasaraShipDayCol_(bsh);
  var tcol = oosBasaraTrackCol_(bsh);
  if(!dcol || !tcol) return 'nocol';
  var width = Math.max(dcol, tcol, OOS_BC.memoIn || 21, 10);
  var d = bsh.getRange(brow, 1, 1, width).getDisplayValues()[0];
  var day = String(d[dcol-1]||'').trim();
  var track = String(d[tcol-1]||'').trim();
  if(!day || !track) return 'mada';
  if(day < OOS_HASSOU_MAIL_START) return 'mae';          // 導入前の発送日（日付を直しても飛ばない）
  var lock = LockService.getScriptLock();
  try{ lock.waitLock(20000); }catch(eL){ return 'lock'; }
  try{
    var log = oosHassouMailLogSheet_();
    if(oosHassouMailSumi_(log, key)) return 'sumi';       // ★安全策①：1注文1回だけ
    var m = oosHassouMailBun_(d, day, track);
    var to = basaraTo_(), cc = basaraCc_();
    var opt = { to: to, subject: m.subject, body: basaraTestMark_() + m.body,
                name: BASARA_STOCK_MAIL_NAME, replyTo: NOTIFY_EMAIL };
    if(cc) opt.cc = cc;
    var kekka = '送った';
    try{ MailApp.sendEmail(opt); }catch(eM){ kekka = '⚠ 送れなかった：' + eM; }
    log.appendRow([Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy/MM/dd HH:mm'), key, m.name, day, track, to + (cc ? '（CC ' + cc + '）' : ''), kekka]);
    /* ★安全策②：送ったら（送れなかったときも）本部LINEに必ず知らせる */
    try{
      oosLineToHonbuAlways_((kekka === '送った' ? '📤 原さんに発送のお知らせを送りました' : '⚠ 原さんへの発送のお知らせが送れませんでした') +
        '（' + m.name + ' 様・' + day + ' 発送・' + track + '）' + (basaraIsTest_() ? '【テスト中】' : ''));
    }catch(eLine){}
    return kekka === '送った' ? 'sent' : 'error';
  } finally { try{ lock.releaseLock(); }catch(eR){} }
}

/* ★読むだけ（何も送らない・何も変えない）：貼ったあと・止めたいときに実行して、状態をログで見る */
function oosHassouMailCheck(){
  var out = [];
  out.push('この知らせのスイッチ OOS_HASSOU_MAIL_ON：' + (OOS_HASSOU_MAIL_ON ? '動く' : '⛔止めている'));
  try{ out.push('非常停止（⛔全部止める）：' + (oosAutoState_().all === false ? '⛔止まっている（送りません）' : '動く')); }catch(e){ out.push('非常停止：読めませんでした ' + e); }
  out.push('宛先：' + basaraTo_() + '　CC：' + (basaraCc_() || 'なし'));
  out.push('テスト中か：' + (basaraIsTest_() ? 'はい（原さんには届きません）' : 'いいえ（本番）'));
  out.push('この日より前の発送日には送らない：' + OOS_HASSOU_MAIL_START);
  try{
    var sh = SpreadsheetApp.openById(SHEET_ID_MAIN).getSheetByName(OOS_HASSOU_MAIL_LOG);
    if(!sh || sh.getLastRow() < 2) out.push('送った記録：まだありません');
    else {
      var n = Math.min(5, sh.getLastRow()-1);
      var v = sh.getRange(sh.getLastRow()-n+1, 1, n, 7).getDisplayValues();
      out.push('送った記録（最後の' + n + '件）：'); v.forEach(function(r){ out.push('　' + r.join(' ｜ ')); });
    }
  }catch(e2){ out.push('記録シート：読めませんでした ' + e2); }
  var t = out.join('\\n'); Logger.log(t); return t;
}

/* ★人が実行したときだけ：office@ にだけ見本を1通（原さんには送らない・記録にも残さない） */
function oosHassouMailTest(){
  var d = []; for(var i=0;i<30;i++) d.push('');
  d[2] = 'Your Story 3姉妹（見本）'; d[3] = '1'; d[OOS_BC.name-1] = '見本 花子';
  var m = oosHassouMailBun_(d, Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy/MM/dd'), '佐川：000000000000（見本）');
  MailApp.sendEmail({ to: NOTIFY_EMAIL, subject: '【見本・原さんには届いていません】' + m.subject,
                      body: '【これは見本です。原さんには送っていません】\\n\\n' + m.body, name: BASARA_STOCK_MAIL_NAME });
  Logger.log('office@ に見本を1通送りました。'); return 'ok';
}
`;

module.exports = { TSUIKA };
if(require.main !== module) return;

const file = process.argv[2] || path.join(__dirname, 'コード.js');
if(!fs.existsSync(file)){ console.error('見つかりません：' + file); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
const moto = src;

if(src.indexOf('function oosHassouMail_(') >= 0){
  console.log('もう直してあります（oosHassouMail_ があります）。何もしませんでした。');
  process.exit(0);
}
for(const need of ['function oosHassouBiWake_(', 'function oosBasaraShipDayCol_(', 'function oosBasaraTrackCol_(', 'function oosLineToHonbuAlways_(', 'function oosAutoState_(', 'function basaraTo_(']){
  if(src.indexOf(need) < 0){ console.error('先に入っているはずの関数がありません：' + need + '　何も変えていません。'); process.exit(1); }
}

const kaeta = [];
function kae(namae, a, b){
  const n = src.split(a).length - 1;
  if(n !== 1) throw new Error(namae + '：目印が ' + n + ' 回見つかりました（1回のはず）。何も変えていません。\n目印：' + a.slice(0, 80));
  src = src.split(a).join(b);
  kaeta.push(namae);
}
try{
kae('① 原さんのシートに発送日を入れた直後に、お知らせメール（1回だけ）を呼ぶ',
"            if(day) bsh.getRange(brow, dcol).setValue(day);\n" +
"            else if(!sudeni) bsh.getRange(brow, dcol).setValue(Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy/MM/dd'));\n" +
"          }\n" +
"        }catch(eDay){}",
"            if(day) bsh.getRange(brow, dcol).setValue(day);\n" +
"            else if(!sudeni) bsh.getRange(brow, dcol).setValue(Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy/MM/dd'));\n" +
"          }\n" +
"        }catch(eDay){}\n" +
"        /* ★2026-12-02 ひろみさん：発送日が入ったら原さんへ発送のお知らせ（自動・1注文1回だけ・本部LINEへ報告・非常停止で止まる） */\n" +
"        try{ SpreadsheetApp.flush(); oosHassouMail_(bsh, brow, key); }catch(eMail){}");
}catch(e){ console.error(String(e.message || e)); process.exit(1); }

src = src.replace(/\s*$/, '') + '\n' + TSUIKA;
kaeta.push('② 末尾に oosHassouMail_・oosHassouMailCheck・oosHassouMailTest などを足す');

const bak = path.join(path.dirname(file), 'コード_before_hassoumail_2026-12-02.js.bak');
fs.writeFileSync(bak, moto, 'utf8');
fs.writeFileSync(file, src, 'utf8');
console.log('直しました：');
kaeta.forEach(k => console.log('　・' + k));
console.log('元のファイルは ' + path.basename(bak) + ' に残しました。');
console.log('次：npx.cmd @google/clasp push --force（デプロイは不要）');
