import { v } from 'convex/values';
import { internalAction, type ActionCtx } from '../_generated/server';
import { internal } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import { lintModule, type CodeReferencePack, type ModulePack } from '../lib/courseSchema';
import { makeBrandMonochrome } from '../lib/brandContrast';
import { CITATION_MARK } from '../lib/lessonMarks';
import { fetchRepoContext, MONOCHROME_HINT, numbered, RepoError } from './github';
import { resolveCodeReference, type RepoContext, type RepoFile } from './github';
import { MAX_RETRIES } from '../checks/runner';
import { lintQuizLength } from '../lib/quizList';
import { checkModuleCodeLogic } from './codeLogicNotes';
import { leaveOutModuleRepeats, listModuleRepeatNotes, readFinishedModules } from './quizRepeatNotes';
import { GenerationError, generateJson } from './llm';
import { fakeChallenges, fakeModule, fakePlan, isFake } from './fake';
import { challengesPrompt, modulePrompt, planPrompt } from './prompts';
import { describePDFForModule, describePDFForPlan } from '../pdf/coursePrompts';
import { attachPageQuotes, gatherPDFContext, lintPDFModule } from '../pdf/courseMaterial';
import { lintPDFPlan, listUnusedPages, loadPDFContext, selectPages } from '../pdf/courseMaterial';
import { buildFakePageQuotes } from '../pdf/fakeQuotes';
import { storeJSON } from '../pdf/files';
import { ChallengesOutput, lintPlan, ModuleOutput, PlanOutput, type ModuleOutline } from './shapes';

const log = (context: ActionCtx, courseId: Id<'courses'>, message: string, level: 'info' | 'warn' | 'error' = 'info') =>
  context.runMutation(internal.generate.state.log, { courseId, message, level });

async function loadRepoContext(context: ActionCtx, course: Doc<'courses'>): Promise<RepoContext | null> {
  if (course.kind !== 'repo' || !course.context) return null;
  const blob = await context.storage.get(course.context);
  return blob ? (JSON.parse(await blob.text()) as RepoContext) : null;
}

function repoSummary(repo: RepoContext): string {
  return [
    `${repo.owner}/${repo.name} @ ${repo.sha} · ${repo.stars} stars · languages: ${repo.languages.join(', ')}`,
    repo.description && `description: ${repo.description}`,
    repo.homepage && `homepage: ${repo.homepage}`,
    `README (truncated):\n${repo.readme.slice(0, 12_000)}`,
    `File tree (truncated):\n${repo.tree.slice(0, 400).join('\n')}`,
    `Source files available to quote (choose module "files" only from these):\n${repo.files.map((file) => `${file.path} (${file.text.split('\n').length} lines)`).join('\n')}`
  ]
    .filter(Boolean)
    .join('\n\n');
}

export const plan = internalAction({
  args: { courseId: v.id('courses') },
  handler: async (actionContext, { courseId }) => {
    const ok = await actionContext.runMutation(internal.generate.state.beginPlanning, { courseId });
    if (!ok) return;
    const course = await actionContext.runQuery(internal.generate.state.getCourse, { courseId });
    if (!course) return;
    try {
      let repo: RepoContext | null = null;
      let context: Id<'_storage'> | undefined;
      if (course.kind === 'repo' && course.repo) {
        await log(actionContext, courseId, `Researching github.com/${course.repo.owner}/${course.repo.name}`);
        repo = await fetchRepoContext(course.repo.owner, course.repo.name, (message) =>
          log(actionContext, courseId, message)
        );
        context = await storeJSON(actionContext, repo);
      }
      const pdf = course.kind === 'pdf' ? await gatherPDFContext(actionContext, courseId) : null;
      if (pdf) context = await storeJSON(actionContext, pdf);

      await log(actionContext, courseId, isFake() ? 'Planning (fake mode)' : 'Planning modules and visual identity');
      const planOutput: PlanOutput = isFake()
        ? fakePlan(
            course.topic,
            course.kind,
            repo?.files.map((file) => file.path) ?? [],
            pdf?.pages.map(({ pageNumber }) => pageNumber) ?? []
          )
        : (
            await generateJson({
              prompt: planPrompt({
                topic: course.topic,
                kind: course.kind,
                repoSummary: repo ? repoSummary(repo) : undefined,
                brandDigest: repo?.brandDigest || undefined,
                pdf: pdf ? describePDFForPlan(pdf) : undefined
              }),
              schema: PlanOutput,
              lint: (planned) => [...lintPlan(planned), ...(pdf ? lintPDFPlan(planned, pdf) : [])],
              maxTokens: 32000
            })
          ).parsedJson;

      const known = new Set(repo?.files.map((file) => file.path) ?? []);
      const outlines = planOutput.modules.map((plannedModule) => ({
        ...plannedModule,
        files: plannedModule.files.filter((filePath) => known.has(filePath))
      }));
      const meta = {
        id: course.slug,
        title: planOutput.meta.title,
        tagline: planOutput.meta.tagline,
        summary: planOutput.meta.summary,
        kind: course.kind,
        brand: repo?.brandDigest.includes(MONOCHROME_HINT) ? makeBrandMonochrome(planOutput.brand) : planOutput.brand,
        challenges: [],
        codeRefs: {}
      };
      await actionContext.runMutation(internal.generate.state.savePlan, {
        courseId,
        meta,
        outlines,
        context,
        repo: repo ? { owner: repo.owner, name: repo.name, sha: repo.sha } : undefined
      });
    } catch (error) {
      const retryable =
        !(error instanceof RepoError) && !(error instanceof GenerationError && /declined|not set/.test(error.message));
      await actionContext.runMutation(internal.generate.state.planFailed, {
        courseId,
        error: (error as Error).message.slice(0, 300),
        retryable
      });
    }
  }
});

export const writeModule = internalAction({
  args: { courseId: v.id('courses'), n: v.number() },
  handler: async (actionContext, { courseId, n: moduleNumber }) => {
    const course = await actionContext.runQuery(internal.generate.state.getCourse, { courseId });
    const courseModules = await actionContext.runQuery(internal.generate.state.getModules, { courseId });
    const courseModule = courseModules.find((courseModule) => courseModule.n === moduleNumber);
    if (!course || !courseModule || courseModule.status !== 'writing') return;
    const outline = courseModule.outline as ModuleOutline;
    try {
      await log(actionContext, courseId, `Writing module ${moduleNumber}: ${outline.title}`);
      const repo = await loadRepoContext(actionContext, course);
      const pdf = await loadPDFContext(actionContext, course);
      const pages = pdf ? selectPages(pdf, outline.pages ?? []) : [];
      const files: RepoFile[] = repo
        ? outline.files
            .map((filePath) => repo.files.find((file) => file.path === filePath))
            .filter((file): file is RepoFile => !!file)
        : [];

      let moduleOutput: ModuleOutput;
      if (isFake()) {
        moduleOutput = fakeModule(outline, moduleNumber, files[0], buildFakePageQuotes(pages));
      } else {
        const fileText = files.length
          ? files.map((file) => `=== ${file.path} ===\n${numbered(file)}`).join('\n\n')
          : undefined;
        moduleOutput = (
          await generateJson({
            prompt: modulePrompt({
              courseTitle: course.meta?.title ?? course.topic,
              topic: course.topic,
              kind: course.kind,
              outline,
              moduleNumber,
              allModules: courseModules.map((courseModule) => ({
                moduleNumber: courseModule.n,
                title: courseModule.outline.title,
                summary: courseModule.outline.summary
              })),
              files: fileText,
              pdf: pdf ? describePDFForModule(pdf, pages) : undefined
            }),
            schema: ModuleOutput,
            lint: async (pack, isLastAttempt) => [
              ...lintModule(pack, new Set(pack.codeRefs.map((codeReference) => codeReference.id))),
              ...(await checkModuleCodeLogic(actionContext, pack)),
              ...lintQuizLength(pack),
              ...(pdf ? lintPDFModule(pack, pages, isLastAttempt) : []),
              ...listModuleRepeatNotes(
                pack,
                await readFinishedModules(actionContext, courseId, moduleNumber),
                isLastAttempt
              )
            ],
            attempts: MAX_RETRIES + 1
          })
        ).parsedJson;
      }

      const refs: Record<string, CodeReferencePack> = {};
      let dropped = 0;
      if (repo) {
        for (const request of moduleOutput.codeRefs) {
          const resolved = resolveCodeReference(request, files, repo);
          if (resolved) refs[resolved.id] = resolved;
          else dropped++;
        }
      }
      const { codeRefs: _codeRefs, quotes: _quotes, leftOutPages: _leftOutPages, ...rest } = moduleOutput;
      const written: ModulePack = { ...rest, n: moduleNumber, id: outline.id };
      const cited = pdf
        ? attachPageQuotes(written, moduleOutput.quotes ?? [], pages)
        : { pack: written, lostQuotes: [] };
      const pack: ModulePack = stripMissingRefs(cited.pack, new Set(Object.keys(refs)));
      const errs = lintModule(pack, new Set(Object.keys(refs)));
      if (errs.length) throw new GenerationError(errs.slice(0, 3).join('; '));
      const trimmed = leaveOutModuleRepeats(pack, await readFinishedModules(actionContext, courseId, moduleNumber));
      await actionContext.runMutation(internal.generate.state.moduleResult, {
        courseId,
        n: moduleNumber,
        pack: trimmed.pack,
        codeRefs: repo ? refs : undefined,
        dropped,
        leftOut: trimmed.leftOut,
        lostQuotes: cited.lostQuotes
      });
      for (const problem of pdf ? listUnusedPages(moduleOutput, pages) : [])
        await log(actionContext, courseId, `Module ${moduleNumber}: ${problem}`, 'warn');
    } catch (error) {
      await actionContext.runMutation(internal.generate.state.moduleResult, {
        courseId,
        n: moduleNumber,
        error: (error as Error).message.slice(0, 300)
      });
    }
  }
});

function stripMissingRefs(pack: ModulePack, ok: Set<string>): ModulePack {
  const keep = (ids?: string[]) => {
    const keptIDs = (ids ?? []).filter((id) => ok.has(id));
    return keptIDs.length ? keptIDs : undefined;
  };
  return {
    ...pack,
    sections: pack.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) =>
        block.type === 'flow'
          ? {
              ...block,
              nodes: block.nodes.map((node) => ({ ...node, code: keep(node.code) })),
              edges: block.edges.map((edge) => ({ ...edge, code: keep(edge.code) }))
            }
          : block
      )
    }))
  };
}

export const writeChallenges = internalAction({
  args: { courseId: v.id('courses') },
  handler: async (actionContext, { courseId }) => {
    const course = await actionContext.runQuery(internal.generate.state.getCourse, { courseId });
    const courseModules = (await actionContext.runQuery(internal.generate.state.getModules, { courseId })).filter(
      (courseModule) => courseModule.status === 'ready'
    );
    if (!course || course.challengesStatus !== 'writing') return;
    try {
      await log(actionContext, courseId, 'Writing challenges');
      const challengeOutput = isFake()
        ? fakeChallenges(courseModules.map((courseModule) => ({ title: courseModule.pack.title })))
        : (
            await generateJson({
              prompt: challengesPrompt({
                courseTitle: course.meta?.title ?? course.topic,
                modules: courseModules.map((courseModule) => ({
                  moduleNumber: courseModule.n,
                  title: courseModule.pack.title,
                  summary: courseModule.pack.summary,
                  keyFacts: keyFacts(courseModule.pack as ModulePack)
                }))
              }),
              schema: ChallengesOutput,
              lint: (challengeSet) =>
                challengeSet.challenges
                  .filter((challenge) => challenge.answer >= challenge.options.length)
                  .map((challenge) => `${challenge.id}: answer out of range`),
              maxTokens: 32000
            })
          ).parsedJson;
      await actionContext.runMutation(internal.generate.state.challengesResult, {
        courseId,
        challenges: challengeOutput.challenges
      });
    } catch (error) {
      await actionContext.runMutation(internal.generate.state.challengesResult, {
        courseId,
        error: (error as Error).message.slice(0, 300)
      });
    }
  }
});

function keyFacts(pack: ModulePack): string {
  const lines: string[] = [];
  for (const section of pack.sections) {
    lines.push(`- ${section.title}`);
    for (const block of section.blocks) {
      if (block.type === 'callout') lines.push(`  · ${block.title ?? block.kind}: ${block.text.slice(0, 200)}`);
      if (block.type === 'check') lines.push(`  · Q: ${block.q} A: ${block.options[block.answer]}`);
    }
  }
  return lines.join('\n').replace(CITATION_MARK, '').slice(0, 3000);
}
