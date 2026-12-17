import { isUndefined } from './is-undefined'

/**
 * Строго проверяет, является ли значение `null`.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение строго равно `null`.
 */
const isNull = term => term === null

/**
 * Проверяет, что значение не `null` и не `undefined`.
 * @param {*} value - Проверяемое значение.
 * @returns {boolean} `true`, если значение определено.
 */
const nonNullable = value => !isNull(value) && !isUndefined(value)

export { isNull, nonNullable }
