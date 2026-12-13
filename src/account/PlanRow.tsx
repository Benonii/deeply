interface PlanRowProps {
  name: string;
  detail: string;
  isCurrent: boolean;
  isPending: boolean;
  isDisabled: boolean;
  actionLabel: string;
  onChoose: () => void;
}

export const PlanRow = ({ name, detail, isCurrent, isPending, isDisabled, actionLabel, onChoose }: PlanRowProps) => (
  <li className="acc-plan">
    <p className="acc-plan-text">
      <strong>{name}</strong> {detail}
    </p>
    {isCurrent ? (
      <span className="acc-fine">Current plan</span>
    ) : (
      <button type="button" className="acc-secondary" disabled={isDisabled} onClick={onChoose}>
        {isPending ? 'Opening…' : actionLabel}
      </button>
    )}
  </li>
);
