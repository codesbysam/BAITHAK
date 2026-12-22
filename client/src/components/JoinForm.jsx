import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Keyboard } from 'lucide-react';

export default function JoinForm() {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  function join(event) {
    event.preventDefault();
    const code = value.trim().split('/room/').pop().split(/[/?#]/)[0].toLowerCase();
    if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) {
      setError('Paste a Baithak link or a code like abc-defg-hij.');
      return;
    }
    navigate('/room/' + code);
  }
  return <form className="join-form" onSubmit={join}>
    <div className="join-field">
      <Keyboard size={21} aria-hidden="true"/>
      <input aria-label="Meeting code or link" value={value} autoCapitalize="none" spellCheck={false}
        onChange={e => { setValue(e.target.value); setError(''); }} placeholder="Enter code or link"/>
      <button type="submit">Join <ArrowRight size={16}/></button>
    </div>
    {error && <p role="alert" className="join-error">{error}</p>}
  </form>;
}
