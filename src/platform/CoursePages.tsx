import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from '@farm.js/core/client';
import { AskLayer } from '../engine/AskLayer';
import { GlassLayer } from '../engine/GlassLayer';
import { buildPrompt, CopyButton, ModuleContext } from '../engine/kit';
import { PackChallenges } from '../engine/PackChallenges';
import { PackModule } from '../engine/PackModule';
import { useProgress } from '../engine/progress';
import { BrandShader } from './BrandShader';
import { NotFound } from './NotFound';
import type React from 'react';
import type { CourseKind } from '../../convex/lib/courseSchema';
import type { ShellCourse, ShellModule } from './model';

const padTwoDigits = (digits: number) => String(digits).padStart(2, '0');

type CourseNavPage = { id: string; label: string; badge?: string; Component?: React.FC };

const KIND_LABELS: Record<CourseKind, string> = {
  concept: 'A deep concept course',
  repo: 'A deep technical course',
  pdf: 'A course from a PDF'
};

export function coursePages(course: ShellCourse): CourseNavPage[] {
  const pages: CourseNavPage[] = [...course.pages];
  if (course.challenges?.length) pages.push({ id: 'challenges', label: 'Challenges' });
  return pages;
}

export function CourseHome({ course }: { course: ShellCourse }) {
  const { progress } = useProgress(course.id);
  const ready = course.modules.filter((courseModule) => courseModule.status === 'ready');
  const total = course.modules.reduce((sum, courseModule) => sum + courseModule.minutes, 0);
  const next = ready.find((courseModule) => !progress.done[courseModule.id]) ?? ready[0];
  const pages = coursePages(course);
  const [head, ...rest] = course.title.split(', ');
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-shader" aria-hidden>
          <BrandShader brand={course.brand} role="hero" />
        </div>
        <div className="hero-inner">
          <div className="eyebrow">
            {KIND_LABELS[course.kind]} · ~{Math.round((total / 60) * 10) / 10} hours
          </div>
          <h1>
            {rest.length ? (
              <>
                {head}, <span className="hl">{rest.join(', ')}</span>
              </>
            ) : (
              course.title
            )}
          </h1>
          {course.tagline && <p className="hero-tag">{course.tagline}</p>}
          {course.summary && <p className="lede">{course.summary}</p>}
          <div className="hero-cta">
            {next && (
              <Link className="btn primary" href={`${course.base}/m/${next.id}`}>
                <span>
                  {Object.keys(progress.done).length ? 'Continue' : 'Start'}: {next.title}
                </span>
                <ArrowRight size={16} aria-hidden />
              </Link>
            )}
            {pages[0] && (
              <Link className="btn ghost" href={`${course.base}/p/${pages[0].id}`}>
                {pages[0].label}
              </Link>
            )}
          </div>
          {course.generating && (
            <p className="gen-note">
              <span className="live-dot" /> This course is still being written. Modules appear here as they finish.
            </p>
          )}
        </div>
      </section>

      <section className="howto reveal">
        <div>
          <h3>How to use this</h3>
          <p>
            Read the modules in order: each builds on the last. Step through every interactive diagram and answer the
            quick checks before reading on. Finish with the challenges.
          </p>
        </div>
        <div>
          <h3>Stuck? Simplify, or ask.</h3>
          <p>
            Every block has a <b>Simplify</b> button that rewrites it in plainer words, and a <b>Copy</b> button that
            turns it into a prompt you can paste to Claude.
          </p>
          <CopyButton
            label="Copy the course outline"
            get={() =>
              buildPrompt(
                course.subject,
                [course.title, 'Course outline'],
                course.modules
                  .map(
                    (courseModule) =>
                      `${courseModule.n}. ${courseModule.title} (${courseModule.minutes} min): ${courseModule.summary}`
                  )
                  .join('\n')
              )
            }
          />
        </div>
      </section>

      <section className="curriculum">
        {course.modules.map((courseModule, index) => {
          const ok = courseModule.status === 'ready';
          const Tag = ok ? 'a' : 'div';
          return (
            <Tag
              key={courseModule.id}
              {...(ok ? { href: `${course.base}/m/${courseModule.id}` } : {})}
              className={`mod-card reveal ${progress.done[courseModule.id] ? 'done' : ''} ${ok ? '' : 'pending'}`}
              style={{ transitionDelay: `${index * 40}ms` }}
            >
              <div className="mod-n">{padTwoDigits(courseModule.n)}</div>
              <div className="mod-body">
                <div className="mod-kicker">
                  {courseModule.kicker}
                  {courseModule.kicker ? ' · ' : ''}
                  {ok
                    ? `${courseModule.minutes} min`
                    : courseModule.status === 'failed'
                      ? 'failed to generate'
                      : 'being written…'}
                </div>
                <div className="mod-title">{courseModule.title}</div>
                <p>{courseModule.summary}</p>
              </div>
              <div className="mod-state">
                {progress.done[courseModule.id] ? (
                  <Check size={16} role="img" aria-label="Done" />
                ) : ok ? (
                  <ArrowRight size={16} aria-hidden />
                ) : courseModule.status === 'failed' ? (
                  '!'
                ) : (
                  <span className="spinner" aria-label="Writing" />
                )}
              </div>
            </Tag>
          );
        })}
        {pages.map((page) => (
          <Link key={page.id} href={`${course.base}/p/${page.id}`} className="mod-card reveal">
            <div className="mod-n">
              <ChevronRight size={16} aria-hidden />
            </div>
            <div className="mod-body">
              <div className="mod-kicker">Practice</div>
              <div className="mod-title">{page.label}</div>
            </div>
            <div className="mod-state">
              <ArrowRight size={16} aria-hidden />
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}

function ModuleBody({ courseModule, completeAction }: { courseModule: ShellModule; completeAction: React.ReactNode }) {
  if (courseModule.Component) return <courseModule.Component />;
  if (courseModule.pack) return <PackModule pack={courseModule.pack} completeAction={completeAction} />;
  return (
    <div className="module-pending">
      {courseModule.status === 'failed' ? (
        <p>This module failed to generate.</p>
      ) : (
        <>
          <span className="spinner" /> <p>This module is still being written. It will appear here automatically.</p>
        </>
      )}
    </div>
  );
}

export function ModulePage({ course, moduleId }: { course: ShellCourse; moduleId: string }) {
  const index = course.modules.findIndex((courseModule) => courseModule.id === moduleId);
  const { progress, markModule } = useProgress(course.id);
  const proseReference = useRef<HTMLDivElement>(null);
  if (index < 0) return <NotFound what="module" back={`#${course.base}`} />;
  const courseModule = course.modules[index];
  const next = course.modules.slice(index + 1).find((courseModule) => courseModule.status === 'ready');
  const pages = coursePages(course);
  const isDone = Boolean(progress.done[courseModule.id]);
  const writeCompleteLabel = (idleText: string) =>
    isDone ? (
      <>
        <Check size={16} aria-hidden />
        <span>Completed</span>
      </>
    ) : (
      <span>{idleText}</span>
    );
  const toggleDone = () => markModule(courseModule.id, !isDone);
  const phoneCompleteAction = (
    <button type="button" className="btn ghost learn-end-complete" onClick={toggleDone}>
      {writeCompleteLabel('Mark complete')}
    </button>
  );
  return (
    <ModuleContext.Provider
      value={{
        title: `Module ${courseModule.n}: ${courseModule.title}`,
        course: course.title,
        subject: course.subject
      }}
    >
      <article className="module">
        <header className="module-head">
          <div className="module-shader" aria-hidden>
            <BrandShader brand={course.brand} role="band" seed={index} />
          </div>
          <div className="module-head-inner">
            <div className="eyebrow">
              {course.isBrief ? 'Brief' : `Module ${padTwoDigits(courseModule.n)}`}
              {courseModule.kicker ? ` · ${courseModule.kicker}` : ''} · {courseModule.minutes} min
              {courseModule.isUnverified && (
                <span className="muted" title="Some checks on this module did not pass before it was published.">
                  {' '}
                  · unverified
                </span>
              )}
            </div>
            <h1>{courseModule.title}</h1>
            <p className="lede">{courseModule.summary}</p>
          </div>
        </header>
        <div className="module-body" key={courseModule.id} ref={proseReference} data-selection-scope>
          <ModuleBody courseModule={courseModule} completeAction={phoneCompleteAction} />
        </div>
        <AskLayer key={`ask-${courseModule.id}`} proseReference={proseReference} />
        <footer className="module-foot">
          <div className="module-foot-shader" aria-hidden>
            <BrandShader brand={course.brand} role="foot" />
          </div>
          <div className="module-foot-inner">
            <button type="button" className="btn glass-surface module-foot-complete" onClick={toggleDone}>
              <GlassLayer />
              {writeCompleteLabel('Mark module complete')}
            </button>
            {next ? (
              <Link
                className="btn glass-surface module-next"
                href={`${course.base}/m/${next.id}`}
                onClick={() => markModule(courseModule.id, true)}
              >
                <GlassLayer />
                <span className="module-next-text">
                  <span className="module-next-label">Next module</span>
                  <span className="module-next-title">{next.title}</span>
                </span>
                <ArrowRight size={16} aria-hidden />
              </Link>
            ) : pages[0] ? (
              <Link
                className="btn glass-surface"
                href={`${course.base}/p/${pages[0].id}`}
                onClick={() => markModule(courseModule.id, true)}
              >
                <GlassLayer />
                <span>Go to {pages[0].label.toLowerCase()}</span>
                <ArrowRight size={16} aria-hidden />
              </Link>
            ) : null}
          </div>
        </footer>
      </article>
    </ModuleContext.Provider>
  );
}

export function PageView({ course, pageId }: { course: ShellCourse; pageId: string }) {
  const page = coursePages(course).find((candidate) => candidate.id === pageId);
  if (!page) return <NotFound what="page" back={`#${course.base}`} />;
  return (
    <ModuleContext.Provider value={{ title: page.label, course: course.title, subject: course.subject }}>
      {page.Component ? (
        <page.Component />
      ) : (
        <PackChallenges challenges={course.challenges ?? []} course={course.title} subject={course.subject} />
      )}
    </ModuleContext.Provider>
  );
}
