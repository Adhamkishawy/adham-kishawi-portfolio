export type ClassInput = string | false | null | undefined | ClassInput[]

/** Joins truthy CSS class names into a single space-separated string. */
export function cn(...inputs: ClassInput[]): string {
  const tokens: string[] = []
  const visit = (item: ClassInput): void => {
    if (!item) return
    if (Array.isArray(item)) {
      for (const nested of item) visit(nested)
      return
    }
    const trimmed = item.trim()
    if (trimmed) tokens.push(trimmed)
  }
  for (const input of inputs) visit(input)
  return tokens.join(' ')
}
