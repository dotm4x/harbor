import { Checkbox, Heading, Inline, ScrollArea, Stack, Text } from '@dotm4x/ui'
import type { TokenScope } from '@harbor/core'
import type { ReactElement } from 'react'

import { scopeGroups } from '../helpers/scopes'

export interface PermissionsPickerProps {
  onChange: (scopes: TokenScope[]) => void
  scopes: TokenScope[]
  allowedScopes?: TokenScope[] | undefined
  scrollable?: boolean
  title?: string | undefined
}

export function PermissionsPicker({
  allowedScopes,
  onChange,
  scrollable = false,
  scopes,
  title = 'Permissions',
}: PermissionsPickerProps): ReactElement {
  const groups = scopeGroups
    .map((group) => ({
      ...group,
      options: group.options.filter(
        (option) => allowedScopes === undefined || allowedScopes.includes(option.value),
      ),
    }))
    .filter((group) => group.options.length > 0)

  function toggle(scope: TokenScope, checked: boolean): void {
    if (checked) {
      onChange(scopes.includes(scope) ? scopes : [...scopes, scope])
      return
    }

    onChange(scopes.filter((item) => item !== scope))
  }

  const options = (
    <Stack gap={4}>
      {groups.map((group) => (
        <Stack key={group.title} gap={3}>
          <Heading level={3} size="extra-small">
            {group.title}
          </Heading>
          {group.options.map((option) => (
            <Checkbox
              key={option.value}
              label={option.label}
              description={option.description}
              checked={scopes.includes(option.value)}
              onChange={(event) => {
                toggle(option.value, event.target.checked)
              }}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  )

  return (
    <Stack gap={2}>
      <Inline gap={2} justify="between">
        <Text weight="medium">{title}</Text>
        <Text size="small" tone="muted">
          {scopes.length === 1 ? '1 selected' : `${String(scopes.length)} selected`}
        </Text>
      </Inline>
      {scrollable ? (
        <ScrollArea
          aria-label={title}
          scrollbar="auto"
          edgeEffect="fade"
          style={{ maxHeight: '18rem' }}
        >
          {options}
        </ScrollArea>
      ) : (
        options
      )}
    </Stack>
  )
}
