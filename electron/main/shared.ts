/** Two of the same at once, like the player and the still beside it, share one go. Otherwise they'd write the same file over each other. */
export function sharing<T>(): (key: string, run: () => Promise<T>) => Promise<T> {
  const going = new Map<string, Promise<T>>()
  return (key, run) => {
    const now = going.get(key)
    if (now) return now
    const mine = run().finally(() => going.delete(key))
    going.set(key, mine)
    return mine
  }
}
