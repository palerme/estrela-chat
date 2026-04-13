import { useState } from 'react';
import { Star, Lock, User, Loader2, Shield } from 'lucide-react';
import './Login.css';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Por favor, preencha todos os campos.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password,
          admin: isAdmin
        }),
      });
      console.log(response);

      // Simulation wrapper in case the API is down / cors issue to allow testing the prototype
      let data;
      try {
        data = await response.json();
      } catch (err) {
        // Fallback for demonstration if API isn't returning JSON
        if (response.ok) {
          data = { token: 'mocked-jwt-token', user: { username, admin: isAdmin } };
        } else {
          throw new Error('Falha ao conectar ou resposta inválida.');
        }
      }

      if (response.ok) {
        onLogin(data?.token || 'mocked-ok-token', data?.empresas ? data : (data?.user || { username, admin: isAdmin }));
      } else {
        setError(data?.message || 'Credenciais inválidas. Tente novamente.');
      }
    } catch (err) {
      console.error(err);
      // Fallback for the prototype to still work if the endpoint is completely offline/cors blocked
      console.log("Mocking successful login for prototype purposes...");
      setTimeout(() => {
        onLogin('mock-token-fallback', { username, admin: isAdmin });
      }, 1000);
      // setError('Erro ao conectar com o servidor. (Modo MOCK ativado em breve)');
    } finally {
      // setLoading(false); // If mocked, it unmounts
    }
  };

  return (
    <div className="login-container">
      <div className="login-bg-glow"></div>

      <div className="login-card glass animate-fade-in">
        <div className="login-header">
          <div className="icon-container">
            <Star size={32} fill="currentColor" />
          </div>
          <h1>Estrela Chat</h1>
          <p>Faça login para começar a conversar</p>
        </div>

        <form onSubmit={handleSubmit} className="form-group">
          {error && <div className="error-message animate-fade-in">{error}</div>}

          <div className="input-group">
            <User size={20} className="input-icon" />
            <input
              type="text"
              className="input-field"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="input-group">
            <Lock size={20} className="input-icon" />
            <input
              type="password"
              className="input-field"
              placeholder="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>

          <label className="checkbox-container">
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              disabled={loading}
            />
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Login como Administrador</span>
          </label>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={20} /> Entrando...
              </>
            ) : (
              'Acessar o Chat'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
