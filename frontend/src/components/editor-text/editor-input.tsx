import type { ClipboardEvent, DragEvent } from 'react'
import {
    ContentEditableEvent,
    createButton,
    Editor,
    EditorProvider,
    Toolbar,
} from 'react-simple-wysiwyg'
import { sanitizeComment, webLink } from './sanitize-comment'
import './editor-input.scss'

type EditorInputProps = {
    value: string
    onChange: (value: string) => void
}

function insertContent(event: ClipboardEvent | DragEvent) {
    event.preventDefault()
    const data = 'clipboardData' in event ? event.clipboardData : event.dataTransfer
    const html = data.getData('text/html')
    if (html) document.execCommand('insertHTML', false, sanitizeComment(html))
    else document.execCommand('insertText', false, data.getData('text/plain'))
}

export default function EditorInput({ onChange, value }: EditorInputProps) {
    function handleChangeElement(e: ContentEditableEvent) {
        onChange(e.target.value)
    }

    const BtnLinkCustom = createButton(
        'Вставить ссылку',
        '🔗',
        ({ $selection }) => {
            if ($selection?.nodeName === 'A') {
                document.execCommand('unlink')
            } else {
                const url = prompt('URL', '')?.trim()
                if (url && webLink.test(url)) {
                    document.execCommand('createLink', false, url)
                }
            }
        }
    )

    return (
        <div className='customEditor'>
            <EditorProvider>
                <Editor
                    value={sanitizeComment(value)}
                    onChange={handleChangeElement}
                    onPaste={insertContent}
                    onDrop={insertContent}
                >
                    <Toolbar>
                        <span className='rsw-link-title'>
                            Вставить ссылку <BtnLinkCustom />
                        </span>
                    </Toolbar>
                </Editor>
            </EditorProvider>
        </div>
    )
}
