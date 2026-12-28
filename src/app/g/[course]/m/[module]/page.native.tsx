import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { ModuleLoader } from '@/mobile/courses/ModuleLoader';
import { ModuleScreen } from '@/mobile/reader/ModuleScreen';

export const metadata = { title: 'Module' };

const ModulePage = () => (
  <AppScreen>
    <ModuleLoader>{(shownModule) => <ModuleScreen {...shownModule} />}</ModuleLoader>
  </AppScreen>
);

export default ModulePage;
