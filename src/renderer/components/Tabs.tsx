export interface TabOption<T extends string> {
  id: T;
  label: string;
}

interface TabsProps<T extends string> {
  options: Array<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-card border border-outline"
    >
      {options.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={
              selected
                ? 'px-4 py-1.5 rounded-full bg-primary text-on-primary shadow-[0_0_16px_rgba(115,46,228,0.4)] transition-colors duration-state-change'
                : 'px-4 py-1.5 rounded-full text-on-surface-muted hover:text-on-surface transition-colors duration-state-change'
            }
          >
            <span className="font-label text-label-lg">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
