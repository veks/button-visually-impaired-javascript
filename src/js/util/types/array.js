import { nonNullable } from './is-null'

/**
 * Проверяет, является ли значение массивом.
 *
 * `null` и `undefined` возвращают `false`, как и `Array.isArray`.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — массив.
 */
const isArray = term => nonNullable(term) && Array.isArray(term)

export { isArray }
