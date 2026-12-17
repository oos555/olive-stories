/* ═══════════════════════════════════════════════════════════
   📅 RT伝票取込：賞味期限をえらぶ（2026-12-14 ひろみさん承認）
   承認済みモック：mocks/mock_RT取込_賞味期限をえらぶ_2026-12-14.html
   ゆかちゃん：「アプリのRTデータ取り込みの時の商品も賞味期限選べるようにできますでしょうか？
   　　　　　　そして、今のどっちも表示される（2027.11.11/2028.11.11）のも継続してもらえると助かります」
   決めごと（モックの①②どおりでOK）：
     ① 置く場所は「箱」と「単価（直せます）」のあいだ
     ② 何も選ばないときは今までどおり（ロットが2つなら両方の日付が出る）
   見張ること（本物の関数を砂場で動かして答えを見る）
     一 画面：列の並び・見出し「賞味期限」・選択肢（名簿のロットだけ・輸入予定は出さない）・下の文字（モックの文言）
     二 選んだら緑・rtParsed.lines[i].expiry に入る・画面を作り直さない・在庫の数は動かない
     三 受注登録へ引き継ぐ（applyRtToOrderForm）：受注の行の賞味期限の欄に、えらんだ日付が入る
     四 発注書に出る日付は今までの expiryTextForLine のまま（えらんだ日付／自動なら両方）
     五 1往復（✅ この内容で登録して、発注書まで送る）も applyRtToOrderForm を通る
   ═══════════════════════════════════════════════════════════ */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const LIVE = H.LIVE;
const SRC = fs.readFileSync(path.join(LIVE, 'index.html'), 'utf8');

const title = '📅 RT伝票取込：賞味期限をえらぶ（承認済みモック・2026-12-14）';
let pass = 0, fail = 0; const fails = [];
function ok(name, c, detail){ if(c){ pass++; } else { fail++; fails.push('        ' + name + (detail ? '  ' + detail : '')); } }

const LOTS = [
  { id:'a', pid:1, expiry:'2027.11.11', stock:40, status:'new' },
  { id:'b', pid:1, expiry:'2028.11.11', stock:24, status:'new' },
  { id:'c', pid:1, expiry:'2029.11.11', stock:60, status:'incoming' },   /* 輸入予定は出さない */
  { id:'d', pid:2, expiry:'2028.11.11', stock:12, status:'new' }
];
const PRODUCTS = [
  { id:1, name:'メメジック 500ml', group:'メメジック', boxQty:12 },
  { id:2, name:'オルガニック 500ml', group:'オルガニック', boxQty:12 }
];

function sunaba(){
  const els = {};
  const box = { console, JSON, String, Number, Math, Object, Array, parseInt, parseFloat, isNaN, RegExp,
    lots: JSON.parse(JSON.stringify(LOTS)), PRODUCTS: PRODUCTS,
    findProduct: function(id){ return PRODUCTS.find(function(p){ return String(p.id) === String(id); }) || null; },
    findProductBySku: function(){ return null; },
    OOS_ZEI: { percentForProduct: function(){ return 8; }, normalizePercent: function(x){ return x; }, PERCENT_SERVICE: 10 },
    rtParsed: null,
    document: { getElementById: function(id){ return els[id] || null; } } };
  box.window = box; box.globalThis = box;
  const ctx = vm.createContext(box);
  ['esc', 'productOptionsHtml', 'expiryChoicesForPid', 'expiryTextForLine', '_rtLineRate',
   'rtLineExpiryHint_', 'rtLineExpiryHtml', 'rtLineExpiryStyle_', 'rtLineExpiryChanged', 'rtLineRowHtml', 'refreshLineExpiry']
    .forEach(function(n){ vm.runInContext(H.cut(SRC, n), ctx); });
  return { box, ctx, els, R: function(c){ return vm.runInContext(c, ctx); } };
}

/* ════════ 一　画面 ════════ */
{
  const s = sunaba();
  s.box.rtParsed = { lines: [ { rawCode:'410-1102', productId:1, matched:true, bottles:0, boxes:2, unitPrice:3200 },
                              { rawCode:'410-1101', productId:2, matched:true, bottles:0, boxes:1, unitPrice:3200, expiry:'2028.11.11' } ] };
  const h0 = s.R('rtLineRowHtml(rtParsed.lines[0], 0)');
  const h1 = s.R('rtLineRowHtml(rtParsed.lines[1], 1)');
  ok('一①列の並びはモックと同じ8列（96px 1.3fr 60px 60px 130px 100px 66px 40px）', h0.indexOf('grid-template-columns:96px 1.3fr 60px 60px 130px 100px 66px 40px') >= 0);
  const midashi = ['RT側の商品コード', '商品（弊社の表示名）', '本数', '箱', '賞味期限', '単価（直せます）'];
  const ichi = midashi.map(function(m){ return h0.indexOf('>' + m + '</div>'); });
  ok('一②見出しの順は「RT側の商品コード／商品／本数／箱／賞味期限／単価（直せます）」（①箱と単価のあいだ）',
     ichi.every(function(x, i){ return x >= 0 && (i === 0 || x > ichi[i - 1]); }), JSON.stringify(ichi));
  ok('一③見出しの色はモックの緑（#2f5a1c）', /color:#2f5a1c;font-size:11px;font-weight:700">賞味期限<\/div>/.test(h0));
  const opts = (h0.match(/<select data-role="rt-expiry"[\s\S]*?<\/select>/) || [''])[0].match(/<option[^>]*>[^<]*<\/option>/g) || [];
  ok('一④選択肢はモックと同じ「自動（いつもどおり）／2027.11.11／2028.11.11」（輸入予定 2029.11.11 は出さない）',
     /* ★2026-12-17 承認済みモック mock_受注A_賞味期限_セットと手入力：いちばん下に「✏️ 自分で入力する」が足されました */
     JSON.stringify(opts.map(function(o){ return o.replace(/<[^>]+>/g, ''); })) === JSON.stringify(['自動（いつもどおり）', '2027.11.11', '2028.11.11', '✏️ 自分で入力する']), JSON.stringify(opts));
  ok('一⑤まだ選んでいない行は「自動（いつもどおり）」が選ばれている', /<option value="" selected>自動（いつもどおり）<\/option>/.test(h0));
  ok('一⑥まだ選んでいない行の下の文字（モックの文言）：自動：2027.11.11／2028.11.11（今までどおり両方出ます）',
     h0.indexOf('>自動：2027.11.11／2028.11.11（今までどおり両方出ます）</div>') >= 0);
  ok('一⑦選んである行は、その日付が選ばれている', /<option value="2028.11.11" selected>2028.11.11<\/option>/.test(h1));
  ok('一⑧選んである行の下の文字（モックの文言）：発注書に「2028.11.11」と出ます', h1.indexOf('>発注書に「2028.11.11」と出ます</div>') >= 0);
  ok('一⑨選んである行は緑（モックの picked：#e8f3dc・#6b9a3a・太字）', /background:#e8f3dc;font-weight:700/.test(h1) && h1.indexOf('#6b9a3a') >= 0);
  ok('一⑩選んでいない行は緑にしない', h0.indexOf('#e8f3dc') < 0);
  ok('一⑪［🔍 照合］と✕は今までどおり残っている', h1.indexOf('🔍 照合') >= 0 && h1.indexOf('rtRemoveLine(1)') >= 0 && h1.indexOf('rtTankaCheck(1)') >= 0);
}
{
  const s = sunaba();
  s.box.rtParsed = { lines: [ { productId:2, matched:true } ] };
  ok('一⑫ロットが1つだけの商品は、その日付だけ（両方とは言わない）', s.R('rtLineExpiryHint_(rtParsed.lines[0])') === '自動：2028.11.11（今までどおり）');
  s.box.rtParsed.lines[0] = { productId:'', matched:false };
  /* ★2026-12-17 承認済みモック mock_受注A_賞味期限_セットと手入力：「✏️ 自分で入力する」はどの行にも出ます */
  ok('一⑬商品をまだ選んでいない行は、選択肢は「自動」と「✏️ 自分で入力する」だけ', (s.R('rtLineExpiryHtml(rtParsed.lines[0], 0)').match(/<option/g) || []).length === 2);
  s.box.rtParsed.lines[0] = { productId:1, expiry:'2026.12' };
  ok('一⑭前に選んだ日付は、名簿から消えても選択肢に残す（受注登録と同じ）', s.R('rtLineExpiryHtml(rtParsed.lines[0], 0)').indexOf('<option value="2026.12" selected>2026.12</option>') >= 0);
}

/* ════════ 二　選んだとき ════════ */
{
  const s = sunaba();
  s.box.rtParsed = { lines: [ { productId:1, matched:true, bottles:0, boxes:2 } ] };
  const hint = { textContent:'' }; s.els['rt-line-exp-hint-0'] = hint;
  const sel = { value:'2028.11.11', style:{ cssText:'' } };
  let tsukurinaoshi = 0; s.box.renderRtPreview = function(){ tsukurinaoshi++; };
  s.box.__sel = sel;
  s.R('rtLineExpiryChanged(0, __sel)');
  ok('二①選んだ日付は rtParsed.lines[i].expiry に入る', s.box.rtParsed.lines[0].expiry === '2028.11.11');
  ok('二②下の文字が「発注書に「2028.11.11」と出ます」に変わる', hint.textContent === '発注書に「2028.11.11」と出ます');
  ok('二③選んだら緑', sel.style.cssText.indexOf('#e8f3dc') >= 0);
  ok('二④画面を作り直さない（打っている欄が消えないように）', tsukurinaoshi === 0);
  sel.value = '';
  s.R('rtLineExpiryChanged(0, __sel)');
  ok('二⑤「自動」に戻すと expiry は空・下の文字は自動の文言に戻る', s.box.rtParsed.lines[0].expiry === '' && hint.textContent === '自動：2027.11.11／2028.11.11（今までどおり両方出ます）');
  ok('二⑥「自動」に戻すと緑ではなくなる', sel.style.cssText.indexOf('#e8f3dc') < 0);
  ok('二⑦在庫の数は動かない（lots はそのまま）', JSON.stringify(s.box.lots) === JSON.stringify(LOTS));
  let threw = false; try{ s.R('rtParsed = null; rtLineExpiryChanged(0, __sel)'); }catch(e){ threw = true; }
  ok('二⑧伝票が無いときに呼ばれても止まらない', !threw);
}

/* ════════ 三　受注登録へ引き継ぐ（本物の applyRtToOrderForm を、ニセの画面で動かす） ════════ */
function hikitsugi(lines){
  const s = sunaba();
  function el(){ return { value:'', style:{}, dataset:{}, checked:false, innerHTML:'' }; }
  const rows = [];
  function mkRow(){
    const r = { els: { product: el(), bottles: el(), expiry: { value:'', innerHTML:'', classList:{ toggle(){} } } } };
    r.querySelector = function(q){ const m = q.match(/data-role=(\w+)/); return m ? (r.els[m[1]] || null) : null; };
    rows.push(r); return r;
  }
  mkRow();
  const linesWrap = { children: rows };
  const card = { id:'rc1', querySelector: function(q){ return q.indexOf('lines') >= 0 ? linesWrap : null; } };
  const ids = {};
  s.box.document = { getElementById: function(id){ return ids[id] || (ids[id] = el()); },
                     querySelectorAll: function(){ return [card]; } };
  Object.assign(s.box, {
    rtTegakiShusei: false, rtExtraDocUrl: '', rtExtraDocName: '', EC_WAREHOUSE: {},
    addRecipient: function(){}, addRecipientLine: function(){ mkRow(); },
    setRecipientAddrMode: function(){}, onRecipientTypeChange: function(){}, onCtypeChange: function(){}, onRecordTypeChange: function(){},
    rtSetVal: function(){}, updateCardGiftSummary: function(){}, renumberRecipients: function(){}, pkgSetDocs: function(){},
    rtRyokinShirase: function(){}, rtHikitsuguRyokin: function(){ return null; },
    /* 商品を入れたときの本物の動き（refreshLineCondition → refreshLineExpiry(row)）と同じく、選択肢を作り直す */
    onRecipientLineProductChange: function(cid, rid){ const r = rows.find(function(x){ return x.id === rid; }) || rows[0]; s.box.refreshLineExpiry(r); },
    alert: function(m){ throw new Error('alert: ' + m); }
  });
  rows.forEach(function(r, i){ r.id = 'rl' + i; });
  s.box.addRecipientLine = function(){ const r = mkRow(); r.id = 'rl' + (rows.length - 1); };
  s.box.rtParsed = { recipientName:'エクシブ蓼科', dept:'', slipNo:'670636', lines: lines };
  vm.runInContext(H.cut(SRC, 'applyRtToOrderForm'), s.ctx);
  s.R('applyRtToOrderForm(true)');
  return rows;
}
{
  const rows = hikitsugi([ { productId:1, bottles:24, boxes:0 }, { productId:2, bottles:12, boxes:0, expiry:'2028.11.11' } ]);
  ok('三①1行目（自動）は受注の行でも「自動」（空）', rows[0].els.expiry.value === '', JSON.stringify(rows[0].els.expiry.value));
  ok('三②2行目（えらんだ）は受注の行の賞味期限に「2028.11.11」が入る', rows[1] && rows[1].els.expiry.value === '2028.11.11', rows[1] && rows[1].els.expiry.value);
  ok('三③受注の行の選択肢も名簿のロットから作り直されている', rows[1] && rows[1].els.expiry.innerHTML.indexOf('<option value="2028.11.11">2028.11.11</option>') >= 0);
  ok('三④商品は今までどおり入る', rows[0].els.product.value === 1 && rows[1].els.product.value === 2);
}
{
  const fn = H.cut(SRC, 'applyRtToOrderForm');
  ok('三⑤引き継ぎは商品を入れた【あと】（入れると選択肢が作り直されるため）',
     fn.indexOf('refreshLineExpiry(lineRow, String(l.expiry))') > fn.indexOf("onRecipientLineProductChange(card.id, lineRow.id)"));
  ok('三⑥保存する受注の行に expiry が入る（受注登録の今までの作り）', H.cut(SRC, 'getRecipientLines').indexOf("row.querySelector('[data-role=expiry]')") >= 0);
}

/* ════════ 四　発注書に出る日付は今までの仕組みのまま ════════ */
{
  const s = sunaba();
  ok('四①えらんだ行は、その日付だけが発注書に出る', s.R('expiryTextForLine({productId:2, condition:"normal", expiry:"2028.11.11"})') === '2028.11.11');
  ok('四②えらんでいない行は今までどおり両方（ゆかちゃん「継続してほしい」）', s.R('expiryTextForLine({productId:1, condition:"normal", expiry:""})') === '2027.11.11／2028.11.11');
}

/* ════════ 五　1往復の道も同じ ════════ */
{
  const go = H.cut(SRC, 'rtIkkiGo');
  ok('五①「✅ この内容で登録して、発注書まで送る」も applyRtToOrderForm(true) を通ってから受注を作る',
     go.indexOf('applyRtToOrderForm(true)') >= 0 && go.indexOf('applyRtToOrderForm(true)') < go.indexOf('previewOrder()'));
  ok('五②承認済みモックが mocks/ にある', fs.existsSync(path.join(LIVE, 'mocks', 'mock_RT取込_賞味期限をえらぶ_2026-12-14.html')));
}

if (fail) {
  console.log('  ★ ' + title + ' PASS ' + pass + ' / FAIL ' + fail);
  fails.forEach(x => console.log(x));
  process.exitCode = 1;
} else {
  console.log('  ✅ ' + title + ' PASS ' + pass + ' / FAIL 0');
}
