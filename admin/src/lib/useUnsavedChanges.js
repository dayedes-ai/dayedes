import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

/**
 * Blocks in-app navigation and browser unload while a form has unsaved
 * changes. Used by the product editor and the content section editor.
 */
export default function useUnsavedChanges(isDirty) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !!isDirty && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!isDirty) return undefined
    function onBeforeUnload(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  return blocker
}
