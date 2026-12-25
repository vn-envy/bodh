/** Walks a build the way a child could: every tap and button, from every state. */
export const offers = (view) => view.done ? [] : [
  ...new Set([...view.scene.blocks.flatMap((block) => (block.tap ? [block.tap] : [])), ...(view.actions ?? []).map(({ act }) => act)]),
];

export function walk(build, most = 6000) {
  const states = new Map();
  const queue = [{ state: build.start, path: [] }];
  while (queue.length > 0) {
    const { state, path } = queue.shift();
    const key = JSON.stringify(state);
    if (states.has(key)) continue;
    if (states.size >= most) throw new Error(`more than ${most} states: use fewer free taps`);
    const view = build.view(state);
    const leads = offers(view).map((action) => ({ action, state: build.act(state, action) }));
    states.set(key, { state, view, path, leads: leads.map((lead) => JSON.stringify(lead.state)) });
    for (const lead of leads) queue.push({ state: lead.state, path: [...path, lead.action] });
  }
  return states;
}

/** Keys of the states from which the build can still be finished. */
export function finishable(states) {
  const good = new Set([...states].filter(([, { view }]) => view.done).map(([key]) => key));
  for (let grew = true; grew;) {
    grew = false;
    for (const [key, { leads }] of states) if (!good.has(key) && leads.some((lead) => good.has(lead))) { good.add(key); grew = true; }
  }
  return good;
}
