import { useEffect, useState } from 'react'

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

const KEYBOARD_EVENTS_SHOW = ['keyboardWillShow', 'keyboardDidShow']
const KEYBOARD_EVENTS_HIDE = ['keyboardWillHide', 'keyboardDidHide']

export function isEditableElement(element) {
  if (!element || typeof element !== 'object' || element.nodeType !== 1) return false
  const tag = (element.tagName || '').toLowerCase()
  if (tag === 'textarea') return !element.disabled && !element.readOnly
  if (tag === 'select') return !element.disabled
  if (tag === 'input') {
    if (element.disabled || element.readOnly) return false
    const type = (element.type || 'text').toLowerCase()
    return !NON_TEXT_INPUT_TYPES.has(type)
  }
  return element.isContentEditable === true || element.getAttribute?.('contenteditable') === 'true'
}

/**
 * Calls `onChange(true)` when an editable field has focus or the visual
 * viewport shrinks (keyboard), and `onChange(false)` when both are gone.
 */
export function watchKeyboard(onChange) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}

  let focusHeld = false
  let viewportHeld = false
  let eventHeld = false
  let last = false
  let blurTimer = null
  const viewport = window.visualViewport || null
  let baseHeight = viewport ? viewport.height : 0

  const emit = () => {
    const next = focusHeld || viewportHeld || eventHeld
    if (next === last) return
    last = next
    onChange(next)
  }

  const onFocusIn = (event) => {
    if (!isEditableElement(event.target)) return
    if (blurTimer) clearTimeout(blurTimer)
    blurTimer = null
    focusHeld = true
    if (viewport) baseHeight = Math.max(baseHeight, viewport.height)
    emit()
  }

  const onFocusOut = () => {
    if (blurTimer) clearTimeout(blurTimer)
    blurTimer = setTimeout(() => {
      blurTimer = null
      focusHeld = isEditableElement(document.activeElement)
      if (!focusHeld) {
        viewportHeld = false
        if (viewport) baseHeight = viewport.height
      }
      emit()
    }, 0)
  }

  const onViewportResize = () => {
    if (!viewport) return
    if (!focusHeld && !viewportHeld) baseHeight = viewport.height
    viewportHeld = viewport.height < baseHeight - 120
    emit()
  }

  const onShow = () => {
    eventHeld = true
    emit()
  }

  const onHide = () => {
    eventHeld = false
    emit()
  }

  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('focusout', onFocusOut, true)
  for (const name of KEYBOARD_EVENTS_SHOW) window.addEventListener(name, onShow)
  for (const name of KEYBOARD_EVENTS_HIDE) window.addEventListener(name, onHide)
  if (viewport) viewport.addEventListener('resize', onViewportResize)

  return () => {
    if (blurTimer) clearTimeout(blurTimer)
    document.removeEventListener('focusin', onFocusIn, true)
    document.removeEventListener('focusout', onFocusOut, true)
    for (const name of KEYBOARD_EVENTS_SHOW) window.removeEventListener(name, onShow)
    for (const name of KEYBOARD_EVENTS_HIDE) window.removeEventListener(name, onHide)
    if (viewport) viewport.removeEventListener('resize', onViewportResize)
  }
}

/** True while the software keyboard is open or a text field is focused. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => watchKeyboard(setOpen), [])
  return open
}
