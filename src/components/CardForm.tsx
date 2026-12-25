import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildCardLink } from '../core/cardLink';
import { MAX_MESSAGE, MAX_NAME } from '../core/greeting';
import {
  createOccasion,
  CHRISTMAS,
  occasionParam,
  parseOccasion,
  upcomingYear,
  type OccasionKind,
} from '../core/occasion';

type CopyState = 'idle' | 'copied' | 'failed';

const COPIED_MS = 1600;

const OCCASIONS: Record<OccasionKind, { name: string; number?: { label: string; note: string; error: string } }> = {
  christmas: { name: 'Christmas' },
  newYear: {
    name: 'New Year',
    number: { label: 'Year', note: 'Counts down to January 1.', error: 'Enter a four-digit year.' },
  },
  lunar: {
    name: 'Lunar New Year',
    number: {
      label: 'Year',
      note: 'Counts down to the first day of the lunar year.',
      error: 'Enter a year from 1900 to 2199.',
    },
  },
  birthday: {
    name: 'Birthday',
    number: {
      label: 'Age',
      note: 'Leave empty for a cake with plain candles.',
      error: 'Enter an age from 1 to 150, or leave it empty.',
    },
  },
};

export function CardForm() {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [initial] = useState(() => parseOccasion(new URLSearchParams(window.location.search)));
  const [kind, setKind] = useState(initial.kind);
  const [number, setNumber] = useState(occasionParam(initial)?.[1] ?? '');
  const [copy, setCopy] = useState<CopyState>('idle');
  const linkRef = useRef<HTMLInputElement>(null);

  const occasion = createOccasion(kind, number);
  const invalid = occasion === null;
  const link = buildCardLink(window.location.origin, { to, message, occasion: occasion ?? CHRISTMAS });
  const numberField = OCCASIONS[kind].number;

  const changeKind = (next: OccasionKind) => {
    setKind(next);
    setNumber(next === 'newYear' || next === 'lunar' ? String(upcomingYear(next, Date.now())) : '');
  };

  // The message next to the button is about the previous link
  useEffect(() => setCopy('idle'), [link]);

  useEffect(() => {
    if (copy !== 'copied') return;
    const timer = setTimeout(() => setCopy('idle'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copy]);

  const copyLink = async (e: FormEvent) => {
    e.preventDefault();
    if (invalid) return;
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
      <p className="card-intro">Name and message are optional. Empty ones are left out of the card.</p>

      <form id="card-form" onSubmit={copyLink} noValidate>
        <label htmlFor="card-occasion">Occasion</label>
        <select id="card-occasion" value={kind} onChange={(e) => changeKind(e.target.value as OccasionKind)}>
          {Object.entries(OCCASIONS).map(([value, { name }]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>

        {numberField && (
          <>
            <label htmlFor="card-number">{numberField.label}</label>
            <input
              id="card-number"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              aria-invalid={invalid}
              aria-describedby="card-number-note"
            />
            <p id="card-number-note" className={invalid ? 'card-error' : undefined}>
              {invalid ? numberField.error : numberField.note}
            </p>
          </>
        )}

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


        <label htmlFor="card-link">Link</label>
        <input
          id="card-link"
          ref={linkRef}
          type="text"
          readOnly
          value={invalid ? '' : link}
          onFocus={(e) => e.target.select()}
        />

        <div className="card-actions">
          <button className="upload-btn" id="card-copy" type="submit" disabled={invalid}>
            {copy === 'copied' ? 'Copied' : 'Copy Link'}
          </button>
          {!invalid && (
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
