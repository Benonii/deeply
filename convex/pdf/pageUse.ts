import type { ModulePack } from '../lib/courseSchema';
import type { LeftOutPage, PDFFigure, PDFPageReading } from './types';

const FIGURE_LABEL = /^(?:figure|fig\.?)\s*([\p{L}\d]+(?:[.-]\d+)*)/iu;

export function listPlanPageProblems(
  modules: { id: string; pages?: number[] }[],
  leftOutPages: LeftOutPage[],
  pages: PDFPageReading[]
): string[] {
  const known = new Set(pages.map(({ pageNumber }) => pageNumber));
  const taught = new Set(modules.flatMap(({ pages: ownPages }) => ownPages ?? []));
  const accounted = new Set([...taught, ...leftOutPages.map(({ page }) => page)]);
  const forgotten = [...known].filter((pageNumber) => !accounted.has(pageNumber));
  const invented = [...taught].filter((pageNumber) => !known.has(pageNumber));
  return [
    ...modules.filter(({ pages: ownPages }) => !ownPages?.length).map(({ id }) => `module ${id} has no pages`),
    ...(forgotten.length > 0
      ? [`pages ${forgotten.join(', ')} are in no module. Add each to a module, or to leftOutPages with a reason.`]
      : []),
    ...(invented.length > 0 ? [`pages ${invented.join(', ')} are not in this PDF`] : [])
  ];
}

function readFigureNumber(label: string): string | null {
  return FIGURE_LABEL.exec(label)?.[1] ?? null;
}

function mentionsFigure(text: string, figureNumber: string): boolean {
  const escapedNumber = figureNumber.replace(/[.-]/g, '\\$&');
  return new RegExp(`fig(?:ure|\\.)?s?\\s*${escapedNumber}(?![\\p{L}\\d])`, 'iu').test(text);
}

function isFigureAccountedFor(figure: PDFFigure, texts: string[]): boolean {
  const figureNumber = readFigureNumber(figure.label);
  return figureNumber === null || texts.some((text) => mentionsFigure(text, figureNumber));
}

export function listModulePageProblems(
  pack: Pick<ModulePack, 'sections' | 'quiz'>,
  quotedPages: number[],
  leftOutPages: LeftOutPage[],
  pages: PDFPageReading[]
): string[] {
  const wholePagesLeftOut = leftOutPages.filter(({ figure }) => figure === undefined).map(({ page }) => page);
  const accounted = new Set([...quotedPages, ...wholePagesLeftOut]);
  const texts = [JSON.stringify(pack.sections), ...leftOutPages.map(({ figure }) => figure ?? '')];
  const unusedPages = pages.filter(({ pageNumber }) => !accounted.has(pageNumber));
  const unusedFigures = pages
    .filter(({ pageNumber }) => !wholePagesLeftOut.includes(pageNumber))
    .flatMap(({ pageNumber, figures }) => figures.map((figure) => ({ pageNumber, figure })))
    .filter(({ figure }) => !isFigureAccountedFor(figure, texts));
  return [
    ...unusedPages.map(
      ({ pageNumber }) => `Page ${pageNumber} has no quote. Teach it with one, or add it to leftOutPages with a reason.`
    ),
    ...unusedFigures.map(
      ({ pageNumber, figure }) =>
        `${figure.label} on page ${pageNumber} is not mentioned. Teach it by name, or add it to leftOutPages with "figure" and a reason.`
    )
  ];
}
