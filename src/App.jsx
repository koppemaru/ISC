import React, { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, ComposedChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, LabelList, CartesianGrid } from "recharts";

// --- Minimal localStorage helpers ---
const load = (k, d) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; }
};
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// --- Seed question bank (extendable via DOCX importer) ---
const SEED_QUESTIONS = [
  { id: "ch1-q1", chapter: 1, type: "mcq", prompt: "Point 1（第1章）として正しいものは？", options: ["直感で議論する", "定量的に議論する", "常に平均のみを見る", "結論から見ない"], answer: 1, explain: "第1章のキーメッセージ：データを集めて分析し、数字で説得力をつける。Point1は『定量的に議論する』。" },
  { id: "ch1-q2", chapter: 1, type: "mcq", prompt: "『解像度を上げる』ために必要な視点の組み合わせはどれ？", options: ["広さと深さ", "速度とコスト", "売上と利益", "顧客と競合"], answer: 0, explain: "問題の本質に近づくには広さと深さの両アプローチが必要。" },
  { id: "ch2-q1", chapter: 2, type: "mcq", prompt: "企業がお金をどのように使ったかを示す計算書は？", options: ["損益計算書", "貸借対照表", "キャッシュフロー計算書", "製造原価報告書"], answer: 2, explain: "CF計算書は営業・投資・財務の3区分でキャッシュの流れを示す。" },
  { id: "ch2-q2", chapter: 2, type: "short", prompt: "貸借対照表の基本恒等式（日本語 or 記号）を書いてください。", keywords: ["資産", "負債", "純資産", "=", "足し"], explain: "資産＝負債＋純資産（A = L + E）。語順の違いはOK。" },
  { id: "ch3-q1", chapter: 3, type: "mcq", prompt: "定性分析のフレームワークとして挙げられているものはどれ？", options: ["5F・SWOT・VRIO", "DCF・NPV・IRR", "PDCA・OODA・DMAIC", "BPR・BPO・RPA"], answer: 0, explain: "第3章で具体例とともに紹介されるのは5F・SWOT・VRIO。" },
  { id: "ch3-q2", chapter: 3, type: "mcq", prompt: "価値創造の3つのエレメントは？", options: ["顧客・競争・変化", "品質・コスト・納期", "人・物・金", "規模・範囲・学習"], answer: 0, explain: "顧客（真のニーズ）・競争（ブルーオーシャン/ケイパビリティ）・変化（技術/生活/社会）が鍵。" },
  { id: "ch4-q1", chapter: 4, type: "mcq", prompt: "デザイン思考のプロセスの並びとして最も近いものは？", options: ["Empathize→Define→Ideate→Prototyping→Test", "Define→Empathize→Test→Prototyping→Ideate", "Plan→Do→Check→Act→Scale", "Measure→Build→Learn→Pitch→Ship"], answer: 0, explain: "d.school準拠の5段階。" },
  { id: "ch5-q1", chapter: 5, type: "short", prompt: "最終課題テーマを10〜30字で要約してください（キーワード：イオン / Amazon）。", keywords: ["イオン", "Amazon", "超える", "新事業", "提案"], explain: "例：『イオンがAmazonを超えるための新事業提案』" },
  { id: "ch7-q1", chapter: 7, type: "mcq", prompt: "付録で扱う『財務・会計』トピックに含まれるものは？", options: ["デュポンシステム", "TOC制約理論", "ベースレート誤謬", "TCP/IP"], answer: 0, explain: "デュポンシステム・損益分岐・現在価値などが挙がる。" },
];

const CHAPTERS = [
  { id: 1, title: "第1章 講座の歩き方", goals: ["定量・多角・解像度の3ポイントを説明できる"] },
  { id: 2, title: "第2章 財務諸表の読み方", goals: ["PL/BS/CFの役割を区別し、基本指標を計算できる"] },
  { id: 3, title: "第3章 定性分析と価値創造", goals: ["5F・SWOT・VRIOと価値の3要素を説明できる"] },
  { id: 4, title: "第4章 デザイン思考", goals: ["d.schoolの5ステップを事例に適用できる"] },
  { id: 5, title: "第5章 最終発表", goals: ["与件を読み解き、説得的に構成できる"] },
  { id: 7, title: "第7章 付録：戦略実践のための知識", goals: ["ROE分解・損益分岐点・PVを使って評価できる"] },
];

// --- Spaced repetition progress ---
const initProgress = (questions) => Object.fromEntries(questions.map(q => [q.id, { correctStreak: 0, dueAtISO: new Date(0).toISOString() }]));
function nextDueISO(streak) {
  const days = streak <= 0 ? 1 : streak === 1 ? 3 : streak === 2 ? 7 : 14; // 0→1d, 1→3d, 2→7d, 3+→14d
  const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString();
}

// --- Header ---
function Header({progress, total, onReset, onSwitch, mode}) {
  const mastered = Object.values(progress).filter(p => p.correctStreak >= 3).length;
  return (
    <div className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
        <h1 className="text-xl font-semibold">国際戦略講座 復習アプリ（MVP+）</h1>
        <span className="text-sm text-gray-600">習熟: <b>{mastered}</b> / {total}</span>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={()=>onSwitch("quiz")} className={`px-3 py-1.5 rounded-xl border ${mode==='quiz'?'bg-black text-white':''}`}>クイズ</button>
          <button onClick={()=>onSwitch("practice")} className={`px-3 py-1.5 rounded-xl border ${mode==='practice'?'bg-black text-white':''}`}>実技</button>
          <button onClick={onReset} className="px-3 py-1.5 rounded-xl border">進捗リセット</button>
        </div>
      </div>
    </div>
  );
}

function ChapterCard({ ch, dueCount, onStart }){
  return (
    <div className="p-5 rounded-2xl border shadow-sm bg-white flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-gray-500">Chapter {ch.id}</div>
          <div className="text-lg font-semibold">{ch.title}</div>
        </div>
        <button onClick={() => onStart(ch.id)} className="px-4 py-2 rounded-xl bg-black text-white hover:opacity-90">復習開始</button>
      </div>
      <ul className="list-disc list-inside text-sm text-gray-700">
        {ch.goals.map((g,i)=>(<li key={i}>{g}</li>))}
      </ul>
      <div className="text-xs text-gray-500">本日復習対象：{dueCount}問</div>
    </div>
  );
}

// --- Quiz Components ---
function MCQ({ q, onResult }){
  const [sel, setSel] = useState(null);
  const [done, setDone] = useState(false);
  return (
    <div>
      <div className="text-lg font-medium mb-3">{q.prompt}</div>
      <div className="grid gap-2">
        {q.options.map((op, i) => (
          <button key={i} disabled={done} onClick={() => setSel(i)} className={`text-left p-3 rounded-xl border ${sel===i? 'border-black' : ''} disabled:opacity-60`}>
            {String.fromCharCode(65+i)}. {op}
          </button>
        ))}
      </div>
      {!done ? (
        <div className="mt-4 flex gap-2">
          <button disabled={sel===null} onClick={() => { setDone(true); onResult(sel===q.answer); }} className="px-4 py-2 rounded-xl bg-black text-white disabled:opacity-40">解答</button>
        </div>
      ) : (
        <div className="mt-3">
          <div className={`text-sm font-semibold ${sel===q.answer? 'text-green-600':'text-red-600'}`}>{sel===q.answer? '正解！':'不正解'}</div>
          <div className="text-sm text-gray-700 mt-1">{q.explain}</div>
        </div>
      )}
    </div>
  );
}

function Short({ q, onResult }){
  const [ans, setAns] = useState("");
  const [graded, setGraded] = useState(null); // true | false
  function grade(){
    const s = ans.toLowerCase();
    const ok = (q.keywords||[]).every(k => s.includes(String(k).toLowerCase()));
    setGraded(ok); onResult(ok);
  }
  return (
    <div>
      <div className="text-lg font-medium mb-3">{q.prompt}</div>
      <textarea value={ans} onChange={e=>setAns(e.target.value)} rows={4} className="w-full p-3 rounded-xl border" placeholder="ここに入力"/>
      <div className="mt-3 flex gap-2">
        <button onClick={grade} className="px-4 py-2 rounded-xl bg-black text-white">採点</button>
        {graded!==null && <span className={`self-center text-sm ${graded? 'text-green-600':'text-red-600'}`}>{graded? '合格（キーワード充足）':'不合格（キーワード不足）'}</span>}
      </div>
      <div className="text-sm text-gray-700 mt-2">{q.explain}</div>
    </div>
  );
}

function QuizView({ chapterId, questions, progress, setProgress, onExit }){
  const now = new Date();
  const due = useMemo(() => questions.filter(q => q.chapter===chapterId && new Date(progress[q.id]?.dueAtISO || 0) <= now), [chapterId, progress, questions]);
  const all = useMemo(() => questions.filter(q => q.chapter===chapterId), [chapterId, questions]);
  const [idx, setIdx] = useState(0);
  const q = due[idx];

  function update(qid, correct){
    const cur = progress[qid] || {correctStreak:0, dueAtISO: new Date(0).toISOString()};
    const nextStreak = correct ? Math.min(cur.correctStreak + 1, 4) : 0;
    const next = { correctStreak: nextStreak, dueAtISO: nextDueISO(nextStreak) };
    const np = { ...progress, [qid]: next };
    setProgress(np); save("progress", np);
  }

  if (!q) {
    return (
      <div className="p-6">
        <div className="text-lg font-semibold mb-1">今日の復習は完了です 🎉</div>
        <div className="text-sm text-gray-600 mb-4">この章の全{all.length}問に対して、期日到来の問題はありません。</div>
        <button onClick={onExit} className="px-4 py-2 rounded-xl border">戻る</button>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-2 text-sm text-gray-500">{idx+1} / {due.length}（本日分）</div>
      <div className="rounded-2xl border p-5 bg-white shadow-sm">
        {q.type === 'mcq' ? <MCQ q={q} onResult={(ok)=>{ update(q.id, ok); setIdx(i=>Math.min(i+1, due.length)); }} /> : <Short q={q} onResult={(ok)=>{ update(q.id, ok); }} />}
      </div>
      <div className="mt-4 flex gap-2">
        <button onClick={()=>setIdx(i=>Math.max(i-1,0))} className="px-4 py-2 rounded-xl border">前へ</button>
        <button onClick={()=>setIdx(i=>Math.min(i+1, due.length-1))} className="px-4 py-2 rounded-xl border">次へ</button>
        <button onClick={onExit} className="ml-auto px-4 py-2 rounded-xl bg-black text-white">章一覧へ</button>
      </div>
    </div>
  );
}

// --- DOCX importer (browser) ---
// Uses mammoth (browser build). If unavailable, falls back to plain text view.
let mammothRef = null;
async function ensureMammoth(){
  if (mammothRef) return mammothRef;
  try {
    const m = await import("mammoth/mammoth.browser.js");
    mammothRef = m; return m;
  } catch {
    try { const m2 = await import("mammoth"); mammothRef = m2; return m2; } catch { return null; }
  }
}

function parseChaptersFromText(text){
  const blocks = text.split(/\n\s*(?=第\s*\d+\s*章|第\d+章|Chapter\s*\d+)/g);
  const chapters = [];
  for (const b of blocks){
    const firstLine = (b.split(/\n/)[0]||"").trim();
    const m = firstLine.match(/第\s*(\d+)\s*章|第(\d+)章|Chapter\s*(\d+)/);
    if (m){
      const id = Number(m[1]||m[2]||m[3]);
      chapters.push({ id, text: b });
    }
  }
  return chapters;
}

function generateQuestionsFromChapter(ch){
  const lines = ch.text.split(/\n/).map(s=>s.trim()).filter(Boolean);
  const qs = [];
  const bullets = lines.filter(l=>/^[・\-•◆◇▶︎>]/.test(l)).slice(0,4);
  if (bullets.length>=2){
    const correct = bullets[0].replace(/^[・\-•◆◇▶︎>\s]*/,"");
    const distractors = bullets.slice(1).map(b=>b.replace(/^[・\-•◆◇▶︎>\s]*/,""));
    const options = [correct, ...distractors].slice(0,4);
    qs.push({ id: `auto-${ch.id}-mcq-1`, chapter: ch.id, type: "mcq", prompt: `${lines[0]?.slice(0,40)||"この章の要点"}：正しいものは？`, options, answer: 0, explain: `章${ch.id}の箇条書きから自動生成。`});
  }
  if (lines.some(l=>/貸借対照表|BS|バランスシート/.test(l))){
    qs.push({ id: `auto-${ch.id}-short-bs`, chapter: ch.id, type: "short", prompt: "貸借対照表の基本恒等式を記す（日本語/記号）。", keywords:["資産","負債","純資産","="] , explain:"資産＝負債＋純資産（A=L+E）。"});
  }
  if (lines.some(l=>/デュポン|ROE|総資産回転/.test(l))){
    qs.push({ id: `auto-${ch.id}-mcq-roe`, chapter: ch.id, type: "mcq", prompt: "ROEをデュポン分解した式として正しいものは？", options:["ROE=PM×AT×EM","ROE=GM×OI×FCF","ROE=ROA×WACC×FCF","ROE=EPS×PER×BPS"], answer:0, explain:"PM（純利益率）×AT（総資産回転率）×EM（財務レバレッジ）。"});
  }
  return qs;
}

function DocxImporter({ onAddQuestions }){
  const [status, setStatus] = useState("");
  async function handleFile(e){
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus("解析中…");
    const m = await ensureMammoth();
    try {
      let text = "";
      if (m){
        const arrayBuffer = await file.arrayBuffer();
        const result = await m.convertToHtml({ arrayBuffer });
        text = result.value.replace(/<\/?p>/g, "\n").replace(/<[^>]+>/g, "");
      } else {
        text = `Unable to parse DOCX in-browser. (${file.name})`;
      }
      const chs = parseChaptersFromText(text);
      const newQs = chs.flatMap(generateQuestionsFromChapter);
      onAddQuestions(newQs);
      setStatus(`取り込み完了：${newQs.length}問 追加`);
    } catch (err){
      console.error(err);
      setStatus("読み込みに失敗しました");
    }
  }
  return (
    <div className="p-5 rounded-2xl border bg-white shadow-sm">
      <div className="font-semibold mb-2">DOCX から問題を自動生成</div>
      <input type="file" accept=".docx" onChange={handleFile} className="block text-sm" />
      <div className="text-xs text-gray-500 mt-2">章見出し（例：第1章）や箇条書きからMCQ/短答を自動生成します。あとから編集可能です。</div>
      {status && <div className="text-sm mt-2">{status}</div>}
    </div>
  );
}

// --- Practice Mode (実技) ---
function numberOrZero(v){ const x = +v; return Number.isFinite(x)? x : 0; }

function PLEditor(){
  const [sales, setSales] = useState(1000);
  const [cogs, setCogs] = useState(600);
  const [sga, setSga] = useState(250);
  const [other, setOther] = useState(50);
  const gross = sales - cogs;
  const op = gross - sga - other;
  const data = [
    { name: "売上高", value: sales, cum: sales },
    { name: "売上原価", value: -cogs },
    { name: "売上総利益", value: gross },
    { name: "販管費", value: -sga },
    { name: "その他費用", value: -other },
    { name: "営業利益", value: op }
  ];
  let cum = 0; const wf = data.map((d, i) => {
    if (i===0){ cum = d.value; return { ...d, start: 0, end: cum, bar: d.value }; }
    if ([1,3,4].includes(i)) { const start = cum; const end = cum + d.value; cum = end; return { ...d, start, end, bar: d.value }; }
    return { ...d, start: 0, end: d.value, bar: d.value };
  });

  return (
    <div className="p-5 rounded-2xl border bg-white shadow-sm">
      <div className="font-semibold mb-3">P/L ウォーターフォール（費用はマイナス方向）</div>
      <div className="grid md:grid-cols-4 gap-3 text-sm">
        <label className="flex flex-col">売上高<input type="number" value={sales} onChange={e=>setSales(numberOrZero(e.target.value))} className="mt-1 p-2 border rounded-xl"/></label>
        <label className="flex flex-col">売上原価<input type="number" value={cogs} onChange={e=>setCogs(numberOrZero(e.target.value))} className="mt-1 p-2 border rounded-xl"/></label>
        <label className="flex flex-col">販管費<input type="number" value={sga} onChange={e=>setSga(numberOrZero(e.target.value))} className="mt-1 p-2 border rounded-xl"/></label>
        <label className="flex flex-col">その他費用<input type="number" value={other} onChange={e=>setOther(numberOrZero(e.target.value))} className="mt-1 p-2 border rounded-xl"/></label>
      </div>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={wf} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" interval={0} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v)=>Number(v).toLocaleString()} />
            <ReferenceLine y={0} />
            <Bar dataKey="bar">
              <LabelList dataKey="end" position="top" formatter={(v)=>Number(v).toLocaleString()} />
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 text-sm">営業利益：<b>{op.toLocaleString()}</b></div>
    </div>
  );
}

function BSEditor(){
  const [cash, setCash] = useState(200);
  const [ar, setAR] = useState(150);
  const [inv, setInv] = useState(250);
  const [pp, setPP] = useState(300);
  const [ap, setAP] = useState(180);
  const [debt, setDebt] = useState(320);
  const [equity, setEquity] = useState(400);
  const assets = cash + ar + inv + pp;
  const right = ap + debt + equity;
  const ok = assets === right;
  return (
    <div className="p-5 rounded-2xl border bg-white shadow-sm">
      <div className="font-semibold mb-3">B/S チェック（資産＝負債＋純資産）</div>
      <div className="grid md:grid-cols-3 gap-3 text-sm">
        <div>
          <div className="font-medium mb-1">資産（左）</div>
          <label className="flex justify-between items-center py-1">現金等<input type="number" value={cash} onChange={e=>setCash(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
          <label className="flex justify-between items-center py-1">売掛金<input type="number" value={ar} onChange={e=>setAR(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
          <label className="flex justify-between items-center py-1">在庫<input type="number" value={inv} onChange={e=>setInv(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
          <label className="flex justify-between items-center py-1">有形資産<input type="number" value={pp} onChange={e=>setPP(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
        </div>
        <div>
          <div className="font-medium mb-1">負債（右上）</div>
          <label className="flex justify-between items-center py-1">買掛金<input type="number" value={ap} onChange={e=>setAP(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
          <label className="flex justify-between items-center py-1">有利子負債<input type="number" value={debt} onChange={e=>setDebt(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
        </div>
        <div>
          <div className="font-medium mb-1">純資産（右下）</div>
          <label className="flex justify-between items-center py-1">自己資本<input type="number" value={equity} onChange={e=>setEquity(numberOrZero(e.target.value))} className="ml-2 p-2 border rounded-xl w-32"/></label>
        </div>
      </div>
      <div className={`mt-3 text-sm ${ok? 'text-green-700':'text-red-700'}`}>資産 <b>{assets.toLocaleString()}</b> ＝ 負債＋純資産 <b>{right.toLocaleString()}</b>（{ok? '一致' : '不一致'}）</div>
    </div>
  );
}

function CFClassifier(){
  const [rows, setRows] = useState([
    { id: 1, label: "売上入金", amount: 300, type: "営業" },
    { id: 2, label: "設備投資", amount: -200, type: "投資" },
    { id: 3, label: "社債発行", amount: 150, type: "財務" },
  ]);
  function updateRow(id, patch){ setRows(rs=>rs.map(r=>r.id===id? {...r, ...patch}:r)); }
  function add(){ setRows(rs=>[...rs, { id: Date.now(), label: "", amount: 0, type: "営業" }]); }
  const sum = (t)=> rows.filter(r=>r.type===t).reduce((a,b)=>a+numberOrZero(b.amount),0);
  return (
    <div className="p-5 rounded-2xl border bg-white shadow-sm">
      <div className="font-semibold mb-3">キャッシュフロー分類（営業/投資/財務）</div>
      <div className="overflow-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-2 pr-3">取引</th>
              <th className="py-2 pr-3">金額</th>
              <th className="py-2 pr-3">区分</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r=> (
              <tr key={r.id} className="border-b">
                <td className="py-1 pr-3"><input className="p-2 border rounded-xl w-full" value={r.label} onChange={e=>updateRow(r.id,{label:e.target.value})}/></td>
                <td className="py-1 pr-3"><input type="number" className="p-2 border rounded-xl w-40" value={r.amount} onChange={e=>updateRow(r.id,{amount:numberOrZero(e.target.value)})}/></td>
                <td className="py-1 pr-3">
                  <select className="p-2 border rounded-xl" value={r.type} onChange={e=>updateRow(r.id,{type:e.target.value})}>
                    <option>営業</option><option>投資</option><option>財務</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button onClick={add} className="mt-2 px-3 py-1.5 rounded-xl border">行を追加</button>
      <div className="grid md:grid-cols-3 gap-3 mt-4 text-sm">
        <div className="p-3 rounded-xl bg-gray-50 border">営業CF合計：<b>{sum("営業").toLocaleString()}</b></div>
        <div className="p-3 rounded-xl bg-gray-50 border">投資CF合計：<b>{sum("投資").toLocaleString()}</b></div>
        <div className="p-3 rounded-xl bg-gray-50 border">財務CF合計：<b>{sum("財務").toLocaleString()}</b></div>
      </div>
    </div>
  );
}

function Practice(){
  return (
    <div className="grid gap-5">
      <PLEditor />
      <BSEditor />
      <CFClassifier />
    </div>
  );
}

// --- Main App ---
export default function App(){
  const [questions, setQuestions] = useState(()=> load("questions", SEED_QUESTIONS));
  const [progress, setProgress] = useState(()=> load("progress", initProgress(SEED_QUESTIONS)));
  const [view, setView] = useState({ page: "home", chapterId: null });
  const [mode, setMode] = useState("quiz");

  useEffect(()=>{ save("questions", questions); }, [questions]);

  const dueByChapter = useMemo(()=>{
    const now = new Date();
    const map = {}; CHAPTERS.forEach(c => map[c.id]=0);
    questions.forEach(q => { if (new Date((progress[q.id]||{}).dueAtISO || 0) <= now) map[q.chapter] = (map[q.chapter]||0)+1; });
    return map;
  }, [progress, questions]);

  function onReset(){ if (confirm("学習進捗をリセットしますか？")) { const p = initProgress(questions); setProgress(p); save("progress", p);} }
  function onSwitch(m){ setMode(m); }
  function addQuestions(newQs){ if (!newQs?.length) return; const merged = [...questions]; const existingIds = new Set(merged.map(q=>q.id)); newQs.forEach(q=>{ if(!existingIds.has(q.id)) merged.push(q); }); setQuestions(merged); }

  return (
    <div className="min-h-[100dvh] bg-gray-50 text-gray-900">
      <Header progress={progress} total={questions.length} onReset={onReset} onSwitch={onSwitch} mode={mode} />
      <main className="max-w-6xl mx-auto p-4 md:p-6">
        {mode === "quiz" && (
          <div className="grid gap-4">
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="text-lg font-semibold mb-1">ようこそ</div>
              <p className="text-sm text-gray-700">本MVP+は、章ごとのクイズ、期日ベース復習（SRS）、実技モード（P/L・B/S・CF）を備えた復習アプリです。DOCXから問題を自動生成できます。</p>
            </div>
            <DocxImporter onAddQuestions={addQuestions} />
            <div className="grid md:grid-cols-2 gap-4">
              {CHAPTERS.map(ch => (
                <ChapterCard key={ch.id} ch={ch} dueCount={dueByChapter[ch.id]||0} onStart={(id)=>setView({page:"quiz", chapterId:id})} />
              ))}
            </div>
            {view.page === "quiz" && (
              <QuizView chapterId={view.chapterId} questions={questions} progress={progress} setProgress={setProgress} onExit={()=>setView({page:"home", chapterId:null})} />
            )}
          </div>
        )}
        {mode === "practice" && (
          <Practice />
        )}
      </main>
      <footer className="max-w-6xl mx-auto px-4 pb-10 text-xs text-gray-500">
        <hr className="my-6"/>
        <p>※ データは端末ローカルに保存されます（localStorage）。</p>
      </footer>
    </div>
  );
}
