import { useState, useEffect } from 'react';
import Login from './Login';
import Chat from './Chat';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState(null);
  const [userData, setUserData] = useState(null);

  // Check storage on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('auth_user');
    if (storedToken) {
      setToken(storedToken);
      if (storedUser) setUserData(JSON.parse(storedUser));
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = (userToken, info) => {
    setToken(userToken);
    setUserData(info);
    setIsAuthenticated(true);
    localStorage.setItem('auth_token', userToken);
    if (info) localStorage.setItem('auth_user', JSON.stringify(info));
  };

  const handleLogout = () => {
    setToken(null);
    setUserData(null);
    setIsAuthenticated(false);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  };

  return (
    <>
      {!isAuthenticated ? (
        <Login onLogin={handleLogin} />
      ) : (
        <Chat onLogout={handleLogout} token={token} userData={userData} />
      )}
    </>
  );
}

export default App;
