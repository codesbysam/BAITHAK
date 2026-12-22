import { Video, Keyboard, RotateCw, Link2, Check, CalendarDays, ArrowUpRight } from 'lucide-react';
import Brand from '../components/Brand';
import JoinForm from '../components/JoinForm';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { api } from '../lib/api';
import { passwordError } from '../lib/passwords';

export default function Dashboard() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState([]);
  const [isLoadingMeetings, setIsLoadingMeetings] = useState(true);
  const [search, setSearch] = useSearchParams();
  const [showCreateModal, setShowCreateModal] = useState(search.get('new') === '1');
  const closeModal = () => {
    setShowCreateModal(false);
    if (search.has('new')) setSearch({}, { replace: true });
  };

  // Create meeting form
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [createError, setCreateError] = useState('');
  const passcodeError = passwordError(password, true);
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const [refreshCount, setRefreshCount] = useState(0);
  const [historyError, setHistoryError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api.get('/meetings', { signal: controller.signal })
      .then(({ data }) => {
        setMeetings(data.meetings || []);
        setHistoryError('');
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setHistoryError(err.response?.data?.error || 'Could not load your meetings. Try refreshing.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingMeetings(false);
      });
    return () => controller.abort();
  }, [refreshCount]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    if (passcodeError) return;
    setCreateError('');
    setIsCreating(true);
    try {
      const res = await api.post('/meetings', {
        title: title || 'Baithak Meeting',
        password: password ? password : undefined,
        waitingRoomEnabled,
      });
      setShowCreateModal(false);
      setTitle('');
      setPassword('');
      setWaitingRoomEnabled(false);
      navigate(`/room/${res.data.meeting.roomId}`);
    } catch (err) {
      setCreateError(err.response?.data?.error || 'Could not create the meeting. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const [copyError, setCopyError] = useState('');
  async function copyInviteLink(roomId) {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/room/' + roomId);
      setCopiedId(roomId);
      setCopyError('');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopyError('Copy the meeting code next to the date to invite someone.');
    }
  }

  return (
    <div className="workspace">
      <header className="site-header wrap">
        <Brand/>
        <div className="account">
          <span className="avatar">{user?.name?.[0]?.toUpperCase()}</span>
          <span>{user?.name}</span>
          <button className="text-link" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className="wrap">
        <h1>Hi, <em>{user?.name?.split(' ')[0]}.</em></h1>
        <section className="dashboard-actions" aria-label="Meeting actions">
          <div className="action-card">
            <Video aria-hidden="true"/>
            <h2>Start a meeting</h2>
            <p>Create a room and invite up to five other people.</p>
            <button className="button primary" onClick={() => setShowCreateModal(true)}>+ New Meeting</button>
          </div>
          <div className="action-card">
            <Keyboard aria-hidden="true"/>
            <h2>Join a meeting</h2>
            <p>Use the code or link your host shared.</p>
            <JoinForm/>
          </div>
        </section>
        <section className="history">
          <div className="history-title">
            <h2>My meetings</h2>
            <button onClick={() => { setIsLoadingMeetings(true); setRefreshCount(n => n + 1); }} className="text-link"><RotateCw size={16}/>Refresh</button>
          </div>
          {copyError && <p role="alert">{copyError}</p>}
          {historyError && !isLoadingMeetings ? <p role="alert">{historyError}</p> : isLoadingMeetings ?
            <p>Loading meetings…</p> : meetings.length === 0 ?
              <div className="empty"><CalendarDays/><p>Your meetings will appear here once you create one.</p></div>
              : meetings.map(m => <div className="history-row" key={m.id}>
                <div>
                  <h3>{m.title}</h3>
                  <p>{m.roomId} · {new Date(m.createdAt).toLocaleDateString()}{m.requiresPassword && ' · Protected'}{m.waitingRoomEnabled && ' · Waiting room'}</p>
                </div>
                <div>
                  <button onClick={() => copyInviteLink(m.roomId)} className="text-link">
                    {copiedId === m.roomId ? <><Check size={15}/>Copied!</> : <><Link2 size={15}/>Copy link</>}
                  </button>
                  <button onClick={() => navigate('/room/' + m.roomId)} className="button quiet">Enter room <ArrowUpRight size={16}/></button>
                </div>
              </div>)}
        </section>
      </main>

      {/* Create Meeting Modal */}
      {showCreateModal && (
        <div role="dialog" aria-label="New meeting" aria-modal="true" className="fixed inset-0 z-50 bg-[#321625]/35 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-line rounded-3xl p-7 shadow-panel max-h-[90dvh] overflow-auto">
            <h3 className="text-2xl tracking-tight font-bold text-ink mb-4">New meeting</h3>
            <form onSubmit={handleCreateMeeting} className="space-y-4">
              <div>
                <label htmlFor="meeting-title" className="block text-sm font-medium text-ink mb-1">
                  Meeting title (optional)
                </label>
                <input
                  id="meeting-title" type="text" autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Team Sync"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-stone-50 border border-line text-ink placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-berry-soft text-sm"
                />
              </div>

              <div>
                <label htmlFor="meeting-passcode" className="block text-sm font-medium text-ink mb-1">
                  Passcode (optional)
                </label>
                <input
                  type="password"
                  id="meeting-passcode"
                  autoComplete="new-password"
                  aria-describedby="passcode-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave empty for open access"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-stone-50 border border-line text-ink placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-berry-soft text-sm"
                />
                <p id="passcode-hint" aria-live="polite" className={`mt-2 text-xs ${passcodeError ? 'text-amber-800' : 'text-subtle'}`}>
                  {passcodeError || 'Use at least 6 characters, or leave blank for an open meeting.'}
                </p>
              </div>
              {createError && <p role="alert" className="text-sm text-red-700">{createError}</p>}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="waitingRoom"
                  checked={waitingRoomEnabled}
                  onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
                  className="w-4 h-4 rounded bg-stone-50 border-line text-berry focus:ring-berry-soft"
                />
                <label htmlFor="waitingRoom" className="text-xs text-ink">
                  Let me approve guests in the waiting room
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { closeModal(); setPassword(''); setCreateError(''); }}
                  className="px-4 py-2 text-xs font-medium text-subtle hover:text-berry bg-stone-50 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !!passcodeError}
                  className="px-4 py-2 text-xs font-medium text-white bg-berry hover:bg-berry-soft rounded-lg transition shadow-md  disabled:opacity-50"
                >
                  {isCreating ? 'Creating...' : 'Start Meeting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
