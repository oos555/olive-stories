/* ══════════════════════════════════════════════════════════════════════
   🏭 RT伝票取込に「倉庫への連絡（任意）」欄（2026-12-07）
   承認済みモック mocks/mock_RT取込_倉庫への連絡_2026-12-07.html

   ★ゆかちゃんの依頼
     「アプリのRTデータ取り込みで、倉庫に伝える備考欄を入れていただくことはできるでしょうか？
     　倉庫用スプシのU列に入る部分です。現状、RT用発送の時に備考欄に入れたい場合、
     　RTデータ取り込み→受注登録画面に移動→再度入力し備考を記入となるので、
     　RTデータ取り込みのところで備考欄が書けるとありがたいです」
   ★ひろみさんの承認（2026-12-07）
     ① 欄の名前は「倉庫への連絡（任意）」 ② 置き場所は「お客様へのひとこと」のすぐ下
     ③ ECのときは、自動の文の【後ろ】に続ける
   ══════════════════════════════════════════════════════════════════════ */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const H = require('./harness');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const title = '🏭 RT伝票取込の「倉庫への連絡」欄（承認済みモック・2026-12-07）';
let pass = 0, fail = 0; const fails = [];
function ok(n, c, why){ if(c){ pass++; } else { fail++; fails.push(n + (why ? ' ' + why : '')); } }

/* ── ① 画面：欄がある・名前・置き場所・文言（モックと一字一句） ── */
const render = H.cut(SRC, 'renderRtPreview');
ok('①欄の名前は「倉庫への連絡」＋（任意）', render.indexOf('>倉庫への連絡 <span style="font-size:13px;color:#2b2a26">（任意）</span></label>') >= 0);
ok('①入れ物の id は rt-souko-msg', render.indexOf('id="rt-souko-msg"') >= 0);
ok('①打った言葉を rtParsed.soukoMsg に持つ', render.indexOf('oninput="rtParsed.soukoMsg=this.value"') >= 0);
ok('①例の文言がモックどおり', render.indexOf('placeholder="例：その他同梱物の指定など"') >= 0);
ok('①説明の文言がモックどおり（納品書には載りません）', render.indexOf('倉庫さんだけが見る欄です。納品書には載りません。') >= 0);
ok('①説明の文言がモックどおり（U列）', render.indexOf('書いた言葉は、発注書（倉庫用スプシ）の<b>U列（備考）</b>に入ります。') >= 0);
const iOkyaku = render.indexOf('rt-okyaku-kazu');
const iSouko  = render.indexOf('id="rt-souko-msg"');
const iSlot   = render.indexOf('rt-actions-slot');
ok('①置き場所：お客様へのひとことのすぐ下・納品書ボタンより上', iOkyaku > 0 && iSouko > iOkyaku && iSlot > iSouko);

/* ── ② 本物の applyRtToOrderForm を動かして、カードの「倉庫への連絡」に入る中身を見る ── */
function ugokasu(p){
  const vals = {};
  const card = { id:'rc1', querySelector(){ return null; } };
  const stub = { value:'', style:{}, dataset:{}, scrollIntoView(){} };
  const { ctx } = H.makeSandbox({
    document: {
      getElementById(){ return Object.assign({}, stub); },
      querySelectorAll(){ return [card]; }
    },
    addRecipient(){}, rtSetVal(c, k, v){ vals[k] = v; },
    EC_WAREHOUSE: { companyName:'通販倉庫', zip:'000-0000', addr:'京都', tel:'000' },
    rtImportGamenTojiru_(){}, showPanel(){}, showSyncStatus(){},
    rtExtraDocUrl: '', rtExtraDocName: ''
  });
  ctx.rtParsed = p;
  vm.runInContext('var rtParsed = this.rtParsed;', ctx);
  vm.runInContext(H.cut(SRC, 'applyRtToOrderForm'), ctx);
  vm.runInContext('applyRtToOrderForm(true)', ctx);
  return vals.note;
}
const kihon = { slipNo:'123456', deliveryDate:'2026/12/10', dept:'イタリアン', recipientName:'施設', lines:[{productId:'x', bottles:1}] };

let n1 = ugokasu(Object.assign({}, kihon, { soukoMsg:'賞味期限の新しいものからお願いします' }));
ok('②書いた言葉が、倉庫への連絡に入る', /賞味期限の新しいものからお願いします/.test(n1), '（出た答え：' + n1 + '）');
ok('②先頭は今までどおり「RT伝票取込」（見張りの目印）', /^RT伝票取込/.test(n1), '（出た答え：' + n1 + '）');
ok('②自動の文の後ろに続く', n1.indexOf('納品先 イタリアン') < n1.indexOf('賞味期限の新しい'), '（出た答え：' + n1 + '）');

let n2 = ugokasu(Object.assign({}, kihon));
ok('③書かなければ、今までと1文字も変わらない',
   n2 === 'RT伝票取込 ／ 伝票番号 123456 ／ 納品予定日 2026/12/10 ／ 納品先 イタリアン', '（出た答え：' + n2 + '）');
let n2b = ugokasu(Object.assign({}, kihon, { soukoMsg:'   ' }));
ok('③空白だけなら、何も足さない', n2b === n2, '（出た答え：' + n2b + '）');

let n3 = ugokasu(Object.assign({}, kihon, { ecShip:true, soukoMsg:'2個口でお願いします' }));
ok('④ECのとき：自動の文（EC注文…）の後ろに続く',
   /EC注文（リゾートトラスト通販倉庫あて） ／ 2個口でお願いします$/.test(n3), '（出た答え：' + n3 + '）');
let n4 = ugokasu(Object.assign({}, kihon, { ecShip:true }));
ok('④ECで書かなければ、今までどおり',
   /EC注文（リゾートトラスト通販倉庫あて）$/.test(n4), '（出た答え：' + n4 + '）');

/* ── ⑤ 発注書へ送るとき：伝票番号・納品予定日は備考から外れ、書いた言葉は残る（2026-09-13の決まり） ── */
{
  const strip = function(s){
    return s.replace(/\s*[／\/]?\s*伝票番号\s*[0-9A-Za-z\-]+/g, '')
            .replace(/\s*[／\/]?\s*納品予定日\s*[0-9]{4}[\/\-.][0-9]{1,2}[\/\-.][0-9]{1,2}/g, '')
            .replace(/^\s*[／\/]\s*/, '').replace(/\s*[／\/]\s*$/, '').trim();
  };
  ok('⑤発注書のU列に、書いた言葉が残る', /賞味期限の新しいものからお願いします/.test(strip(n1)), '（出た答え：' + strip(n1) + '）');
  ok('⑤外す決まり（伝票番号・納品予定日）は本物のコードにそのままある',
     SRC.indexOf(".replace(/\\s*[／\\/]?\\s*伝票番号\\s*[0-9A-Za-z\\-]+/g, '')") >= 0);
}

console.log((fail ? '  ★ ' : '  ✅ ') + title + 'PASS ' + pass + ' / FAIL ' + fail);
fails.forEach(function(f){ console.log('        ✗ ' + f); });
if(fail) process.exitCode = 1;
