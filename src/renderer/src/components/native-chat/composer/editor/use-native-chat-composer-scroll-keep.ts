import { useEffect } from 'react'
import type { Editor } from '@tiptap/react'
import { isNativeChatComposerEditorDisposed } from './native-chat-composer-editor-owner'

/** A hidden tab (display: none) drops the composer's scroll offset; put it back when the tab shows again. */
export function useNativeChatComposerScrollKeep(editor: Editor | null): void {
  useEffect(() => {
    if (!editor || isNativeChatComposerEditorDisposed(editor)) {
      return
    }
    const dom = editor.view.dom
    let saved = dom.scrollTop
    let hidden = dom.clientHeight === 0
    const onScroll = (): void => {
      if (dom.clientHeight > 0) {
        saved = dom.scrollTop
      }
    }
    const observer = new ResizeObserver(() => {
      const nowHidden = dom.clientHeight === 0
      if (hidden && !nowHidden) {
        dom.scrollTop = saved
      }
      hidden = nowHidden
    })
    dom.addEventListener('scroll', onScroll, { passive: true })
    observer.observe(dom)
    return () => {
      dom.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [editor])
}
