import Select from '@/components/ui/Select';
import { SORT_OPTIONS } from '@/lib/constants';

export default function SortSelect({ value = 'newest', onChange, className }) {
  return (
    <Select
      label="Sort"
      value={value}
      options={SORT_OPTIONS}
      onChange={(event) => onChange?.(event.target.value)}
      fieldClassName={className}
      aria-label="Sort products"
    />
  );
}
