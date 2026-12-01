export function isValidPhoneDigits(digits: string) {
  return /^[0-9]{10,11}$/.test(digits)
}

export function isValidDocumentDigits(digits: string) {
  return /^(?:[0-9]{11}|[0-9]{14})$/.test(digits)
}
