import { useEffect, useState } from 'react';
import { authHeader, logIn, register, registration } from '../engine/publish.js';

/** Log in, or the first time, register the one user. */
export function Login({ onLogin }) {
  const [creating, setCreating] = useState(false);
  const [again, setAgain] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    registration()
      .then((state) => live && setCreating(state.open))
      .catch((problem) => live && setError(problem.message));
    return () => {
      live = false;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (creating && password !== again) {
      setError('The two passwords are different.');
      return;
    }
    setBusy(true);
    setError('');
    const authorization = authHeader(creating ? name.trim() : name, password);
    try {
      if (creating) {
        await register(authorization);
        // Registered: now log in with it.
        setCreating(false);
        setPassword('');
        setAgain('');
        setNotice('Registered. Now log in.');
        setBusy(false);
        return;
      }
      await logIn(authorization);
      onLogin(authorization);
    } catch (problem) {
      setError(!creating && problem.status === 401 ? 'Incorrect name or password.' : problem.message);
      setBusy(false);
    }
  };

  return (
    <main className="screen center">
      <form className="login" onSubmit={submit}>
        <h1>{creating ? 'Register' : 'Gift setup'}</h1>
        {creating && <p className="hint">Create your login. Only one user can ever be registered.</p>}
        <label className="field">
          <span>Name</span>
          <input type="text" value={name} autoComplete="username" autoCapitalize="none" required onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <span className="password-control">
            <input type={showPassword ? 'text' : 'password'} value={password} autoComplete={creating ? 'new-password' : 'current-password'} required minLength={creating ? 8 : undefined} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </span>
        </label>
        {creating && (
          <label className="field">
            <span>Password again</span>
            <input type="password" value={again} autoComplete="new-password" required onChange={(e) => setAgain(e.target.value)} />
          </label>
        )}
        {notice && !error && <p className="hint" role="status">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="button primary large" disabled={busy}>{creating ? 'Register' : 'Log in'}</button>
      </form>
    </main>
  );
}
