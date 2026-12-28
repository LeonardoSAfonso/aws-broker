/** Blanks every line outside a `ts` block, so the result compiles with the line numbers of the document. */
export function onlyTsBlocks(markdown: string): string {
  let block: string | undefined;
  return markdown
    .split('\n')
    .map((line) => {
      const fence = /^\s*```(\w*)[^`]*$/.exec(line);
      if (!fence) return block === 'ts' ? line : '';
      block = block === undefined ? fence[1] : undefined;
      return '';
    })
    .join('\n');
}
