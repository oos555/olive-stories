/* ══════════════════════════════════════════════════════════════════════
   📌 RT伝票を、先に入れた注文に【あとから】貼る（2026-12-07 ひろみさん承認）
   承認済みモック：mocks/mock_RT取込_あとから書類を貼る_2026-12-07.html
   ゆかちゃん：「70箱決まってるけど、アイポーターがまだ来ない時」「送料が直前までわからない時」
   ひろみさん：「おっけー！ 伝票が貼れないとか、そういうバグが起きないように、終わったら5方向からチェックして」
   決めごと：① 送料がちがうときは「送料を伝票に合わせる」に最初から☑
   　　　　　② 商品や数がちがうときは貼らない
   　　　　　③ 候補は「同じ施設」で「まだ書類が貼られていない」RTの注文
   この見張りは、本物の関数を砂場で動かし、ニセの fetch（GASの返事）で次を見ます：
   　一 候補の出し方（③）　二 くらべ方（商品・数／お届け日／送料）
   　三 画面（モックの文言・☑・押せない）　四 貼る（1往復・登録しない・印・送料・保存）
   　五 失敗の道（断られた／返事なし／PDFが作れない／二度押し）と、今までの道を壊していないか
   ══════════════════════════════════════════════════════════════════════ */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const H = require('./harness');

const LIVE = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(LIVE, 'index.html'), 'utf8');

const title = '📌 RT伝票を、先に入れた注文にあとから貼る（承認済みモック・2026-12-07）';
let pass = 0, fail = 0;
const fails = [];
function ok(name, cond, detail){
  if (cond) { pass++; return; }
  fail++; fails.push('        ' + name + (detail ? '  ' + detail : ''));
}

const PRODUCTS = [
  { id: 'YS250', name: 'your story 250ml×2本セット', boxQty: 10 },
  { id: 'YS100', name: 'your story 100ml×3本セット', boxQty: 6 }
];
function chuumon1(over){
  return Object.assign({
    id: 'o1', num: 'RT-20261207-4410', customerType: 'rt', client: 'サンクチュアリコート日光',
    companyName: 'サンクチュアリコート日光', deptName: '鉄板焼レストラン商品部門', recipientName: '',
    leadDate: '2026-12-12', createdAt: '2026-12-07', shippingFee: null, note: '', yukaKey: 'K-68', extraDocUrl: '',
    lines: [{ productId: 'YS250', productName: 'your story 250ml×2本セット', bottles: 0, boxes: 7, boxQty: 10 }]
  }, over || {});
}
function denpyou(over){
  return Object.assign({
    slipNo: '380912', recipientName: 'サンクチュアリコート日光', dept: '鉄板焼レストラン商品部門',
    deliveryDate: '12/12', shipFee: '3600',
    lines: [{ productId: 'YS250', bottles: 70, boxes: 0 }]
  }, over || {});
}

function sunaba(opt){
  opt = opt || {};
  const el = function(id){
    const o = { id: id, style: {}, mademita: [], insertAdjacentHTML(_, h){ this.innerHTML += h; }, scrollIntoView(){} };
    Object.defineProperty(o, 'innerHTML', { get(){ return this._h || ''; }, set(v){ this._h = v; this.mademita.push(String(v)); } });
    return o;
  };
  const panel = el('rt-ato-panel'), log = el('rt-ikki-log');
  const nimotsu = [], sync = [], ashiato = [];
  const shirase = [];   /* ★2026-12-14 倉庫への「書類が入りました」（別の窓口 oosShoruiHaittaLine）。貼る荷物（nimotsu）とは分けて数えます */
  const henji = (opt.henji || []).slice();
  const chuumon = opt.chuumon || [chuumon1()];
  const ctx = vm.createContext({
    console, Math, Number, String, Object, Array, Date, parseInt, isNaN, JSON, Promise, Error,
    esc: function(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
    document: { getElementById: function(id){
      if (id === 'rt-ato-panel') return opt.noPanel ? null : panel;
      if (id === 'rt-ikki-log') return log;
      return null; } },
    PRODUCTS: PRODUCTS,
    findProduct: function(id){ return PRODUCTS.find(function(p){ return p.id === id; }); },
    orders: chuumon,
    rtParsed: opt.rtParsed === null ? null : (opt.rtParsed || denpyou()),
    GAS_URL: 'https://gas.test/exec',
    docVretsu: opt.docVretsu || {},
    docGyou: opt.docGyou || { 'K-68': { '行': 68, '状態': '🔵 発送してください' } },
    docVretsuYomu: async function(){ ashiato.push('docVretsuYomu'); },
    renderList: function(){},
    registerOrder: function(){ ashiato.push('registerOrder'); },
    syncOrdersToGAS: function(list){ sync.push(list.map(function(o){ return o.id; }).join(',')); },
    rtBuildNotePdfB64: async function(){ if (opt.pdfNg) throw new Error('PDF部品の読み込みがまだです'); return 'NOUHIN-B64'; },
    rtDocNameSuggest: function(){ return 'サンクチュアリコート日光_380912'; },
    rtDocBaseName: '',
    rtSlipPdfB64: 'DENPYOU-B64',
    fetch: async function(url, init){
      const _b = JSON.parse(init.body);
      if (_b.action === 'oosShoruiHaittaLine') { shirase.push(_b); const _sh = opt.shiraseHenji || { status: 'ok', to: 'OOS出荷依頼グループ（倉庫）' }; return { json: async function(){ return _sh; } }; }
      nimotsu.push(_b);
      if (opt.matsu) await new Promise(function(r){ setTimeout(r, 5); });
      const r = henji.length ? henji.shift() : { status: 'ok', hareta: true, vretsu: [], order: { yukaKey: 'K-68', extraDocUrl: 'https://drive.test/d' } };
      if (r === 'NET') throw new Error('Failed to fetch');
      return { json: async function(){ if (r === 'HTML') throw new Error('Unexpected token <'); return r; } };
    }
  });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(LIVE, 'oos-zei.js'), 'utf8'), ctx);
  ['RT_DOC_NOUHIN', 'RT_DOC_DENPYOU', '_rtIkkiNimotsu', 'RT_IKKI_MATTE',
   'RT_ATO_KIJI', '_rtAtoYonda', '_rtAtoErabi', '_rtAtoSoryoAwaseru', '_rtAtoChu',
   '_rtAtoShirase', 'RT_ATO_SHIRASE_SAKI']   /* ★2026-12-14 書類が入りましたのお知らせ */
    .forEach(function(n){ vm.runInContext(H.cutVar(SRC, n), ctx); });
  ['rtDocHareteru', 'rtIkkiLog','rtIkkiWaku','rtIkkiEgaku','rtIkkiClear','rtIkkiSay','rtIkkiIma','rtIkkiNijuu',
   'rtIkkiOkuru_','rtIkkiShorui_','rtIkkiOkuriNaoshiBtn_','rtIkkiKekkaDasu_','rtIkkiOkuriNaoshi',
   'rtAtoKazu_','rtAtoShohin_','rtAtoShohinOnaji_','rtAtoShohinMoji_','rtAtoNamae_','rtAtoHi_','rtAtoSoryoMae_',
   'rtAtoSoryoAto_','rtAtoSoryoMoji_','rtAtoKouho_','rtAtoHikaku_','rtAtoErabu','rtAtoSoryoChk','rtAtoEgaku_',
   'rtAtoYomu_','rtAtoShirushi_','rtAtoHaru',
   /* ★2026-12-14 書類が入りましたのお知らせ（承認済みモック）の部品も本物を入れます */
   'rtAtoGyou_','rtAtoAoKa_','rtAtoAtena_','rtAtoShiraseBun_','rtAtoShiraseJunbi_','rtAtoShiraseChk','rtAtoShiraseOkuru_','rtAtoShiraseKekka_']
    .forEach(function(n){ vm.runInContext(H.cut(SRC, n), ctx); });
  try{ vm.runInContext(H.cut(SRC, 'rtDocNameIma_'), ctx); }catch(_e){}
  vm.runInContext('var rtIkkiChu = false; var _rtIkkiKekka = ""; var _rtIkkiIma = "";', ctx);
  const R = function(code){ return vm.runInContext(code, ctx); };
  return { ctx, R, panel, log, nimotsu, sync, ashiato, chuumon, shirase,
           kouho: function(){ return R('rtAtoKouho_()').map(function(o){ return o.id; }); },
           hikaku: function(id){ return R('rtAtoHikaku_(orders.filter(function(x){return x.id===' + JSON.stringify(id) + '})[0])'); },
           egaku: function(){ R('rtAtoEgaku_()'); return panel.innerHTML; },
           haru: function(){ return R('rtAtoHaru()'); },
           logText: function(){ return log.mademita.join('\n'); } };
}

(async function(){
  /* ════════ 一　候補の出し方（③ 同じ施設・まだ書類が貼られていない） ════════ */
  {
    const s = sunaba({ chuumon: [
      chuumon1(),
      chuumon1({ id: 'cx', status: 'cancelled' }),
      chuumon1({ id: 'dx', status: 'deleted' }),
      chuumon1({ id: 'nk', yukaKey: '' }),
      chuumon1({ id: 'rt', note: '倉庫へ ／ RT伝票取込 ／ 伝票番号 377001' }),
      chuumon1({ id: 'ex', extraDocUrl: 'https://drive.test/x' }),
      chuumon1({ id: 'vx', yukaKey: 'K-70' }),
      chuumon1({ id: 'ta', companyName: 'サンクチュアリコート高山', client: 'サンクチュアリコート高山' }),
      chuumon1({ id: 'zen', companyName: 'サンクチュアリコート　日光', client: '' }),
      chuumon1({ id: 'cl', companyName: '', client: 'サンクチュアリコート日光' })
    ], docVretsu: { 'K-70': [{ '文字': '📄 発注伝票（ひらく）', 'リンク': 'https://drive.test/v' }] } });
    const k = s.kouho();
    ok('一①同じ施設・発注書に行あり・書類なしの注文は候補に出る', k.indexOf('o1') >= 0, JSON.stringify(k));
    ok('一②キャンセルした注文は出ない', k.indexOf('cx') < 0);
    ok('一③発注から消した注文は出ない', k.indexOf('dx') < 0);
    ok('一④発注書にまだ行が無い（ふだ無し）注文は出ない', k.indexOf('nk') < 0);
    ok('一⑤RT伝票取込で作った注文（もう伝票がある）は出ない', k.indexOf('rt') < 0);
    ok('一⑥もう発注伝票のリンクを持つ注文は出ない', k.indexOf('ex') < 0);
    ok('一⑦発注書のV列にもう発注伝票がある注文は出ない', k.indexOf('vx') < 0);
    ok('一⑧別の施設の注文は出ない', k.indexOf('ta') < 0);
    ok('一⑨空白のちがい（全角スペース）は同じ施設として出る', k.indexOf('zen') >= 0);
    ok('一⑩施設名が client にだけ入っている注文も出る', k.indexOf('cl') >= 0);
  }
  {
    const s = sunaba({ chuumon: [chuumon1(), chuumon1({ id: 'mae', note: 'RT伝票取込 ／ 伝票番号 380912', yukaKey: 'K-1' })] });
    ok('一⑪同じ伝票がもう登録済みなら、枠は出ない（今までの「貼り直す」の道へ）', s.kouho().length === 0);
    ok('一⑪枠の中身も空', s.egaku() === '');
  }
  {
    const s = sunaba({ rtParsed: null });
    ok('一⑫伝票を読み込んでいないときは候補なし', s.kouho().length === 0);
    const s2 = sunaba({ rtParsed: denpyou({ recipientName: '' }) });
    ok('一⑬お届け先の名前が読めない伝票では候補なし（何でも出してしまわない）', s2.kouho().length === 0);
  }

  /* ════════ 二　くらべ方 ════════ */
  {
    const s = sunaba();
    let h = s.hikaku('o1');
    ok('二①7箱×10本 と 70本 は同じ数', h.shohinOnaji === true, JSON.stringify(h));
    ok('二②お届け日 2026-12-12 と 12/12 は同じ', h.hiMae === '12/12' && h.hiAto === '12/12');
    ok('二③送料 まだ（null）と 3,600円 はちがう', h.soryoChigau === true && h.soryoMae === null && h.soryoAto === 3600);
    ok('二④商品名で見せる（モックの「your story 250ml×2本セット ×70」）', h.shohinMae === 'your story 250ml×2本セット ×70' && h.shohinAto === h.shohinMae);
  }
  {
    const s = sunaba({ chuumon: [chuumon1({ shippingFee: 3960 })] });
    ok('二⑤受注Ａの送料は税込（3,960円）→ 税抜3,600円で伝票と同じ', s.hikaku('o1').soryoChigau === false);
    const s2 = sunaba({ chuumon: [chuumon1({ shippingFee: 'betto' })] });
    ok('二⑥「別途」と 3,600円 はちがう', s2.hikaku('o1').soryoChigau === true);
    const s3 = sunaba({ chuumon: [chuumon1()], rtParsed: denpyou({ shipFee: '' }) });
    ok('二⑦どちらも送料なし は同じ', s3.hikaku('o1').soryoChigau === false);
  }
  {
    const s = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 60, boxes: 0 }] }) });
    ok('二⑧数がちがう（70と60）は、ちがう', s.hikaku('o1').shohinOnaji === false);
    const s2 = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 70 }, { productId: 'YS100', bottles: 6 }] }) });
    ok('二⑨伝票に商品が1つ多いのは、ちがう', s2.hikaku('o1').shohinOnaji === false);
    const s3 = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS100', bottles: 70 }] }) });
    ok('二⑩商品がちがうのは、ちがう', s3.hikaku('o1').shohinOnaji === false);
    const s4 = sunaba({ chuumon: [chuumon1({ lines: [] })], rtParsed: denpyou({ lines: [] }) });
    ok('二⑪どちらも商品なし は「同じ」にしない（空どうしで貼らない）', s4.hikaku('o1').shohinOnaji === false);
    const s5 = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 70 }, { productId: '', bottles: 12, boxes: 0 }] }) });
    ok('二⑫伝票に「商品が選ばれていない行」（数あり）があれば、同じにしない', s5.hikaku('o1').shohinOnaji === false);
    const s6 = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 70 }, { productId: '', bottles: 0, boxes: 0 }] }) });
    ok('二⑬数が0の空の行は気にしない', s6.hikaku('o1').shohinOnaji === true);
  }

  /* ════════ 三　画面（モックの文言・☑・押せない） ════════ */
  {
    const s = sunaba();
    const h = s.egaku();
    ['📌 この伝票は、先に入れた注文に貼れます',
     '同じ施設で、まだ書類が貼られていないRTの注文です。貼る注文を選んでください。',
     '先に入れた注文', 'いま読み込んだ伝票', '商品・数', 'お届け日', '送料（税抜）', '0円（まだ）', '3,600円',
     '送料を伝票に合わせる（0円 → 3,600円）', '受注Ａの売上と、作る納品書が、伝票と同じ金額になります',
     '📄 この注文に、書類2つを貼る（登録はしません）',
     '・発注伝票のPDFと、作った納品書を、発注書のその行（V列）に貼ります',
     '新しい注文は作りません。在庫も、RTの残高も二重には動きません',
     '・商品や数がちがうときは貼れません（そのときは受注Ａで注文を直してから、もう一度）',
     'どれにも当てはまらない（新しい注文）ときは、今までどおり：',
     'RT-20261207-4410', 'サンクチュアリコート日光 鉄板焼レストラン商品部門',
     '登録 12/7 ／ お届け 12/12 ／ your story 250ml×2本セット ×70 ／ 発注書 68行目（🔵 発送してください）']
      .forEach(function(t){ ok('三①モックの文言がそのまま出る：' + t, h.indexOf(t) >= 0); });
    ok('三②☑は最初から入っている（決めごと①）', /id="rt-ato-soryo" checked/.test(h));
    ok('三③ちがうところはオレンジ', h.indexOf('background:#fff4e5') >= 0);
    ok('三④商品が同じならボタンは押せる', /<button id="rt-ato-btn" onclick/.test(h));
    ok('三⑤モックにない言葉を足していない（「下の［✅」など）', h.indexOf('下の［') < 0);
  }
  {
    const s = sunaba({ chuumon: [chuumon1({ shippingFee: 3960 })] });
    const h = s.egaku();
    ok('三⑥送料が同じなら☑は出さない', h.indexOf('rt-ato-soryo') < 0);
    ok('三⑥送料が同じならオレンジも出ない', h.indexOf('background:#fff4e5') < 0);
  }
  {
    const s = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 60 }] }) });
    const h = s.egaku();
    ok('三⑦商品や数がちがうとボタンは押せない（決めごと②）', /<button id="rt-ato-btn" disabled/.test(h));
  }
  {
    const s = sunaba({ chuumon: [chuumon1(), chuumon1({ id: 'o2', num: 'RT-20261203-7437', yukaKey: 'K-66', createdAt: '2026-12-03', leadDate: '2026-12-10',
      lines: [{ productId: 'YS100', bottles: 10, boxes: 0 }] })],
      docGyou: { 'K-68': { '行': 68, '状態': '🔵 発送してください' }, 'K-66': { '行': 66, '状態': '🔴 発送しないでください' } } });
    let h = s.egaku();
    ok('三⑧候補が2つなら2つ並ぶ', (h.match(/name="rt-ato-c"/g) || []).length === 2);
    ok('三⑧2つ目の行（66行目・🔴）も出る', h.indexOf('発注書 66行目（🔴 発送しないでください）') >= 0);
    s.R("rtAtoErabu('o2')");
    h = s.panel.innerHTML;
    ok('三⑨選びなおすと、くらべる相手が変わる（数がちがう→押せない）', /<button id="rt-ato-btn" disabled/.test(h));
  }
  {
    const s = sunaba({ noPanel: true });
    let threw = false; try{ s.egaku(); }catch(e){ threw = true; }
    ok('三⑩枠の場所が無い画面でも止まらない', !threw);
  }
  {
    const s = sunaba();
    await s.R('rtAtoYomu_()'); await s.R('rtAtoYomu_()');
    ok('三⑪発注書の様子は、同じ伝票では1回だけ読みに行く', s.ashiato.filter(function(x){ return x === 'docVretsuYomu'; }).length === 1);
  }

  /* ════════ 四　貼る（いちばん大事な道） ════════ */
  {
    const s = sunaba();
    s.egaku();
    await s.haru();
    const o = s.chuumon[0];
    const n = s.nimotsu[0] || {};
    ok('四①GASへは1回だけ送る', s.nimotsu.length === 1, String(s.nimotsu.length));
    ok('四②荷物は rtIkki の docsOnly（登録の道ではない）', n.action === 'rtIkki' && n.payload && n.payload.mode === 'docsOnly');
    ok('四③どの注文に貼るか（id・ふだ）を送る', n.payload && n.payload.order.id === 'o1' && n.payload.order.yukaKey === 'K-68');
    ok('四④伝票番号を送る', n.payload && n.payload.slipNo === '380912');
    ok('四⑤書類は2つ（納品書・発注伝票）', n.payload && n.payload.docs.length === 2
       && n.payload.docs[0].shu === 'nouhin' && n.payload.docs[1].shu === 'denpyou');
    ok('四⑥新しい注文は作らない（registerOrderを呼ばない・数は同じ）', s.ashiato.indexOf('registerOrder') < 0 && s.chuumon.length === 1);
    ok('四⑦備考に「RT伝票取込（あとから貼付） ／ 伝票番号 380912」の印', o.note === 'RT伝票取込（あとから貼付） ／ 伝票番号 380912', o.note);
    ok('四⑧☑のとき送料は伝票に合わせる（税抜3,600→税込3,960で持つ）', o.shippingFee === 3960, String(o.shippingFee));
    ok('四⑨受注Ａに1回保存する', s.sync.length === 1 && s.sync[0] === 'o1', JSON.stringify(s.sync));
    ok('四⑩発注伝票のリンクが注文に入る', o.extraDocUrl === 'https://drive.test/d');
    ok('四⑪同じ伝票をもう一度読み込むと「登録済み」になる（二重登録しない）', !!s.R("rtIkkiNijuu('380912')"));
    ok('四⑫貼ったあとは、枠から消える', s.panel.innerHTML === '');
    /* ★2026-12-14 承認済みモック mock_RT取込_書類が入りましたのお知らせ：この注文は🔵（68行目）なので、結果はモックの文言で出ます。
       　🔴の注文では今までの「今度は2つとも貼れました」のまま（tests/test_rt_shorui_shirase.js で見ています） */
    ok('四⑬「貼れました」と出る（🔵の注文：承認済みモック 2026-12-14 の文言）', s.logText().indexOf('✅ 書類2つを貼りました（発注書を読み直して確かめました）。') >= 0);
    ok('四⑭「送料を伝票に合わせました」と出る', s.logText().indexOf('送料を伝票に合わせました（3,600円・税抜）') >= 0);
  }
  {
    const s = sunaba({ chuumon: [chuumon1({ note: '倉庫へ：午前着' })] });
    s.egaku(); s.R('rtAtoSoryoChk(false)');
    await s.haru();
    const o = s.chuumon[0];
    ok('四⑮☑を外したら送料は変えない', o.shippingFee === null);
    ok('四⑯前からの備考は消さずに後ろへ足す', o.note === '倉庫へ：午前着 ／ RT伝票取込（あとから貼付） ／ 伝票番号 380912', o.note);
    ok('四⑰「送料を合わせました」は出ない', s.logText().indexOf('送料を伝票に合わせました') < 0);
  }

  /* ════════ 五　失敗の道・今までの道 ════════ */
  {
    const s = sunaba({ rtParsed: denpyou({ lines: [{ productId: 'YS250', bottles: 60 }] }) });
    s.egaku();
    await s.haru();
    ok('五①商品や数がちがえば、ボタンを無理に呼んでも送らない', s.nimotsu.length === 0);
    ok('五①止めた理由を出す', s.logText().indexOf('商品や数がちがいます') >= 0);
    ok('五①注文はそのまま', s.chuumon[0].note === '' && s.chuumon[0].shippingFee === null);
  }
  {
    const s = sunaba({ henji: [{ status: 'error', message: 'この注文の行が見つかりません' }] });
    s.egaku();
    await s.haru();
    const o = s.chuumon[0];
    ok('五②GASが断ったら印は付けない', o.note === '');
    ok('五②送料も変えない', o.shippingFee === null);
    ok('五②保存もしない', s.sync.length === 0);
    ok('五②理由を出す', s.logText().indexOf('この注文の行が見つかりません') >= 0);
    ok('五②枠に残る（もう一度えらべる）', s.panel.innerHTML.indexOf('📌 この伝票は') >= 0);
    ok('五②押せる状態に戻る', /<button id="rt-ato-btn" onclick/.test(s.panel.innerHTML));
  }
  {
    const s = sunaba({ henji: ['HTML'] });
    s.egaku();
    await s.haru();
    const o = s.chuumon[0];
    ok('五③返事が読めないときも印を付ける（次に読み込んだら二重登録にならない）', /伝票番号 380912/.test(o.note));
    ok('五③［同じ内容をもう一度送る］が出る', s.logText().indexOf('同じ内容をもう一度送る') >= 0);
    ok('五③注文のカードにも「まだ分かりません」が残る', /まだ分かりません/.test(o.nouhinDocNg || ''));
    await s.R('rtIkkiOkuriNaoshi()');
    ok('五④もう一度送ると、同じ荷物（1文字も変えない）', s.nimotsu.length === 2 && JSON.stringify(s.nimotsu[0]) === JSON.stringify(s.nimotsu[1]));
    ok('五④届いたら、印は1つだけ（二重に足さない）', (o.note.match(/伝票番号 380912/g) || []).length === 1, o.note);
    ok('五④送料は伝票どおり', o.shippingFee === 3960);
    ok('五④カードの赤い文字が消える', !o.nouhinDocNg);
  }
  {
    const s = sunaba({ henji: ['NET'] });
    s.egaku();
    await s.haru();
    ok('五⑤通信が切れても止まらず、印を付けてもう一度送れる', /伝票番号 380912/.test(s.chuumon[0].note) && s.logText().indexOf('同じ内容をもう一度送る') >= 0);
  }
  {
    const s = sunaba({ pdfNg: true });
    s.egaku();
    await s.haru();
    ok('五⑥納品書のPDFが作れなければ送らない', s.nimotsu.length === 0);
    ok('五⑥印も送料も変えない', s.chuumon[0].note === '' && s.chuumon[0].shippingFee === null);
    ok('五⑥理由を出す', s.logText().indexOf('納品書のPDFを作れませんでした') >= 0);
    ok('五⑥押せる状態に戻る', /<button id="rt-ato-btn" onclick/.test(s.panel.innerHTML));
  }
  {
    const s = sunaba({ matsu: true });
    s.egaku();
    await Promise.all([s.haru(), s.haru()]);
    ok('五⑦二度押ししても1回しか送らない', s.nimotsu.length === 1, String(s.nimotsu.length));
  }
  {
    const s = sunaba();
    s.R('rtIkkiChu = true');
    s.egaku();
    await s.haru();
    ok('五⑧登録ボタンの処理中は貼らない（ぶつからない）', s.nimotsu.length === 0);
  }
  {
    const s = sunaba({ henji: [{ status: 'ok', hareta: false, order: { yukaKey: 'K-68', nouhinDocNg: '📄 発注伝票が貼れていません' }, vretsu: [] }] });
    s.egaku();
    await s.haru();
    ok('五⑨片方しか貼れなかったら、赤で出して［もう一度送る］', s.logText().indexOf('発注伝票が貼れていません') >= 0 && s.logText().indexOf('同じ内容をもう一度送る') >= 0);
    ok('五⑨印は付ける（次に読み込むと「貼り直す」の道に行ける）', !!s.R("rtIkkiNijuu('380912')"));
  }

  /* ── 作りの見張り（今までの道を壊していないか） ── */
  {
    const ren = H.cut(SRC, 'renderRtPreview');
    const a = ren.indexOf('<div id="rt-ato-panel"></div>'), b = ren.indexOf('<div id="rt-actions-slot"');
    ok('六①枠は、登録ボタン（rt-actions-slot）のすぐ上', a >= 0 && b > a && ren.slice(a, b).indexOf('<div') === ren.slice(a, b).lastIndexOf('<div'));
    ok('六②描いたあとに枠を描き、発注書を読みに行く', ren.indexOf('rtAtoEgaku_(); rtAtoYomu_();') > ren.indexOf('rtActionsPutBack();'));
    const dv = H.cut(SRC, 'docVretsuYomu');
    ok('六③発注書の行番号・状態は同じ1回の返事から作る（docGyou）', dv.indexOf("gyou[key] = { 行: x['行'], 状態: String(x['A列_状態'] || '') }") >= 0 && dv.indexOf('docGyou = gyou;') >= 0);
    ok('六③V列の読み方（docVretsu）はそのまま', dv.indexOf("if(key) map[key] = x['V列の書類'] || [];") >= 0 && dv.indexOf('docVretsu = map;') >= 0);
    const on = H.cut(SRC, 'rtIkkiOkuriNaoshi');
    ok('六④［同じ内容をもう一度送る］は今までの1行のあとに印を足しただけ',
       on.indexOf("if(res && res.status === 'ok' && !n.docsOnly && typeof orders !== 'undefined' && orders.indexOf(o) < 0) orders.push(o);") >= 0
       && on.indexOf('if(n.ato && res && res.status === \'ok\' && typeof rtAtoShirushi_ === \'function\') rtAtoShirushi_(o, n.ato);') >= 0);
    const nj = H.cut(SRC, 'rtIkkiNijuu');
    ok('六⑤二重登録の見張り（rtIkkiNijuu）は「RT伝票取込」と「伝票番号」で見る（あとから貼付の印で見つかる）',
       nj.indexOf('/RT伝票取込/') >= 0 && nj.indexOf("'伝票番号 ' + s") >= 0);
    let gas = null; try{ gas = H.readGas(); }catch(_e){}
    if (gas) {
      ok('六⑥GASの docsOnly は注文IDで探す（手で入れた注文にも貼れる）', /oosRtIkkiChuumon_/.test(gas) && /docsOnly/.test(gas));
    }
  }

  if (fail) {
    console.log('  ★ ' + title + ' PASS ' + pass + ' / FAIL ' + fail);
    fails.forEach(x => console.log(x));
    process.exitCode = 1;
  } else {
    console.log('  ✅ ' + title + ' PASS ' + pass + ' / FAIL 0');
  }
})();
