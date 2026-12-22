import DOMPurify from 'dompurify'

export const webLink = /^https?:\/\//i

export function sanitizeComment(html = '') {
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: ['a', 'br', 'div', 'p'],
        ALLOWED_ATTR: ['href'],
        ALLOWED_URI_REGEXP: webLink,
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
    })
}
