import AuthLayout from '../components/AuthLayout';
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { passwordError } from '../lib/passwords';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordHint = passwordError(password);
  const [localError, setLocalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, error: serverError } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (passwordHint) return;

    if (password !== confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    const result = await register(name, email, password);
    setIsSubmitting(false);

    if (result.success) {
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    }
  };

  const displayError = localError || serverError;

  return <AuthLayout title="Create your account" detail="Host video calls and keep your meetings in one place.">
    {displayError && <p role="alert">{displayError}</p>}
    <form onSubmit={handleSubmit}>
      <label>Full name<input type="text" required value={name} autoComplete="name" onChange={e => setName(e.target.value)} placeholder="Your name"/></label>
      <label>Email address<input type="email" required value={email} autoComplete="email" onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <div>
        <div className="label-row"><label htmlFor="new-password">Password</label>
          <button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'} passwords</button>
        </div>
        <input id="new-password" autoComplete="new-password" aria-describedby="password-hint" type={showPassword ? 'text' : 'password'}
          required value={password} onChange={e => { setPassword(e.target.value); setLocalError(''); }} placeholder="At least 15 characters"/>
        <small id="password-hint" aria-live="polite">{passwordHint || 'Password length accepted.'}</small>
      </div>
      <label>Confirm password<input id="confirm-password" autoComplete="new-password" type={showPassword ? 'text' : 'password'}
        required value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); setLocalError(''); }} placeholder="Repeat password"/></label>
      <button className="button primary" type="submit" disabled={isSubmitting || !!passwordHint}>{isSubmitting ? 'Creating account…' : 'Create account'}</button>
    </form>
    <div className="auth-other">Already have an account? <Link to="/login" state={location.state}>Sign in</Link></div>
  </AuthLayout>;
}
