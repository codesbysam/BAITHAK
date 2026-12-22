import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Video, MessageCircle, MonitorUp, UsersRound, ArrowUpRight, X, LockKeyhole } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import Brand from '../components/Brand';
import CallArt from '../components/CallArt';
import JoinForm from '../components/JoinForm';

const features = [
  [MonitorUp, 'Screen sharing', 'Walk everyone through a tab, window, or your whole screen.'],
  [MessageCircle, 'In-call chat', 'Share links and notes without interrupting the conversation.'],
  [UsersRound, 'Waiting room', 'Choose who comes in and when the conversation starts.'],
];

export default function Home() {
  const { user } = useAuthStore();
  const guide = useRef(null);
  return <div className="home-page">
    <header className="site-header wrap">
      <Brand/>
      <nav aria-label="Main">
        <button className="text-link guide-button" onClick={() => guide.current.showModal()}>How it works</button>
        {user ? <Link className="button quiet" to="/dashboard">Dashboard <ArrowUpRight size={17}/></Link> : <>
          <Link className="text-link" to="/login">Sign in</Link>
          <Link className="button quiet" to="/register">Sign up free <ArrowUpRight size={17}/></Link>
        </>}
      </nav>
    </header>
    <main className="wrap">
      <section className="hero">
        <div className="intro">
          <h1>A little closer,<br/>from <em>anywhere.<svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none">
            <path d="M4 16Q138 -5 296 11Q130 5 4 19Z" fill="currentColor"/></svg></em></h1>
          <p>Meet face to face with up to six people. Share your screen, chat, and catch up right in your browser.</p>
          <div className="primary-actions">
            <Link to={user ? '/dashboard?new=1' : '/login'} state={{ from: { pathname: '/dashboard?new=1' } }} className="button primary">
              <Video size={20} strokeWidth={2.1}/> New meeting
            </Link>
            <JoinForm/>
          </div>
          <small><LockKeyhole size={15}/> Guests can join without an account.</small>
        </div>
        <CallArt/>
      </section>
      <section className="feature-list" aria-label="Meeting features">
        {features.map(([Icon, title, text]) => <div key={title}>
          <span><Icon size={23} strokeWidth={1.8}/></span>
          <div><h2>{title}</h2><p>{text}</p></div>
        </div>)}
      </section>
    </main>
    <footer className="wrap home-footer">
      <span>Baithak</span>
      <button onClick={() => guide.current.showModal()}>How to join a meeting</button>
    </footer>
    <dialog ref={guide} className="guide">
      <button className="close-guide" aria-label="Close" onClick={() => guide.current.close()}><X size={20}/></button>
      <h2>How it works</h2>
      <h3>Start a meeting</h3>
      <p>Sign in, choose New meeting, then give your room a name. You can add a passcode or turn on the waiting room.</p>
      <h3>Invite someone</h3>
      <p>Copy the meeting link from your dashboard or the top of the call. Share the passcode separately if you set one.</p>
      <h3>Join as a guest</h3>
      <p>Open your invite link or enter the meeting code. Check your camera and microphone, enter your name, and select Join Meeting. If the waiting room is on, the host will let you in.</p>
      <button className="button primary" onClick={() => guide.current.close()}>Got it</button>
    </dialog>
  </div>;
}
