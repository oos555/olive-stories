/* ══════════════════════════════════════════════════════════════════════
   🛑 倉庫への自動連絡を止めている（2026-09-13 ひろみさん指示）

   ★倉庫さんからのご連絡
     「スプレッドシートとLINEの内容が違っていて混乱するので、案内の自動連絡を
     　止めてほしい。倉庫に流している自動メールも一旦全部止めて」

   ＝ 倉庫さんが見るのは【倉庫⇔OOS　発送＆連絡用】スプレッドシートだけ。
     倉庫グループへのLINEと、倉庫アドレス宛のメールは1通も出さない。

   ★あわせて（同じ日・ひろみさん指示）
     「受注Ａで操作した時に本部のラインに飛ばすのも、とめて」
     ＝ 受注Ａのボタンから【本部グループ】へのLINEも出さない。

   ★この見張りは「止め木の作りがあるか」を見ます。true/false の今の値では落ちません。
     （いつ再開しても、この見張りはそのまま使えます）
   ★このファイルを消さないでください。
   ══════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const vm = require('vm');
const H = require('./harness');
const GAS = H.readGas();

const title = '🛑 倉庫への自動連絡の止め木（2026-09-13）';
let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, detail){
  if (cond) { pass++; return; }
  fail++; fails.push('        ' + name + (detail ? '  ' + detail : ''));
}
function bodyOf(src, name){
  const m = src.match(new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{'));
  if (!m) return '';
  let i = src.indexOf(m[0]) + m[0].length - 1, d = 0;
  for (; i < src.length; i++){ if (src[i] === '{') d++; else if (src[i] === '}') { d--; if (!d) break; } }
  return src.slice(src.indexOf(m[0]), i + 1);
}

/* ── ① 止め木そのもの ───────────────────────────────── */
ok('①止め木の1行がある（OOS_SOUKO_RENRAKU_OFF）',
   /var OOS_SOUKO_RENRAKU_OFF = (true|false);/.test(GAS));
ok('①止め木を決めている場所は1か所だけ',
   (GAS.match(/var OOS_SOUKO_RENRAKU_OFF = /g) || []).length === 1,
   '（2か所に増えると、片方だけ直されて誰も気づけません）');
ok('①止めたことを残す置き場がある（倉庫連絡ストップ記録）',
   GAS.indexOf('function oosSoukoTomeLog_(') >= 0 && GAS.indexOf('倉庫連絡ストップ記録') >= 0);

/* ★コメントに名前が出ているだけでは通しません。「if(…)で本当に分かれている」場所を探します。
   （コメントで通してしまうと、止め木を消しても見張りが気づけません） */
function guardAt(body){
  const m = body.match(/if\s*\(\s*OOS_SOUKO_RENRAKU_OFF\s*\)/);
  return m ? body.indexOf(m[0]) : -1;
}

/* ── ② 倉庫へのLINEは、入口の先頭で止まる ───────────────── */
const wh = bodyOf(GAS, 'oosLineToWarehouse_');
ok('②倉庫LINEの入口に止め木がある（if で本当に分かれている）', guardAt(wh) >= 0);
ok('②止め木は sendLineGroupMessage より【先】にある',
   guardAt(wh) >= 0 && guardAt(wh) < wh.indexOf('sendLineGroupMessage'),
   '（あとに置くと、送ってから止めることになります）');
ok('②止めたときは off の印を返す（呼んだ側が気づける）', wh.indexOf('off:true') >= 0);

/* ── ③ 倉庫アドレス宛のメールを宛先から外す ──────────────── */
const sm = bodyOf(GAS, 'sendShipNotifyMail');
ok('③出荷のお知らせメールに止め木がある（if で本当に分かれている）', guardAt(sm) >= 0);
ok('③止め木は MailApp.sendEmail より【先】にある',
   guardAt(sm) >= 0 && guardAt(sm) < sm.indexOf('MailApp.sendEmail'));
ok('③倉庫のメールアドレスを1か所に書いてある（OOS_SOUKO_MAIL_LIST）',
   (GAS.match(/var OOS_SOUKO_MAIL_LIST = /g) || []).length === 1);
ok('③そこに倉庫（オリオサント様）のアドレスが入っている',
   /OOS_SOUKO_MAIL_LIST = \[[^\]]*reimaria\.oliosanto@gmail\.com/.test(GAS));
ok('③宛先が倉庫だけだったときは、1通も出さない', sm.indexOf('if(!emails.length) return') >= 0);

/* ── ④ 受注Ａから倉庫へ送る窓口も、止まったと正直に返す ───────── */
const sn = bodyOf(GAS, 'shipNotifyWarehouse');
ok('④shipNotifyWarehouse は「止めています」と返す', sn.indexOf('SOUKO_OFF') >= 0);
ok('④「トークンがない」と取り違えない（off の判定が先）',
   sn.indexOf('r.off') >= 0 && sn.indexOf('r.off') < sn.indexOf("r.status === 'skip'"));

/* ── ⑤ 送っていないのに「知らせました」と書かない ───────────── */
const shipGo = bodyOf(GAS, 'oosYukaShipGo_');
ok('⑤🔵のふせんは、止めている間は「知らせました」と書かない',
   /OOS_SOUKO_RENRAKU_OFF\s*\?/.test(shipGo) &&
   shipGo.indexOf('倉庫LINEは止めています') >= 0,
   '（嘘のふせんが残ると、倉庫に届いたと思い込みます）');

/* ── ⑥ 再開できる形が残っていること（消してしまわない） ───────── */
ok('⑥倉庫のLINEグループIDは消していない',
   GAS.indexOf("const LINE_GROUP_ID = 'Cd300fca34e5ec3331888c9066fa9c747';") >= 0);
ok('⑥🔵のときに送る文面は消していない', shipGo.indexOf('📦 新しい出荷依頼です') >= 0);
ok('⑥③のときに送る文面は消していない', GAS.indexOf('📦 出荷のご依頼が1件入りました') >= 0);
ok('⑥戻し方が、そばに書いてある',
   GAS.indexOf('この1行を false にして clasp push') >= 0);

/* ── ⑦ 倉庫さんの仕事の入口（スプレッドシート）は止めていない ──── */
ok('⑦発注書への書き込みは止めていない',
   guardAt(bodyOf(GAS, 'oosYukaImportOrder')) < 0);
ok('⑦在庫の引き落としは止めていない',
   shipGo.indexOf('oosYukaStockDeductByKey_') >= 0);
ok('⑦送り状NO.の書き戻しは止めていない',
   guardAt(bodyOf(GAS, 'oosYukaTrackEdit_')) < 0);

/* ══════════════════════════════════════════════════════════════════════
   ⑧ ここからは【本物の関数を動かして】確かめます（文字さがしだけにしない）
      ・止め木が true のとき … LINEもメールも本当に出ないか
      ・止め木が false のとき … ちゃんと元どおり送れるか（再開できるか）
   ══════════════════════════════════════════════════════════════════════ */
function ugokasuLine(off){
  const okuri = [];      /* LINEを送った記録 */
  const nokoshi = [];    /* 止めた記録 */
  const box = {
    console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean,
    Logger: { log(){} },
    LINE_GROUP_ID: 'Cd300fca34e5ec3331888c9066fa9c747',
    sendLineGroupMessage(text, to){ okuri.push([String(text), String(to)]); return { status:'ok', code:200 }; },
    oosSoukoTomeLog_(kind, text){ nokoshi.push([String(kind), String(text)]); }
  };
  box.globalThis = box;
  const ctx = vm.createContext(box);
  vm.runInContext('var OOS_SOUKO_RENRAKU_OFF = ' + (off ? 'true' : 'false') + ';\n'
    + H.cut(GAS, 'oosLineToWarehouse_') + '\n'
    + 'var __kotae = oosLineToWarehouse_("📦 ためしの出荷依頼です");', ctx);
  return { okuri, nokoshi, kotae: box.__kotae };
}

const L1 = ugokasuLine(true);
ok('⑧【動かす】止めているとき、倉庫へのLINEは1通も出ない', L1.okuri.length === 0,
   '（' + L1.okuri.length + '通 出てしまいました）');
ok('⑧【動かす】止めたことは記録に残る', L1.nokoshi.length === 1 && L1.nokoshi[0][0] === '倉庫LINE');
ok('⑧【動かす】止めたときは off の印つきで返る', !!(L1.kotae && L1.kotae.off === true));

const L2 = ugokasuLine(false);
ok('⑧【動かす】再開（false）にすれば、ちゃんと倉庫へ送れる',
   L2.okuri.length === 1 && L2.okuri[0][1] === 'Cd300fca34e5ec3331888c9066fa9c747',
   '（戻せない作りになっていたら、ひろみさんが再開できません）');
ok('⑧【動かす】再開したときは、止めた記録は残らない', L2.nokoshi.length === 0);

function ugokasuMail(off){
  const atesaki = [];
  const box = {
    console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean,
    Logger: { log(){} },
    MailApp: { sendEmail(o){ atesaki.push(String(o.to)); } },
    getNotifyEmails_(){ return ['office@oliveoilstories.net', 'reimaria.oliosanto@gmail.com']; },
    oosSoukoTomeLog_(){}
  };
  box.globalThis = box;
  const ctx = vm.createContext(box);
  vm.runInContext('var OOS_SOUKO_RENRAKU_OFF = ' + (off ? 'true' : 'false') + ';\n'
    + H.cutVar(GAS, 'OOS_SOUKO_MAIL_LIST') + '\n'
    + H.cut(GAS, 'sendShipNotifyMail') + '\n'
    + 'var __kotae = sendShipNotifyMail("📦 ためし", "本文");', ctx);
  return { atesaki, kotae: box.__kotae };
}

const M1 = ugokasuMail(true);
ok('⑧【動かす】止めているとき、倉庫のアドレスは宛先に入らない',
   M1.atesaki.join(',').indexOf('reimaria.oliosanto@gmail.com') < 0,
   '（宛先：' + M1.atesaki.join(' / ') + '）');
ok('⑧【動かす】本部（office@）へは今までどおり届く',
   M1.atesaki.length === 1 && M1.atesaki[0].indexOf('office@oliveoilstories.net') >= 0);

const M2 = ugokasuMail(false);
ok('⑧【動かす】再開（false）にすれば、倉庫のアドレスにも戻る',
   M2.atesaki.join(',').indexOf('reimaria.oliosanto@gmail.com') >= 0);

/* ══════════════════════════════════════════════════════════════════════
   ⑪ 🔵のあと、倉庫へ【一文だけ】まとめて知らせる（2026-09-24 ひろみさん）
   ──────────────────────────────────────────────────────────────────────
   「A列を発送してくださいにしたとたんに、倉庫に『スプレッドシートに発送依頼を送りました。
   　よろしくお願いします』っていう簡単な一文を送る」／3分まとめ／送ったら「発送してください（LINE通知済）」
   ・止め木（OOS_SOUKO_RENRAKU_OFF）はそのまま。通すのはこの一文だけ。
   ・本物の関数を、身代わりの発注書とタイマーで動かします。
   ══════════════════════════════════════════════════════════════════════ */
ok('⑪スイッチの1行がある（OOS_SOUKO_MATOME_ON）', /var OOS_SOUKO_MATOME_ON = (true|false);/.test(GAS));
ok('⑪まとめる分は3分（ひろみさん「3分、いいね」）', /var OOS_YUKA_MATOME_MIN = 3;/.test(GAS));
/* ★2026-12-07 ひろみさん「青いボタンを押したら1分以内に届くようにしてほしい」：
   ふだんは係が最初の🔵から40秒で送る。3分（上の1行）は残してあるが、もう使っていない。予備のタイマーは90秒。 */
ok('⑪【2026-12-07】まとめるのは最初の🔵から40秒', /var OOS_YUKA_MATOME_BYOU = 40;/.test(GAS));
ok('⑪【2026-12-07】予備のタイマーは90秒', /var OOS_YUKA_MATOME_YOBI_BYOU = 90;/.test(GAS));
ok('⑪【2026-12-07】ひとことは AH列（34列目）', /var OOS_YUKA_HITOKOTO_COL = 34;/.test(GAS));
ok('⑪【2026-12-07】予約のタイマーに3分を使っていない', bodyOf(GAS, 'oosSoukoMatomeYoyaku_').indexOf('OOS_YUKA_MATOME_MIN') < 0);
ok('⑪通知済みの文言はひろみさん指定のまま', GAS.indexOf("var OOS_YUKA_BTN_GO_TSUCHI = '発送してください（LINE通知済）';") >= 0);
{
  /* 倉庫のLINEグループへ【直接】送っている場所は、止め木の入口と、この一文の係の2か所だけ */
  const direct = (GAS.match(/sendLineGroupMessage\([^)]*LINE_GROUP_ID\)/g) || []).length;
  /* 3か所＝止め木の入口（oosLineToWarehouse_）・一文のまとめ送り・送り先の確認テスト（2026-08-17・人が実行したときだけ） */
  /* ★2026-12-14 ひろみさん承認（mocks/mock_RT取込_書類が入りましたのお知らせ_2026-12-14.html）：
     　受注Ａ［📄 書類2つを貼る］のあと、人が☑を見て押したときだけの「書類が入りました」（oosShoruiHaittaLine）を【4か所目】にした。
     　差し込み（scripts/gas_naoshi_2026-12-14.js）を入れる前は3か所、入れたあとは4か所。これ以上増えたら、新しい抜け道。 */
  const _shoruiAri = /\bfunction oosShoruiHaittaLine\(/.test(GAS);
  ok('⑪倉庫のLINEへ直接送る場所は3か所だけ（止め木の入口・一文のまとめ送り・送り先の確認テスト）＋2026-12-14 書類が入りました（oosShoruiHaittaLine）',
     direct === (_shoruiAri ? 4 : 3), '（いま ' + direct + ' か所）');
  const ms = bodyOf(GAS, 'oosSoukoMatomeSend');
  /* ★2026-09-24 ひろみさん「件数はいらない」 */
  /* ★2026-09-28 ひろみさん承認（モック いま発送する分タブ Q3）：一文にタブの名前とリンクだけ足す。件数・行番号・商品は今も書かない */
  /* ★2026-12-07 ひろみさん決定で変更：行・お名前・お届け日・ひとことを載せる（作れなければ今までの一文で送る） */
  ok('⑪【2026-12-07】文面は送る瞬間の発注書から作る（oosSoukoMatomeShousai_）。作れなければ今までの一文',
     GAS.indexOf("var OOS_SOUKO_MATOME_TEXT_IMA = '📦 スプレッドシートに発送依頼を送りました。「🚚 いま発送する分」タブをご覧ください。よろしくお願いします。';") >= 0
     && ms.indexOf('oosSoukoMatomeShousai_(sh, rows)') >= 0 && ms.indexOf('if(!text) text = oosSoukoMatomeBun_();') >= 0);
  ok('⑪【2026-12-07】商品の中身（商品名・本数）はLINEに書かない', bodyOf(GAS, 'oosSoukoMatomeShousai_').indexOf('disp[') < 0 && bodyOf(GAS, 'oosSoukoMatomeShousai_').indexOf('d[2]') < 0 && bodyOf(GAS, 'oosSoukoMatomeShousai_').indexOf('d[3]') < 0);
}
function ugokasuMatome(){
  const okuri = [], tr = [];
  const props = {};
  const rows = [   /* A列, 転記キー, AG列（LINEお知らせ） */
    { a:'発送してください', key:'K1', note:'', ag:'⏳ まだ知らせていません' },
    { a:'発送してください', key:'K2', note:'', ag:'⏳ まだ知らせていません' },
    { a:'OOS未チェック 発送しないでください（登録済）', key:'K3', note:'', ag:'⏳ まだ知らせていません' } ];
  const cell = (r) => ({ getValue(){ return rows[r-2].a; }, setValue(v){ rows[r-2].a = v; return this; },
    getNote(){ return rows[r-2].note; }, setNote(n){ rows[r-2].note = n; }, setDataValidation(){} });
  const agCell = (r) => ({ getValue(){ return rows[r-2].ag; }, setValue(v){ rows[r-2].ag = v; return this; }, setFontColor(){ return this; }, setFontWeight(){ return this; } });
  const disp = { 2:{ name:'林', day:'2026-12-10', hk:'リーフレット40枚同梱お願いします' }, 3:{ name:'サンクチュアリコート高山', day:'', hk:'' }, 4:{ name:'赤の人', day:'', hk:'' } };
  const sh = { getRange(r, c, nr, nc){
      if(nr){ const v = new Array(nc).fill(''); v[10] = disp[r].name; v[14] = disp[r].day; v[33] = disp[r].hk; return { getDisplayValues(){ return [v]; } }; }
      return c === 33 ? agCell(r) : cell(r); }, getConditionalFormatRules(){ return []; }, setConditionalFormatRules(){}, getMaxRows(){ return 10; }, getSheetId(){ return 777; } };
  const box = {
    console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean,
    Logger: { log(){} },
    LINE_GROUP_ID: 'Cd300fca34e5ec3331888c9066fa9c747',
    OOS_LINE_WAREHOUSE_NAME: 'OOS出荷依頼グループ（倉庫）',
    sendLineGroupMessage(text, to){ okuri.push([String(text), String(to)]); return { status:'ok', code:200 }; },
    LockService: { getScriptLock(){ return { waitLock(){}, releaseLock(){} }; } },
    PropertiesService: { getScriptProperties(){ return { getProperty(k){ return props[k] || null; }, setProperty(k, v){ props[k] = v; }, deleteProperty(k){ delete props[k]; } }; } },
    ScriptApp: { getProjectTriggers(){ return tr.map(h => ({ getHandlerFunction(){ return h; } })); }, deleteTrigger(t){ tr.splice(tr.indexOf(t.getHandlerFunction()), 1); },
      newTrigger(h){ return { timeBased(){ return { after(){ return { create(){ tr.push(h); } }; } }; } }; } },
    Utilities: { formatDate(){ return '9/24 15:02'; } },
    SpreadsheetApp: { newDataValidation(){ const o = { requireValueInList(){ return o; }, setAllowInvalid(){ return o; }, build(){ return {}; } }; return o; },
      newConditionalFormatRule(){ const o = { whenTextEqualTo(){ return o; }, setBackground(){ return o; }, setFontColor(){ return o; }, setBold(){ return o; }, setRanges(){ return o; }, build(){ return {}; } }; return o; } },
    oosYukaFile_(){ return { getId(){ return 'FILEID'; }, getSheetByName(){ return sh; } }; },
    oosKeyColByHeader_(){ return 29; },
    oosFindRowByKey_(s, c, k){ const i = rows.findIndex(x => x.key === k); return i < 0 ? 0 : i + 2; }
  };
  box.globalThis = box;
  const ctx = vm.createContext(box);
  vm.runInContext(H.cutVar(GAS, 'OOS_YUKA_MATOME_MIN') + '\n' + H.cutVar(GAS, 'OOS_YUKA_BTN_STOP') + '\n' + H.cutVar(GAS, 'OOS_YUKA_BTN_GO') + '\n'
    + H.cutVar(GAS, 'OOS_YUKA_BTN_GO_TSUCHI') + '\n' + H.cutVar(GAS, 'OOS_YUKA_BTN_BACK') + '\n' + H.cutVar(GAS, 'OOS_MATOME_PROP') + '\n'
    + H.cutVar(GAS, 'OOS_SOUKO_MATOME_TEXT') + '\n' + H.cutVar(GAS, 'OOS_SOUKO_MATOME_TEXT_IMA') + '\n' + H.cutVar(GAS, 'OOS_IMA_SHEET') + '\n' + H.cut(GAS, 'oosSoukoMatomeBun_') + '\n' + H.cutVar(GAS, 'OOS_YUKA_LINE_COL') + '\n' + H.cutVar(GAS, 'OOS_YUKA_LINE_MADA') + '\n'
    + 'var OOS_YUKA_SHEET = "発注書";\n'
    + H.cutVar(GAS, 'OOS_YC') + '\n' + H.cutVar(GAS, 'OOS_YUKA_MATOME_BYOU') + '\n' + H.cutVar(GAS, 'OOS_YUKA_MATOME_YOBI_BYOU') + '\n' + H.cutVar(GAS, 'OOS_YUKA_HITOKOTO_COL') + '\n'
    + H.cutVar(GAS, 'OOS_MATOME_KAKARI_PROP') + '\n' + H.cutVar(GAS, 'OOS_MATOME_KAKARI_KONO') + '\n' + H.cut(GAS, 'oosSoukoMatomeShousai_') + '\n' + H.cut(GAS, 'oosSoukoMatomeKakari_') + '\n'
    + H.cut(GAS, 'oosSoukoMatomeYoyaku_') + '\n' + H.cut(GAS, 'oosSoukoMatomeSend') + '\n' + H.cut(GAS, 'oosYukaTsuchiMitame_'), ctx);
  return { box, okuri, tr, rows };
}
{
  const M = ugokasuMatome();
  M.box.oosSoukoMatomeYoyaku_('K1', 2);
  M.box.oosSoukoMatomeYoyaku_('K2', 3);
  M.box.oosSoukoMatomeYoyaku_('K3', 4);   /* 🔵にしたあと、3分以内に赤へ戻した行 */
  ok('⑪【動かす】🔵のときは、すぐには1通も出ない', M.okuri.length === 0);
  ok('⑪【動かす】タイマーは1つだけ（続けて押してもかけ直すだけ）', M.tr.length === 1 && M.tr[0] === 'oosSoukoMatomeSend');
  M.box.oosSoukoMatomeSend();
  ok('⑪【動かす】3分後に倉庫へ1通だけ', M.okuri.length === 1 && M.okuri[0][1] === 'Cd300fca34e5ec3331888c9066fa9c747');
  /* ★2026-12-07 ひろみさん決定の形（ゆかちゃんに送った案のとおり） */
  ok('⑪【動かす・2026-12-07】文面：件数・行・お名前・お届け日・ひとこと（赤に戻した行は入らない）＋タブのリンク',
     M.okuri[0] && M.okuri[0][0] === '📦 発送依頼 2件です。よろしくお願いします。\n\n・2行目　林 様　12/10着\n　📝 リーフレット40枚同梱お願いします\n\n・3行目　サンクチュアリコート高山 様　お届け日の指定なし\n\n「🚚 いま発送する分」タブ：https://docs.google.com/spreadsheets/d/FILEID/edit#gid=777', '（文面：' + (M.okuri[0] && M.okuri[0][0]) + '）');
  ok('⑪【動かす】知らせた行のAG列は「📨 知らせました（時刻）」', /^📨 知らせました /.test(M.rows[0].ag) && /^📨 知らせました /.test(M.rows[1].ag));
  ok('⑪【動かす】赤に戻した行のAG列の⏳は消える', M.rows[2].ag === '');
  ok('⑪【動かす】知らせた行のA列は「発送してください（LINE通知済）」', M.rows[0].a === '発送してください（LINE通知済）' && M.rows[1].a === '発送してください（LINE通知済）');
  ok('⑪【動かす】赤に戻した行はそのまま', M.rows[2].a === 'OOS未チェック 発送しないでください（登録済）');
  ok('⑪【動かす】ふせんに「📨 倉庫にLINEで知らせました」', M.rows[0].note.indexOf('📨 倉庫にLINEで知らせました') >= 0);
  M.box.oosSoukoMatomeSend();
  ok('⑪【動かす】もう一度動いても二重には送らない', M.okuri.length === 1);
  ok('⑪【動かす】タイマーは残らない', M.tr.length === 0);
}
/* ★2026-12-07 係（最初の🔵が40秒待って送る）の見張り */
{
  const M = ugokasuMatome();
  let neta = 0; M.box.Utilities.sleep = function(ms){ neta = ms; };
  const k1 = M.box.oosSoukoMatomeYoyaku_('K1', 2);
  const k2 = M.box.oosSoukoMatomeYoyaku_('K2', 3);
  ok('⑪【動かす・2026-12-07】最初の🔵が係になる', k1 > 0);
  ok('⑪【動かす・2026-12-07】続けての🔵は係にならない（同じ1通に入る）', k2 === 0);
  vm.runInContext('OOS_MATOME_KAKARI_KONO = ' + k1 + '; oosSoukoMatomeKakari_();', vm.createContext(M.box));
  ok('⑪【動かす・2026-12-07】係は40秒以内だけ待つ（1分を超えない）', neta > 0 && neta <= 40000, '（待った：' + neta + 'ms）');
  ok('⑪【動かす・2026-12-07】係が2行を1通で送る', M.okuri.length === 1 && M.okuri[0][0].indexOf('発送依頼 2件') >= 0);
  ok('⑪【動かす・2026-12-07】送ったら予備のタイマーは残らない', M.tr.length === 0);
  const k3 = M.box.oosSoukoMatomeYoyaku_('K3', 4);
  ok('⑪【動かす・2026-12-07】送ったあとの🔵は、次の係になる', k3 > 0);
}
{
  const oe = bodyOf(GAS, 'oosYukaOnEdit');
  ok('⑪【2026-12-07】係の送りは onEdit の最後（いま発送する分を作ったあと）', oe.indexOf('oosSoukoMatomeKakari_()') > oe.indexOf('oosImaHassouTsukuru_()'));
}
/* ⑪ 2通目は行かない（2026-09-25 ひろみさん「バサラで流した後に、普通の発注書でも青色に変えた時に、また2通目がいかないように」）
   本物の oosYukaShipGo_ を動かして、「📨 知らせました」のある行をもう一度🔵にしても予約しないことを確かめます。 */
function ugokasuShipGo(note){
  const yoyaku = [];
  const cellA = { note: note, getNote(){ return this.note; }, setNote(n){ this.note = n; }, setValue(){ return this; } };
  const disp = new Array(32).fill(''); disp[2] = 'MEM500-5132\nメメジック 500ml'; disp[10] = 'バサラスター 様';
  const sh = { getRange(r, c, nr, nc){
    if(nr){ return { getDisplayValues(){ return [disp.slice(0, nc)]; } }; }
    if(c === 1) return cellA;
    if(c === 29) return { getValue(){ return 'K-BA-1'; } };
    return { setValue(){ return this; }, setFontColor(){ return this; }, setFontWeight(){ return this; }, getValue(){ return ''; } }; } };
  const box = { console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean,
    Logger:{ log(){} }, Utilities:{ formatDate(){ return '9/25 10:00'; } },
    oosKeyColByHeader_(){ return 29; }, oosYukaStockDeductByKey_(){ return { status:'ok' }; },
    oosSoukoMatomeYoyaku_(k, r){ yoyaku.push([k, r]); }, oosYukaLineMidashi_(){}, oosLineToWarehouse_(){ yoyaku.push('中身入り'); } };
  box.globalThis = box; const ctx = vm.createContext(box);
  vm.runInContext(H.cutVar(GAS, 'OOS_YC') + '\n' + H.cutVar(GAS, 'OOS_SOUKO_MATOME_ON') + '\n' + H.cutVar(GAS, 'OOS_YUKA_MATOME_MIN') + '\n'
    + H.cutVar(GAS, 'OOS_SOUKO_RENRAKU_OFF') + '\n' + H.cutVar(GAS, 'OOS_YUKA_BTN_STOP') + '\n' + H.cutVar(GAS, 'OOS_YUKA_BTN_GO') + '\n'
    + H.cutVar(GAS, 'OOS_YUKA_LINE_COL') + '\n' + H.cutVar(GAS, 'OOS_YUKA_LINE_MADA') + '\n' + H.cut(GAS, 'oosYukaShipGo_') + '\noosYukaShipGo_(__sh, 5);', Object.assign(ctx, { __sh: sh }));
  return yoyaku;
}
{
  const y1 = ugokasuShipGo('');
  ok('⑪【動かす】🔵にしたら、一文のまとめ送りを1回だけ予約する（中身入りのLINEは作らない）', y1.length === 1 && y1[0][0] === 'K-BA-1', JSON.stringify(y1));
  const y2 = ugokasuShipGo('📨 倉庫にLINEで知らせました 9/24 15:02');
  ok('⑪【動かす】もう知らせた行をもう一度🔵にしても、2通目は予約しない（バサラも同じ）', y2.length === 0, JSON.stringify(y2));
}

/* ══════════════════════════════════════════════════════════════════════
   ⑩ 本部グループへのLINEを止める（2026-09-13 ひろみさん）
      「受注Ａで操作した時に本部のラインに飛ばすのも、とめて」
      → そのあと1つずつ決めていただきました。
        とめる：バサラから発注／在庫がありません／入荷のお知らせ／臨時入庫／発注書キャンセル
        のこす：🧾 バサラの請求書ができました（★これだけ止め木を通さない）
      ★2026-10-16 ひろみさん決定：「バサラから発注」（原さんの☑）を【のこす】に移した。
        「ゆかちゃんにその情報が1個と、ちゃんと受注したよって1個…それだけ」
        （止め木で止まっていて、10/16 14:34 の受付にゆかちゃんが気づけなかった）
        いま のこす＝2本（請求書・バサラ発注の受付）。とめる＝4本はそのまま。
   ══════════════════════════════════════════════════════════════════════ */
ok('⑩本部への止め木の1行がある（OOS_HONBU_LINE_OFF）',
   /var OOS_HONBU_LINE_OFF = (true|false);/.test(GAS));
ok('⑩止め木を決めている場所は1か所だけ',
   (GAS.match(/var OOS_HONBU_LINE_OFF = /g) || []).length === 1);

const hb = bodyOf(GAS, 'oosLineToHonbu_');
ok('⑩本部LINEの入口に止め木がある（if で本当に分かれている）',
   /if\s*\(\s*OOS_HONBU_LINE_OFF\s*\)/.test(hb));
ok('⑩止め木は sendLineGroupMessage より【先】にある',
   hb.search(/if\s*\(\s*OOS_HONBU_LINE_OFF\s*\)/) < hb.indexOf('sendLineGroupMessage'));

/* のこす1本＝バサラの請求書。抜け道は1本だけ・使う場所も1か所だけ */
ok('⑩のこす道がある（oosLineToHonbuAlways_）',
   GAS.indexOf('function oosLineToHonbuAlways_(') >= 0);
/* ★2026-11-13 ひろみさん決め1（mocks/mock_発注書との突き合わせ点検_2026-11-13.html ⑤）：
   🔍 発注書との突き合わせ点検の知らせを、のこす道の【3本目】にした（呼ぶのは oosTsukiLineHonbu_ の1か所だけ）。
   2本→3本。これ以上増えたら、新しい抜け道。 */
/* ★2026-12-02 ひろみさん「1番でいこう。自動で送って例外にして、上の3つの安全策付きで」：
   原さんへの発送のお知らせメールを送った（送れなかった）報告を、のこす道の【4本目】にした
   （呼ぶのは oosHassouMail_ の中の1か所だけ）。3本→4本。これ以上増えたら、新しい抜け道。 */
ok('⑩のこす道を使っているのは4か所だけ（請求書・バサラ発注の受付・発注書との突き合わせ点検・発送のお知らせの報告）',
   (GAS.match(/oosLineToHonbuAlways_\(/g) || []).length - 1 === 4,
   '（増えていたら、止めたはずのお知らせが抜けています／減っていたら、ゆかちゃんにまた届きません）');
ok('⑩4本目は 発送のお知らせの oosHassouMail_（2026-12-02）',
   bodyOf(GAS, 'oosHassouMail_').indexOf('oosLineToHonbuAlways_(') >= 0);
ok('⑩3本目は 突き合わせ点検の oosTsukiLineHonbu_（2026-11-13）',
   bodyOf(GAS, 'oosTsukiLineHonbu_').indexOf('oosLineToHonbuAlways_(text)') >= 0);
ok('⑩のこす道を使っているのは【バサラの請求書】',
   /oosLineToHonbuAlways_\('🧾 '\+ym\+'分のバサラスター請求書/.test(GAS));
ok('⑩のこす道を使っているのは【バサラ発注の受付（原さんの☑）】（2026-10-16）',
   bodyOf(GAS, 'oosBasaraOrderAccept_').indexOf("oosLineToHonbuAlways_('📦 バサラスターから発注がありました（") >= 0,
   '（oosLineToHonbu_ に戻すと止め木で止まり、ゆかちゃんに届きません）');
ok('⑩のこす道には止め木を入れていない（請求書は止めない）',
   bodyOf(GAS, 'oosLineToHonbuAlways_').indexOf('OOS_HONBU_LINE_OFF') < 0);

/* 出口の数え上げ。増えたら「新しい抜け道ができた」合図 */
/* いまの6か所：①🔔要対応（notifyPendingAction・2026-07-27から呼び出しはコメントアウト済み）
   ②バサラ取込の社内案内（メール取込） ③入荷のお知らせを送った（統合マスタＮ）④在庫がありません（受注Ａ）
   ⑤臨時入庫の自動反映 ⑥発注書でキャンセル
   ★2026-10-16 ⑦バサラから発注（発注シートの受付）は、のこす道（oosLineToHonbuAlways_）へ移した */
ok('⑩本部LINEを出す場所（止め木を通る道）は6か所のまま（増えたら新しい抜け道）',
   (GAS.match(/oosLineToHonbu_\(/g) || []).length - 1 === 6,
   '（いまは ' + ((GAS.match(/oosLineToHonbu_\(/g) || []).length - 1) + ' か所）');

const zn = bodyOf(GAS, 'oosZaikoNashiSend');
ok('⑩お客様へのメールは止めていない（在庫のご連絡は今までどおり出る）',
   zn.indexOf('MailApp.sendEmail') >= 0 && zn.indexOf('oosLineToHonbu_') >= 0,
   '（止めるのは本部への事後報告LINEだけです）');

/* 本物の oosLineToHonbu_ を通して、受注Ａの「在庫がありません」を動かす */
function ugokasuHonbu(off){
  const okuri = [], nokoshi = [], mail = [];
  const box = {
    console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean,
    Logger: { log(){} },
    NOTIFY_EMAIL: 'office@oliveoilstories.net',
    BASARA_STOCK_MAIL_NAME: '（株）オリーブオイル・ストーリーズ',
    LINE_INTERNAL_GROUP_ID: 'Cb9f05779ceb4af80b6a33c626bb8ea83',
    Utilities: { formatDate(){ return '2026/09/13 23:00'; } },
    MailApp: { sendEmail(o){ mail.push(String(o.to)); } },
    sendLineGroupMessage(text, to){ okuri.push([String(text), String(to)]); return { status:'ok', code:200 }; },
    oosZaikoNashiTo_(){ return { to:'hara@example.com', name:'バサラスター 原様' }; },
    oosZaikoNashiSent_(){ return false; },
    oosZaikoNashiBody_(){ return '本文'; },
    oosZaikoNashiLog_(){},
    oosSoukoTomeLog_(kind, text){ nokoshi.push([String(kind), String(text)]); }
  };
  box.globalThis = box;
  const ctx = vm.createContext(box);
  vm.runInContext('var OOS_HONBU_LINE_OFF = ' + (off ? 'true' : 'false') + ';\n'
    + H.cut(GAS, 'oosLineToHonbu_') + '\n'
    + H.cut(GAS, 'oosLineToHonbuAlways_') + '\n'
    + H.cut(GAS, 'oosZaikoNashiSend') + '\n'
    + 'var __kotae = oosZaikoNashiSend({orderNum:"TK-20260913-1234", source:"basara", items:["オルガニック 250ml"], recipient:"ためし様"});\n'
    + 'var __seikyu = oosLineToHonbuAlways_("🧾 ためしの請求書ができました");\n'
    + 'var __hacchu = oosLineToHonbuAlways_("📦 バサラスターから発注がありました（BA-20261016-0000・ためし 様）");', ctx);
  return { okuri, nokoshi, mail, kotae: box.__kotae };
}

const H1 = ugokasuHonbu(true);
ok('⑩【動かす】止めているとき、受注Ａからの本部LINEは1通も出ない',
   H1.okuri.filter(function(x){ return x[0].indexOf('在庫がありません') >= 0; }).length === 0,
   '（出てしまいました）');
ok('⑩【動かす】止めたことは記録に残る', H1.nokoshi.length === 1 && H1.nokoshi[0][0] === '本部LINE');
ok('⑩【動かす】お客様への「在庫がありません」メールはちゃんと出る', H1.mail.length === 1);
ok('⑩【動かす】画面には ok が返る（ボタンがエラーにならない）',
   !!(H1.kotae && H1.kotae.status === 'ok'));
ok('⑩【動かす】止めていても【請求書の知らせ】はちゃんと本部へ飛ぶ',
   H1.okuri.filter(function(x){ return x[0].indexOf('請求書') >= 0 &&
     x[1] === 'Cb9f05779ceb4af80b6a33c626bb8ea83'; }).length === 1,
   '（ひろみさん「請求書はのこし」）');
ok('⑩【動かす】止めていても【バサラ発注の受付】は本部（ゆか＆ひろみ）へ飛ぶ（2026-10-16）',
   H1.okuri.filter(function(x){ return x[0].indexOf('バサラスターから発注がありました') >= 0 &&
     x[1] === 'Cb9f05779ceb4af80b6a33c626bb8ea83'; }).length === 1,
   '（ひろみさん「それさえ飛べばOK」）');

const H2 = ugokasuHonbu(false);
ok('⑩【動かす】再開（false）にすれば、本部LINEはちゃんと飛ぶ',
   H2.okuri.filter(function(x){ return x[0].indexOf('在庫がありません') >= 0; }).length === 1);

/* ══════════════════════════════════════════════════════════════════════
   ⑨ 画面の文言（2026-09-13 ひろみさん指示「変えてください」）
      止めたのに「倉庫へLINEが飛びます」と書いてあると、本部が誤解します。
   ══════════════════════════════════════════════════════════════════════ */
const IDX = H.read('index.html');
const BIL = H.read('billing.html');

/* ★2026-09-24 🔵のあと倉庫へ一文だけ（ひろみさん指示）。ヘルプも今の流れに書き直した */
/* ★2026-09-25 説明書きを図にした（ひろみさん「図式にして、簡潔に、短く」）。「発注書 A列を🔵」のあとに「倉庫のLINEに一文（3分後）」の箱があるか */
ok('⑨受注Ａ：🔵のあと3分で倉庫へ一文だけ、と書いてある', (function(){ var i = IDX.indexOf('発注書 A列を🔵'); return i >= 0 && IDX.indexOf('倉庫のLINEに一文<small>3分後</small>', i) > i && IDX.indexOf('倉庫のLINEに一文<small>3分後</small>', i) - i < 200; })());
ok('⑨受注Ａ：古い「倉庫へのLINE・メールはどこからも出しません」は消えている', IDX.indexOf('倉庫へのLINE・メールは<strong>どこからも出しません</strong>') < 0);
ok('⑨受注Ａ：古い「そのときはじめて倉庫へ連絡が行きます」は消えている',
   IDX.indexOf('そのときはじめて倉庫へ連絡</b>が行きます') < 0);
ok('⑨受注Ａ：🔵は【発送してください】の合図だと書いてある',
   IDX.indexOf('倉庫さんへの【発送してください】の合図') >= 0);
ok('⑨受注Ａ：図の札から「倉庫へLINE」が消えている',
   IDX.indexOf('<b>自動で 発注書・🔵・倉庫へLINE</b>') < 0 &&
   IDX.indexOf('<b>自動で 発注書へ ・ 🔵</b>') >= 0);
ok('⑨受注Ａ：📮を押したときの案内も新しい言い方',
   IDX.indexOf('2026-09-13〜 倉庫へのLINE・メールは送っていません。') >= 0);
ok('⑨受注Ａ：書類の下書き確認の案内から「LINEで倉庫へ送る前に」が消えている',
   IDX.indexOf('LINEで倉庫へ送る前に') < 0);
/* ★2026-09-13 ひろみさん指示：受注一覧の上の帯を、待ち時間の案内に入れかえました */
ok('⑨受注Ａ：受注一覧の帯から「倉庫への連絡は…」が消えている',
   IDX.indexOf('📮 倉庫への連絡は、<b>受注1件ずつ</b>') < 0);
ok('⑨受注Ａ：かわりに待ち時間の案内が出ている',
   IDX.indexOf('１つ１つの動作に10秒ほど時間がかかる場合があります。') >= 0);
ok('⑨請求М：画面から「（倉庫へLINEが行きます）」が消えている',
   BIL.indexOf('発注書のA列を🔵にしたとき（倉庫へLINEが行きます）') < 0);
ok('⑨請求М：新しい言い方になっている',
   BIL.indexOf('倉庫さんは発注書を見て発送されます') >= 0);

/* ★2026-09-13 ひろみさん「そこも変えて」。流れの図も直しました。
   ★「倉庫にLINE 1通」「本部にLINE 1通」に戻さないでください。 */
const ZEN = H.read('mocks/mock_全発注の流れ_2026-09-10.html');
const TOR = H.read('mocks/mock_取り置き予約の流れ_2026-09-10.html');
const SEI = H.read('mocks/mock_請求の流れ_2026-09-10.html');

ok('⑨図（全発注）：🔵のあと一文だけ・中身は書かない、が先頭に書いてある',
   ZEN.indexOf('3分後に倉庫のLINEへ一文だけ届きます') >= 0 && ZEN.indexOf('中身（商品・本数）は書きません') >= 0);
ok('⑨図（全発注）：「倉庫へLINEが1通」がもう書かれていない',
   ZEN.indexOf('この瞬間にはじめて倉庫へLINEが1通') < 0);
/* ★数えるのは【画面に出る札】だけ（コメントの中の注意書きは数えません） */
ok('⑨図（全発注）：画面に「💬 本部にLINE 1通」の札がもう出ない',
   ZEN.indexOf('<span class="sig s-l">💬 本部にLINE 1通</span>') < 0);
ok('⑨図（取り置き・予約）：「💬 倉庫にLINE 1通」がもう書かれていない',
   TOR.indexOf('💬 倉庫にLINE 1通') < 0);
ok('⑨図（取り置き・予約）：🔵のあと一文だけ、と書いてある',
   TOR.indexOf('📨 3分後に倉庫のLINEへ一文だけ') >= 0);
ok('⑨図（請求）：のこしたLINEだと書いてある（2026-10-16からはバサラ発注の受付と2本）',
   SEI.indexOf('のこしたLINE（2026-09-13）') >= 0 && SEI.indexOf('のこした唯一のLINE') < 0,
   '（ひろみさん「請求書はのこし」／2026-10-16「それさえ飛べばOK」）');

if (fail) {
  console.log('  ★ ' + title + ' PASS ' + pass + ' / FAIL ' + fail);
  fails.forEach(x => console.log(x));
  process.exitCode = 1;
} else {
  console.log('  ✅ ' + title + ' PASS ' + pass + ' / FAIL 0');
}
