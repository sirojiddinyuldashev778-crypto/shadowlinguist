/** Creates an element; children may be strings, which are never read as HTML. */
export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const day = (iso) => (iso ? new Date(iso).toLocaleDateString('ru-RU') : '');
