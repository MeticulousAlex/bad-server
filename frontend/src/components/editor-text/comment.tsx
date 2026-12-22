import { sanitizeComment } from './sanitize-comment'

export default function Comment({ value }: { value?: string }) {
    return <div dangerouslySetInnerHTML={{ __html: sanitizeComment(value) }} />
}
