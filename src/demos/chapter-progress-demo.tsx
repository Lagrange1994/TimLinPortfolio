import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import ChapterProgress from '../components/ChapterProgress';
import './chapter-progress-demo.css';

const CHAPTERS = [
  { id: 'research', title: 'Research', body: '先弄清楚問題是誰的問題、發生在什麼情境，再決定要不要做。訪談、數據與競品各看一輪。' },
  { id: 'define', title: 'Define', body: '把觀察收斂成一句明確的問題描述，定出成功指標，之後每個設計決定都回來對照。' },
  { id: 'ideate', title: 'Ideate', body: '先求量再求質，草圖、流程與低保真原型並行，挑出值得驗證的方向。' },
  { id: 'prototype', title: 'Prototype', body: '用最低成本做出能被測試的版本，重點是讓使用者能真的操作。' },
  { id: 'deliver', title: 'Deliver', body: '與工程一起把設計落地，整理元件與規格，上線後持續追蹤指標。' },
];

const FILLER = '每一輪都會留下紀錄：做了什麼假設、怎麼驗證、結果如何。這些紀錄讓團隊之後回頭看時，知道每個決定背後的理由，也讓新成員能很快跟上進度。';

function Demo() {
  const [extra, setExtra] = useState(0);
  return (
    <>
      <ChapterProgress targetSelector="#article" />
      <main id="article" className="demo">
        <header className="demo-hero">
          <p className="demo-eyebrow">Component Demo</p>
          <h1>Chapter Progress</h1>
          <p>往下捲動，左側細軌道上的滑塊代表目前畫面在整頁的位置，缺口是章節。滑過軌道會顯示所有章節名稱，點擊可直接跳轉。寬度 860px 以下會變成頂部進度條。</p>
          <button type="button" className="demo-btn" onClick={() => setExtra((n) => n + 1)}>新增一段內容</button>
        </header>
        {CHAPTERS.map((c) => (
          <section key={c.id} className="demo-section">
            <h2 id={c.id}>{c.title}</h2>
            <p>{c.body}</p>
            {Array.from({ length: 6 }, (_, i) => <p key={i}>{FILLER}</p>)}
          </section>
        ))}
        {Array.from({ length: extra }, (_, i) => (
          <section key={`extra-${i}`} className="demo-section">
            <h2 id={`extra-${i}`}>{`Appendix ${i + 1}`}</h2>
            {Array.from({ length: 5 }, (_, j) => <p key={j}>{FILLER}</p>)}
          </section>
        ))}
      </main>
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Demo />
  </React.StrictMode>,
);
