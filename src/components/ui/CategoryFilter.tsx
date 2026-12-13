import { categoryNames } from '../../data/categories';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function CategoryFilter({ value, onChange }: Props) {
  return (
    <select
      aria-label="Filter by category"
      className="h-9 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus-visible:outline-green-700"
      value={value}
      onChange={event => onChange(event.target.value)}
    >
      <option value="All">All categories</option>
      {categoryNames.map(name => <option key={name}>{name}</option>)}
    </select>
  );
}
