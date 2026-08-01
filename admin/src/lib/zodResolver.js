/**
 * Tiny zod <-> react-hook-form bridge (keeps the dependency list to the
 * approved stack: react-hook-form + zod, nothing else).
 */
export function zodResolver(schema) {
  return async (values) => {
    const result = await schema.safeParseAsync(values)
    if (result.success) return { values: result.data, errors: {} }
    const errors = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join('.')
      if (!path || errors[path]) continue
      errors[path] = { type: issue.code, message: issue.message }
    }
    return { values: {}, errors }
  }
}
