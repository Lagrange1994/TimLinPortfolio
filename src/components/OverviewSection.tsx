import { useEffect, useRef, useState } from 'react';
import { useLang } from '../context/LangContext';
import CardSwap, { Card } from './CardSwap';
import NotchCard from './NotchCard';
import { chunkLines } from '../utils/chunkLines';
import { scrollToSectionAligned } from '../utils/navHeader';
import { useProfileTilt } from '../utils/useProfileTilt';
import { useDigitWheel } from '../utils/useDigitWheel';
import { useCardGlow } from '../utils/useCardGlow';
import { PROJECTS } from '../data/projects';
import { DOMAIN_COVERS } from '../data/domainCovers';

// The Overview wall, right under the hero: one card per part of the site
// (profile, the works with the tools laid over them, the AI workflow, How I
// Design, the stats, Service Domains, availability), each an entry to its
// deeper section. The layout follows the Claude Design canvas "Overview
// wall" (Main.dc.html).

export { DOMAIN_COVERS };

// The works card: every work's cover in three tilted columns, rolling up,
// down, up (each list twice, slid by one copy so the loop has no seam).
export const WORK_COLUMNS = [0, 1, 2].map(c => PROJECTS.filter((_, i) => i % 3 === c));

// How many times each loop repeats its list. A loop slides by one copy, so
// the copies left over must still fill the view (the CSS keyframes divide
// by the same numbers).
export const MOSAIC_COPIES = 3;
export const TOOL_COPIES = 4;
const copies = (n: number) => Array.from({ length: n }, (_, i) => i);

// The toolbar laid over the works: the design software, then the two web
// skills the work is built with.
export const TOOLS: { name: string; img: string }[] = [
  { name: 'Figma', img: './img/others/Figma_logo.png' },
  { name: 'Adobe XD', img: './img/others/Adobe_XD_logo.png' },
  { name: 'Spline', img: './img/others/Spline_logo.webp' },
  { name: 'Blender', img: './img/others/Blender_logo.png' },
  { name: 'Photoshop', img: './img/others/Photoshop_logo.png' },
  { name: 'Illustrator', img: './img/others/Illustrator_logo.png' },
  { name: 'React', img: 'https://cdn.simpleicons.org/react/61DAFB' },
  { name: 'TypeScript', img: 'https://cdn.simpleicons.org/typescript/3178C6' },
];

// The AI workflow's picker: the four steps rolling past a highlight band,
// one every quarter of the CSS loop.
export const FLOW_STEPS = ['Make', 'Claude', 'Sheets', 'LINE / Email'] as const;
// the rows as drawn: the last step above the first, the first two again at
// the foot, so the roll ends where it started
export const flowRows = <T,>(steps: readonly T[]): T[] =>
  [steps[steps.length - 1], ...steps, steps[0], steps[1]];

// How I Design: the steps' illustrations as a deck of cards, the front one
// dropping to the back every STEP_MS (CardSwap); the current step's name
// and dot follow the front card.
// The Freelance process's six steps, by their names (and illustrations)
// in My Design Process below.
export const DESIGN_STEPS = ['Intake', 'AI Brief', 'Triage', 'Discovery', 'Proposal', 'Delivery'] as const;
export const STEP_MS = 3400;
// the deck spread as a fan of playing cards: each card further back turned
// FAN_STEP degrees more about its foot; the front card level, so it keeps
// the stage's tilt
export const FAN_STEP = 3;
export const DECK_TILTS = DESIGN_STEPS.map((_, i) => i * FAN_STEP);

// The availability card's links (the same as Contact's)
const GITHUB_URL = 'https://github.com/Lagrange1994';
const EMAIL = 'lyfun0202@gmail.com';

const Digits = () => (
  <div className="digit-col">
    <div className="digit-col-inner">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <span key={n}>{n}</span>)}
    </div>
  </div>
);

// Desktop (>=1025px): the wall is laid out at the canvas's size (WALL_H
// tall, at least WALL_MIN_W wide) and scaled as one piece to the section's
// width, so a narrower screen shrinks the whole wall instead of squeezing
// its rows; spare width just widens the columns. Never above 1: the 4K
// scale lock already maps big screens to the 1920 canvas. Below 1025px
// the wall is a plain stacked grid and the scale is unused.
export const WALL_MIN_W = 1344;
export const WALL_H = 756;
export function wallScale(fitW: number): number {
  const s = Math.min(fitW / WALL_MIN_W, 1);
  return s > 0 ? s : 1;
}

export default function OverviewSection() {
  const { t } = useLang();
  const fitRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useProfileTilt();
  useDigitWheel('overview-grid');
  useCardGlow('overview');

  useEffect(() => {
    const fit = fitRef.current;
    if (!fit) return;
    const apply = () => fit.style.setProperty('--wall-scale', String(wallScale(fit.clientWidth)));
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    ro.observe(fit);
    return () => ro.disconnect();
  }, []);

  // Service Domains caption: the six industries as whole lines (Chinese two
  // lines of three, English three lines of two), so it never wraps mid-list.
  const domainsSeparator = t.about_domains_summary.includes('・') ? '・' : ' · ';
  const domainsWords = t.about_domains_summary.split(/[・·]/).map(w => w.trim());
  const domainsLines = chunkLines(domainsWords, domainsSeparator === '・' ? 3 : 2, domainsSeparator);

  return (
    <div className="section-wrapper">
      <section id="overview" className="section overview">
        <div className="section-label rise-soft">Overview</div>
        {/* the site's headline and lead, above the wall */}
        <div className="overview-headline">
          <h2 className="about-h2 rise-soft" dangerouslySetInnerHTML={{ __html: t.overview_headline }} />
          <p className="about-lead rise-soft" dangerouslySetInnerHTML={{ __html: t.overview_lead }} />
        </div>
        <div className="overview-fit" ref={fitRef}>
        <div className="overview-grid" id="overview-grid">

          {/* Profile: the pc-card, at the column's full height */}
          <div className="overview-area-profile overview-profile rise-card">
            <div className="pc-card-wrapper" id="profile-card-wrap">
              <div className="pc-behind"></div>
              <div className="pc-card-shell" id="profile-card-shell">
                <section className="pc-card" id="profile-card-el">
                  <div className="pc-inside"></div>
                  <div className="pc-shine"></div>
                  <div className="pc-content pc-avatar-content">
                    <img className="avatar" src="./img/about_me.webp" alt="Tim Lin" loading="lazy" />
                  </div>
                  <div className="pc-content">
                    <div className="pc-details">
                      <h3>Tim Lin</h3>
                      <p>UI/UX Product Designer</p>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* Works: one big card, the covers rolling in tilted columns behind
              the title; the tools' toolbar laid over it, past its sides */}
          <div className="overview-area-works rise-card">
            <div className="overview-works-card">
              <div className="overview-mosaic" aria-hidden="true">
                {WORK_COLUMNS.map((col, c) => (
                  <div key={c} className={`overview-mosaic-col overview-mosaic-col--${c % 2 ? 'down' : 'up'}`}>
                    {copies(MOSAIC_COPIES).map(copy => col.map(p => <img key={`${copy}-${p.id}`} src={p.img} alt="" loading="lazy" />))}
                  </div>
                ))}
              </div>
              <div className="overview-works-head">
                <div className="overview-works-title">Works</div>
                <p className="bento-text">{t.overview_works_desc}</p>
              </div>
              <button type="button" className="overview-card-btn" onClick={() => scrollToSectionAligned('portfolio')}>
                {t.overview_all_work} <span aria-hidden="true">→</span>
              </button>
            </div>
            {/* a marquee: the list repeated in one track, the copies hidden from
                assistive tech */}
            <div className="overview-toolbar" role="group" aria-label="Tools">
              <ul className="overview-tool-track">
                {copies(TOOL_COPIES).map(copy => TOOLS.map(tool => (
                  <li key={`${copy}-${tool.name}`} className="overview-tool" aria-hidden={copy > 0 || undefined}>
                    <img src={tool.img} alt="" loading="lazy" />
                    {tool.name}
                  </li>
                )))}
              </ul>
            </div>
          </div>

          {/* AI workflow: a picker rolling through the steps; the full
              workflow in How I Use AI (#my-skills) */}
          <div className="bento-card bento-spectrum card-spotlight sc-card bento-area-workflow overview-flow-card rise-card">
            <span className="card-glass-highlight" aria-hidden="true" />
            <div className="bento-label">{t.about_ai_label}</div>
            <p className="bento-text" dangerouslySetInnerHTML={{ __html: t.about_ai_short }} />
            <ol className="overview-sr">
              {FLOW_STEPS.map(s => <li key={s}>{s}</li>)}
            </ol>
            <div className="overview-flow-panel" aria-hidden="true">
              <div className="overview-flow-window">
                <span className="overview-flow-band" />
                <div className="overview-flow-roll">
                  {flowRows(FLOW_STEPS.map((s, i) => [s, String(i + 1).padStart(2, '0')] as const)).map(([s, n], i) => (
                    <div key={i} className="overview-flow-row"><span>{s}</span><span>{n}</span></div>
                  ))}
                </div>
              </div>
              <div className="overview-flow-dots">
                {FLOW_STEPS.map((s, i) => <span key={s} className="overview-flow-dot" style={{ animationDelay: `${-((FLOW_STEPS.length - i) % FLOW_STEPS.length) * 2}s` }} />)}
              </div>
            </div>
            <button type="button" className="overview-card-btn" onClick={() => scrollToSectionAligned('my-skills')}>
              {t.about_ai_more} <span aria-hidden="true">→</span>
            </button>
          </div>

          {/* How I Design: the steps' illustrations as a deck tilted into
              the corner, the front card dropping to the back in turn; the
              current step's name and dot follow it. The whole card opens
              the full process (#process) */}
          <div className="bento-card overview-design overview-area-design rise-card">
            <div className="overview-design-head">
              <div className="bento-label">How I Design</div>
              <span className="overview-design-sub" aria-live="off">
                <span key={step} className="overview-design-step-name">{DESIGN_STEPS[step]}</span>
              </span>
            </div>
            <div className="overview-design-stage" aria-hidden="true">
              <CardSwap width={160} height={160} cardDistance={6} verticalDistance={12} skewAmount={0} fade={0.17} tilts={DECK_TILTS} pivot="20% 100%" delay={STEP_MS} onSwap={setStep}>
                {DESIGN_STEPS.map(s => (
                  <Card key={s} customClass="overview-design-card">
                    <img className="overview-design-img" src={`./img/process/${s}_l_w.webp`} alt="" loading="lazy" />
                  </Card>
                ))}
              </CardSwap>
            </div>
            <div className="overview-design-steps" role="list" aria-label="Design steps">
              {DESIGN_STEPS.map((s, i) => (
                <span key={s} className="overview-design-step-wrap" role="listitem">
                  <span className={`overview-design-chip${i === step ? ' is-current' : ''}`} title={s}>
                    <span className="overview-sr">{s}</span>
                  </span>
                </span>
              ))}
            </div>
            <button type="button" className="overview-card-link" onClick={() => scrollToSectionAligned('process')}>
              <span className="overview-sr">{t.overview_process_more}</span>
            </button>
          </div>

          {/* Years / Projects */}
          <div className="overview-stats">
            <div className="bento-card card-spotlight sc-card bento-stat-big bento-area-years rise-card">
              <span className="card-glass-highlight" aria-hidden="true" />
              <div className="stat-glass-icon" aria-hidden="true"><i className="ph-bold ph-clock" /></div>
              <div className="bento-label">{t.about_stat_years_label}</div>
              <div className="bento-num-center">
                <div className="stat-num-wrap" data-value="5">
                  <Digits />
                  <span className="stat-suffix bento-accent">+</span>
                </div>
              </div>
            </div>
            <span className="bento-shadow bento-area-years" aria-hidden="true" />

            <div className="bento-card bento-human card-spotlight sc-card bento-stat-big bento-area-projects rise-card">
              <span className="card-glass-highlight" aria-hidden="true" />
              <div className="stat-glass-icon" aria-hidden="true"><i className="ph-bold ph-squares-four" /></div>
              <div className="bento-label">{t.about_stat_projects_label}</div>
              <div className="bento-num-center">
                <div className="stat-num-wrap" data-value="13">
                  <Digits />
                  <Digits />
                  <span className="stat-suffix bento-accent">+</span>
                </div>
              </div>
            </div>
            <span className="bento-shadow bento-area-projects" aria-hidden="true" />
          </div>

          {/* Service Domains */}
          <div className="bento-card bento-purple card-spotlight sc-card bento-stat-big bento-area-domains rise-card">
            <span className="card-glass-highlight" aria-hidden="true" />
            <div className="bento-label">{t.about_stat_domains_label}</div>
            <div className="bento-num-center">
              <div className="stat-num-wrap" data-value={String(DOMAIN_COVERS.length)}>
                <Digits />
              </div>
            </div>
            <p className="bento-caption">
              {domainsLines.map((line, i) => <span key={line}>{i > 0 && <br />}{line}</span>)}
            </p>
            <div className="domain-swap-stage">
              <CardSwap width={216} height={144} cardDistance={18} verticalDistance={16} skewAmount={4} delay={3400} pauseOnHover>
                {DOMAIN_COVERS.map((d, i) => (
                  <Card key={d.label} customClass="domain-cover-card">
                    <img src={d.img} alt={d.label} loading="lazy" />
                    <span className="domain-cover-label" aria-hidden="true" style={{ ['--label-bg' as string]: d.tone }}>{t.about_domain_labels.split('|')[i]}</span>
                  </Card>
                ))}
              </CardSwap>
            </div>
            <span className="domains-scrim" aria-hidden="true" />
          </div>
          <span className="bento-shadow bento-area-domains" aria-hidden="true" />

          {/* Availability: status and terms; GitHub, Email and 聯絡我 in
              the bottom-right notch */}
          <NotchCard
            area="bento-area-cta"
            side="right"
            className="bento-card card-spotlight sc-card about-cta-card rise-card"
            notch={<>
              <a className="about-icon-link" href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.477 2 2 6.477 2 12c0 4.418 2.865 8.166 6.839 9.489.5.092.682-.217.682-.483 0-.237-.008-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836a9.59 9.59 0 012.504.337c1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.579.688.481C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
                </svg>
              </a>
              <a className="about-icon-link" href={`mailto:${EMAIL}`} aria-label="Email">
                <i className="ph-bold ph-envelope-simple" aria-hidden="true" />
              </a>
              <button type="button" className="about-more btn-glass btn-grad about-cta-btn" onClick={() => scrollToSectionAligned('contact')}>
                {t.about_cta_button} <span aria-hidden="true">→</span>
              </button>
            </>}
          >
            <span className="card-glass-highlight" aria-hidden="true" />
            <div className="about-status">
              <span className="about-status-dot" aria-hidden="true" />
              {t.about_cta_status}
            </div>
            <div className="bento-text bento-points about-cta-points">
              <span className="bento-point-rows" dangerouslySetInnerHTML={{ __html: t.about_cta_text }} />
              <span className="bento-point">
                <span className="bento-point-label"><i className="ph-bold ph-clock" aria-hidden="true" />{t.about_reply_label}</span>
                <span>{t.about_reply}</span>
              </span>
            </div>
          </NotchCard>

        </div>
        </div>
      </section>
    </div>
  );
}
