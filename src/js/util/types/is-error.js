/**
 * Проверяет, является ли значение экземпляром `Error` или его наследником.
 * @param {*} term - Проверяемое значение.
 * @returns {boolean} `true`, если значение — ошибка.
 */
const isError = term => term instanceof Error

export { isError }
