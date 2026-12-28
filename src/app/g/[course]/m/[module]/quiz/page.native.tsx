import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { ModuleLoader } from '@/mobile/courses/ModuleLoader';
import { QuizScreen } from '@/mobile/quiz/QuizScreen';

export const metadata = { title: 'Quiz' };

const QuizPage = () => (
  <AppScreen>
    <ModuleLoader>{(shownModule) => <QuizScreen {...shownModule} />}</ModuleLoader>
  </AppScreen>
);

export default QuizPage;
