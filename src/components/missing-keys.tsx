/** Says which services still need a key. */
export const MissingKeys = ({ names }: { names: string[] }) =>
  names.length > 0 && (
    <p className="mt-7 max-w-[65ch] border-l-4 border-ink pl-4">
      <strong>Not connected yet: {new Intl.ListFormat("en").format(names)}.</strong>{" "}
      Add the missing keys to <code>.env.local</code>, then restart the app.
    </p>
  );
