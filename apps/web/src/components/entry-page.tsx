import { Account } from './account';
import { Wordmark } from './wordmark';
import './entry-page.css';

export function EntryPage({ mode }: { mode: 'home' | 'login' | 'register' }) {
  const home = mode === 'home';
  const heading = home ? 'Your portfolio, in perspective.' : mode === 'login' ? 'Sign in to Portify' : 'Create an account';
  return <div className="entry">
    <header><nav className="entry-frame" aria-label="Main navigation"><Wordmark /></nav></header>
    <main className="entry-frame">
      <div className={'entry-panel entry-' + mode}>
        <div className="entry-content">
          <h1>{heading}</h1>
          {home && <p className="intro">Organize your stock and ETF portfolios in one private workspace.</p>}
          <div className="entry-account"><Account mode={mode} /></div>
        </div>
        <div className="engraving" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </main>
  </div>;
}
