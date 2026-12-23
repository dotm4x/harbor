export function formatDate(value: string | null): string {
  if (value === null) {
    return 'Never'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function scopeLabel(scope: string): string {
  switch (scope) {
    case 'read':
      return 'Read'
    case 'send':
      return 'Send'
    case 'draft':
      return 'Draft'
    case 'organize':
      return 'Organize'
    case 'delete':
      return 'Delete'
    default:
      return scope
  }
}
