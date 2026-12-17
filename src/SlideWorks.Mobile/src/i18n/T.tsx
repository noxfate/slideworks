import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import { useT } from './useT';

// A sentence with markup inside it: <T text="Sent to <b>{presenter}</b> as" values={{ presenter }} components={{ b: <Text style={strong} /> }} />.
// The sentence goes through `t` whole, and core's i18n keeps its tags as text; each named tag is then turned into the
// element given for it, wrapping the text between its open and close. It renders inside the caller's <Text>.
export type TProps = {
  text: string;
  values?: Record<string, unknown>;
  components?: Record<string, ReactElement>;
};

// A value with a '<' in it (a guest's name) must never read as a tag, so it travels as a placeholder and comes back as text.
const HOLD = '';
const RELEASE = '';

function build(
  formatted: string,
  components: Record<string, ReactElement>,
  held: string[],
): ReactNode[] {
  const names = Object.keys(components).join('|');
  const root: ReactNode[] = [];
  const stack: { name: string; children: ReactNode[] }[] = [];
  const top = () => stack[stack.length - 1]?.children ?? root;
  const text = (chunk: string) =>
    chunk.replace(new RegExp(`${HOLD}(\\d+)${RELEASE}`, 'g'), (_, index) => held[Number(index)]);
  const push = (chunk: string) => {
    if (chunk !== '') top().push(text(chunk));
  };
  let at = 0;
  if (names !== '') {
    for (const match of formatted.matchAll(new RegExp(`<(/?)(${names})>`, 'g'))) {
      push(formatted.slice(at, match.index));
      at = match.index + match[0].length;
      if (match[1] === '') stack.push({ name: match[2], children: [] });
      else if (stack[stack.length - 1]?.name === match[2]) {
        const closed = stack.pop()!;
        const key = `${closed.name}-${top().length}`;
        const element = components[closed.name];
        top().push(
          isValidElement(element) ? (
            cloneElement(element, { key }, ...closed.children)
          ) : (
            <Fragment key={key}>{closed.children}</Fragment>
          ),
        );
      }
    }
  }
  push(formatted.slice(at));
  return root;
}

export function T({ text, values = {}, components = {} }: TProps) {
  const t = useT();
  const held: string[] = [];
  const safe = Object.fromEntries(
    Object.entries(values).map(([name, value]) => {
      if (typeof value !== 'string' || !value.includes('<')) return [name, value];
      held.push(value);
      return [name, `${HOLD}${held.length - 1}${RELEASE}`];
    }),
  );
  return <>{build(t(text, safe) as string, components, held)}</>;
}
