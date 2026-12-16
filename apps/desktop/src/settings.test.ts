import { describe, expect, it } from 'vitest'
import { parseSettings } from './settings'

describe('boyut ayarı', () => {
  it('varsayılan küçük (eski kayıtlarda da)', () => {
    expect(parseSettings(null).size).toBe('small')
    expect(parseSettings('{"silent":true}').size).toBe('small')
  })
  it('seçilen boyut korunur, geçersiz değer küçüğe döner', () => {
    expect(parseSettings('{"size":"large"}').size).toBe('large')
    expect(parseSettings('{"size":"dev"}').size).toBe('small')
  })
})
