/* 営業のお隣の部屋から、アトリエのほかの部屋へ飛べるか（承認済みモック 2026-12-22） */
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'..');let p=0,f=0;
const ok=(n,c)=>{c?p++:f++;console.log((c?'  ✅ ':'  ★ ')+n);};
const navOf=s=>{const m=s.match(/<nav class="oos-nav">([\s\S]*?)<\/nav>/);return m?[...m[1].matchAll(/<a([^>]*)>([^<]*)<\/a>/g)].map(x=>({na:x[2],href:(x[1].match(/href="([^"]*)"/)||[])[1],cur:/current/.test(x[1])})):[];};
const mock=navOf(fs.readFileSync(path.join(R,'mocks/mock_営業のお隣_移動ボタン_2026-12-22.html'),'utf8'));
const ver=JSON.parse(fs.readFileSync(path.join(R,'version.json'),'utf8')).pages;
for(const n of ['index.html','sample.html','yaritori.html']){
  const s=fs.readFileSync(path.join(R,'eigyo',n),'utf8'),a=navOf(s);
  ok(n+'：ボタンの名前と順番がモックと同じ',mock.length===4&&JSON.stringify(a.map(x=>[x.na,x.cur]))===JSON.stringify(mock.map(x=>[x.na,x.cur])));
  ok(n+'：行き先のファイルが全部ある',a.length===4&&a.every(x=>x.href&&fs.existsSync(path.join(R,'eigyo',x.href))));
  ok(n+'：版が version.json と同じ',s.includes('content="'+ver['eigyo/'+n]+'"'));
}
console.log(`PASS ${p} / FAIL ${f}`);process.exit(f?1:0);
