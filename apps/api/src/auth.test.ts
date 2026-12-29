import { describe, expect, it } from 'vitest'
import { createToken, hashPassword, verifyPassword, verifyToken } from './auth'

describe('senhas', () => {
  it('gera o mesmo hash para a mesma senha e valida a senha correta', async () => {
    const hash = await hashPassword('senha-secreta')

    expect(hash).toBe(await hashPassword('senha-secreta'))
    expect(await verifyPassword('senha-secreta', hash)).toBe(true)
  })

  it('rejeita senha diferente', async () => {
    const hash = await hashPassword('senha-secreta')

    expect(await verifyPassword('outra-senha', hash)).toBe(false)
  })

  it('não guarda a senha em texto puro no hash', async () => {
    const hash = await hashPassword('senha-secreta')

    expect(hash).not.toContain('senha-secreta')
    expect(hash.length).toBeGreaterThan(20)
  })
})

describe('token JWT', () => {
  it('cria um token e recupera o userId', async () => {
    const token = await createToken('user-123')
    const payload = await verifyToken(token)

    expect(payload).toEqual({ userId: 'user-123' })
  })

  it('retorna null para token inválido', async () => {
    expect(await verifyToken('token-invalido')).toBeNull()
    expect(await verifyToken('')).toBeNull()
  })
})
