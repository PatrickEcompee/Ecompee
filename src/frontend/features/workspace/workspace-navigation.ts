export function getActiveWorkspaceNavHref(
  current: string,
  hrefs: readonly string[],
): string | null {
  let selected: string | null = null;
  for (const href of hrefs) {
    const matches = href ? current === href || current.startsWith(`${href}/`) : current === "";
    if (matches && (selected === null || href.length > selected.length)) selected = href;
  }
  return selected;
}
