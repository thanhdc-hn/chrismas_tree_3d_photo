import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildCardLink } from '../core/cardLink';
import { MAX_MESSAGE, MAX_NAME } from '../core/greeting';
import { parseYear } from '../core/newYear';

type CopyState = 'idle' | 'copied' | 'failed';

const COPIED_MS = 1600;

export function CardForm() {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [yearText, setYearText] = useState(() => {
    const year = parseYear(new URLSearchParams(window.location.search).get('year'));
    return year === null ? '' : String(year);
  });
  const [copy, setCopy] = useState<CopyState>('idle');
  const linkRef = useRef<HTMLInputElement>(null);

  const year = parseYear(yearText.trim());
  const yearInvalid = yearText.trim() !== '' && year === null;
  const link = buildCardLink(window.location.origin, { to, message, year });

  // The message next to the button is about the previous link
  useEffect(() => setCopy('idle'), [link]);

  useEffect(() => {
    if (copy !== 'copied') return;
    const timer = setTimeout(() => setCopy('idle'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copy]);

  const copyLink = async (e: FormEvent) => {
    e.preventDefault();
    if (yearInvalid) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopy('copied');
    } catch {
      // Blocked in some in-app browsers, so let the user copy it by hand
      linkRef.current?.select();
      setCopy('failed');
    }
  };

  return (
    <main id="card-page">
      <h1>Create a Card</h1>
      <p className="card-intro">Every field is optional. Empty ones are left out of the card.</p>

      <form id="card-form" onSubmit={copyLink} noValidate>
        <label htmlFor="card-to">Name</label>
        <input id="card-to" type="text" maxLength={MAX_NAME} value={to} onChange={(e) => setTo(e.target.value)} />

        <label htmlFor="card-message">Message</label>
        <textarea
          id="card-message"
          rows={3}
          maxLength={MAX_MESSAGE}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        <label htmlFor="card-year">Year</label>
        <input
          id="card-year"
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder={String(new Date().getFullYear() + 1)}
          value={yearText}
          onChange={(e) => setYearText(e.target.value)}
          aria-invalid={yearInvalid}
          aria-describedby="card-year-note"
        />
        <p id="card-year-note" className={yearInvalid ? 'card-error' : undefined}>
          {yearInvalid
            ? 'Enter a four-digit year, or leave it empty.'
            : 'With a year: New Year fireworks. Without: the Christmas tree.'}
        </p>

        <label htmlFor="card-link">Link</label>
        <input
          id="card-link"
          ref={linkRef}
          type="text"
          readOnly
          value={yearInvalid ? '' : link}
          onFocus={(e) => e.target.select()}
        />

        <div className="card-actions">
          <button className="upload-btn" id="card-copy" type="submit" disabled={yearInvalid}>
            {copy === 'copied' ? 'Copied' : 'Copy Link'}
          </button>
          {!yearInvalid && (
            <a className="upload-btn" id="card-preview" href={link} target="_blank" rel="noopener">
              Preview
            </a>
          )}
        </div>
        <p role="status" className="card-status">
          {copy === 'failed' && 'Could not copy automatically. Copy the selected link above.'}
        </p>
      </form>

      <a className="card-back" href="/">
        Back to the tree
      </a>
    </main>
  );
}
