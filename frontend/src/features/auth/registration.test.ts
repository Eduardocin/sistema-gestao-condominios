import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidDocumentDigits, isValidPhoneDigits } from './registration.ts'

test('isValidDocumentDigits aceita apenas exatamente 11 (CPF) ou 14 (CNPJ) dígitos', () => {
  assert.equal(isValidDocumentDigits('12345678901'), true)
  assert.equal(isValidDocumentDigits('12345678000199'), true)
  assert.equal(isValidDocumentDigits('1234567890'), false)
  assert.equal(isValidDocumentDigits('123456789012'), false)
  assert.equal(isValidDocumentDigits('1234567890123'), false)
  assert.equal(isValidDocumentDigits('123456789012345'), false)
})

test('isValidPhoneDigits aceita apenas 10 ou 11 dígitos', () => {
  assert.equal(isValidPhoneDigits('1133334444'), true)
  assert.equal(isValidPhoneDigits('11987654321'), true)
  assert.equal(isValidPhoneDigits('119876543'), false)
  assert.equal(isValidPhoneDigits('119876543210'), false)
})
