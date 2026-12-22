import AuthLayout from '../components/AuthLayout';
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visible, setVisible] = useState(false);
  const { login, error } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);
    if (result.success) {
      navigate(from, { replace: true });
    }
  };

  return <AuthLayout title="Welcome back" detail="Sign in to start a meeting or revisit your rooms.">
    {error && <p role="alert">{error}</p>}
    <form onSubmit={handleSubmit}>
      <label>Email address<input type="email" autoComplete="email" required value={email}
        onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <div>
        <div className="label-row"><label htmlFor="password">Password</label>
          <button type="button" onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'} password</button>
        </div>
        <input id="password" autoComplete="current-password" type={visible ? 'text' : 'password'}
          required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password"/>
      </div>
      <button type="submit" className="button primary" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <div className="auth-other">New to Baithak? <Link to="/register" state={location.state}>Create an account</Link></div>
  </AuthLayout>;
}
