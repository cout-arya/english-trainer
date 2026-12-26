/** Notes to look at while speaking. They are never sent or saved. */
export function Keywords({ disabled }: { disabled: boolean }) {
  return (
    <fieldset disabled={disabled} className="mt-7 max-w-2xl">
      <legend className="font-bold">Three keywords to remember</legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <input key={n} aria-label={`Keyword ${n}`} autoComplete="off" maxLength={40} className="field" />
        ))}
      </div>
    </fieldset>
  );
}
