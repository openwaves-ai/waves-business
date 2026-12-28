/** The shared hints speak of somebody else's handle; on your own payment page they are about yours. */
export const ownRailHint = (hint: string): string =>
  hint.replace(/^Their /, 'Your ').replace(/ their /g, ' your ');
