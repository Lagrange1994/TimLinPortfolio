import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { useLang } from '../context/LangContext';
import { INDICATOR_SPRING } from '../utils/tabIndicator';
import CutPaper from './CutPaper';

// My Skills: a static showcase (it was two RAF marquees of pills). The copy
// on the left holds the tabs; the line under them and the cards on the
// right follow the open tab. Each tab's
// cards sit in two columns, the left one lower so the cards step like a
// staggered wall. A card's art (CutPaper), a small picture of what the
// tool is for, runs to the card's edges; the words sit under it or, on a
// wide card, beside it.

type ToolId = 'figma' | 'xd' | 'dora' | 'photoshop' | 'illustrator' | 'lightroom' | 'krita' | 'blender' | 'spline';

export type SkillTool = {
  id: ToolId;
  name: string;
  logo: string;
  descKey: `skills_${ToolId}`;
  shape: 'wide' | 'tall';
};

export type SkillTag = { label: string; icon: string };

export type SkillTab = {
  id: 'uiux' | 'visual' | '3d';
  label: string;
  // what the work in this tab covers (icons must be in the homepage's
  // Phosphor subset, src/styles/icon-faces.css)
  tags: SkillTag[];
  // [left column (lower)], [right column (higher)]
  columns: SkillTool[][];
};

const tool = (id: ToolId, name: string, logo: string, shape: SkillTool['shape']): SkillTool =>
  ({ id, name, logo: `./img/others/${logo}`, descKey: `skills_${id}`, shape });

export const SKILL_TABS: SkillTab[] = [
  {
    id: 'uiux',
    label: 'UI/UX',
    tags: [
      { label: 'UX Research', icon: 'ph-magnifying-glass' },
      { label: 'User Flow', icon: 'ph-flow-arrow' },
      { label: 'Wireframing', icon: 'ph-frame-corners' },
      { label: 'Prototyping', icon: 'ph-cursor-click' },
      { label: 'Design System', icon: 'ph-squares-four' },
      { label: 'Accessibility', icon: 'ph-wheelchair' },
      { label: 'Dev Handoff', icon: 'ph-git-branch' },
    ],
    columns: [
      [tool('figma', 'Figma', 'Figma_logo.png', 'wide'), tool('xd', 'Adobe XD', 'Adobe_XD_logo.png', 'tall')],
      [tool('dora', 'Dora', 'Dora_logo.png', 'tall')],
    ],
  },
  {
    id: 'visual',
    label: 'Visual',
    tags: [
      { label: 'Retouching', icon: 'ph-sparkle' },
      { label: 'Color Grading', icon: 'ph-palette' },
      { label: 'Illustration', icon: 'ph-note-pencil' },
      { label: 'Icon Design', icon: 'ph-diamond' },
      { label: 'Brand Graphics', icon: 'ph-star' },
      { label: 'Marketing Visuals', icon: 'ph-rocket-launch' },
    ],
    columns: [
      [tool('lightroom', 'Lightroom', 'Lightroom_logo.png', 'wide'), tool('illustrator', 'Illustrator', 'Illustrator_logo.png', 'tall')],
      [tool('photoshop', 'Photoshop', 'Photoshop_logo.png', 'tall'), tool('krita', 'Krita', 'Krita_logo.webp', 'wide')],
    ],
  },
  {
    id: '3d',
    label: '3D',
    tags: [
      { label: 'Modeling', icon: 'ph-cube' },
      { label: 'Materials', icon: 'ph-palette' },
      { label: 'Lighting', icon: 'ph-sparkle' },
      { label: 'Rendering', icon: 'ph-film-strip' },
      { label: 'Web 3D', icon: 'ph-browsers' },
      { label: 'Interaction', icon: 'ph-cursor-click' },
    ],
    columns: [
      [tool('blender', 'Blender', 'Blender_logo.png', 'tall')],
      [tool('spline', 'Spline', 'Spline_logo.webp', 'tall')],
    ],
  },
];

// phones show one column: the tab's cards in reading order, row by row
export function phoneOrder(columns: SkillTool[][]): ToolId[] {
  const out: ToolId[] = [];
  const rows = Math.max(...columns.map(c => c.length));
  for (let r = 0; r < rows; r++) for (const c of columns) if (c[r]) out.push(c[r].id);
  return out;
}

function ToolCard({ tool, index, order, active }: { tool: SkillTool; index: number; order: number; active: boolean }) {
  const { t } = useLang();
  return (
    <article
      className={`skill-card skill-card--${tool.shape}`}
      data-tool={tool.id}
      style={{ '--i': index, '--order': order } as CSSProperties}
    >
      <div className="skill-card-cap">
        <span className="skill-card-logo"><img src={tool.logo} alt="" loading="lazy" /></span>
        <div className="skill-card-text">
          <h3 className="skill-card-name">{tool.name}</h3>
          <p className="skill-card-desc">{t[tool.descKey]}</p>
        </div>
      </div>
      <div className="skill-card-art" aria-hidden="true"><CutPaper id={`skill-${tool.id}`} play={active} /></div>
    </article>
  );
}

export default function SkillShowcase() {
  const { t } = useLang();
  const [active, setActive] = useState<SkillTab['id']>(SKILL_TABS[0].id);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // ← → (and Home/End) move between tabs, as a tablist should
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = SKILL_TABS.findIndex(tb => tb.id === active);
    const next = e.key === 'ArrowRight' ? (i + 1) % SKILL_TABS.length
      : e.key === 'ArrowLeft' ? (i - 1 + SKILL_TABS.length) % SKILL_TABS.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? SKILL_TABS.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(SKILL_TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="skills-showcase skills-split" id="skills-showcase">
      <div className="skills-intro">
        <div className="section-label rise-soft">My Skills</div>
        <h2 className="about-h2 skills-h2 rise-soft">Tools behind <span className="gradient-text">the work</span></h2>
        <p className="tech-sub skills-head-sub rise-soft" dangerouslySetInnerHTML={{ __html: t.skills_head_sub }} />
        {/* the tabs and their line as one block (desktop centres it on the
            cards); each tab's tags are a tile among its cards */}
        <div className="skills-chooser">
        {/* the FAQ's pill tabs, the indicator sliding between them */}
        <div className="process-tabs faq-tabs skills-tabs rise-soft" role="tablist" aria-label="Tools" onKeyDown={onTabKey}>
          {SKILL_TABS.map((tb, i) => (
            <button
              key={tb.id}
              ref={el => { tabRefs.current[i] = el; }}
              type="button"
              role="tab"
              id={`skills-tab-${tb.id}`}
              aria-controls={`skills-panel-${tb.id}`}
              aria-selected={tb.id === active}
              tabIndex={tb.id === active ? 0 : -1}
              className={`faq-tab skills-tab${tb.id === active ? ' active' : ''}`}
              onClick={() => setActive(tb.id)}
            >
              {tb.id === active && (
                <motion.span layoutId="skills-tab-indicator" className="faq-tab-indicator" transition={INDICATOR_SPRING} aria-hidden="true" />
              )}
              <span className="faq-tab-label">{tb.label}</span>
            </button>
          ))}
        </div>
        {/* the line for each tab, all in one cell (no height jump) */}
        <div className="skills-sub rise-soft" aria-live="polite">
          {SKILL_TABS.map(tb => (
            <p key={tb.id} className={`skills-sub-line${tb.id === active ? ' is-active' : ''}`} aria-hidden={tb.id !== active}>
              {t[`skills_tab_${tb.id}`]}
            </p>
          ))}
        </div>
        </div>
      </div>
      <div className="skills-tools rise-card">
        {/* every panel stays in the one grid cell, so the area is as tall
            as the tallest tab and switching never shifts the page */}
        <div className="skills-panels">
          {SKILL_TABS.map(tb => {
            const order = phoneOrder(tb.columns);
            const on = tb.id === active;
            let n = 0;
            return (
              <div
                key={tb.id}
                id={`skills-panel-${tb.id}`}
                role="tabpanel"
                aria-labelledby={`skills-tab-${tb.id}`}
                className={`skills-panel${on ? ' is-active' : ''}`}
                inert={!on}
              >
                <div className={`skills-cards${on ? ' is-active' : ''}`}>
                  {tb.columns.map((col, i) => (
                    <div key={i} className={`skills-col skills-col--${i === 0 ? 'low' : 'high'}`}>
                      {col.map(tl => <ToolCard key={tl.id} tool={tl} index={n++} order={order.indexOf(tl.id)} active={on} />)}
                      {/* what the tab covers: a tile closing the
                          right column (the cards' bottom-right) */}
                      {i === tb.columns.length - 1 && (
                        <div className="skills-tag-tile" style={{ '--i': n } as CSSProperties}>
                          <span className="skills-tag-tile-label">Covers</span>
                          {/* a marquee: the list, then an unread copy so the
                              loop never shows a gap */}
                          <div className="skills-tag-marquee" style={{ '--n': tb.tags.length } as CSSProperties}>
                            <div className="skills-tag-track">
                              {[0, 1].map(copy => (
                                <ul
                                  key={copy}
                                  className={`skills-tag-list${on && copy === 0 ? ' is-active' : ''}${copy ? ' skills-tag-list--copy' : ''}`}
                                  aria-label={copy ? undefined : `${tb.label} skills`}
                                  aria-hidden={copy ? true : undefined}
                                >
                                  {tb.tags.map((s, k) => (
                                    <li key={s.label} className="skill-pill" style={{ '--i': k } as CSSProperties}>
                                      <i className={`ph-fill ${s.icon}`} aria-hidden="true" />{s.label}
                                    </li>
                                  ))}
                                </ul>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
