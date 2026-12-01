import { splitScriptRuns } from './scriptRuns';

interface ScriptTextProps {
  text: string;
}

export const ScriptText = ({ text }: ScriptTextProps) => (
  <>
    {splitScriptRuns(text).map((run) => {
      if (run.kind === 'superscript')
        return (
          <sup key={run.start} className="md-script">
            {run.text}
          </sup>
        );
      if (run.kind === 'subscript')
        return (
          <sub key={run.start} className="md-script">
            {run.text}
          </sub>
        );
      return run.text;
    })}
  </>
);
