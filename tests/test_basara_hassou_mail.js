/* 原さんへの「発送のお知らせ」メール（2026-12-02 ひろみさん決定）を、本物の関数で試す。
   本物のメール・LINE・スプシには触らない（全部にせもの）。 */
const vm = require('vm');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { TSUIKA } = require(path.join(__dirname, '..', 'scripts', 'gas_naoshi_2026-12-02.js'));

let pass = 0, fail = 0; const fails = [];
function ok(label, cond, extra){ if(cond) pass++; else { fail++; fails.push(label + (extra ? '  ' + extra : '')); } }

function makeBox(opt){
  opt = opt || {};
  const sent = [], lines = [], logRows = [];
  const row = []; for(let i=0;i<30;i++) row.push('');
  row[2] = 'Your Story 3姉妹'; row[3] = '2'; row[4] = 'オルガニック 100ml'; row[5] = '1';
  row[10] = '山田 花子';
  row[24] = opt.day === undefined ? '2026/12/05' : opt.day;   // 25列目＝発送日
  row[25] = opt.track === undefined ? '佐川：452334067721' : opt.track; // 26列目＝送り状NO.
  const bsh = { getRange(r, c, nr, nc){ return { getDisplayValues(){ return [row.slice(0, nc)]; } }; } };
  const logSheet = {
    getLastRow(){ return logRows.length + 1; },
    getRange(r, c, nr, nc){ return {
      getDisplayValues(){ return logRows.slice(r-2, r-2+nr).map(x => x.slice(c-1, c-1+nc)); },
      setValues(){}, setFontWeight(){ return this; } }; },
    appendRow(a){ logRows.push(a.map(String)); }
  };
  const box = {
    OOS_BC: { name:11, memoIn:21, shipDay:25, track:26 },
    SHEET_ID_MAIN: 'X', NOTIFY_EMAIL: 'office@oliveoilstories.net',
    BASARA_STOCK_MAIL_NAME: '株式会社オリーブオイル・ストーリーズ',
    basaraTo_(){ return opt.test ? 'test@example.com' : 'hara@basarastar.com'; },
    basaraCc_(){ return opt.test ? '' : 'office@oliveoilstories.net'; },
    basaraIsTest_(){ return !!opt.test; },
    basaraTestMark_(){ return opt.test ? '【テスト】' : ''; },
    oosAutoState_(){ return { all: opt.allStop ? false : true }; },
    oosBasaraShipDayCol_(){ return 25; }, oosBasaraTrackCol_(){ return 26; },
    oosLineToHonbuAlways_(t){ lines.push(t); },
    MailApp: { sendEmail(o){ if(opt.mailFail) throw new Error('quota'); sent.push(o); } },
    SpreadsheetApp: { openById(){ return { getSheetByName(){ return opt.noLog ? null : logSheet; }, insertSheet(){ opt.noLog = false; return logSheet; } }; } },
    LockService: { getScriptLock(){ return { waitLock(){}, releaseLock(){} }; } },
    Utilities: { formatDate(){ return '2026/12/05 10:00'; } },
    Logger: { log(){} }
  };
  vm.createContext(box);
  vm.runInContext(TSUIKA, box);
  if(opt.off) vm.runInContext('OOS_HASSOU_MAIL_ON = false;', box);
  return { box, bsh, sent, lines, logRows };
}

/* ① ふつうに送る */
let t = makeBox();
let r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('①発送日と送り状NO.が入ったら送る', r === 'sent', r);
ok('①1通だけ', t.sent.length === 1);
ok('①宛先は原さん', t.sent[0] && t.sent[0].to === 'hara@basarastar.com');
ok('①CC は office@', t.sent[0] && t.sent[0].cc === 'office@oliveoilstories.net');
ok('①件名にお届け先と発送日', t.sent[0] && t.sent[0].subject.indexOf('山田 花子 様') >= 0 && t.sent[0].subject.indexOf('2026/12/05') >= 0);
ok('①本文に送り状NO.と商品', t.sent[0] && t.sent[0].body.indexOf('佐川：452334067721') >= 0 && t.sent[0].body.indexOf('Your Story 3姉妹　× 2') >= 0 && t.sent[0].body.indexOf('オルガニック 100ml　× 1') >= 0);
ok('①記録が1行残る', t.logRows.length === 1 && t.logRows[0][1] === 'KEY-1');
ok('①本部LINEに知らせる（安全策②）', t.lines.length === 1 && t.lines[0].indexOf('📤 原さんに発送のお知らせを送りました') === 0);

/* ② 同じ注文は2回目を送らない（日付を直しても） */
r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('②同じ注文の2回目は送らない（安全策①）', r === 'sumi' && t.sent.length === 1 && t.lines.length === 1, r);
r = t.box.oosHassouMail_(t.bsh, 6, 'KEY-2');
ok('②別の注文は送る', r === 'sent' && t.sent.length === 2, r);

/* ③ 止める */
t = makeBox({ allStop: true });
r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('③⛔全部止めるのときは送らない（安全策③）', r === 'zenbu_tome' && t.sent.length === 0 && t.logRows.length === 0, r);
t = makeBox({ off: true });
r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('③この知らせのスイッチを切れば送らない', r === 'off' && t.sent.length === 0, r);

/* ④ 送らない場合 */
t = makeBox({ track: '' }); r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('④送り状NO.が空なら送らない', r === 'mada' && t.sent.length === 0, r);
t = makeBox({ day: '' }); r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('④発送日が空なら送らない', r === 'mada' && t.sent.length === 0, r);
t = makeBox({ day: '2026/11/28' }); r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('④導入前の発送日（日付を直したとき）は送らない', r === 'mae' && t.sent.length === 0, r);
t = makeBox(); r = t.box.oosHassouMail_(t.bsh, 5, '');
ok('④転記キーが無ければ送らない', r === 'nokey' && t.sent.length === 0, r);

/* ⑤ テスト中は原さんに届かない */
t = makeBox({ test: true }); r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('⑤テスト中は原さんに送らない', t.sent.length === 1 && t.sent[0].to === 'test@example.com' && !t.sent[0].cc, JSON.stringify(t.sent[0]||{}));

/* ⑥ 送れなかったときも本部に知らせ、記録に残す */
t = makeBox({ mailFail: true }); r = t.box.oosHassouMail_(t.bsh, 5, 'KEY-1');
ok('⑥送れなかったら本部LINEに⚠で知らせる', r === 'error' && t.lines.length === 1 && t.lines[0].indexOf('⚠') === 0, r);
ok('⑥送れなかったことも記録に残る（同じ注文で何度も試さない）', t.logRows.length === 1 && t.logRows[0][6].indexOf('送れなかった') >= 0);

/* ⑦ 宛先を新しく書いていない（送り先は1か所に固定：BASARA_FROM） */
ok('⑦宛先のメールアドレスを書き足していない', TSUIKA.indexOf('hara@basarastar.com') < 0 && TSUIKA.indexOf('basaraTo_()') >= 0);

/* ⑧ 直しの台本：にせもののコード.js に当てて、目印1回・2回目は何もしない */
const fake = [
  'function oosHassouBiWake_(){}', 'function oosBasaraShipDayCol_(){}', 'function oosBasaraTrackCol_(){}',
  'function oosLineToHonbuAlways_(t){}', 'function oosAutoState_(){}', 'function basaraTo_(){}',
  'function oosTrackFanout_(key, track, day){',
  '        try{',
  '          var dcol = oosBasaraShipDayCol_(bsh);',
  '          if(dcol){',
  "            var sudeni = String(bsh.getRange(brow, dcol).getDisplayValue()||'').trim();",
  '            if(day) bsh.getRange(brow, dcol).setValue(day);',
  "            else if(!sudeni) bsh.getRange(brow, dcol).setValue(Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy/MM/dd'));",
  '          }',
  '        }catch(eDay){}',
  '}'
].join('\n');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hassou-'));
const f = path.join(dir, 'コード.js'); fs.writeFileSync(f, fake, 'utf8');
const script = path.join(__dirname, '..', 'scripts', 'gas_naoshi_2026-12-02.js');
execFileSync('node', [script, f]);
const after = fs.readFileSync(f, 'utf8');
ok('⑧台本：呼び出しが1か所だけ入る', (after.match(/flush\(\); oosHassouMail_\(bsh, brow, key\)/g) || []).length === 1);
ok('⑧台本：末尾に本体が入る', after.indexOf('function oosHassouMail_(') >= 0 && after.indexOf('function oosHassouMailCheck(') >= 0);
ok('⑧台本：元のファイルを .bak に残す', fs.existsSync(path.join(dir, 'コード_before_hassoumail_2026-12-02.js.bak')));
const out2 = execFileSync('node', [script, f]).toString();
ok('⑧台本：2回目は何もしない', out2.indexOf('もう直してあります') >= 0 && fs.readFileSync(f, 'utf8') === after);
ok('⑧台本：直したあとのファイルが文法どおり', (()=>{ try{ new vm.Script(after); return true; }catch(e){ return false; } })());

console.log('PASS ' + pass + ' / FAIL ' + fail);
fails.forEach(x => console.log('  ✗ ' + x));
process.exit(fail ? 1 : 0);
