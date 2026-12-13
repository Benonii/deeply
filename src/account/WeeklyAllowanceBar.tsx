interface WeeklyAllowanceBarProps {
  percentLeft: number;
}

export const WeeklyAllowanceBar = ({ percentLeft }: WeeklyAllowanceBarProps) => (
  <div className="acc-week-bar" aria-hidden>
    <span style={{ width: `${percentLeft}%` }} />
  </div>
);
