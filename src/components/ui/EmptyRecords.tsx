import { Button } from './Button';

interface EmptyRecordsProps {
  noun: string;
  filtered: boolean;
  reset: () => void;
  create?: () => void;
  action?: string;
}

export function EmptyRecords({ noun, filtered, reset, create, action }: EmptyRecordsProps) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center gap-3 p-5 text-sm text-slate-600">
      <p role="status">{filtered ? 'No ' + noun + ' match your filters.' : 'No ' + noun + ' yet.'}</p>
      {filtered ? <Button onClick={reset}>Clear filters</Button> :
        create && <Button onClick={create}>{action}</Button>}
    </div>
  );
}
