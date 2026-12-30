import { useState } from 'react';
import { GiftApp } from './gift/GiftApp.jsx';
import { Login } from './screens/Login.jsx';
import { Setup } from './screens/Setup.jsx';

const KEY = 'gift-admin';
const route = () => window.location.pathname.slice(import.meta.env.BASE_URL.length - 1).replace(/\/+$/, '');

function Admin() {
  const [auth, setAuth] = useState(() => sessionStorage.getItem(KEY));
  if (!auth?.startsWith('Basic ')) {
    return (
      <Login
        onLogin={(authorization) => {
          sessionStorage.setItem(KEY, authorization);
          setAuth(authorization);
        }}
      />
    );
  }
  return (
    <Setup
      auth={auth}
      onLogout={() => {
        sessionStorage.removeItem(KEY);
        setAuth(null);
      }}
    />
  );
}

export function App() {
  if (route() === '/admin') return <Admin />;
  return <GiftApp preview={new URLSearchParams(window.location.search).has('preview')} />;
}
