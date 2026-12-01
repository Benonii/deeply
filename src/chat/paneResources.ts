import type { ModulePack } from '../../convex/lib/courseSchema';
import type { ShellModule } from '../platform/model';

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

export interface ModuleResourceGroup {
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  resources: ModuleResource[];
}

export function listCourseResources(modules: ShellModule[]): ModuleResourceGroup[] {
  return modules
    .map((courseModule) => ({
      moduleId: courseModule.id,
      moduleNumber: courseModule.n,
      moduleTitle: courseModule.title,
      resources: listModuleResources(courseModule.pack)
    }))
    .filter((group) => group.resources.length > 0);
}
