/* ══════════════════════════════════════════════════════════════════════
   📤 RT伝票あとから貼る ── 倉庫への「書類が入りました」お知らせ（2026-12-14 ひろみさん承認）
   承認済みモック：mocks/mock_RT取込_書類が入りましたのお知らせ_2026-12-14.html
   ひろみさん：「一回一回LINEでゆかちゃんに連絡させるのやめたいの。だけど、倉庫も混乱しないようにしたいの」
   決めごと（モックの①②③どおりでOK）：
     ① ②の文面は「【書類が入りました】…同梱をお願いします。」の形
     ② 🔵の倉庫LINEに「※この注文の伝票・納品書は、あとからスプシに入ります。入ったらLINEでお知らせします。」を足す
        （RTの注文で、発注書のV列にまだ発注伝票が無いときだけ）
     ③ ☑は、A列が🔵のときだけ最初から入れておく（🔴のときは枠ごと出さない）
   この見張りは、本物の関数を砂場で動かして次を見ます：
     一 画面（受注Ａ）：🔵だけ枠が出る・モックの文言・置き場所（比べる表／送料☑とボタンのあいだ）
     二 送る・送らない：貼れたと確かめたときだけ1回送る／☑を外したら送らない／🔴は送らない／貼れなかったら送らない
     三 結果の表示（モックの文言）／もう一度送ったとき／お知らせが送れなかったとき
     四 GAS側（scripts/gas_naoshi_2026-12-14.js の本物）：文面が受注Ａと同じ・V列が2つそろったときだけ倉庫グループへ1回だけ
     五 GAS側 ①の一文：RTでV列に発注伝票が無いときだけ、いつものLINEの最後に1回
     六 GASへの差し込み道具：目印がちょうど1回のときだけ直す・見つからなければ何も変えない
   ══════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const os = require('os');
const H = require('./harness');

const LIVE = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(LIVE, 'index.html'), 'utf8');
const NAOSHI = require(path.join(LIVE, 'scripts', 'gas_naoshi_2026-12-14.js'));

const title = '📤 RT伝票あとから貼る：倉庫への「書類が入りました」（承認済みモック・2026-12-14）';
let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, detail){
  if (cond) { pass++; return; }
  fail++; fails.push('        ' + name + (detail ? '  ' + detail : ''));
}

const MOCK_BUN = '【書類が入りました】\n発注書68行目　サンクチュアリコート日光 鉄板焼レストラン商品部門様宛（RT-20261207-4410）の伝票と納品書をスプシに入れました。\nV列からダウンロードして、同梱をお願いします。';
const MOCK_ATO = '※この注文の伝票・納品書は、あとからスプシに入ります。入ったらLINEでお知らせします。';
const SOUKO = 'Cd300fca34e5ec3331888c9066fa9c747';

const PRODUCTS = [{ id: 'YS250', name: 'your story 250ml×2本セット', boxQty: 10 }];
function chuumon1(over){
  return Object.assign({
    id: 'o1', num: 'RT-20261207-4410', customerType: 'rt', client: 'サンクチュアリコート日光',
    companyName: 'サンクチュアリコート日光', deptName: '鉄板焼レストラン商品部門', recipientName: '',
    leadDate: '2026-12-12', createdAt: '2026-12-07', shippingFee: null, note: '', yukaKey: 'K-68', extraDocUrl: '',
    lines: [{ productId: 'YS250', productName: 'your story 250ml×2本セット', bottles: 0, boxes: 7, boxQty: 10 }]
  }, over || {});
}
function denpyou(over){
  return Object.assign({ slipNo: '380912', recipientName: 'サンクチュアリコート日光', dept: '鉄板焼レストラン商品部門',
    deliveryDate: '12/12', shipFee: '3600', lines: [{ productId: 'YS250', bottles: 70, boxes: 0 }] }, over || {});
}
const AO = { 'K-68': { '行': 68, '状態': '🔵 発送してください' } };
const AKA = { 'K-68': { '行': 68, '状態': '🔴 発送しないでください' } };

function sunaba(opt){
  opt = opt || {};
  const el = function(id){
    const o = { id: id, style: {}, mademita: [], insertAdjacentHTML(_, h){ this.innerHTML += h; }, scrollIntoView(){} };
    Object.defineProperty(o, 'innerHTML', { get(){ return this._h || ''; }, set(v){ this._h = v; this.mademita.push(String(v)); } });
    return o;
  };
  const panel = el('rt-ato-panel'), log = el('rt-ikki-log');
  const nimotsu = [], shirase = [];
  const henji = (opt.henji || []).slice();
  const shiraseHenji = (opt.shiraseHenji || []).slice();
  const chuumon = opt.chuumon || [chuumon1()];
  const ctx = vm.createContext({
    console, Math, Number, String, Object, Array, Date, parseInt, isNaN, JSON, Promise, Error,
    esc: function(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
    document: { getElementById: function(id){ return id === 'rt-ato-panel' ? panel : (id === 'rt-ikki-log' ? log : null); } },
    PRODUCTS: PRODUCTS,
    findProduct: function(id){ return PRODUCTS.find(function(p){ return p.id === id; }); },
    orders: chuumon, rtParsed: opt.rtParsed || denpyou(), GAS_URL: 'https://gas.test/exec',
    docVretsu: {}, docGyou: ('docGyou' in opt) ? opt.docGyou : AO,
    docVretsuYomu: async function(){}, renderList: function(){}, registerOrder: function(){},
    syncOrdersToGAS: function(){},
    rtBuildNotePdfB64: async function(){ return 'NOUHIN-B64'; },
    rtDocNameSuggest: function(){ return 'サンクチュアリコート日光_380912'; }, rtDocBaseName: '', rtSlipPdfB64: 'DENPYOU-B64',
    fetch: async function(url, init){
      const b = JSON.parse(init.body);
      if (b.action === 'oosShoruiHaittaLine') {
        shirase.push(b);
        const r = shiraseHenji.length ? shiraseHenji.shift() : { status: 'ok', to: 'OOS出荷依頼グループ（倉庫）' };
        if (r === 'NET') throw new Error('Failed to fetch');
        return { json: async function(){ return r; } };
      }
      nimotsu.push(b);
      const r = henji.length ? henji.shift() : { status: 'ok', hareta: true, vretsu: [], order: { yukaKey: 'K-68', extraDocUrl: 'https://drive.test/d' } };
      if (r === 'NET') throw new Error('Failed to fetch');
      return { json: async function(){ if (r === 'HTML') throw new Error('Unexpected token <'); return r; } };
    }
  });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(LIVE, 'oos-zei.js'), 'utf8'), ctx);
  ['RT_DOC_NOUHIN', 'RT_DOC_DENPYOU', '_rtIkkiNimotsu', 'RT_IKKI_MATTE', 'RT_ATO_KIJI', '_rtAtoYonda', '_rtAtoErabi',
   '_rtAtoSoryoAwaseru', '_rtAtoChu', '_rtAtoShirase', 'RT_ATO_SHIRASE_SAKI']
    .forEach(function(n){ vm.runInContext(H.cutVar(SRC, n), ctx); });
  ['rtDocHareteru', 'rtIkkiLog','rtIkkiWaku','rtIkkiEgaku','rtIkkiClear','rtIkkiSay','rtIkkiIma','rtIkkiNijuu',
   'rtIkkiOkuru_','rtIkkiShorui_','rtIkkiOkuriNaoshiBtn_','rtIkkiKekkaDasu_','rtIkkiOkuriNaoshi',
   'rtAtoKazu_','rtAtoShohin_','rtAtoShohinOnaji_','rtAtoShohinMoji_','rtAtoNamae_','rtAtoHi_','rtAtoSoryoMae_',
   'rtAtoSoryoAto_','rtAtoSoryoMoji_','rtAtoKouho_','rtAtoHikaku_','rtAtoErabu','rtAtoSoryoChk','rtAtoEgaku_',
   'rtAtoYomu_','rtAtoShirushi_','rtAtoHaru',
   'rtAtoGyou_','rtAtoAoKa_','rtAtoAtena_','rtAtoShiraseBun_','rtAtoShiraseJunbi_','rtAtoShiraseChk','rtAtoShiraseOkuru_','rtAtoShiraseKekka_']
    .forEach(function(n){ vm.runInContext(H.cut(SRC, n), ctx); });
  try{ vm.runInContext(H.cut(SRC, 'rtDocNameIma_'), ctx); }catch(_e){ /* 無い版でも動く */ }
  vm.runInContext('var rtIkkiChu = false; var _rtIkkiKekka = ""; var _rtIkkiIma = "";', ctx);
  const R = function(code){ return vm.runInContext(code, ctx); };
  return { R, panel, log, nimotsu, shirase, chuumon,
           egaku: function(){ R('rtAtoEgaku_()'); return panel.innerHTML; },
           haru: function(){ return R('rtAtoHaru()'); },
           logText: function(){ return log.innerHTML; } };
}

(async function(){
  /* ════════ 一　画面 ════════ */
  {
    const s = sunaba();
    const h = s.egaku();
    ok('一①🔵の注文では緑の枠が出る：貼れたら、倉庫にLINEでお知らせする', h.indexOf('> 貼れたら、倉庫にLINEでお知らせする</label>') >= 0);
    ok('一②☑は最初から入っている（③）', /id="rt-ato-shirase" checked/.test(h));
    ok('一③送り先の名前を出す：送り先：OOS出荷依頼グループ（倉庫）（固定）', h.indexOf('送り先：<b>OOS出荷依頼グループ（倉庫）</b>（固定）') >= 0);
    const bun = (h.match(/<div id="rt-ato-shirase-bun"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '';
    ok('一④文面のプレビューはモックの一字一句どおり（①）', bun === MOCK_BUN, JSON.stringify(bun));
    ok('一④文面は改行がそのまま見える（white-space:pre-wrap）', /id="rt-ato-shirase-bun" style="[^"]*white-space:pre-wrap/.test(h));
    ['・この☑は、A列が<b>🔵 発送してください</b>の注文のときだけ、最初から入っています。',
     '・A列が<b>🔴</b>（まだ倉庫に流していない）の注文では、この枠は出ません。',
     '・書類が<b>貼れたと確かめてから</b>送ります。貼れなかったときは送りません。']
      .forEach(function(t){ ok('一⑤モックの説明がそのまま出る：' + t.replace(/<\/?b>/g, ''), h.indexOf(t) >= 0); });
    const a = h.indexOf('</table>'), b = h.indexOf('rt-ato-soryo'), c = h.indexOf('id="rt-ato-shirase"'), d = h.indexOf('id="rt-ato-btn"');
    ok('一⑥置き場所：比べる表 → 送料☑ → 緑の枠 → 「📄 この注文に、書類2つを貼る」ボタン', a >= 0 && b > a && c > b && d > c, JSON.stringify([a, b, c, d]));
    ok('一⑦モックの「新」の札は画面に出さない（モックの印）', h.indexOf('>新<') < 0);
    s.R('rtAtoShiraseChk(false)'); const h2 = s.egaku();
    ok('一⑧☑を外したら、描き直しても外れたまま', /id="rt-ato-shirase" onchange/.test(h2));
    s.R("rtAtoErabu('o1')");
    ok('一⑨注文をえらび直すと☑は最初の状態（入っている）に戻る', /id="rt-ato-shirase" checked/.test(s.panel.innerHTML));
  }
  {
    const s = sunaba({ docGyou: AKA });
    const h = s.egaku();
    ok('一⑩🔴の注文では枠ごと出ない（③）', h.indexOf('rt-ato-shirase') < 0 && h.indexOf('貼れたら、倉庫に') < 0);
    ok('一⑩🔴でも「📌」の枠と貼るボタンは今までどおり', h.indexOf('📌 この伝票は、先に入れた注文に貼れます') >= 0 && h.indexOf('id="rt-ato-btn"') >= 0);
  }
  {
    const s = sunaba({ docGyou: { 'K-68': { '行': 68, '状態': 'OOS未チェック 発送しないでください（登録済）' } } });
    ok('一⑪A列が「発送しないでください」の文字でも枠は出ない', s.egaku().indexOf('rt-ato-shirase') < 0);
    const s2 = sunaba({ docGyou: { 'K-68': { '行': 68, '状態': '発送してください（LINE通知済）' } } });
    ok('一⑫A列が「発送してください（LINE通知済）」なら🔵として枠が出る', s2.egaku().indexOf('id="rt-ato-shirase" checked') >= 0);
    const s3 = sunaba({ docGyou: null });
    ok('一⑬発注書をまだ読めていない（A列が分からない）ときは出さない（送らない側に倒す）', s3.egaku().indexOf('rt-ato-shirase') < 0);
    const s4 = sunaba({ docGyou: { 'K-68': { '行': '', '状態': '🔵 発送してください' } } });
    ok('一⑭行番号が分からないときも出さない（文面に「発注書◯行目」が書けないため）', s4.egaku().indexOf('rt-ato-shirase') < 0);
  }

  /* ════════ 二・三　送る・送らない・結果 ════════ */
  {
    const s = sunaba();
    s.egaku(); await s.haru();
    ok('二①🔵・☑あり：貼る荷物は1回（今までどおり）', s.nimotsu.length === 1 && s.nimotsu[0].payload.mode === 'docsOnly');
    ok('二②🔵・☑あり：貼れたあと、倉庫へのお知らせを1回だけ送る', s.shirase.length === 1, String(s.shirase.length));
    const p = (s.shirase[0] || {}).payload || {};
    ok('二③お知らせの中身：68行目・宛名・注文番号・ふだ（送り先は受注Ａから送らない＝GASが固定）',
       p.gyou === '68' && p.atena === 'サンクチュアリコート日光 鉄板焼レストラン商品部門' && p.num === 'RT-20261207-4410' && p.yukaKey === 'K-68'
       && JSON.stringify(s.shirase[0]).indexOf('Cd') < 0, JSON.stringify(s.shirase[0]));
    ok('三①結果はモックの文言（同じ枠に2行）：✅ 書類2つを貼りました（発注書を読み直して確かめました）。／📤 倉庫にお知らせしました（送り先：OOS出荷依頼グループ（倉庫））',
       s.logText().indexOf('✅ 書類2つを貼りました（発注書を読み直して確かめました）。<br>📤 倉庫にお知らせしました（送り先：OOS出荷依頼グループ（倉庫））</div>') >= 0, s.logText().slice(0, 400));
    ok('三②⚠️は出ない', s.logText().indexOf('⚠️') < 0);
  }
  {
    const s = sunaba();
    s.egaku(); s.R('rtAtoShiraseChk(false)');
    await s.haru();
    ok('二④☑を外したら送らない', s.shirase.length === 0);
    ok('二④書類は貼る（モックの✅の文言）・📤は出ない', s.nimotsu.length === 1 && s.logText().indexOf('✅ 書類2つを貼りました（発注書を読み直して確かめました）。') >= 0 && s.logText().indexOf('📤') < 0);
  }
  {
    const s = sunaba({ docGyou: AKA });
    s.egaku(); await s.haru();
    ok('二⑤🔴の注文は送らない', s.shirase.length === 0);
    ok('二⑤🔴の注文の結果は今までどおり（今度は2つとも貼れました）', s.logText().indexOf('今度は2つとも貼れました') >= 0 && s.logText().indexOf('書類2つを貼りました') < 0);
  }
  {
    const s = sunaba({ henji: [{ status: 'error', message: 'この注文の行が見つかりません' }] });
    s.egaku(); await s.haru();
    ok('二⑥GASが断った（貼れていない）ときは送らない', s.shirase.length === 0);
    ok('三③結果はモックの文言：⚠️ 書類が貼れませんでした。倉庫へのお知らせは送っていません。［📄 書類を貼り直す］',
       s.logText().indexOf('⚠️ 書類が貼れませんでした。倉庫へのお知らせは送っていません。') >= 0 && s.logText().indexOf('>📄 書類を貼り直す</button>') >= 0);
  }
  {
    const s = sunaba({ henji: [{ status: 'ok', hareta: false, order: { yukaKey: 'K-68', nouhinDocNg: '📄 発注伝票が貼れていません' }, vretsu: [] }] });
    s.egaku(); await s.haru();
    ok('二⑦片方しか貼れなかった（hareta=false）ときも送らない', s.shirase.length === 0);
    ok('二⑦「倉庫へのお知らせは送っていません」と出る', s.logText().indexOf('倉庫へのお知らせは送っていません') >= 0);
  }
  {
    const s = sunaba({ henji: ['HTML'] });
    s.egaku(); await s.haru();
    ok('二⑧返事が読めない（貼れたか分からない）ときは送らない', s.shirase.length === 0);
    await s.R('rtIkkiOkuriNaoshi()');
    ok('三④［もう一度送る］で貼れたら、そのとき1回だけ送る', s.shirase.length === 1);
    ok('三④そのときもモックの結果（📤 倉庫にお知らせしました）', s.logText().indexOf('📤 倉庫にお知らせしました（送り先：OOS出荷依頼グループ（倉庫））') >= 0);
    await s.R('rtIkkiOkuriNaoshi()');
    ok('三⑤もう一度押しても、お知らせは二度送らない', s.shirase.length === 1, String(s.shirase.length));
  }
  {
    const s = sunaba({ shiraseHenji: [{ status: 'error', message: 'LINEを送れませんでした（skip）' }] });
    s.egaku(); await s.haru();
    ok('三⑥お知らせが送れなかったら「お知らせしました」と書かない', s.logText().indexOf('📤 倉庫にお知らせしました') < 0);
    ok('三⑥送れなかったことと理由を赤で出す', s.logText().indexOf('⚠️ 倉庫へのお知らせは送れませんでした（LINEを送れませんでした（skip））') >= 0);
    ok('三⑥書類は貼れているので✅は出す', s.logText().indexOf('✅ 書類2つを貼りました') >= 0);
  }
  {
    const s = sunaba({ shiraseHenji: ['NET'] });
    s.egaku(); await s.haru();
    ok('三⑦通信が切れても止まらず、「送れませんでした」と出す', s.logText().indexOf('⚠️ 倉庫へのお知らせは送れませんでした（返事が読めませんでした）') >= 0);
  }
  {
    const s = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 60 }] }) });
    s.egaku(); await s.haru();
    ok('二⑨商品や数がちがって貼らないときは、何も送らない', s.nimotsu.length === 0 && s.shirase.length === 0);
  }
  {
    const s = sunaba();
    ok('二⑩文面を作る部品は、モックの文面と一字一句同じ',
       s.R("rtAtoShiraseBun_('68', 'サンクチュアリコート日光 鉄板焼レストラン商品部門', 'RT-20261207-4410')") === MOCK_BUN);
  }

  /* ════════ 四　GAS側の窓口（scripts/gas_naoshi_2026-12-14.js の本物を動かす） ════════ */
  function gasSunaba(opt){
    opt = opt || {};
    const okuri = [], props = {};
    const box = { console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean, Error,
      Logger: { log(){} },
      LINE_GROUP_ID: SOUKO, OOS_LINE_WAREHOUSE_NAME: 'OOS出荷依頼グループ（倉庫）',
      OOS_RT_IKKI_NOUHIN: '📄 納品書（ひらく）', OOS_RT_IKKI_DENPYOU: '📄 発注伝票（ひらく）',
      sendLineGroupMessage(text, to){ okuri.push([String(text), String(to)]); return opt.lineNg ? { status: 'skip' } : { status: 'ok', code: 200 }; },
      oosRtIkkiVretsu_(key){ return (opt.vretsu || {})[key] || []; },
      LockService: { getScriptLock(){ return { waitLock(){}, releaseLock(){} }; } },
      PropertiesService: { getScriptProperties(){ return { getProperty(k){ return props[k] || null; }, setProperty(k, v){ props[k] = v; } }; } },
      Utilities: { formatDate(){ return '2026/12/14 10:00'; } } };
    box.globalThis = box;
    const ctx = vm.createContext(box);
    vm.runInContext(NAOSHI.TSUIKA, ctx);
    return { box, okuri, props, R: function(c){ return vm.runInContext(c, ctx); } };
  }
  const V2 = { 'K-68': [{ '文字': '📄 納品書（ひらく）', 'リンク': 'u1' }, { '文字': '📄 発注伝票（ひらく）', 'リンク': 'u2' }] };
  const PAY = { gyou: '68', atena: 'サンクチュアリコート日光 鉄板焼レストラン商品部門', num: 'RT-20261207-4410', yukaKey: 'K-68' };
  {
    const g = gasSunaba({ vretsu: V2 });
    ok('四①GASの文面と受注Ａの文面は同じ（モックの一字一句）', g.box.oosShoruiHaittaBun_('68', PAY.atena, PAY.num) === MOCK_BUN);
    const r = g.box.oosShoruiHaittaLine(JSON.parse(JSON.stringify(PAY)));
    ok('四②V列に2つそろっていれば送る（返事は ok と送り先の名前）', r.status === 'ok' && r.to === 'OOS出荷依頼グループ（倉庫）', JSON.stringify(r));
    ok('四③送り先は倉庫グループだけ（LINE_GROUP_ID）・1通だけ・文面はモックどおり', g.okuri.length === 1 && g.okuri[0][1] === SOUKO && g.okuri[0][0] === MOCK_BUN);
    const r2 = g.box.oosShoruiHaittaLine(JSON.parse(JSON.stringify(PAY)));
    ok('四④同じ注文にもう一度呼ばれても、二度は送らない', g.okuri.length === 1 && r2.status === 'ok' && r2.mou === true);
  }
  {
    const g = gasSunaba({ vretsu: { 'K-68': [{ '文字': '📄 納品書（ひらく）', 'リンク': 'u1' }] } });
    const r = g.box.oosShoruiHaittaLine(JSON.parse(JSON.stringify(PAY)));
    ok('四⑤V列に発注伝票が無ければ送らない（GASでも確かめる）', g.okuri.length === 0 && r.status === 'error' && r.message.indexOf('送っていません') >= 0);
    const r2 = g.box.oosShoruiHaittaLine(Object.assign({}, PAY, { num: 'TK-20261207-1111' }));
    ok('四⑥RTではない注文番号なら送らない', g.okuri.length === 0 && r2.status === 'error');
    const r3 = g.box.oosShoruiHaittaLine(Object.assign({}, PAY, { gyou: '' }));
    ok('四⑦行番号が無ければ送らない', g.okuri.length === 0 && r3.status === 'error');
  }
  {
    const g = gasSunaba({ vretsu: V2, lineNg: true });
    const r = g.box.oosShoruiHaittaLine(JSON.parse(JSON.stringify(PAY)));
    ok('四⑧LINEが送れなかったら error を返し、「送った印」も付けない（次に押せば送れる）', r.status === 'error' && !g.props['OOS_SHORUI_HAITTA_K-68']);
  }
  {
    ok('四⑨送り先を新しく書いていない（GASの差し込みに倉庫・本部のIDの文字が無い）', NAOSHI.TSUIKA.indexOf("'Cd300fca34e5ec3331888c9066fa9c747'") < 0 && NAOSHI.TSUIKA.indexOf('Cb9f05779ceb4af80b6a33c626bb8ea83') < 0);
    ok('四⑩送り先をスクリプトプロパティから読んでいない（送った印だけ）', !/getProperty\([^)]*(GROUP|LINE_TO|SOUKO_ID)/.test(NAOSHI.TSUIKA));
    ok('四⑪LINEを送るのは sendLineGroupMessage(text, LINE_GROUP_ID) の1か所だけ', (NAOSHI.TSUIKA.match(/sendLineGroupMessage\(/g) || []).length === 1 && /sendLineGroupMessage\(text, LINE_GROUP_ID\)/.test(NAOSHI.TSUIKA));
  }

  /* ════════ 五　GAS側 ①の一文（🔵のいつものLINE） ════════ */
  function shiite(rowsData){
    return { getRange(r, c, nr, nc){ const d = rowsData[r]; if (d === 'BOOM') throw new Error('読めない'); const v = new Array(nc).fill(''); v[1] = d.b; v[21] = d.v; return { getDisplayValues(){ return [v]; } }; } };
  }
  {
    const g = gasSunaba();
    const ITSUMO = '📦 発送依頼 1件です。よろしくお願いします。\n\n・68行目　サンクチュアリコート日光 様　12/12着\n\n「🚚 いま発送する分」タブ：https://x';
    const sh = shiite({ 68: { b: 'RT-20261207-4410', v: '' }, 69: { b: 'RT-20261207-5555\n伝票 380912', v: '📄 納品書（ひらく）\n📄 発注伝票（ひらく）' },
                        70: { b: 'TK-20261207-1234', v: '' }, 71: { b: '↩️差戻 RT-20261201-1111', v: '' } });
    ok('五①RTで発注伝票がまだ → いつものLINEの最後に、モックの一文を1回だけ足す', g.box.oosShoruiAtoTsuki_(sh, [68], ITSUMO) === ITSUMO + '\n\n' + MOCK_ATO);
    ok('五②RTでも発注伝票がもう貼ってある → 今までどおり（1文字も変えない）', g.box.oosShoruiAtoTsuki_(sh, [69], ITSUMO) === ITSUMO);
    ok('五③RTではない注文 → 今までどおり', g.box.oosShoruiAtoTsuki_(sh, [70], ITSUMO) === ITSUMO);
    ok('五④差し戻した行 → 今までどおり', g.box.oosShoruiAtoTsuki_(sh, [71], ITSUMO) === ITSUMO);
    ok('五⑤何行あっても一文は1回だけ', g.box.oosShoruiAtoTsuki_(sh, [68, 69, 70, 68], ITSUMO) === ITSUMO + '\n\n' + MOCK_ATO);
    ok('五⑥行が {row:68} の形で渡っても読める', g.box.oosShoruiAtoTsuki_(sh, [{ row: 68 }], ITSUMO) === ITSUMO + '\n\n' + MOCK_ATO);
    ok('五⑦シートが読めなくても、いつものLINEはそのまま（止めない）', g.box.oosShoruiAtoTsuki_(shiite({ 68: 'BOOM' }), [68], ITSUMO) === ITSUMO);
    ok('五⑧行が渡らないときも、いつものLINEはそのまま', g.box.oosShoruiAtoTsuki_(null, null, ITSUMO) === ITSUMO);
    ok('五⑨一文はモックの一字一句どおり', g.R('OOS_SHORUI_ATO_BUN') === MOCK_ATO);
  }

  /* ════════ 六　GASへの差し込み道具（作り物の コード.js で試す） ════════ */
  {
    const FAKE = [
      "const LINE_GROUP_ID = 'Cd300fca34e5ec3331888c9066fa9c747';",
      "function sendLineGroupMessage(text, to){ return { status:'ok' }; }",
      "function oosRtIkkiVretsu_(key){ return []; }",
      "function oosRtIkki(p){ return { status:'ok' }; }",
      "function oosSpreadRoute_(action, data){",
      "  if(action === 'rtIkki') return oosRtIkki(data.payload);",
      "  return null;",
      "}",
      "function oosSoukoMatomeSend(){",
      "  var sh = null, rows = [2];",
      "  var text = oosSoukoMatomeShousai_(sh, rows);",
      "  if(!text) text = oosSoukoMatomeBun_();",
      "  sendLineGroupMessage(text, LINE_GROUP_ID);",
      "}",
      "function oosLineToWarehouse_(t){ return sendLineGroupMessage(t, LINE_GROUP_ID); }",
      "function lineTest(){ sendLineGroupMessage('x', LINE_GROUP_ID); }",
      ""].join('\n');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gasnaoshi-'));
    const f = path.join(dir, 'コード.js');
    fs.writeFileSync(f, FAKE, 'utf8');
    const { execFileSync } = require('child_process');
    const script = path.join(LIVE, 'scripts', 'gas_naoshi_2026-12-14.js');
    let out1 = ''; try{ out1 = execFileSync(process.execPath, [script, f], { encoding: 'utf8' }); }catch(e){ out1 = String(e.stdout || '') + String(e.stderr || ''); }
    const ato = fs.readFileSync(f, 'utf8');
    ok('六①直せた（3つ）', out1.indexOf('直しました') >= 0 && out1.indexOf('①') >= 0 && out1.indexOf('②') >= 0 && out1.indexOf('③') >= 0, out1);
    ok('六②元のファイルを .bak に残す', fs.existsSync(path.join(dir, 'コード_before_shorui_2026-12-14.js.bak')));
    {
      const iMe = ato.indexOf('if(!text) text = oosSoukoMatomeBun_();'), iTasu = ato.indexOf('text = oosShoruiAtoTsuki_(');
      ok('六③①：目印の1行はそのまま残り、そのすぐあとに一文の1行が入る', iMe >= 0 && iTasu > iMe && ato.slice(iMe, iTasu).split('\n').length <= 3);
      const iShorui = ato.indexOf('return oosShoruiHaittaLine(data.payload);'), iRt = ato.indexOf('return oosRtIkki(data.payload);');
      ok('六④②：rtIkki の行は残り、すぐ上に同じ形（引数も同じ data.payload）の oosShoruiHaittaLine の行が入る',
         iShorui >= 0 && iRt > iShorui && ato.slice(iShorui, iRt).split('\n').length === 2);
      /* 振り分けを本当に動かす：oosShoruiHaittaLine へ届き、rtIkki は今までどおり oosRtIkki へ */
      const bx = { console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean, Error, Logger: { log(){} } };
      bx.globalThis = bx; const c3 = vm.createContext(bx);
      vm.runInContext(ato, c3);
      bx.oosShoruiHaittaLine = function(p){ return { kita: 'shorui', p: p }; };
      bx.oosRtIkki = function(p){ return { kita: 'rtIkki', p: p }; };
      const r1 = vm.runInContext("oosSpreadRoute_('oosShoruiHaittaLine', { payload: { gyou: '68' } })", c3);
      const r2 = vm.runInContext("oosSpreadRoute_('rtIkki', { payload: { mode: 'docsOnly' } })", c3);
      ok('六④-2【動かす】振り分け：書類が入りましたは oosShoruiHaittaLine に payload ごと届く', r1 && r1.kita === 'shorui' && r1.p.gyou === '68');
      ok('六④-3【動かす】振り分け：rtIkki は今までどおり oosRtIkki に届く', r2 && r2.kita === 'rtIkki' && r2.p.mode === 'docsOnly');
    }
    ok('六⑤③：末尾に本体と「読むだけ」の点検が入る', /\bfunction oosShoruiHaittaLine\(/.test(ato) && /\bfunction oosShoruiHaittaCheck\(/.test(ato));
    const direct = (ato.match(/sendLineGroupMessage\([^)]*LINE_GROUP_ID\)/g) || []).length;
    ok('六⑥倉庫のLINEへ直接送る場所は、差し込みで1か所だけ増える（3 → 4）', direct === 4, String(direct));
    /* 直したファイルが JavaScript として読めるか */
    let yomeru = true; try{ new vm.Script(ato); }catch(e){ yomeru = false; }
    ok('六⑦直したあとのファイルが、文法として正しい', yomeru);
    /* 直した ① を本当に動かす：いつものLINEに一文が付くか（作り物の発注書で） */
    {
      const okuri = [];
      const box = { console, JSON, Object, Array, String, Number, Math, Date, RegExp, Boolean, Error, Logger: { log(){} },
        oosSoukoMatomeShousai_: function(){ return 'いつもの文面'; }, oosSoukoMatomeBun_: function(){ return '一文'; } };
      box.globalThis = box;
      const c2 = vm.createContext(box);
      vm.runInContext(ato.replace("var sh = null, rows = [2];", "var sh = __sh, rows = [68];"), c2);
      box.__sh = shiite({ 68: { b: 'RT-20261207-4410', v: '' } });
      box.sendLineGroupMessage = function(t, to){ okuri.push([t, to]); return { status: 'ok' }; };
      vm.runInContext('oosSoukoMatomeSend()', c2);
      ok('六⑧直したあとの oosSoukoMatomeSend を動かすと、倉庫へ「いつもの文面＋一文」が1通',
         okuri.length === 1 && okuri[0][0] === 'いつもの文面\n\n' + MOCK_ATO && okuri[0][1] === SOUKO, JSON.stringify(okuri));
    }
    let out2 = ''; try{ out2 = execFileSync(process.execPath, [script, f], { encoding: 'utf8' }); }catch(e){ out2 = String(e.stdout || ''); }
    ok('六⑨2回目は「もう直してあります」で何もしない', out2.indexOf('もう直してあります') >= 0 && fs.readFileSync(f, 'utf8') === ato);
    /* 目印が無いファイルでは何も変えない */
    const f2 = path.join(dir, 'コード2.js');
    const FAKE2 = FAKE.replace("  if(!text) text = oosSoukoMatomeBun_();\n", '');
    fs.writeFileSync(f2, FAKE2, 'utf8');
    let out3 = ''; let code3 = 0;
    try{ execFileSync(process.execPath, [script, f2], { encoding: 'utf8', stdio: 'pipe' }); }catch(e){ code3 = e.status; out3 = String(e.stderr || ''); }
    ok('六⑩目印が見つからないファイルは、1文字も変えずに止まる', code3 === 1 && fs.readFileSync(f2, 'utf8') === FAKE2 && out3.indexOf('何も変えていません') >= 0, out3);
  }

  /* ════════ 七　作りの見張り ════════ */
  {
    ok('七①受注Ａから倉庫へ直接の出荷依頼LINE（OOS_WH_LINE_OFF）は止めたまま', /var OOS_WH_LINE_OFF = true;/.test(SRC));
    ok('七②受注Ａに倉庫グループのIDを書いていない（送り先はGASだけが知っている）', H.cut(SRC, 'rtAtoShiraseOkuru_').indexOf('Cd300') < 0);
    ok('七③承認済みモックが mocks/ にある', fs.existsSync(path.join(LIVE, 'mocks', 'mock_RT取込_書類が入りましたのお知らせ_2026-12-14.html')));
  }

  if (fail) {
    console.log('  ★ ' + title + ' PASS ' + pass + ' / FAIL ' + fail);
    fails.forEach(x => console.log(x));
    process.exitCode = 1;
  } else {
    console.log('  ✅ ' + title + ' PASS ' + pass + ' / FAIL 0');
  }
})();
