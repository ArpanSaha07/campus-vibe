export default function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="h-full min-h-28 rounded-card bg-night-800 p-5">
      <p className="text-base font-semibold text-haze-200">{label}</p>
      <p className="font-display mt-2 text-3xl font-black">{value}</p>
      {hint && <p className="text-sm text-haze-200 mt-1">{hint}</p>}
    </div>
  );
}
