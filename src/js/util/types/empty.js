import { isArray } from './array'
import { isBoolean } from './boolean'
import { isNull } from './is-null'
import { isNumber } from './number'
import { isObject } from './object'
import { isString } from './string'
import { isUndefined } from './is-undefined'

/**
 * Проверяет, считается ли значение пустым.
 *
 * Пустые: `null`, `undefined`, строка из пробелов, пустой массив, объект без ключей,
 * число `0` и `false`. `NaN` пустым не считается.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение пустое.
 */
const isEmpty = term => {
  if (isNull(term) || isUndefined(term)) {
    return true
  }

  if (isString(term)) {
    return term.trim() === ''
  }

  if (isArray(term)) {
    return term.length === 0
  }

  if (isObject(term)) {
    return Object.keys(term).length === 0
  }

  if (isNumber(term)) {
    return term === 0
  }

  if (isBoolean(term)) {
    return term === false
  }

  return false
}

export { isEmpty }
