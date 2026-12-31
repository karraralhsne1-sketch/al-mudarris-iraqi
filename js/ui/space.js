import { esc } from '../data/store.js';
import { icon } from './icons.js';

// هيكل الصفحات متعددة الأقسام: قائمة جانبية مقسمة على الشاشات العريضة، وشريط أقسام لاصق على الهاتف.
export const spaceHTML = ({ base, id, label, groups, title, text, body, cls = '', top = '' }) => `<section class="space ${cls}"><aside class="rail glass"><nav aria-label="${esc(label)}">${top}${groups.map(([g, l]) => `<div class="rail-g" role="group" aria-label="${esc(g)}"><small>${esc(g)}</small>${l.map(([k, i, t, n]) => `<a href="${base}${k ? `/${k}` : ''}" ${k === id ? 'aria-current="page"' : ''}>${icon(i)}<span>${esc(t)}</span>${n ? `<em>${esc(n)}</em>` : ''}</a>`).join('')}</div>`).join('')}</nav></aside><div class="space-body">${title ? `<header class="space-head"><h1 tabindex="-1">${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}</header>` : ''}${body}</div></section>`;
export function spaceMount(el) { const n = el.querySelector('.rail nav'), a = n?.querySelector('[aria-current]'); if (a && n.scrollWidth > n.clientWidth) { const r = a.getBoundingClientRect(), q = n.getBoundingClientRect(); n.scrollLeft += r.left - q.left - (q.width - r.width) / 2; } }
