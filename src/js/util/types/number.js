/**
 * Проверяет, имеет ли значение тип `number`.
 *
 * Как и `typeof`, возвращает `true` для `NaN` и `Infinity`. Для конечного числа
 * используйте `isFiniteNumber()`.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — число.
 */
const isNumber = term => typeof term === 'number'

/**
 * Проверяет, является ли значение конечным числом. `NaN` и `Infinity` не подходят.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — конечное число.
 */
const isFiniteNumber = term => isNumber(term) && Number.isFinite(term)

export { isFiniteNumber, isNumber }
