/** A row of options, where one is always chosen. */
export function Choices({
  name,
  legend,
  options,
  chosen,
}: {
  name: string;
  legend: string;
  options: { id: string; name: string; hint?: string }[];
  /** The first option when empty. */
  chosen?: string;
}) {
  return (
    <fieldset>
      <legend className="text-lg font-bold">{legend}</legend>
      <div className="mt-3 flex flex-wrap gap-3">
        {options.map((option, i) => (
          <label
            key={option.id}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border-2 border-soft bg-white px-4 py-2 text-lg has-checked:border-ink has-checked:bg-interview-soft"
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              defaultChecked={chosen ? option.id === chosen : i === 0}
              className="size-4 shrink-0 accent-ink"
            />
            <span>
              <span className={option.hint ? "block font-bold" : ""}>{option.name}</span>
              {option.hint && <span className="block text-base text-soft">{option.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
