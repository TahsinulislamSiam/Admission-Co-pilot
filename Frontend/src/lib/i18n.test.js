import { describe, expect, it } from 'vitest'
import bn from '@/locales/bn.json'
import en from '@/locales/en.json'
import i18n from '@/lib/i18n'

function resourcePaths(value, prefix = '') {
  return Object.entries(value).flatMap(([key, entry]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return entry && typeof entry === 'object'
      ? resourcePaths(entry, path)
      : [path]
  })
}

describe('English and Bangla translation resources', () => {
  it('retain matching namespaces and translation keys', () => {
    expect(resourcePaths(en).sort()).toEqual(resourcePaths(bn).sort())
    expect(Object.keys(en).sort()).toEqual(Object.keys(bn).sort())
  })

  it('switches languages and resolves existing common translations', async () => {
    const originalLanguage = i18n.language

    try {
      await i18n.changeLanguage('en')
      expect(i18n.language).toBe('en')
      expect(i18n.t('common.appName')).toBe(en.common.appName)

      await i18n.changeLanguage('bn')
      expect(i18n.language).toBe('bn')
      expect(i18n.t('common.appName')).toBe(bn.common.appName)
    } finally {
      await i18n.changeLanguage(originalLanguage)
    }
  })
})
