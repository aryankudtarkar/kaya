// Version keys are already checked against the current case grants on load.
type RecordWithCases = { versions: Record<string, number> };
// Reuse immutable selections only while the sorted grant list stays identical.
export function createPacker() {
  let prior: string[] = [];
  let memo = new WeakMap<string[], { indices: number[]; signature: string }>();
  return function pack(record: RecordWithCases) {
    const keys = Object.keys(record.versions).sort();
    if (keys.length !== prior.length || keys.some((k, i) => prior[i] !== k)) {
      prior = keys;
      memo = new WeakMap();
    }

    const positions = new Map(keys.map((id, i) => [id, i]));
    const selections: number[][] = [];
    const seen = new Map<string, number>();
    const packed = JSON.parse(
      JSON.stringify(record, (key, value) => {
        if (
          !["scope", "ids"].includes(key) ||
          !Array.isArray(value) ||
          !value.length
        )
          return value;
        let entry = memo.get(value);
        if (!entry) {
          const indices = value.map((id) => {
            const index = positions.get(id);
            if (index === undefined) throw Error("Selection outside snapshot");
            return index;
          });
          entry = { indices, signature: indices.join(",") };
          memo.set(value, entry);
        }
        const { indices, signature } = entry;
        if (!seen.has(signature))
          seen.set(signature, selections.push(indices) - 1);
        return seen.get(signature);
      }),
    );
    return { ...packed, selections };
  };
}
export function pack(record: RecordWithCases) {
  return createPacker()(record);
}
export function unpack(record: RecordWithCases & { selections?: number[][] }) {
  const { selections, ...rest } = record;
  if (!selections) return record;
  const keys = Object.keys(record.versions).sort();
  const groups = selections.map((group) =>
    group.map((i) => {
      if (!Number.isInteger(i) || !keys[i])
        throw Error("Invalid saved selection");
      return keys[i];
    }),
  );
  return JSON.parse(JSON.stringify(rest), (key, value) => {
    if (!["ids", "scope"].includes(key) || typeof value !== "number")
      return value;
    if (!groups[value]) throw Error("Missing saved selection");
    return groups[value];
  });
}
