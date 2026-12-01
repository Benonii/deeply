import type { ModulePack } from '../../convex/lib/courseSchema';

export interface ModuleResource {
  kind: 'video' | 'article';
  title: string;
  detail: string;
  href: string;
}

export function listModuleResources(pack: ModulePack | undefined): ModuleResource[] {
  if (!pack) return [];
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block): ModuleResource[] => {
      if (block.type === 'video') {
        return [
          {
            kind: 'video',
            title: block.title,
            detail: block.channel,
            href: `https://www.youtube.com/watch?v=${block.youtubeId}&t=${block.startSec}s`
          }
        ];
      }
      if (block.type === 'article') {
        return [
          { kind: 'article', title: block.title, detail: `${block.site} · ${block.minutes} min`, href: block.url }
        ];
      }
      return [];
    })
  );
}
