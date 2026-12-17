export type Child = Node | string | number | false | null | undefined | Child[];

type Handlers = { [E in keyof HTMLElementEventMap]?: (ev: HTMLElementEventMap[E]) => void };

export interface Props<K extends keyof HTMLElementTagNameMap> {
  class?: string;
  attrs?: Record<string, string>;
  /** Plain properties such as value, type, checked, disabled, href. */
  set?: Partial<HTMLElementTagNameMap[K]>;
  on?: Handlers;
}

function append(parent: Node, child: Child): void {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) {
    for (const c of child) append(parent, c);
    return;
  }
  if (child instanceof Node) {
    parent.appendChild(child);
    return;
  }
  parent.appendChild(document.createTextNode(String(child)));
}

/** Small typed element builder. No innerHTML, so text is always escaped. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props<K> | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    if (props.class) el.className = props.class;
    if (props.attrs) for (const [k, v] of Object.entries(props.attrs)) el.setAttribute(k, v);
    if (props.set) Object.assign(el, props.set);
    if (props.on) {
      for (const [name, handler] of Object.entries(props.on)) {
        el.addEventListener(name, handler as EventListener);
      }
    }
  }
  for (const c of children) append(el, c);
  return el;
}

/** Insert trusted, hand-written SVG markup (art and icons only, never user text). */
export function svgFrom(markup: string, className?: string): SVGElement {
  const wrap = document.createElement('div');
  wrap.innerHTML = markup.trim();
  const el = wrap.firstElementChild;
  if (!(el instanceof SVGElement)) throw new Error('Expected an SVG element');
  if (className) el.setAttribute('class', className);
  return el;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}
