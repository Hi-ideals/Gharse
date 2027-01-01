import { appUrl } from './mailer.js';

// The Gharse logo: green "Ghar", orange "se", saffron accents, cream page, wooden brown text.
const GREEN = '#0f4a1c';
// The orange of "se" (buttons) and the lighter top of its letters (on the green header).
const ORANGE = '#f25500';
const SAFFRON = '#ff8d02';
const CREAM = '#fffaf0';
const INK = '#2b1a0f';
const MUTED = '#6b5646';

/** Dish names, addresses and reasons are typed by people, so they never go in as HTML. */
export const escape = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * One email, as HTML and as plain text. `rows` are [label, value] pairs; a value may hold
 * several lines. `button` is { label, path } inside the site, or { label, url }.
 */
export function render({ preheader, heading, intro, rows = [], note, button, footer }) {
  const link = button && (button.url ?? `${appUrl()}${button.path}`);
  const lines = (value) => String(value).split('\n').map(escape).join('<br>');
  const table = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:20px 0;background:${CREAM};border-radius:12px">
        ${rows.map(([label, value], i) => `<tr>
          <td style="padding:12px 16px;color:${MUTED};font-size:14px;vertical-align:top;white-space:nowrap;${i ? `border-top:1px solid #f0e2c8;` : ''}">${escape(label)}</td>
          <td style="padding:12px 16px;color:${INK};font-size:15px;font-weight:600;text-align:right;${i ? `border-top:1px solid #f0e2c8;` : ''}">${lines(value)}</td>
        </tr>`).join('')}
      </table>`
    : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escape(heading)}</title></head>
<body style="margin:0;padding:0;background:#f7f1e3;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(preheader ?? intro)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="background:${GREEN};padding:14px 24px;color:#ffffff;font-size:24px;font-weight:800">
      <a href="${escape(appUrl())}" style="text-decoration:none;color:#ffffff"><img src="${escape(appUrl())}/api/v1/brand/email-logo.png" width="160" height="103" alt="Gharse · Swad Har Ghar Ka" style="display:block;border:0;outline:none;width:160px;height:103px;color:${SAFFRON};font-size:22px;font-weight:800"></a></td></tr>
    <tr><td style="height:4px;line-height:4px;font-size:0;background:${ORANGE}">&nbsp;</td></tr>
    <tr><td style="padding:24px">
      <h1 style="margin:0 0 8px;color:${INK};font-size:22px;line-height:1.3">${escape(heading)}</h1>
      <p style="margin:0;color:${INK};font-size:16px;line-height:1.5">${lines(intro)}</p>
      ${table}
      ${note ? `<p style="margin:16px 0 20px;color:${INK};font-size:15px;line-height:1.5">${lines(note)}</p>` : ''}
      ${link ? `<a href="${escape(link)}" style="display:inline-block;background:${ORANGE};color:#ffffff;font-weight:700;font-size:16px;text-decoration:none;padding:12px 24px;border-radius:12px">${escape(button.label)}</a>` : ''}
    </td></tr>
    <tr><td style="padding:16px 24px;background:${CREAM};color:${MUTED};font-size:13px;line-height:1.5">
      ${footer ? `${lines(footer)}<br>` : ''}Swad Har Ghar Ka · <a href="${escape(appUrl())}" style="color:${MUTED}">${escape(appUrl().replace(/^https?:\/\//, ''))}</a>
    </td></tr>
  </table>
</td></tr></table></body></html>`;

  const text = [
    heading,
    '',
    intro,
    ...(rows.length ? ['', ...rows.map(([label, value]) => `${label}: ${String(value).replace(/\n/g, ', ')}`)] : []),
    ...(note ? ['', note] : []),
    ...(link ? ['', `${button.label}: ${link}`] : []),
    '',
    ...(footer ? [footer] : []),
    'Gharse · Swad Har Ghar Ka.',
  ].join('\n');
  return { html, text };
}
