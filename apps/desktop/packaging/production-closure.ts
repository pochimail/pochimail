type Node = { value: string; children: Map<string, Node> };

const unquote = (text: string): string => text.replace(/^'(.*)'$/, "$1");

/** pnpm-lock.yaml is plain indented `key: value` lines, which is all the closure needs. */
const parseTree = (text: string): Node => {
  const root: Node = { value: "", children: new Map() };
  const stack = [{ indent: -1, node: root }];
  for (const line of text.split("\n")) {
    const match = /^(.*?):(?: (.*))?$/.exec(line.trim());
    if (match === null) continue;
    const indent = line.length - line.trimStart().length;
    const node: Node = { value: unquote(match[2] ?? ""), children: new Map() };
    while ((stack.at(-1)?.indent ?? -1) >= indent) stack.pop();
    stack.at(-1)?.node.children.set(unquote(match[1] ?? ""), node);
    stack.push({ indent, node });
  }
  return root;
};

const nameOf = (key: string): string => key.slice(0, key.indexOf("@", 1));

const snapshotKey = (name: string, version: string): string =>
  /^\d/.test(version) ? `${name}@${version}` : version;

const dependenciesOf = (node: Node | undefined, versionOf: (child: Node) => string): string[] =>
  ["dependencies", "optionalDependencies"].flatMap((field) =>
    [...(node?.children.get(field)?.children ?? [])].map(([name, child]) =>
      snapshotKey(name, versionOf(child)),
    ),
  );

/**
 * Walks the production dependencies of a workspace importer in pnpm-lock.yaml, without descending into `skip`.
 * Returns each package name reached, with the names that depend on it.
 */
export const dependentsInProduction = (
  lockfile: string,
  importer: string,
  skip: string,
): Map<string, Set<string>> => {
  const tree = parseTree(lockfile.split(/^---$/m).at(-1) ?? "");
  const snapshots = tree.children.get("snapshots")?.children ?? new Map<string, Node>();
  const root = tree.children.get("importers")?.children.get(importer);
  const queue = dependenciesOf(root, (child) => child.children.get("version")?.value ?? "").map(
    (key) => ({ key, from: importer }),
  );
  const dependents = new Map<string, Set<string>>();
  const seen = new Set<string>();
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const name = nameOf(next.key);
    dependents.set(name, (dependents.get(name) ?? new Set()).add(next.from));
    if (name === skip || seen.has(next.key)) continue;
    seen.add(next.key);
    for (const key of dependenciesOf(snapshots.get(next.key), (child) => child.value))
      queue.push({ key, from: name });
  }
  return dependents;
};
