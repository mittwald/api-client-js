export const arrayRemoveItem = <T>(
  items: T[],
  pred: (i: T) => boolean,
): void => {
  const index = items.findIndex(pred);
  if (index !== -1) {
    items.splice(index, 1);
  }
};
