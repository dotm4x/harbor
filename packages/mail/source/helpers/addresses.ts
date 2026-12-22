interface AddressLike {
  address?: string | undefined
  name?: string | undefined
}

export function formatAddresses(addresses: readonly AddressLike[] | undefined): string {
  if (addresses === undefined || addresses.length === 0) {
    return ''
  }

  return addresses
    .map((entry) => {
      const address = entry.address ?? ''

      if (entry.name === undefined || entry.name.length === 0) {
        return address
      }

      return `${entry.name} <${address}>`
    })
    .filter((value) => value.length > 0)
    .join(', ')
}
