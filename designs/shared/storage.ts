// Gives each design a small store of its own inside the browser's storage.
//
// The history code reads and writes names such as "tootee:sum:1:abc". Here every one of those gets
// the name of the design in front, so trying a design can never touch the real page's history.
export function storageFor(design: string): () => Storage {
  const prefix = `tootee-design-${design}/`;
  const names = () =>
    Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index) ?? '').filter(
      (name) => name.startsWith(prefix),
    );
  const own: Storage = {
    get length() {
      return names().length;
    },
    key: (index) => names()[index]?.slice(prefix.length) ?? null,
    getItem: (name) => localStorage.getItem(prefix + name),
    setItem: (name, value) => localStorage.setItem(prefix + name, value),
    removeItem: (name) => localStorage.removeItem(prefix + name),
    clear: () => names().forEach((name) => localStorage.removeItem(name)),
  };
  return () => own;
}
