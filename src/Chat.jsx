import { useState, useRef, useEffect } from 'react';
import { Star, Send, User, LogOut, AlertTriangle, Mic, MicOff, Trash2, BarChart3, MessageSquare } from 'lucide-react';
import MessageRenderer from './MessageRenderer';
import Dashboard from './Dashboard';
import './Chat.css';

const API_URL = import.meta.env.VITE_CHAT_API_URL;

export default function Chat({ onLogout, token, userData }) {
  const [selectedEmpresaId, setSelectedEmpresaId] = useState(userData?.empresas?.[0]?.id || '');
  const [activeTab, setActiveTab] = useState('dashboard');

  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('estrela_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return [
      {
        id: 1,
        role: 'bot',
        content:
          'Olá! Eu sou a Estrela ⭐ Como posso ajudar a analisar os dados das suas empresas liberadas hoje?',
      },
    ];
  });
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  const QUICK_ACTIONS = [
    "Qual o faturamento de hoje?",
    "Qual o produto mais vendido neste mês?",
    "Quanto recebemos em PIX?",
    "Qual o resultado líquido por categoria?",
  ];

  const backendConfigured = !!API_URL;

  useEffect(() => {
    localStorage.setItem('estrela_chat_history', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'pt-BR';

      recognition.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setInput((prev) => (prev + ' ' + finalTranscript).trim());
        }
      };

      recognition.onspeechend = () => {
        recognition.stop();
      };

      recognition.onerror = (event) => {
        console.error('Erro de reconhecimento de voz:', event.error);
        if (event.error === 'not-allowed') {
          alert('Permissão do microfone negada. Verifique as configurações do navegador.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      if (!recognitionRef.current) {
        alert("Seu navegador não suporta reconhecimento de voz.");
        return;
      }
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const clearHistory = () => {
    if (window.confirm('Deseja limpar todo o histórico da conversa?')) {
      setMessages([
        {
          id: 1,
          role: 'bot',
          content: 'Olá! Eu sou a Estrela ⭐ Como posso ajudar a analisar os dados das suas empresas liberadas hoje?',
        },
      ]);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = async (e, forceMsg = null) => {
    if (e) e.preventDefault();

    const userMsg = forceMsg || input.trim();
    if (!userMsg || isTyping) return;

    // Switch to chat tab when sending a message
    if (activeTab !== 'chat') setActiveTab('chat');

    if (!forceMsg) setInput('');
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', content: userMsg },
    ]);
    setIsTyping(true);

    if (!backendConfigured) {
      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'bot',
            content:
              "Atenção: o backend da Estrela não está configurado. Adicione 'VITE_CHAT_API_URL=http://localhost:3001' no seu .env para ativar o chat.",
          },
        ]);
        setIsTyping(false);
      }, 700);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/chat/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: userMsg,
          userData: {
            ...userData,
            empresaSelecionadaId: selectedEmpresaId,
          }
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || 'Erro ao processar a mensagem.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'bot',
          content: data?.reply || 'Não foi possível gerar uma resposta.',
        },
      ]);
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'bot',
          content: `Ocorreu um erro ao processar sua mensagem: ${error.message}`,
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  // Enrich userData with selected empresa for the Dashboard
  const enrichedUserData = {
    ...userData,
    empresaSelecionadaId: selectedEmpresaId,
  };

  return (
    <div className="chat-layout">
      <header className="chat-header">
        <div className="chat-header-brand">
          <Star size={28} fill="currentColor" /> Estrela IA
        </div>

        {/* Tabs */}
        <div className="header-tabs" style={{ display: 'flex', gap: '0.25rem', marginLeft: '1.5rem', background: 'var(--bg-tertiary)', borderRadius: '0.5rem', padding: '0.25rem' }}>
          <button
            onClick={() => setActiveTab('dashboard')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.4rem 0.9rem', borderRadius: '0.4rem', border: 'none',
              background: activeTab === 'dashboard' ? 'var(--primary-color)' : 'transparent',
              color: activeTab === 'dashboard' ? '#18181b' : 'var(--text-secondary)',
              fontWeight: activeTab === 'dashboard' ? 600 : 400,
              cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'inherit',
              transition: 'all 0.2s',
            }}
          >
            <BarChart3 size={16} /> Dashboard
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.4rem 0.9rem', borderRadius: '0.4rem', border: 'none',
              background: activeTab === 'chat' ? 'var(--primary-color)' : 'transparent',
              color: activeTab === 'chat' ? '#18181b' : 'var(--text-secondary)',
              fontWeight: activeTab === 'chat' ? 600 : 400,
              cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'inherit',
              transition: 'all 0.2s',
            }}
          >
            <MessageSquare size={16} /> Chat
          </button>
        </div>

        {!backendConfigured && (
          <div
            style={{
              color: 'var(--primary-color)',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertTriangle size={16} /> Faltando VITE_CHAT_API_URL no .env
          </div>
        )}

        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginLeft: 'auto' }}>
          {userData?.empresas?.length > 0 && (
            <select
              value={selectedEmpresaId}
              onChange={(e) => setSelectedEmpresaId(e.target.value)}
              className="chat-input"
              style={{ padding: '0.4rem 0.8rem', width: 'auto', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', height: 'auto', flex: 'none' }}
              title="Selecione a empresa padrão para o contexto atual"
            >
              {userData.empresas.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.nome}
                </option>
              ))}
            </select>
          )}

          <button onClick={clearHistory} className="btn-logout" title="Limpar Histórico" style={{ backgroundColor: 'transparent', color: 'var(--text-secondary)' }}>
            <Trash2 size={18} />
          </button>

          <div className="user-info">
            {userData?.admin && <span className="user-badge">Admin</span>}
            <span
              style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}
            >
              {userData?.nome || userData?.username || 'Usuário'}
            </span>
            <button className="btn-logout" onClick={onLogout} title="Sair">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <Dashboard token={token} userData={enrichedUserData} />
      )}

      {/* Chat Tab */}
      {activeTab === 'chat' && (
        <>
          <main className="chat-container">
            {messages.map((msg) => (
              <div key={msg.id} className={`message-wrapper ${msg.role}`}>
                <div className={`message ${msg.role}`}>
                  <div className="avatar">
                    {msg.role === 'user' ? <User size={20} /> : <Star size={20} />}
                  </div>
                  <div className="message-content">
                    <MessageRenderer content={msg.content} />
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="message-wrapper bot">
                <div className="message bot">
                  <div className="avatar">
                    <Star size={20} />
                  </div>
                  <div className="message-content typing-indicator">
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </main>
        </>
      )}

      {/* Input bar — always visible */}
      <div className="chat-input-container">
        <div className="quick-actions" style={{ maxWidth: '800px', margin: '0 auto 0.5rem auto', display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
          {QUICK_ACTIONS.map(action => (
            <button
              key={action}
              onClick={() => handleSend(null, action)}
              disabled={isTyping}
              style={{
                padding: '0.4rem 0.8rem',
                borderRadius: '16px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-secondary)',
                fontSize: '0.85rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'background-color 0.2s',
                opacity: isTyping ? 0.5 : 1
              }}
            >
              {action}
            </button>
          ))}
        </div>

        <form className="chat-input-wrapper" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex: Qual o faturamento da Durango hoje?"
            disabled={isTyping}
            style={{ paddingRight: '6.5rem' }}
          />
          <div className="input-action-buttons" style={{ position: 'absolute', right: '0.5rem', display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className={`btn-send ${isListening ? 'listening' : ''}`}
              onClick={toggleMic}
              style={{ position: 'static', backgroundColor: isListening ? '#ef4444' : 'var(--bg-secondary)', color: 'white', border: '1px solid var(--border-color)' }}
              title="Digitação por Voz"
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <button
              type="submit"
              className="btn-send"
              disabled={!input.trim() || isTyping}
              style={{ position: 'static' }}
            >
              <Send size={18} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}