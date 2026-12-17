/**
 * Публичные утилиты библиотеки.
 * @module util
 */
export { checkConfig } from './check-config'
export { getArray, getObject } from './collection'
export { stringToBoolean } from './convert'
export { createElement, getElement, insert, isElement, removeElement, unwrap, wrapInner } from './dom'
export { EventHandler } from './event-handler'
export { Manipulator } from './manipulator'
export { SelectorEngine } from './selector-engine'
export { findVoice, synth } from './synth'
export {
  hasOwn,
  isArray,
  isBoolean,
  isEmpty,
  isError,
  isFiniteNumber,
  isDomElement,
  isFunction,
  isGlobalDefined,
  isNull,
  isNumber,
  isObject,
  isObjectLike,
  isString,
  isUndefined,
  nonNullable,
  objectHasProp,
  objectOmit,
} from './types'
