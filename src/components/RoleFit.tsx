import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { useLang } from '../context/LangContext';
import { translations, type Lang } from '../i18n/translations';
import { INDICATOR_SPRING } from '../utils/tabIndicator';
import { trackPointerSpot } from '../utils/pointerSpot';
import CutPaper from './CutPaper';
import NotchCard from './NotchCard';
import { drawing, type CutPaperId, type Ground } from './cutPaperArt';

// apple.com's upgrader ("pick the Mac you have now"): the heading and the
// role tabs on one row, then the picked role's four points as one tight
// mosaic: two side by side over a wide one, and at the right the fourth with
// the tile that hands over to Contact under it. The words stand at the card's
// top left, the drawing (CutPaper, fitArt.ts) bleeds off its foot at the
// right, both in the card's own material: raised white by day, glass by
// night. This site's stack is a LogoLoop (React Bits, rebuilt in CSS).
type Txt = Record<Lang, string>;
type Scene =
  | { kind: 'domains' }
  | { kind: 'loop'; items: { name: string; src: string }[] }
  | { kind: 'paper'; id: CutPaperId };
export type FitCard = { name: string; text: Txt; scene: Scene };
// point 2 takes the wide place, 3 the tall one
export type FitRole = { id: string; label: string; line: Txt; cards: [FitCard, FitCard, FitCard, FitCard] };

// The "This site" card's stack, each with its logo (Simple Icons, as in
// Overview's web skills; the dark-brand ones in white, Spline from its own file)
const SI = 'https://cdn.simpleicons.org/';
export const LOOP_STACK = [
  { name: 'React', src: `${SI}react/61DAFB` },
  { name: 'GSAP', src: `${SI}gsap/0AE448` },
  { name: 'Vite', src: `${SI}vite/9135FF` },
  { name: 'WebGL', src: `${SI}webgl/ffffff` },
  { name: 'Spline', src: './img/others/Spline_logo.webp' },
  { name: 'Three.js', src: `${SI}threedotjs/ffffff` },
];

export const FIT_ROLES: FitRole[] = [
  {
    id: 'recruiter',
    label: 'Recruiter',
    line: { zh: '年資、專案量與產業經驗，一次看完。', en: 'Years, projects and industries at a glance.' },
    cards: [
      { name: 'Experience', scene: { kind: 'paper', id: 'fit-years' }, text: { zh: 'UI/UX 設計與前端開發經驗', en: 'Across UI/UX design and frontend development' } },
      { name: 'Shipped', scene: { kind: 'paper', id: 'fit-shipped' }, text: { zh: '13 個以上上線專案，從後台系統到 3D 互動網頁', en: '13+ projects shipped, from admin systems to 3D interactive web' } },
      { name: 'Domains', scene: { kind: 'domains' }, text: { zh: '從公部門到製造業，橫跨不同產業的專案', en: 'Projects across industries, from the public sector to manufacturing' } },
      { name: 'English', scene: { kind: 'paper', id: 'fit-english' }, text: { zh: '可用英文溝通、寫文件與跨團隊協作', en: 'Works, writes documentation and collaborates in English' } },
    ],
  },
  {
    id: 'pm',
    label: 'PM',
    line: { zh: '從現場研究到資訊架構，我怎麼把需求理清楚。', en: 'From field research to information architecture: how I untangle needs.' },
    cards: [
      { name: 'On site', scene: { kind: 'paper', id: 'fit-onsite' }, text: { zh: '到現場場勘，訪談第一線使用者', en: 'On site, observing and interviewing frontline users' } },
      { name: 'Process', scene: { kind: 'paper', id: 'fit-process' }, text: { zh: '從現場訪談到高保真稿，先理清楚再畫', en: 'From on-site interviews to hi-fi, untangled before any pixels' } },
      { name: 'Focus', scene: { kind: 'paper', id: 'fit-focus' }, text: { zh: '先拿掉不是核心的功能，每個畫面只留一個主要動作', en: 'Cuts what is not core; one main action per screen' } },
      { name: 'Team', scene: { kind: 'paper', id: 'fit-team' }, text: { zh: '帶領過設計團隊，與 PM 和工程師一起協作', en: 'Has led design teams, working closely with PMs and engineers' } },
    ],
  },
  {
    id: 'engineer',
    label: 'Engineer',
    line: { zh: '規格、交付與前端實作，我能直接和你對齊。', en: 'Specs, handoff and frontend work, aligned with you directly.' },
    cards: [
      { name: 'Handoff', scene: { kind: 'paper', id: 'fit-handoff' }, text: { zh: '定地圖與即時資料規格，交付前先對齊', en: 'Specs maps and live data, aligned before handoff' } },
      { name: 'Frontend', scene: { kind: 'paper', id: 'fit-frontend' }, text: { zh: '能看懂並修改 HTML / CSS 與 React / Vue', en: 'Reads and edits HTML / CSS and React / Vue' } },
      { name: 'This site', scene: { kind: 'loop', items: LOOP_STACK }, text: { zh: '你正在看的這個網站，是我親手做的', en: 'The site you are looking at is my own work' } },
      { name: '3D', scene: { kind: 'paper', id: 'fit-3d' }, text: { zh: 'Blender、Spline 建模，Three.js 與 GSAP 上線', en: 'Models in Blender and Spline, ships with Three.js and GSAP' } },
    ],
  },
  {
    id: 'client',
    label: 'Client',
    line: { zh: '從報價到交付，合作的每一步都說清楚。', en: 'From quote to delivery, every step made clear.' },
    cards: [
      { name: 'Quote', scene: { kind: 'paper', id: 'fit-quote' }, text: { zh: '開工前先報價，範圍寫清楚', en: 'A written quote with a clear scope before work starts' } },
      { name: 'Process', scene: { kind: 'paper', id: 'fit-stages' }, text: { zh: '5 個階段，確認方向後才進入設計', en: 'Five stages; design starts once the direction is agreed' } },
      { name: 'Review', scene: { kind: 'paper', id: 'fit-review' }, text: { zh: '高風險金流需求，報價前先做合規審查', en: 'High-risk payment work gets a compliance review before a quote' } },
      { name: 'Updates', scene: { kind: 'paper', id: 'fit-updates' }, text: { zh: 'LINE 或 Email，重大進度主動通知', en: 'LINE or email, with major progress reported proactively' } },
    ],
  },
];

// The Domains street: a building per industry, in the order of
// about_domain_labels (Overview's Service Domains)
export const DOMAIN_ART = ['domain-gov', 'domain-health', 'domain-transport', 'domain-finance', 'domain-fun', 'domain-factory'] as const satisfies readonly CutPaperId[];

export const findRole = (id: string) => FIT_ROLES.find(r => r.id === id) ?? FIT_ROLES[0];

// ← → (and Home/End) between the tabs, wrapping; -1 for any other key
export function nextRoleIndex(i: number, key: string, n = FIT_ROLES.length) {
  return key === 'ArrowRight' ? (i + 1) % n : key === 'ArrowLeft' ? (i - 1 + n) % n
    : key === 'Home' ? 0 : key === 'End' ? n - 1 : -1;
}

// on: the scene's role is the one shown (a drawing plays only then)
function FitScene({ s, lang, on }: { s: Scene; lang: Lang; on: boolean }) {
  switch (s.kind) {
    case 'domains': {
      const labels = translations[lang].about_domain_labels.split('|');
      return (
        <>
          <CutPaper id="fit-six" play={on} />
          <span className="fit-domains">
            {DOMAIN_ART.map((id, i) => (
              <span key={id} className="fit-domain" style={{ '--n': i, '--n3': i % 3 } as CSSProperties}>
                <i>{labels[i]}</i>
                <CutPaper id={id} play={on} />
              </span>
            ))}
          </span>
        </>
      );
    }
    case 'loop':
      return (
        <span className="fit-loop">
          {[s.items, [...s.items].reverse()].map((row, r) => (
            <span key={r} className={`fit-loop-track${r ? ' fit-loop-track--back' : ''}`}>
              {[...row, ...row, ...row, ...row].map((x, i) => <b key={i}><img src={x.src} alt="" width={16} height={16} loading="lazy" decoding="async" />{x.name}</b>)}
            </span>
          ))}
        </span>
      );
    case 'paper':
      return <CutPaper id={s.id} play={on} />;
  }
}

// The card's flat colour, and a second one cut across part of it
export function cardGround(s: Scene): { ground: Ground; cut?: readonly [Ground, string] } {
  if (s.kind === 'loop') return { ground: 's' };
  const { ground = 'g', cut } = drawing(s.kind === 'domains' ? 'fit-six' : s.id);
  return { ground, cut };
}

function Card({ card, index, lang, on }: { card: FitCard; index: number; lang: Lang; on: boolean }) {
  const { ground, cut } = cardGround(card.scene);
  return (
    <article
      data-ground={ground}
      className={`skill-card fit-card fit-card--${card.scene.kind}`}
      style={{ '--i': index, ...(cut && { '--cut': `var(--pc-${cut[0]})`, '--cut-at': cut[1] }) } as CSSProperties}
      onPointerMove={trackPointerSpot}
    >
      <div className="skill-card-art fit-art" aria-hidden="true"><FitScene s={card.scene} lang={lang} on={on} /></div>
      <span className="fit-spot" aria-hidden="true" />
      <div className="fit-cap">
        <h3 className="skill-card-name">{card.name}</h3>
        <p className="skill-card-desc">{card.text[lang]}</p>
      </div>
    </article>
  );
}

export default function RoleFit() {
  const { t, lang } = useLang();
  const [roleId, setRoleId] = useState(FIT_ROLES[0].id);
  const role = findRole(roleId);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = nextRoleIndex(FIT_ROLES.findIndex(r => r.id === role.id), e.key);
    if (next < 0) return;
    e.preventDefault();
    setRoleId(FIT_ROLES[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="for-you" className="section role-fit">
      <div className="skills-showcase fit-showcase">
        <div className="skills-intro">
          <div className="section-label rise-soft">For You</div>
          <h2 className="about-h2 skills-h2 rise-soft">The proof, <span className="gradient-text">for your role</span></h2>
          <p className="tech-sub skills-head-sub rise-soft">{t.fit_sub}</p>
          <div className="skills-chooser">
            <div className="process-tabs faq-tabs skills-tabs fit-tabs rise-soft" role="tablist" aria-label="For You" onKeyDown={onTabKey}>
              {FIT_ROLES.map((r, i) => (
                <button
                  key={r.id}
                  ref={el => { tabRefs.current[i] = el; }}
                  type="button"
                  role="tab"
                  id={`fit-tab-${r.id}`}
                  aria-controls={`fit-panel-${r.id}`}
                  aria-selected={r.id === role.id}
                  tabIndex={r.id === role.id ? 0 : -1}
                  className={`faq-tab skills-tab${r.id === role.id ? ' active' : ''}`}
                  onClick={() => setRoleId(r.id)}
                >
                  {r.id === role.id && (
                    <motion.span layoutId="fit-tab-indicator" className="faq-tab-indicator" transition={INDICATOR_SPRING} aria-hidden="true" />
                  )}
                  <span className="faq-tab-label">{r.label}</span>
                </button>
              ))}
            </div>
            <div className="skills-sub rise-soft" aria-live="polite">
              {FIT_ROLES.map(r => (
                <p key={r.id} className={`skills-sub-line${r.id === role.id ? ' is-active' : ''}`} aria-hidden={r.id !== role.id}>{r.line[lang]}</p>
              ))}
            </div>
          </div>
        </div>
        <div className="skills-tools rise-card">
          {/* every role in one cell, so a pick
              never shifts the page */}
          <div className="skills-panels fit-panels">
            {FIT_ROLES.map(r => {
              const on = r.id === role.id;
              return (
                <div
                  key={r.id}
                  id={`fit-panel-${r.id}`}
                  role="tabpanel"
                  aria-labelledby={`fit-tab-${r.id}`}
                  aria-hidden={!on}
                  inert={!on}
                  className={`skills-panel fit-cards${on ? ' is-active' : ''}`}
                >
                  <div className="fit-mosaic">
                    {r.cards.map((c, i) => <Card key={i} card={c} index={i} lang={lang} on={on} />)}
                    {/* the button sits in the bottom-right notch, like the
                        site's other notched cards; its link covers the tile */}
                    <NotchCard
                      area="fit-next"
                      side="right"
                      shadow={false}
                      rise={false}
                      className="fit-next-card"
                      notch={
                        <a className="btn-glass btn-grad about-cta-btn fit-next-btn" href="#contact">
                          {t.fit_next_cta} <span aria-hidden="true">→</span>
                        </a>
                      }
                    >
                      <span className="skills-tag-tile-label">Next step</span>
                      <span className="fit-next-text">{t.fit_next}</span>
                    </NotchCard>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
